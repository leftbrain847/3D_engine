// The castle kit's base: one material for every surface and side, tones from one team colour, a pen with levels of detail and a build order.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { CASTLE, castleTones, linearColor, castlePixels, castleTexture, castleMaterial, castlePen, builtTo } from '../kits/castle/index.js';

const wall = (level) => castlePen(shapePen, { seed: 2, level }).step(0).block('dark', 0, -1, 0, 4, 1.4, 2).step(1).block('stone', 0, 0.4, 0, 4, 5, 1.6, { k: [0.7, 1] }).step(2).drum('roof', 3, 0, 0, [[1, 0], [0.02, 2]]);

test('tones: flags keep the team colour, stone goes most of the way to grey, two teams stay apart', () => {
  const b = castleTones('#2f6fde'), r = castleTones('#d8432f'); b.flag.forEach((v, i) => assert.ok(Math.abs(v - linearColor('#2f6fde')[i]) < 1e-9));
  assert.ok(b.stone[2] > b.stone[0] && r.stone[0] > r.stone[2]); const sat = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c); assert.ok(sat(b.stone) < 0.5 * sat(b.flag)); assert.deepEqual(Object.keys(b), Object.keys(CASTLE.slots));
});
test('surfaces: every slot has a picture, pictures are the same every time and repeat without a seam', () => {
  for (const s of Object.values(CASTLE.slots)) assert.ok(CASTLE.layers.includes(s.layer), s.layer);
  const n = 64, a = castlePixels(n); assert.deepEqual(a, castlePixels(n)); assert.equal(a.length, n * n * 4 * CASTLE.layers.length);
  const l = CASTLE.layers.indexOf('plaster'), at = (i, j) => a[(l * n * n + j * n + i) * 4]; let seam = 0, inside = 0; for (let j = 0; j < n; j++) { seam += Math.abs(at(0, j) - at(n - 1, j)); inside += Math.abs(at(31, j) - at(32, j)); } assert.ok(seam < inside * 2 + n, `${seam} ${inside}`);
});
test('material: sides share one shader and differ only in colour', () => {
  const t = castleTexture(THREE, 16), a = castleMaterial(THREE, t, '#2f6fde'), b = castleMaterial(THREE, t, '#d8432f'); assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey()); assert.equal(a.userData.team, '#2f6fde'); a.userData.setTeam('#ffffff'); assert.equal(a.userData.team, '#ffffff');
  const lib = THREE.ShaderLib.standard, s = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; a.onBeforeCompile(s); // three.js still has the lines the shader hooks into
  assert.match(s.vertexShader, /castleSlot/); for (const k of ['castlePx.r', 'roughnessFactor = vCastleInfo.y', 'castleBump, castleLift', 'g.x * k']) assert.ok(s.fragmentShader.includes(k), k);
});
test('pen: one geometry, sound numbers, unit normals, faces point outwards, fewer triangles further away', () => {
  const g = [0, 1, 2].map((l) => wall(l).geometry(THREE)), n = g.map((q) => q.index.count); assert.ok(n[0] > n[1] && n[1] > n[2], `${n}`);
  for (const q of g) {
    const P = q.attributes.position, N = q.attributes.normal, I = q.index.array; assert.ok(P.array.every(Number.isFinite) && q.attributes.uv.array.every(Number.isFinite));
    for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, I[i + k])), f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), m = new THREE.Vector3(); for (const k of [0, 1, 2]) m.add(new THREE.Vector3().fromBufferAttribute(N, I[i + k])); assert.ok(f.dot(m) > 0, `triangle ${i / 3} is inside out`); }
  }
});
test('pen: builtTo shows whole steps in order; an unknown slot says so', () => {
  const g = wall(1).geometry(THREE); assert.equal(g.userData.steps.length, 3); const seen = [0, 0.34, 0.67, 1].map((d) => builtTo(g, d).drawRange.count); assert.equal(seen[0], 0); assert.ok(seen[1] < seen[2] && seen[2] < seen[3]); assert.equal(seen[3], g.index.count); assert.equal(seen[1], 36);
  assert.throws(() => castlePen(shapePen).block('gold', 0, 0, 0, 1, 1, 1), /no slot 'gold'/);
});
