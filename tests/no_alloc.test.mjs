// The no-allocation check itself: leaks fail its retained part, a one-time cost doesn't (tests/no_alloc.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertNoAlloc, measureAlloc, NO_ALLOC } from './no_alloc.mjs';

const doubles = (n) => Array.from({ length: n }, (_, k) => k + 0.5); // 8 bytes each, on the JS heap
// The per-call part is switched off for the leaks, so only the retained part can fail them.
const retainedOnly = { ...NO_ALLOC, maxBytesPerCall: Infinity };

test('a steady leak fails the retained check', async () => {
  const held = [];
  await assert.rejects(assertNoAlloc((i) => { if (i % 400 === 0) held.push(doubles(128)); }, 'leak', {}, retainedOnly), /retained heap grew/);
});

test('a leak that comes in bursts, less than one a pass, fails too', async () => {
  const held = []; let calls = 0;
  const burst = () => { if (++calls % 300000 === NO_ALLOC.warmup + 1000) held.push(doubles(60000)); };
  await assert.rejects(assertNoAlloc(burst, 'burst', {}, retainedOnly), /retained heap grew/);
});

test('something kept once, part-way through a pass, is not a leak', async () => {
  let calls = 0, kept = null;
  const { retained } = await measureAlloc(() => { if (++calls === NO_ALLOC.warmup + 1000) kept = doubles(60000); });
  assert.ok(kept && retained < NO_ALLOC.maxRetainedBytes, `retained ${retained}`);
});

test('garbage still on its way out when a run starts does not hide a leak', async () => {
  let old = doubles(400000); setTimeout(() => { old = null; }, 0); // about 3 MB, let go one turn from now
  const held = [];
  await assert.rejects(assertNoAlloc((i) => { if (i % 400 === 0) held.push(doubles(128)); }, 'leak', {}, retainedOnly), /retained heap grew/);
  assert.equal(old, null);
});

test('something let go part-way through a pass does not hide a leak', async () => {
  const held = []; let calls = 0, old = doubles(50000); // about 400 KB, more than the leak hides behind in one pass
  const leak = (i) => { if (++calls === NO_ALLOC.warmup + 1000) old = null; if (i % 400 === 0) held.push(doubles(128)); };
  await assert.rejects(assertNoAlloc(leak, 'leak', {}, retainedOnly), /retained heap grew/);
  assert.equal(old, null);
});
