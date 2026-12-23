import test from 'node:test';
import assert from 'node:assert/strict';
import { levelSite, digRing, digLine, raiseMound, startEdit, snapshot, restore, createWear } from '../src/land_edit.js';
import { sampleGround } from '../tools/land_lab/ground.js';
import { assertNoAlloc } from './no_alloc.mjs';

const make = () => sampleGround({ size: 240, cell: 2 });
const height = ({ n, cell, size, h }, x, z) => {   // on land.js's triangles
  const u = (x + size / 2) / cell, v = (z + size / 2) / cell, i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), fx = u - i, fz = v - j, k = j * n + i;
  return fx + fz <= 1 ? h[k] + (h[k + 1] - h[k]) * fx + (h[k + n] - h[k]) * fz : h[k + n + 1] + (h[k + n] - h[k + n + 1]) * (1 - fx) + (h[k + 1] - h[k + n + 1]) * (1 - fz);
};
/** Bounds of the points that differ, in metres. */
const changed = ({ n, cell, size }, a, b) => {
  const r = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) {
    const x = (k % n) * cell - size / 2, z = Math.floor(k / n) * cell - size / 2;
    r.x0 = Math.min(r.x0, x); r.z0 = Math.min(r.z0, z); r.x1 = Math.max(r.x1, x); r.z1 = Math.max(r.z1, z);
  }
  return r;
};
const exact = (grid, before, rect, now = grid.h) => { const { x0, z0, x1, z1 } = rect; assert.deepEqual({ x0, z0, x1, z1 }, changed(grid, before, now)); };

const SITE = { x: 55, z: 50, r: 14 };
const RING = { x: 55, z: 50, r0: 18, r1: 28, floor: -2, slope: 2, gaps: [{ angle: Math.PI / 2, width: 6 }] };
const LINE = { points: [[-90, 60], [-60, 75], [-40, 70]], w: 8, floor: -3 };
const MOUND = { points: [[-60, 40], [-30, 55], [-28, 80]], h: 3, w: 10 };
const SQUARE = { points: [[30, 25], [80, 25], [80, 75], [30, 75]], w: 9, floor: -2 };

test('levelSite: flat over the whole site, cut equals fill, eases out, rect is tight', () => {
  const g = make(), before = g.h.slice(), rect = levelSite(g, SITE);
  exact(g, before, rect);
  for (let a = 0; a < 6.3; a += 0.2) for (let d = 0; d <= SITE.r; d += 1.3) assert.ok(Math.abs(height(g, SITE.x + d * Math.cos(a), SITE.z + d * Math.sin(a)) - rect.y) < 1e-5);
  let net = 0, moved = 0;
  for (let k = 0; k < before.length; k++) { net += g.h[k] - before[k]; moved += Math.abs(g.h[k] - before[k]); }
  assert.ok(moved > 10 && Math.abs(net) < moved * 0.02, `net ${net} of ${moved}`);
  // no new steps: the steepest change between neighbours stays gentle
  let worst = 0;
  for (let k = 0; k + 1 < before.length; k++) if ((k + 1) % g.n) worst = Math.max(worst, Math.abs((g.h[k + 1] - before[k + 1]) - (g.h[k] - before[k])));
  assert.ok(worst < g.cell * 0.9, `step ${worst}`);
  const set = make(); assert.equal(levelSite(set, { ...SITE, y: 4 }).y, 4); assert.equal(height(set, SITE.x, SITE.z), 4);
  const poly = make(); const p = levelSite(poly, { points: SQUARE.points, y: 2 });
  for (let x = 30; x <= 80; x += 5) for (let z = 25; z <= 75; z += 5) assert.equal(height(poly, x, z), 2);
  assert.ok(p.x0 < 30 && p.x1 > 80);
});

