// Battle effects (src/beast_fx.js): paths that land, ring buffers that wrap and upload only what changed, few draws, and
// spawning and updating with no garbage. How they look: tools/beast_fx_lab.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_FX, createBeastFx, lob, lobAt } from '../src/beast_fx.js';
import { assertNoAlloc, NO_ALLOC } from './no_alloc.mjs';

const get = (fx, name) => fx.group.children.find((m) => m.name === name);
const data = (fx, name) => get(fx, name).geometry.attributes[name === 'puffs' || name === 'chips' ? 'aPos' : 'aAt'].data;

test('a lobbed path lands within 1 cm, by speed (low and high) or by angle, up and down', () => {
  const from = { x: 3, y: 6, z: -2 }, out = [0, 0, 0]; let n = 0;
  for (const to of [{ x: 40, y: 0, z: 10 }, { x: -20, y: 9, z: -2 }, { x: 3, y: 0, z: 30 }, { x: 4, y: 14, z: -2 }, { x: 3, y: 0, z: -2 }, { x: 3, y: 12, z: -2 }]) {
    for (const how of [{ speed: 30 }, { speed: 30, high: true }, { angle: 0.8 }, { angle: 1.3 }]) {
      const s = lob(from, to, how); if (!s) continue; n++;
      lobAt(s, s.t, out); assert.ok(Math.hypot(out[0] - to.x, out[1] - to.y, out[2] - to.z) < 0.01, `${JSON.stringify(to)} ${JSON.stringify(how)}: ${out}`); assert.ok(s.t >= 0);
      if (how.speed) assert.ok(Math.abs(Math.hypot(s.vx, s.vy, s.vz) - 30) < 1e-6);
    }
  }
  assert.ok(n >= 18, `${n} paths`);
  assert.ok(lob(from, { x: 40, y: 0, z: 10 }, { speed: 30, high: true }).t > lob(from, { x: 40, y: 0, z: 10 }, { speed: 30 }).t);
});

test('out of reach is null', () => {
  const o = { x: 0, y: 0, z: 0 };
  assert.equal(lob(o, { x: 100, y: 0, z: 0 }, { speed: 10 }), null); assert.equal(lob(o, { x: 0, y: 50, z: 0 }, { speed: 10 }), null);
  assert.equal(lob(o, { x: 10, y: 30, z: 0 }, { angle: 0.5 }), null); assert.equal(lob(o, { x: 10, y: 0, z: 0 }, {}), null);
});

test('particle rings wrap, and only what was written is uploaded', () => {
  const fx = createBeastFx({ cap: { puffs: 20, chips: 30, stuck: 4 } }), puffs = data(fx, 'puffs'), chips = data(fx, 'chips');
  fx.update(1); fx.dust(1, 0, 2, { amount: 0.5 }); // 3 puffs
  assert.equal(get(fx, 'puffs').geometry.instanceCount, 3); assert.deepEqual({ ...puffs.updateRanges[0] }, { start: 0, count: 3 * 16 });
  puffs.clearUpdateRanges(); const v = puffs.version; fx.update(0.1); assert.equal(puffs.version, v, 'nothing born, nothing sent');
  fx.dust(1, 0, 2, { amount: 0.5 }); assert.deepEqual({ ...puffs.updateRanges[0] }, { start: 3 * 16, count: 3 * 16 });
  for (let i = 0; i < 10; i++) { fx.update(0.1); fx.dust(1, 0, 2); }
  assert.equal(get(fx, 'puffs').geometry.instanceCount, 20); assert.equal(puffs.array.length, 20 * 16); assert.ok(puffs.updateRanges[0].start + puffs.updateRanges[0].count <= puffs.array.length);
  for (let i = 0; i < 5; i++) { fx.update(0.1); fx.impact(0, 1, 0, { kind: 'wood' }); }
  assert.equal(get(fx, 'chips').geometry.instanceCount, 30);
  assert.ok([...Array(30).keys()].every((i) => chips.array[i * 16 + 3] > chips.array[3] - 1 && chips.array[i * 16 + 7] > 0), 'old slots were written over');
  for (let i = 0; i < 6; i++) fx.shots.stuck(i, 0, 0, 0, -1, 0, i % 2);
  const stuck = data(fx, 'stuck'); assert.equal(get(fx, 'stuck').geometry.instanceCount, 4); for (const [slot, x] of [[0, 4], [1, 5], [2, 2]]) assert.ok(Math.abs(stuck.array[slot * 8] + stuck.array[slot * 8 + 4] * BEAST_FX.arrow.length / 2 - x) <= BEAST_FX.arrow.bury[1], 'the fifth and sixth went into the first two slots');
  fx.dispose();
});

