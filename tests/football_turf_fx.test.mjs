// Football turf effects (kits/football/turf_fx.js): capped ring buffers, the throw goes the way asked, marks stay put,
// quality 0 is off, and the shaders read the fields the buffers hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTurfFx, TURF_FX, TURF_QUAD, TURF_SHADERS } from '../kits/football/turf_fx.js';
import { createTurfFx as fromKit } from '../kits/football/index.js';

test('the kit exports it, and each shader declares exactly the fields and numbers it is given', () => {
  assert.equal(fromKit, createTurfFx); const fx = createTurfFx();
  for (const k of ['bits', 'marks']) {
    const v = TURF_SHADERS[k].vertex, all = v + TURF_SHADERS[k].fragment, names = (re, s) => [...new Set([...s.matchAll(re)].map((m) => m[1]))].sort();
    assert.deepEqual(names(/attribute vec4 (\w+)/g, v), [...fx[k].fields].sort()); assert.equal(fx[k].stride, fx[k].fields.length * 4);
    assert.deepEqual(names(/uniform \w+ (\w+)/g, all), Object.keys(fx.uniforms[k]).sort());
  }
  assert.equal(TURF_QUAD.position.length, 12); assert.equal(TURF_QUAD.index.length, 6);
});

test('hidden with nothing to show, and once everything has died', () => {
  const fx = createTurfFx(); assert.ok(!fx.bits.visible && !fx.marks.visible);
  fx.cut(1, 2); assert.ok(fx.bits.visible && fx.marks.visible);
  fx.update(TURF_FX.bit.life[1] + 0.01); assert.ok(!fx.bits.visible && fx.marks.visible, 'the bits go, the scuff stays');
  fx.update(TURF_FX.scuff.life); assert.ok(!fx.marks.visible);
});

test('a cut throws turf the way it is told, up, and leaves one scuff there', () => {
  const fx = createTurfFx(); fx.update(3); fx.cut(5, 7, { dx: 1, dz: 0, power: 1 });
  const b = fx.bits.array, n = fx.bits.count; let vx = 0, vz = 0;
  for (let i = 0; i < n; i++) { const q = i * 16; vx += b[q + 4]; vz += b[q + 6]; assert.ok(b[q + 5] > 0 && b[q + 3] === 3); assert.ok(Math.hypot(b[q] - 5, b[q + 2] - 7) < 0.3); }
  assert.ok(vx / n > 1 && Math.abs(vz / n) < vx / n, `${vx / n}, ${vz / n}`);
  const m = fx.marks.array; assert.equal(fx.marks.count, 1); assert.deepEqual([m[0], m[1]], [5, 7]); assert.ok(Math.abs(m[6] - Math.PI / 2) < 1e-6);
});

test('full buffers write over the oldest and never grow, and the range covers every float that changed', () => {
  const fx = createTurfFx({ cap: { bits: 30, marks: 3 } });
  for (let i = 0; i < 40; i++) { fx.update(0.1); fx.cut(i, 0); fx.land(i, 0, { dent: 1 }); fx.stride(i, 0); }
  assert.equal(fx.bits.count, 30); assert.equal(fx.marks.count, 3); assert.equal(fx.bits.array.length, 30 * 16);
  const m = fx.marks.array; assert.deepEqual([m[0], m[12], m[24]].sort((a, b) => a - b), [38, 39, 39], '80 marks into 3 slots: the last three are left');
  for (const p of [fx.bits, fx.marks]) {
    p.sent(); const was = Float32Array.from(p.array); fx.cut(50, 0); fx.cut(51, 0); const u = p.range; assert.ok(u.start >= 0 && u.start + u.count <= p.array.length);
    for (let i = 0; i < was.length; i++) if (p.array[i] !== was[i]) assert.ok(i >= u.start && i < u.start + u.count, `float ${i} changed and was not sent`);
  }
});

test('a quiet frame has nothing to upload', () => {
  const fx = createTurfFx(); fx.cut(0, 0); fx.marks.sent(); const v = fx.marks.version; fx.update(0.016);
  assert.equal(fx.marks.version, v); assert.equal(fx.marks.range.count, 0); fx.cut(1, 0); assert.deepEqual({ ...fx.marks.range }, { start: 12, count: 12 }); assert.ok(fx.marks.version > v);
});

test('quality scales what is thrown; 0 adds nothing and hides what flies', () => {
  const full = createTurfFx(), half = createTurfFx(); half.setQuality(0.5); full.cut(0, 0); half.cut(0, 0);
  assert.ok(half.bits.count < 0.7 * full.bits.count);
  full.setQuality(0); assert.ok(!full.bits.visible); const n = full.bits.count, m = full.marks.count;
  full.cut(0, 0); full.land(0, 0, { dent: 1 }); assert.equal(full.bits.count, n); assert.equal(full.marks.count, m);
});

test('power 0 or no number at all is nothing, a dent only when asked, and a shift carries old and new together', () => {
  const fx = createTurfFx(); fx.cut(0, 0, { power: 0 }); fx.land(0, 0, { power: 0, dent: 1 }); fx.cut(0, 0, { power: NaN }); fx.land(0, 0, { power: NaN, dent: NaN });
  fx.cut(NaN, 0); fx.stride(0, 0, { dx: NaN }); fx.land(0, Infinity, { dent: 1 });
  assert.equal(fx.bits.count + fx.marks.count, 0);
  fx.land(2, 2, { power: 1 }); assert.equal(fx.marks.count, 0); fx.land(2, 2, { power: 1, dent: 0.5 }); assert.equal(fx.marks.count, 1);
  fx.shift(0, -10); fx.cut(4, 4); const m = fx.marks.array;
  assert.equal(m[1] + fx.offset.z, -8, 'the old mark moved'); assert.equal(m[13] + fx.offset.z, 4, 'the new one is where it was asked');
  fx.clear(); assert.ok(!fx.bits.visible && !fx.marks.visible && fx.offset.z === 0 && fx.marks.count === 0);
});

test('a landing with no direction goes out evenly', () => {
  const fx = createTurfFx(); let vx = 0, vz = 0; for (let k = 0; k < 12; k++) fx.land(0, 0);
  const b = fx.bits.array, n = fx.bits.count; for (let i = 0; i < n; i++) { vx += b[i * 16 + 4]; vz += b[i * 16 + 6]; }
  assert.ok(Math.hypot(vx, vz) / n < 0.35, `${vx / n}, ${vz / n}`);
});

test('every surface works, in finite numbers, and the same seed gives the same picture', () => {
  for (const s of Object.keys(TURF_FX.surfaces)) {
    const run = () => { const fx = createTurfFx({ surface: s, seed: 9 }); fx.cut(1, 1); fx.stride(2, 2); fx.land(3, 3, { dent: 1 }); return [...fx.bits.array, ...fx.marks.array]; };
    const a = run(); assert.ok(a.every(Number.isFinite)); assert.deepEqual(a, run());
  }
  assert.throws(() => createTurfFx({ surface: 'lava' }), /unknown surface lava/);
});

test('colours go in linear, and size draws the same bits bigger for a far camera', () => {
  const fx = createTurfFx({ colors: { mark: '#808080' } }); fx.cut(0, 0); assert.ok(Math.abs(fx.marks.array[8] - 0.2159) < 1e-3);
  const one = createTurfFx(), two = createTurfFx({ size: 2 }); one.cut(0, 0); two.cut(0, 0);
  assert.equal(one.bits.count, two.bits.count); assert.ok(Math.abs(two.bits.array[8] - 2 * one.bits.array[8]) < 1e-6 && two.bits.array[4] === one.bits.array[4]);
});
