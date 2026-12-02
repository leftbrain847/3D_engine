// The spatial-hash step() must match the old all-pairs step() exactly: same neighbours, same order, same floats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeAgent, goTo, step, NAV } from '../src/nav.js';
import { stepBrute } from './ref/nav_v0_1.js';

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A random crowd: walkers with destinations, cruisers, people standing, a few busy, two levels. */
function crowd(seed, n, span) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = makeAgent({ x: (r() - 0.5) * span, z: (r() - 0.5) * span, heading: r() * 6.28, level: r() < 0.15 ? 1 : 0, fixed: r() < 0.1, cruise: r() < 0.2, pace: 0.6 + r() * 0.8, id: i });
    if (!a.cruise && !a.fixed) goTo(a, (r() - 0.5) * span, (r() - 0.5) * span, r() < 0.3 ? 'run' : 'walk');
    if (r() < 0.04) a.seated = 'car';
    out.push(a);
  }
  return out;
}
const clone = (list) => list.map((a) => ({ ...a, dest: a.dest && { ...a.dest } }));
const snap = (list) => list.map((a) => [a.x, a.z, a.y, a.heading, a.speed, a.moving, a.dest && a.dest.x]);

for (const [seed, n, span] of [[1, 60, 12], [2, 200, 20], [3, 300, 60], [4, 40, 3], [5, 120, 400]]) {
  test(`grid step matches all-pairs bit for bit: seed ${seed}, ${n} agents in ${span} m`, () => {
    const a = crowd(seed, n, span), b = clone(a);
    const bounds = [{ level: 0, minX: -span / 2, maxX: span / 2, minZ: -span / 2, maxZ: span / 2 }, { level: 1, minX: -4, maxX: 4, minZ: -4, maxZ: 4, y: 5 }];
    for (let s = 0; s < 240; s++) {
      const ra = step(a, 1 / 30, bounds), rb = stepBrute(b, 1 / 30, bounds);
      assert.deepEqual(ra.map((x) => x.id), rb.map((x) => x.id), `arrivals differ at step ${s}`);
    }
    assert.deepEqual(snap(a), snap(b));
  });
}

test('grid step matches all-pairs with a big radius, unbounded, and a stray NaN position', () => {
  const cfg = { ...NAV, avoid: { ...NAV.avoid, radius: 3 } };
  const a = crowd(9, 80, 30), b = clone(a);
  a[5].x = NaN; b[5].x = NaN;
  for (let s = 0; s < 60; s++) { step(a, 1 / 30, null, cfg); stepBrute(b, 1 / 30, null, cfg); }
  assert.deepEqual(snap(a), snap(b));
});

test('grid step matches all-pairs when the radius is 0 (nobody avoids anybody)', () => {
  const cfg = { ...NAV, avoid: { ...NAV.avoid, radius: 0 } };
  const a = crowd(11, 50, 5), b = clone(a);
  for (let s = 0; s < 30; s++) { step(a, 1 / 30, null, cfg); stepBrute(b, 1 / 30, null, cfg); }
  assert.deepEqual(snap(a), snap(b));
});

test('someone shoved past their first neighbour set still gets resolved against the next one', () => {
  // a is shoved two cells west by b1 and b2, into b3, which was never near where a started
  const make = () => [makeAgent({ x: 0, id: 'a' }), makeAgent({ x: 0.001, fixed: true }), makeAgent({ x: -0.618, fixed: true }), makeAgent({ x: -1.84, fixed: true })];
  const a = make(), b = make();
  step(a, 1 / 30); stepBrute(b, 1 / 30);
  assert.deepEqual(snap(a), snap(b));
  assert.ok(Math.abs(a[0].x - a[3].x) >= NAV.avoid.radius - 1e-9, `a ended ${Math.abs(a[0].x - a[3].x)} m from b3`);
});
