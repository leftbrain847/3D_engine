// Football turf effects (kits/football/turf_fx.js): capped ring buffers, two draws that end, the throw goes the way asked,
// marks stay put, and quality 0 is off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTurfFx, TURF_FX } from '../kits/football/turf_fx.js';
import { footballKit, createTurfFx as fromKit } from '../kits/football/index.js';

const get = (fx, name) => fx.group.children.find((m) => m.name === name);
const data = (fx, name) => get(fx, name).geometry.attributes.aPos.data;
const count = (fx, name) => get(fx, name).geometry.instanceCount;

test('the kit exports it', () => { assert.equal(fromKit, createTurfFx); assert.equal(footballKit.name, 'football'); });

test('two draws at most, hidden with nothing to show and once everything has died', () => {
  const fx = createTurfFx(THREE); assert.equal(fx.group.children.length, 2);
  assert.ok(fx.group.children.every((m) => !m.visible));
  fx.cut(1, 2); assert.ok(fx.group.children.every((m) => m.visible));
  fx.update(TURF_FX.bit.life[1] + 0.01); assert.ok(!get(fx, 'turf_bits').visible && get(fx, 'turf_marks').visible, 'the bits go, the scuff stays');
  fx.update(TURF_FX.scuff.life); assert.ok(!get(fx, 'turf_marks').visible); fx.dispose();
});

test('a cut throws turf the way it is told, up, and leaves one scuff there', () => {
  const fx = createTurfFx(THREE); fx.update(3); fx.cut(5, 7, { dx: 1, dz: 0, power: 1 });
  const b = data(fx, 'turf_bits').array, n = count(fx, 'turf_bits'); let vx = 0, vz = 0;
  for (let i = 0; i < n; i++) { const q = i * 16; vx += b[q + 4]; vz += b[q + 6]; assert.ok(b[q + 5] > 0 && b[q + 3] === 3); assert.ok(Math.hypot(b[q] - 5, b[q + 2] - 7) < 0.3); }
  assert.ok(vx / n > 1 && Math.abs(vz / n) < vx / n, `${vx / n}, ${vz / n}`);
  const m = data(fx, 'turf_marks').array; assert.equal(count(fx, 'turf_marks'), 1); assert.deepEqual([m[0], m[1]], [5, 7]); assert.ok(Math.abs(m[6] - Math.PI / 2) < 1e-6);
});

test('full buffers write over the oldest and never grow', () => {
  const fx = createTurfFx(THREE, { cap: { bits: 30, marks: 3 } }), size = data(fx, 'turf_bits').array.length;
  for (let i = 0; i < 40; i++) { fx.update(0.1); fx.cut(i, 0); fx.land(i, 0, { dent: 1 }); fx.stride(i, 0); }
  assert.equal(count(fx, 'turf_bits'), 30); assert.equal(count(fx, 'turf_marks'), 3); assert.equal(data(fx, 'turf_bits').array.length, size);
  const r = data(fx, 'turf_bits').updateRanges[0]; assert.ok(r.start >= 0 && r.start + r.count <= size);
  // 80 marks into 3 slots: the last three asked for are the ones left, whatever slot each is in
  const m = data(fx, 'turf_marks').array; assert.deepEqual([m[0], m[12], m[24]].sort((a, b) => a - b), [38, 39, 39]);
  // a write that wraps sends every slot it touched
  const d = data(fx, 'turf_marks'); d.clearUpdateRanges(); const was = Float32Array.from(d.array); fx.cut(50, 0); fx.cut(51, 0); const u = d.updateRanges[0];
  for (let i = 0; i < d.array.length; i++) if (d.array[i] !== was[i]) assert.ok(i >= u.start && i < u.start + u.count, `float ${i} changed and was not sent`);
});

test('only what was written is uploaded, and a quiet frame uploads nothing', () => {
  const fx = createTurfFx(THREE), d = data(fx, 'turf_marks'); fx.cut(0, 0); d.clearUpdateRanges(); const v = d.version;
  fx.update(0.016); assert.equal(d.version, v); fx.cut(1, 0); assert.deepEqual({ ...d.updateRanges[0] }, { start: 12, count: 12 });
});

