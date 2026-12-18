// Shared no-allocation check for per-frame update functions. Heap deltas can't prove "no allocation" (a minor GC hides
// the garbage, so a test passes with an allocation per call), so this counts garbage collections instead: warm the JIT,
// force a full GC so earlier tests' garbage isn't counted, run fn `iters` times, and expect zero GC events. A Vector3 or
// small array per call is enough to trigger young-generation collections within 400k calls. Not a test file itself.
// Writing a float into an object property (every three.js uniform `{ value }`) makes V8 box a heap number, so an update
// that sets a float uniform can't reach zero GCs. Pass `baseline`, a function doing that same unavoidable write, and the
// check becomes "no more collections than the baseline": a Vector3 per call collects several times more.
import { PerformanceObserver } from 'node:perf_hooks';
import v8 from 'node:v8';
import vm from 'node:vm';
import assert from 'node:assert/strict';

export const NO_ALLOC = { warmup: 5000, iters: 400000, settleMs: 50 };

/** Garbage collections while calling fn(i) o.iters times, after a JIT warm-up and a forced full GC. */
export async function countGcs(fn, o = NO_ALLOC) {
  for (let i = 0; i < o.warmup; i++) fn(i);
  v8.setFlagsFromString('--expose-gc'); vm.runInNewContext('gc')();
  await new Promise((res) => setTimeout(res, o.settleMs));
  let gcs = 0;
  const obs = new PerformanceObserver((l) => { gcs += l.getEntries().length; });
  obs.observe({ entryTypes: ['gc'] });
  for (let i = 0; i < o.iters; i++) fn(i);
  await new Promise((res) => setTimeout(res, o.settleMs));
  gcs += obs.takeRecords().length; obs.disconnect();
  return gcs;
}

/** A float written into a uniform-like object: the one boxing an update may not avoid. */
export function floatWriteBaseline() { const u = { value: 0.5 }; return (i) => { u.value = i / 60; }; }

/** Assert fn(i) allocates nothing, or with `baseline` no more than the baseline does (see the header). */
export async function assertNoAlloc(fn, label = 'update', { baseline = null, o = NO_ALLOC } = {}) {
  const gcs = await countGcs(fn, o), allowed = baseline ? await countGcs(baseline, o) : 0;
  assert.ok(gcs <= allowed, `${label}: ${gcs} garbage collections during ${o.iters} calls, ${baseline ? `baseline ${allowed}` : 'expected 0'} (it allocates)`);
}
