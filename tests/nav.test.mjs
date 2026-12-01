import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeAgent, goTo, setGait, step, clipFor, NAV } from '../src/nav.js';

const run = (agents, seconds, bounds) => { const out = []; for (let t = 0; t < seconds; t += 1 / 30) out.push(...step(agents, 1 / 30, bounds)); return out; };

test('tap to go: an agent walks to the spot and stops there', () => {
  const a = makeAgent({ x: 0, z: 0 }); goTo(a, 3, 4);
  const arrived = run([a], 8);
  assert.ok(arrived.includes(a)); assert.ok(Math.hypot(a.x - 3, a.z - 4) <= NAV.arrive + 0.05); assert.equal(clipFor(a), 'idle');
});

test('running is faster than walking, and stop halts in place', () => {
  const w = makeAgent({ x: 0 }), r = makeAgent({ x: 50 }); goTo(w, 0, 100, 'walk'); goTo(r, 50, 100, 'run');
  run([w, r], 3); assert.ok(r.z > w.z * 2, `run ${r.z} vs walk ${w.z}`); assert.equal(clipFor(r), 'run');
  setGait(r, 'stop'); const z = r.z; run([r], 1); assert.equal(r.z, z); assert.equal(r.dest, null); assert.equal(clipFor(r), 'idle');
});

test('two walkers head-on pass each other without overlapping', () => {
  const a = makeAgent({ x: 0, z: 0 }), b = makeAgent({ x: 0.05, z: 8, heading: Math.PI });
  goTo(a, 0, 8); goTo(b, 0, 0);
  let minD = Infinity; for (let t = 0; t < 12; t += 1 / 30) { step([a, b], 1 / 30); minD = Math.min(minD, Math.hypot(a.x - b.x, a.z - b.z)); }
  assert.ok(minD >= NAV.avoid.radius * 0.9, `closest approach ${minD.toFixed(2)} m`);
  assert.ok(a.z > 7 && b.z < 1, 'both got where they were going');
});

test('a walker steps around someone standing still', () => {
  const stand = makeAgent({ x: 0, z: 4, fixed: true }), a = makeAgent({ x: 0, z: 0 }); goTo(a, 0, 8);
  let minD = Infinity; for (let t = 0; t < 10; t += 1 / 30) { step([stand, a], 1 / 30); minD = Math.min(minD, Math.hypot(a.x - stand.x, a.z - stand.z)); }
  assert.ok(minD >= NAV.avoid.radius * 0.9, `closest approach ${minD.toFixed(2)} m`); assert.ok(a.z > 7.5);
  assert.deepEqual([stand.x, stand.z], [0, 4], 'the one standing never moves');
});

test('cruising walkers keep going, and bounds hold everyone in', () => {
  const a = makeAgent({ x: 0, z: 0, cruise: true, heading: Math.PI / 2 });
  run([a], 5, { minX: -2, maxX: 2, minZ: -10, maxZ: 10 });
  assert.equal(a.x, 2); assert.ok(a.moving);
});

test('pace makes one walker slower than another', () => {
  const a = makeAgent({ x: 0 }), b = makeAgent({ x: 20, pace: 0.6 }); goTo(a, 0, 100); goTo(b, 20, 100);
  run([a, b], 3); assert.ok(b.z < a.z * 0.7);
});