test('quality scales what is thrown; 0 adds nothing and hides what flies', () => {
  const full = createTurfFx(THREE), half = createTurfFx(THREE); half.setQuality(0.5); full.cut(0, 0); half.cut(0, 0);
  assert.ok(count(half, 'turf_bits') < 0.7 * count(full, 'turf_bits'));
  full.setQuality(0); assert.ok(!get(full, 'turf_bits').visible); const n = count(full, 'turf_bits'), m = count(full, 'turf_marks');
  full.cut(0, 0); full.land(0, 0, { dent: 1 }); assert.equal(count(full, 'turf_bits'), n); assert.equal(count(full, 'turf_marks'), m);
});

test('power 0 is nothing, a dent only when asked, and a shift carries old and new together', () => {
  const fx = createTurfFx(THREE); fx.cut(0, 0, { power: 0 }); fx.land(0, 0, { power: 0, dent: 1 }); assert.equal(count(fx, 'turf_bits'), 0);
  fx.land(2, 2, { power: 1 }); assert.equal(count(fx, 'turf_marks'), 0); fx.land(2, 2, { power: 1, dent: 0.5 }); assert.equal(count(fx, 'turf_marks'), 1);
  fx.shift(0, -10); fx.cut(4, 4); const m = data(fx, 'turf_marks').array;
  assert.equal(m[1] + fx.group.position.z, -8, 'the old mark moved'); assert.equal(m[12 + 1] + fx.group.position.z, 4, 'the new one is where it was asked');
  fx.clear(); assert.ok(fx.group.children.every((c) => !c.visible) && fx.group.position.z === 0);
});

test('a bad power is nothing at all, and a landing with no direction goes out evenly', () => {
  const fx = createTurfFx(THREE); fx.cut(0, 0, { power: NaN }); fx.land(0, 0, { power: NaN, dent: NaN }); assert.equal(count(fx, 'turf_bits') + count(fx, 'turf_marks'), 0);
  let vx = 0, vz = 0, n = 0; for (let k = 0; k < 12; k++) fx.land(0, 0);
  const b = data(fx, 'turf_bits').array; for (let i = 0; i < count(fx, 'turf_bits'); i++) { vx += b[i * 16 + 4]; vz += b[i * 16 + 6]; n++; }
  assert.ok(Math.hypot(vx, vz) / n < 0.35, `${vx / n}, ${vz / n}`);
});

test('dispose frees both buffers and materials and leaves the scene', () => {
  const fx = createTurfFx(THREE), scene = new THREE.Scene(); scene.add(fx.group); let freed = 0;
  for (const m of fx.group.children) { m.geometry.addEventListener('dispose', () => freed++); m.material.addEventListener('dispose', () => freed++); }
  fx.dispose(); assert.equal(freed, 4); assert.equal(scene.children.length, 0);
});

test('every surface works, in finite numbers, and the same seed gives the same picture', () => {
  for (const s of Object.keys(TURF_FX.surfaces)) {
    const run = () => { const fx = createTurfFx(THREE, { surface: s, seed: 9 }); fx.cut(1, 1); fx.stride(2, 2); fx.land(3, 3, { dent: 1 }); return [...data(fx, 'turf_bits').array, ...data(fx, 'turf_marks').array]; };
    const a = run(); assert.ok(a.every(Number.isFinite)); assert.deepEqual(a, run());
  }
  assert.throws(() => createTurfFx(THREE, { surface: 'lava' }), /unknown surface lava/);
});

test('size draws the same bits bigger, for a far camera', () => {
  const one = createTurfFx(THREE), two = createTurfFx(THREE, { size: 2 }); one.cut(0, 0); two.cut(0, 0);
  const a = data(one, 'turf_bits').array, b = data(two, 'turf_bits').array; assert.equal(count(one, 'turf_bits'), count(two, 'turf_bits'));
  assert.ok(Math.abs(b[8] - 2 * a[8]) < 1e-6 && b[4] === a[4]);
});
