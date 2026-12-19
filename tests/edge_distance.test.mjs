// edgeDistance (src/gear.js) ends on shells with a zero-length edge: a 77 in / 320 lb guard's pants have one, and
// with float32 distances the search never finished (the tab grew to ~4.5 GB and crashed). Each case runs in a
// worker so a regression fails here on a timer instead of hanging the whole run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';

const LIMIT_MS = 60000; // the guard's gear takes ~1 s; a hang never answers
function run(workerData) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./edge_distance_worker.mjs', import.meta.url), { workerData });
    const t = setTimeout(() => { w.terminate(); reject(new Error(`no answer in ${LIMIT_MS} ms: ${JSON.stringify(workerData)}`)); }, LIMIT_MS);
    w.once('message', (m) => { clearTimeout(t); w.terminate(); resolve(m); });
    w.once('error', (e) => { clearTimeout(t); reject(e); });
  });
}

test('edgeDistance: a zero-length edge ends, both ends of it the same distance', async () => {
  const { dist } = await run({ case: 'zero_edge' });
  assert.equal(dist[0], 0);
  assert.ok(Math.abs(dist[1] - 0.1) < 1e-6, String(dist[1]));
  assert.equal(dist[1], dist[2]);
});

test('a 77 in / 320 lb guard gets his gear, every point finite', async () => {
  const r = await run({ case: 'gear', body: { heightIn: 77, weightLb: 320, position: 'G' } });
  assert.ok(r.levels.length > 0 && r.count > 0, JSON.stringify(r));
  assert.ok(r.finite);
});