test('digRing: floor depth, walls, causeway walkable, nothing outside the ring', () => {
  const g = make(); levelSite(g, { x: 55, z: 50, r: 36, y: 3 });
  const before = g.h.slice(), rect = digRing(g, RING), mid = (RING.r0 + RING.r1) / 2;
  exact(g, before, rect);
  assert.ok(rect.x0 >= RING.x - RING.r1 && rect.x1 <= RING.x + RING.r1 && rect.z1 <= RING.z + RING.r1);
  for (const a of [0, Math.PI, -Math.PI / 2]) assert.equal(height(g, RING.x + mid * Math.cos(a), RING.z + mid * Math.sin(a)), -2);
  for (let d = RING.r0 - 5; d <= RING.r1 + 5; d += 0.5) for (let s = -3; s <= 3; s += 0.5) assert.ok(Math.abs(height(g, RING.x + s, RING.z + d) - 3) < 1e-5, `causeway at ${s}, ${d}`);
  assert.equal(height(g, RING.x, RING.z), 3);
  const steep = (slope) => { const t = make(); levelSite(t, { x: 55, z: 50, r: 36, y: 3 }); digRing(t, { ...RING, slope }); return 3 - height(t, RING.x + RING.r0 + 2, RING.z); };
  assert.ok(steep(3) > steep(1) + 1);
  const q = make(), was = q.h.slice(), qr = digRing(q, { ...SQUARE, gaps: [{ angle: 0, width: 6 }] });
  exact(q, was, qr);
  assert.equal(height(q, 30, 50), -2); assert.equal(height(q, 55, 25), -2);
  assert.equal(height(q, 80, 50), height({ ...q, h: was }, 80, 50));
});

test('digLine and raiseMound: bed depth, crest height, tight rects', () => {
  const g = make(); let before = g.h.slice();
  exact(g, before, digLine(g, LINE));
  assert.equal(height(g, -60, 76), -3);
  before = g.h.slice(); const rect = raiseMound(g, MOUND);
  exact(g, before, rect);
  assert.ok(Math.abs(height(g, -30, 56) - height({ ...g, h: before }, -30, 56) - 3) < 0.3);
  assert.ok(rect.x0 >= -65 && rect.x1 <= -23 && rect.z0 >= 35 && rect.z1 <= 85);
  before = g.h.slice(); exact(g, before, raiseMound(g, { x: 0, z: -80, r: 8, h: 4 }));
  assert.ok(Math.abs(height(g, 0, -80) - height({ ...g, h: before }, 0, -80) - 4) < 1e-4);
});

test('startEdit ends exactly at the instant edit, travels in patches, and its rects cover every change', () => {
  for (const [type, opts, fn] of [['level', SITE, levelSite], ['ring', RING, digRing], ['line', LINE, digLine], ['mound', MOUND, raiseMound], ['ring', SQUARE, digRing]]) {
    const now = make(), later = make(), start = later.h.slice();
    fn(now, opts);
    const job = startEdit(later, { type, ...opts }, 20);
    assert.deepEqual(later.h, start, 'nothing changes before the first step');
    let steps = 0, small = 0, rects = 0;
    while (!job.done && steps++ < 2000) {
      const was = later.h.slice(), r = job.step(1 / 30);
      if (!r) { assert.deepEqual(later.h, was); continue; }
      exact(later, was, r); rects++;
      const full = changed(later, start, now.h);
      if ((r.x1 - r.x0) * (r.z1 - r.z0) < 0.5 * (full.x1 - full.x0) * (full.z1 - full.z0)) small++;
    }
    assert.deepEqual(later.h, now.h, type);
    assert.ok(rects > 20 && rects <= 81, `${type}: ${rects} changes`);
    assert.ok(small > rects * 0.6, `${type}: ${small} of ${rects} are local`);
    assert.equal(job.step(1), null);
  }
  assert.throws(() => startEdit(make(), { type: 'tunnel' }, 1), /unknown/);
});

test('snapshot and restore put the ground back exactly', () => {
  const g = make(), before = g.h.slice(), all = snapshot(g);
  const rect = digRing(g, RING), part = snapshot(g, rect), dug = g.h.slice();
  exact(g, dug, restore(g, all));
  assert.deepEqual(g.h, before);
  assert.equal(restore(g, all), null);
  restore(g, part); assert.deepEqual(g.h, dug);
});

