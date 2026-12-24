// Shared no-allocation check for per-frame update functions. A heap-size delta can't prove "no allocation" (a minor GC
// hides the garbage), and counting GCs only notices about one nursery fill (~8 MB) and picks up background GCs. So this
// samples allocations with V8's heap profiler (through node:inspector, every SAMPLE bytes) while fn runs `iters` times,
// subtracts an empty loop measured the same way, and expects under `maxBytesPerCall` per call. A per-call allocation as
// small as one boxed float shows up as ~16 bytes/call. Measured on Node 22: writing a float into a three.js uniform
// `{ value }` boxes one heap number (~16-18 bytes/call), so callers that do that pass `floatWrites: n`, which allows
// n x BOXED_FLOAT bytes on top of the base limit; one more boxed float per call still fails. It also checks that the retained heap after a forced GC doesn't
// grow (a slow leak of big arrays allocates rarely, so only the retained check catches it). Not a test file itself.
import { Session } from 'node:inspector/promises';
import v8 from 'node:v8';
import vm from 'node:vm';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export const NO_ALLOC = { warmup: 20000, iters: 200000, samplingInterval: 64, maxBytesPerCall: 6, boxedFloat: 18, maxRetainedBytes: 256 * 1024, confirmPasses: 2, settleMax: 20, settleStill: 3, settleBytes: 4096 };

v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc');

/** used bytes per V8 heap space (new, old, code, large object, ...) */
const heapSpaces = () => Object.fromEntries(v8.getHeapSpaceStatistics().map((s) => [s.space_name, s.space_used_size]));

async function sampledBytes(session, fn, iters) {
  gc();
  await session.post('HeapProfiler.startSampling', { samplingInterval: NO_ALLOC.samplingInterval, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < iters; i++) fn(i);
  const { profile } = await session.post('HeapProfiler.stopSampling');
  // The recorder's own memory doesn't count: its start and stop calls (post in node:inspector, made above) are on the record too,
  // and now and then hold one block of 424,376 bytes, which over 40,000 calls read as 11 bytes a call (CI, 2026-12-23).
  const own = new Set(), walk = (n, inside) => { const f = n.callFrame, mine = inside || (f.functionName === 'post' && f.url === 'node:inspector'); if (mine) own.add(n.id); for (const c of n.children) walk(c, mine); };
  walk(profile.head, false);
  return profile.samples.reduce((a, s) => (own.has(s.nodeId) ? a : a + s.size), 0);
}

/** Used heap once forced GCs stop finding anything to free. One gc() isn't enough: garbage held by a finished timer or
 *  promise (an earlier test's, say) goes a turn later, and freeing it during a measured run would hide a leak. */
async function settledHeap(o) {
  let used = Infinity, still = 0;
  for (let i = 0; i < o.settleMax && still < o.settleStill; i++) {
    await new Promise((res) => setTimeout(res, 0)); gc();
    const now = v8.getHeapStatistics().used_heap_size;
    still = used - now < o.settleBytes ? still + 1 : 0; used = now;
  }
  assert.ok(still >= o.settleStill, `the heap was still shrinking after ${o.settleMax} collections: no reading`);
  return used;
}

/** Heap growth left after a forced GC when fn runs iters times, in total and per heap space. */
async function retainedBytes(fn, iters, o = NO_ALLOC) {
  const before = await settledHeap(o), spaces0 = heapSpaces();
  for (let i = 0; i < iters; i++) fn(i);
  const retained = await settledHeap(o) - before, spaces = heapSpaces();
  return { retained, bySpace: Object.fromEntries(Object.keys(spaces).map((k) => [k, spaces[k] - (spaces0[k] ?? 0)]).filter(([, v]) => v !== 0)) };
}

/** Bytes allocated per call by fn(i), net of an empty loop, and bytes retained after a forced GC. */
export async function measureAlloc(fn, opts = NO_ALLOC) {
  const o = { ...NO_ALLOC, ...opts };
  for (let i = 0; i < o.warmup; i++) fn(i);
  const empty = (i) => i;
  for (let i = 0; i < o.warmup; i++) empty(i);
  // retained: a plain run with no profiler session open (the profiler's own result tree, held while a session is open,
  // read as hundreds of KB "retained" on CI once)
  // One pass runs first and is not judged; the growth of the next confirmPasses passes, added up, is. V8 compiling fn
  // usually falls in the first pass. Over two passes a leak also outgrows what may be let go part-way: about 300 KB freed
  // in one pass can hide a 530 KB leak under the limit (likely the CI flakes of 2026-12-23). Something of
  // maxRetainedBytes or more kept once, but later than the first pass, does fail.
  await retainedBytes(fn, o.iters, o);
  const { retained, bySpace } = await retainedBytes(fn, o.iters * o.confirmPasses, o);
  const session = new Session(); session.connect();
  try {
    await session.post('HeapProfiler.enable');
    const bytes = await sampledBytes(session, fn, o.iters), base = await sampledBytes(session, empty, o.iters);
    return { perCall: Math.max(0, bytes - base) / o.iters, retained, bySpace };
  } finally { session.disconnect(); }
}

/** Assert fn(i) allocates (next to) nothing per call and retains nothing. floatWrites: float uniform writes per call. */
export async function assertNoAlloc(fn, label = 'update', { floatWrites = 0 } = {}, opts = NO_ALLOC) {
  const o = { ...NO_ALLOC, ...opts };
  const { perCall, retained, bySpace } = await measureAlloc(fn, o), limit = o.maxBytesPerCall + floatWrites * o.boxedFloat;
  assert.ok(perCall < limit, `${label}: allocates ${perCall.toFixed(2)} bytes per call (limit ${limit})`);
  // the growth per heap space is only in the message (diagnosis of the CI flakes, 2026-12-21); pass/fail is unchanged
  // On a retained-heap failure with NO_ALLOC_SNAPSHOT_DIR set (CI sets it), also write a heap snapshot there so the run
  // keeps what was held (CI uploads it). Diagnosis only: the limit and the pass/fail are the same with or without it.
  let snap = '';
  if (!(retained < o.maxRetainedBytes) && process.env.NO_ALLOC_SNAPSHOT_DIR) {
    try { // a snapshot that can't be written (full disk) must not replace the real failure message below
      mkdirSync(process.env.NO_ALLOC_SNAPSHOT_DIR, { recursive: true });
      snap = `; heap snapshot: ${v8.writeHeapSnapshot(join(process.env.NO_ALLOC_SNAPSHOT_DIR, `${label.replace(/[^a-z0-9_]/gi, '_')}-${Date.now()}.heapsnapshot`))}`;
    } catch (e) { snap = `; heap snapshot failed: ${e.message}`; }
  }
  assert.ok(retained < o.maxRetainedBytes, `${label}: retained heap grew ${retained} bytes after GC (by space: ${JSON.stringify(bySpace)})${snap}`);
}
