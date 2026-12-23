// Battle effects, the marks left behind (src/beast_fx.js): scars, the wisp behind a stone, arrows standing in the ground
// and fire. tests/beast_fx.test.mjs has the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_FX, beastStuckPose, createBeastFx } from '../src/beast_fx.js';
import { assertNoAlloc, NO_ALLOC } from './no_alloc.mjs';

const get = (fx, name) => fx.group.children.find((m) => m.name === name);
const data = (fx, name) => get(fx, name).geometry.attributes[name === 'puffs' || name === 'scars' ? 'aPos' : 'aAt'].data;

test('scars stay about half a minute, in a ring of 40, drawn with the puff material', () => {
  const fx = createBeastFx();
  for (let i = 0; i < 45; i++) fx.scar(i, 0, 0, { size: 1 });
  assert.equal(get(fx, 'scars').geometry.instanceCount, 40); assert.equal(BEAST_FX.cap.scars, 40);
  assert.equal(get(fx, 'scars').material, get(fx, 'puffs').material); assert.ok(get(fx, 'scars').material.polygonOffset);
  fx.update(BEAST_FX.scar.life - 1); assert.ok(get(fx, 'scars').visible); fx.update(2); assert.ok(!get(fx, 'scars').visible);
  fx.dispose();
});

test('a trail joins the points of one stone and no other', () => {
  const fx = createBeastFx(), born = () => get(fx, 'puffs').geometry.instanceCount, p = data(fx, 'puffs').array;
  fx.trail(0, 5, 0); fx.trail(30, 5, 0); assert.equal(born(), 0, 'a first point alone draws nothing');
  fx.update(0.05); fx.trail(31, 5.2, 0); fx.trail(1, 5.5, 0); assert.equal(born(), 2);
  assert.deepEqual([p[0], p[4], p[16], p[20]], [30, 1, 0, 1]);
  fx.update(1); fx.trail(1.5, 5, 0); assert.equal(born(), 2, 'too long ago to carry on');
  fx.dispose();
});

test('stuck arrows: each drawn its own way about where it went in, head under the ground', () => {
  const fx = createBeastFx(), A = BEAST_FX.arrow, seen = new Set();
  for (let i = 0; i < 100; i++) fx.shots.stuck(i % 10, 0, Math.floor(i / 10), 1, -1, 0, 0);
  const a = data(fx, 'stuck').array;
  for (let i = 0; i < 100; i++) {
    const q = i * 8, P = beastStuckPose(a.subarray(q, q + 3), a.subarray(q + 4, q + 7)), half = A.length / 2;
    assert.ok(Math.hypot(P.entry[0] - i % 10, P.entry[1], P.entry[2] - Math.floor(i / 10)) < 1e-5, 'it turns about where it went in');
    assert.ok(Math.abs(Math.hypot(...P.dir) - 1) < 1e-6 && P.dir[1] <= -0.4, 'points down');
    assert.ok(P.depth >= A.bury && P.depth <= A.bury + A.sink);
    const tip = P.at[1] + P.dir[1] * half;
    assert.ok(tip - A.head[1] * P.dir[1] < -A.head[0] * Math.hypot(P.dir[0], P.dir[2]) + 1e-6, `the whole head is under: ${tip}`);
    assert.ok(P.at[1] - P.dir[1] * half > 0.2, 'and the fletching stands out');
    assert.deepEqual(P, beastStuckPose(a.subarray(q, q + 3), a.subarray(q + 4, q + 7)));
    seen.add(`${P.dir[0].toFixed(2)} ${P.dir[2].toFixed(2)} ${P.roll.toFixed(1)} ${P.depth.toFixed(2)}`);
  }
  assert.ok(seen.size > 95, `${seen.size} different`);
  fx.dispose();
});

test('chips and stones cast through one shadow program', () => {
  const fx = createBeastFx(), a = get(fx, 'chips').customDepthMaterial, b = get(fx, 'stones').customDepthMaterial, built = [];
  for (const m of [a, b]) { const s = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' }; m.onBeforeCompile(s); built.push(s); }
  assert.equal(built[0].vertexShader, built[1].vertexShader); assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  assert.deepEqual([built[0].uniforms.uStone.value, built[1].uniforms.uStone.value], [0, 1]);
  fx.dispose();
});

test('fire and scars make no garbage but boxed numbers', async () => {
  const fx = createBeastFx(), puff = { size: 1 };
  const calls = [() => fx.fire(1, 0, 2, puff), () => fx.scar(1, 0, 2, puff)];
  await assertNoAlloc((i) => { fx.update(0.016); calls[i % 2](); }, 'beast_fx marks', { floatWrites: 2 }, { ...NO_ALLOC, warmup: 14000, iters: 40000 });
});