test('wear rises where people walk, spreads, caps, recovers, and keeps what was painted', () => {
  const g = make(), path = new Float32Array(g.n * g.n), idx = (x, z) => Math.round((z + 120) / 2) * g.n + Math.round((x + 120) / 2);
  path[idx(40, 40)] = 0.5;
  const w = createWear(g, { path, fade: 0.01, max: 0.8 }), xz = new Float32Array([0, 0]), start = path.slice();
  w.walk(xz, 1, 0.5);
  w.walk(xz, 1, 0.5); w.walk(xz, 1, 0.5); w.walk(xz, 1, 0.5);
  const rect = w.step(1);
  assert.ok(path[idx(0, 0)] > 0.05 && path[idx(0, 0)] < 0.2);
  assert.ok(path[idx(2, 0)] === 0 || path[idx(2, 0)] < path[idx(0, 0)]);
  assert.ok(w.wear[idx(2, 0)] > 0, 'spread to the neighbour');
  exact(g, start, rect, path);
  assert.equal(w.step(1), null, 'nothing new to show');
  for (let i = 0; i < 100; i++) w.walk(xz, 1, 0.5);
  assert.ok(Math.abs(path[idx(0, 0)] - 0.8) < 1e-6);
  let last = null;
  for (let i = 0; i < 400; i++) { const was = path.slice(), r = w.step(0.5); if (r) { last = r; const c = changed(g, was, path); if (c.x0 <= c.x1) assert.ok(c.x0 >= r.x0 && c.x1 <= r.x1 && c.z0 >= r.z0 && c.z1 <= r.z1); } }
  assert.ok(last && path[idx(0, 0)] === 0, `faded to ${path[idx(0, 0)]}`);
  assert.equal(path[idx(40, 40)], 0.5);
});

test('stamp lays a path at once', () => {
  const g = make(), path = new Float32Array(g.n * g.n), w = createWear(g, { path }), before = path.slice();
  const rect = w.stamp({ points: [[-20, 10], [20, 10]], w: 4, amount: 0.7 });
  exact(g, before, rect, path);
  assert.ok(Math.abs(path[((10 + 120) / 2) * g.n + 60] - 0.7) < 1e-6);
  assert.ok(rect.z0 >= 6 && rect.z1 <= 14 && rect.x0 >= -24 && rect.x1 <= 24);
  assert.equal(w.stamp({ points: [[-20, 10], [20, 10]], w: 4, amount: 0.7 }), null);
});

test('walk and step allocate nothing', async () => {
  const g = make(), path = new Float32Array(g.n * g.n), w = createWear(g, { path }), xz = new Float32Array(16);
  for (let i = 0; i < 8; i++) { xz[i * 2] = i * 5 - 20; xz[i * 2 + 1] = i * 3; }
  await assertNoAlloc((i) => { xz[0] = (i % 100) - 50; w.walk(xz, 8, 0.5); w.step(1 / 60); }, 'wear');
});

test('speed: a moat of radius 42 m, and 400 walkers', () => {
  const g = sampleGround(), moat = { type: 'ring', x: 0, z: 0, r0: 37, r1: 47, gaps: [{ angle: 1.57, width: 6 }] }, all = snapshot(g);
  const best = (fn, reset) => { let b = Infinity; for (let i = 0; i < 40; i++) { reset?.(); const t = performance.now(); fn(); b = Math.min(b, performance.now() - t); } return b; };
  const dig = best(() => digRing(g, moat), () => restore(g, all));
  const path = new Float32Array(g.n * g.n), w = createWear(g, { path }), xz = new Float32Array(800);
  for (let i = 0; i < 800; i++) xz[i] = ((i * 37) % 397) - 198;
  const walk = best(() => w.walk(xz, 400, 0.5));
  console.log(`moat ${dig.toFixed(2)} ms, walk ${walk.toFixed(3)} ms`);
  assert.ok(dig < 12 && walk < 1.2, 'within four times the budget, for slow runners');
});
