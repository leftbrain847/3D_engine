// The no-allocation check itself: it must catch a leak in every pass and ignore a one-time cost (tests/no_alloc.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertNoAlloc, measureAlloc, NO_ALLOC } from './no_alloc.mjs';

test('a slow leak still fails the retained check', async () => {
  const held = []; // about 1 KB on the JS heap every 400 calls: under the per-call limit, but about 500 KB in every pass
  const leak = (i) => { if (i % 400 === 0) held.push(Array.from({ length: 128 }, (_, k) => k + 0.5)); };
  await assert.rejects(assertNoAlloc(leak, 'leak'), /retained heap grew|allocates/);
  const { retained } = await measureAlloc(leak);
  assert.ok(retained >= NO_ALLOC.maxRetainedBytes, `leak retained only ${retained}`);
});

test('something kept once, part-way through a pass, is not a leak', async () => {
  let calls = 0, kept = null;
  const once = () => { if (++calls === NO_ALLOC.warmup + 1000) kept = Array.from({ length: 60000 }, (_, k) => k + 0.5); };
  const { retained } = await measureAlloc(once);
  assert.ok(kept && retained < NO_ALLOC.maxRetainedBytes, `retained ${retained}`);
});