test('stuck arrows: each goes in its own way, head under the ground, and the same place gives the same arrow', () => {
  const fx = createBeastFx(), A = BEAST_FX.arrow, seen = new Set();
  for (let i = 0; i < 60; i++) fx.shots.stuck(i % 10, 0, Math.floor(i / 10), 1, -1, 0, 0);
  const a = data(fx, 'stuck').array;
  for (let i = 0; i < 60; i++) {
    const [x, y, z, , dx, dy, dz, roll] = a.subarray(i * 8, i * 8 + 8), half = A.length / 2, tipY = y + dy * half;
    assert.ok(Math.abs(Math.hypot(dx, dy, dz) - 1) < 1e-5 && dy < -0.4, 'points down');
    assert.ok(tipY - A.head[1] * dy < -A.head[0] * Math.hypot(dx, dz) + 1e-6, `the whole head is under: ${tipY}`);
    assert.ok(Math.hypot(x + dx * half - i % 10, z + dz * half - Math.floor(i / 10)) <= A.bury[1], 'near where it was asked');
    assert.ok(y - dy * half > 0.2, 'and the fletching stands out');
    seen.add(`${dx.toFixed(2)} ${dz.toFixed(2)} ${roll.toFixed(1)} ${tipY.toFixed(2)}`);
  }
  assert.ok(seen.size > 50, `${seen.size} different`);
  const other = createBeastFx(); other.shots.stuck(0, 0, 0, 1, -1, 0, 0); assert.deepEqual([...data(other, 'stuck').array.subarray(0, 8)], [...a.subarray(0, 8)]);
  fx.dispose(); other.dispose();
});

test('a trail joins the points of one stone and no other', () => {
  const fx = createBeastFx(), born = () => get(fx, 'puffs').geometry.instanceCount, p = data(fx, 'puffs').array;
  fx.trail(0, 5, 0); fx.trail(30, 5, 0); assert.equal(born(), 0, 'a first point alone draws nothing');
  fx.update(0.05); fx.trail(31, 5.2, 0); fx.trail(1, 5.5, 0); assert.equal(born(), 2);
  assert.deepEqual([p[0], p[4], p[16], p[20]], [30, 1, 0, 1]);
  fx.update(1); fx.trail(1.5, 5, 0); assert.equal(born(), 2, 'too long ago to carry on');
  fx.dispose();
});

test('scars stay about half a minute, in a ring of 40', () => {
  const fx = createBeastFx();
  for (let i = 0; i < 45; i++) fx.scar(i, 0, 0, { size: 1 });
  assert.equal(get(fx, 'scars').geometry.instanceCount, BEAST_FX.cap.scars); assert.equal(BEAST_FX.cap.scars, 40); assert.ok(get(fx, 'scars').material.polygonOffset);
  fx.update(BEAST_FX.scar.life - 1); assert.ok(get(fx, 'scars').visible); fx.update(2); assert.ok(!get(fx, 'scars').visible);
  fx.dispose();
});

test('puffs, chips and drops are born where and when asked, and draws end when they die', () => {
  const fx = createBeastFx(); fx.update(2); fx.impact(5, 3, 7, { kind: 'stone', groundY: 1 });
  const c = data(fx, 'chips').array; assert.ok(Math.abs(c[0] - 5) < 0.5 && c[3] === 2 && c[11] === 1);
  assert.ok(get(fx, 'chips').visible && get(fx, 'puffs').visible); fx.update(10); assert.ok(!get(fx, 'chips').visible && !get(fx, 'puffs').visible);
  fx.splash(0, 0, 0); fx.smoke(0, 0, 0); fx.fire(0, 0, 0); fx.trail(0, 2, 0); fx.dust(0, 0, 0, { burst: true }); assert.ok(data(fx, 'puffs').array.every(Number.isFinite));
  fx.dispose();
});

test('shots: redrawn each frame, capped', () => {
  const fx = createBeastFx({ cap: { arrows: 3, stones: 1 } });
  fx.shots.begin(); for (let i = 0; i < 5; i++) fx.shots.arrow(i, 2, 0, 1, 0, 0, 1); fx.shots.stone(0, 3, 0, 0, 0.5, 1); fx.shots.stone(0, 3, 0, 0); fx.shots.end();
  assert.equal(get(fx, 'arrows').geometry.instanceCount, 3); assert.equal(get(fx, 'stones').geometry.instanceCount, 1); assert.equal(data(fx, 'arrows').updateRanges[0].count, 3 * 8);
  fx.shots.begin(); fx.shots.end(); assert.ok(!get(fx, 'arrows').visible && !get(fx, 'stones').visible);
  fx.dispose();
});

test('at most 7 draws and 6 shader programs, shadows or not; chips and stones cast unless told not to; the arrow is about 40 triangles', () => {
  for (const shadows of [false, true]) {
    const fx = createBeastFx({ shadows }), meshes = fx.group.children; assert.ok(meshes.length <= 7, `${meshes.length} draws`); assert.equal(get(fx, 'chips').castShadow && get(fx, 'stones').castShadow, shadows);
    const programs = new Set(meshes.flatMap((m) => [`${m.material.customProgramCacheKey()} ${m.material.name} ${m.material.transparent}`, m.castShadow ? m.customDepthMaterial.customProgramCacheKey() : null]).filter(Boolean));
    assert.ok(programs.size <= 6, [...programs].join(', '));
    const tris = get(fx, 'arrows').geometry.attributes.position.count / 3; assert.ok(tris >= 25 && tris <= 45, `${tris}`);
    fx.dispose();
  }
  const fx = createBeastFx(); assert.ok(get(fx, 'chips').castShadow, 'by default'); fx.dispose();
});

// floatWrites: the time uniform, and numbers boxed on the way into a spawn that the compiler didn't inline. A long warm-up: nine
// kinds of call take turns, and each must be compiled before its own garbage (not the interpreter's) is what's counted.
test('spawning and updating make no garbage but boxed numbers', async () => {
  const fx = createBeastFx();
  const dust = { size: 1, amount: 1, color: '#c9b48c', dx: 0.2, dz: 0 }, hit = { kind: 'wood', power: 1, nx: 0, ny: 1, nz: 0, groundY: 0 }, puff = { size: 1 };
  const calls = [() => fx.dust(1, 0, 2, dust), () => fx.smoke(1, 0, 2), () => fx.impact(1, 1, 2, hit), () => fx.splash(1, 0, 2, puff), () => fx.trail(1, 3, 2, puff),
    () => { fx.shots.begin(); for (let k = 0; k < 20; k++) { fx.shots.arrow(k, 2, 0, 1, 0, 0, 1); } fx.shots.stone(0, 3, 0, 0, 0.5, 1); fx.shots.end(); }, () => fx.shots.stuck(1, 0, 2, 1, -1, 0, 1)];
  calls.push(() => fx.fire(1, 0, 2, puff), () => fx.scar(1, 0, 2, puff));
  await assertNoAlloc((i) => { fx.update(0.016); calls[i % calls.length](); }, 'beast_fx', { floatWrites: 2 }, { ...NO_ALLOC, warmup: 150000, iters: 40000 });
});
