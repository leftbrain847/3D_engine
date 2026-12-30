// The office kit: the room's shapes, the light worked out ahead of time, the lens for each screen, and what the hour gives the room.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OFFICE, officeShapes, lightRoom, lightAt, officeLens, applyLens, eyeAt, officeLight, roomMatrix, tvShapes, lightTvBit } from '../kits/office/index.js';
import { tvInverse } from '../kits/office/tv.js';
import { halfSphere, lightRoomBit } from '../kits/office/bake.js';
import { daylightAt } from '../kits/skyline/index.js';

const S = officeShapes(), few = { ...OFFICE, light: { ...OFFICE.light, rays: 48 } }, M = roomMatrix(), at = (name) => { const b = new THREE.Box3().setFromBufferAttribute(S.parts[name].attributes.position); return b.applyMatrix4(M); };

test('the room is cheap, closed at the floor and ceiling, and the desk stands in it', () => {
  const tris = Object.values(S.parts).reduce((n, g) => n + g.index.count / 3, 0); assert.ok(tris < 45000, `${tris} triangles`); assert.ok(Object.keys(S.parts).length <= 18);
  for (const [k, g] of Object.entries(S.parts)) for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v), k);
  const top = new THREE.Box3().setFromBufferAttribute(S.parts.walnut.attributes.position); assert.ok(Math.abs(top.max.y - OFFICE.desk.height) < 1e-6); assert.ok(top.min.x > 0 && top.min.z > 0, 'the desk is inside the glass'); assert.ok(at('column').max.z < -4);
});
test('a bevelled box is closed: every edge is shared by two faces, and it faces out', async () => {
  const { slab } = await import('../kits/office/geometry.js'), g = slab(1, 2, 0.5, 0, 0, 0, { bevel: 0.02, cuts: [3, 2, 1] }), p = g.attributes.position, key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e5)).join(), edges = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map((k) => g.index.getX(i + k)); for (let k = 0; k < 3; k++) { const e = [key(t[k]), key(t[(k + 1) % 3])].sort().join('|'); edges.set(e, (edges.get(e) ?? 0) + 1); } a.fromBufferAttribute(p, t[0]); b.fromBufferAttribute(p, t[1]).sub(a); c.fromBufferAttribute(p, t[2]).sub(a); assert.ok(b.cross(c).dot(a) > 0, 'faces out'); }
  for (const n of edges.values()) assert.equal(n, 2);
});
test('light: bright by the glass, dim at the back, dark under the desk', () => {
  const dirs = halfSphere(256), up = [0, 1, 0], look = (x, z) => lightAt([x, 0, z], up, S, dirs, OFFICE), near = look(0.6, 4), back = look(8, 8); assert.ok(near[0] > back[0] * 3, `${near[0]} by the glass, ${back[0]} at the back`);
  const d = new THREE.Vector3(0, 0, 0).applyMatrix4(S.desk.matrix), beside = new THREE.Vector3(-2, 0, 0).applyMatrix4(S.desk.matrix); assert.ok(look(d.x, d.z)[2] < look(beside.x, beside.z)[2] * 0.4, 'the desk keeps the lamps off the floor under it');
  assert.ok(lightAt([4, OFFICE.height, 4], [0, -1, 0], S, dirs, OFFICE)[1] > lightAt([4, 0, 4], up, S, dirs, OFFICE)[1], 'the city lights the ceiling, not the floor');
});
test('the light can be worked out in slices, and every point gets some', () => {
  const it = lightRoomBit(S, few, 500); let slices = 0, r = it.next(); while (!r.done) { slices++; r = it.next(); } assert.ok(slices > 10); assert.equal(typeof lightRoom, 'function');
  for (const [k, g] of Object.entries(S.parts)) { const a = g.attributes.aLight; assert.equal(a.count, g.attributes.position.count, k); for (const v of a.array) assert.ok(v >= 0 && Number.isFinite(v), k); }
});
test('the lens keeps posts upright and the corner in the middle on any screen', () => {
  for (const [w, h] of [[430, 932], [932, 430], [820, 1180], [1000, 1000]]) { const L = officeLens(w, h), cam = applyLens(new THREE.PerspectiveCamera(), L, w, h); cam.position.set(...OFFICE.eye); cam.updateMatrixWorld(true); assert.ok(Math.abs((L.right - L.left) / (L.up + L.down) - w / h) < 1e-6);
    const foot = new THREE.Vector3(0, 0, OFFICE.corner).project(cam), head = new THREE.Vector3(0, OFFICE.height, OFFICE.corner).project(cam); assert.ok(Math.abs(foot.x) < 1e-6 && Math.abs(head.x) < 1e-6); assert.ok(foot.y > -1 && head.y < 1, `${w}x${h} shows the whole corner`); const far = new THREE.Vector3(0, OFFICE.eye[1], -50).project(cam); assert.ok(Math.abs((1 - far.y) / 2 - L.up / (L.up + L.down)) < 1e-6, 'horizon where asked'); }
  const L = officeLens(430, 932), cam = applyLens(new THREE.PerspectiveCamera(), L, 430, 932); cam.position.set(...OFFICE.eye); cam.updateMatrixWorld(true); assert.ok((1 - new THREE.Vector3(0, 0, OFFICE.corner).project(cam).y) / 2 < 0.46, 'upright, the scene is over the menu');
});
test('the eye only drifts', () => { for (let t = 0; t < 200; t += 0.5) { const e = eyeAt(t, [1, -1]); assert.ok(Math.hypot(e[0] - OFFICE.eye[0], e[1] - OFFICE.eye[1], e[2] - OFFICE.eye[2]) < 0.35); } });
test('the hour lights the room: sun in the afternoon only, lamps after dark', () => {
  assert.equal(officeLight(daylightAt(8)).sun, 0); assert.ok(officeLight(daylightAt(15)).sun > 3); assert.equal(officeLight(daylightAt('night')).sun, 0); assert.ok(officeLight(daylightAt('night')).lamp[0] > officeLight(daylightAt('day')).lamp[0] * 2); assert.ok(officeLight(daylightAt('day')).sky[2] > officeLight(daylightAt('night')).sky[2] * 5);
});
test('the television hangs clear of the glass, the column and the ceiling, wholly in view, and faces the eye', () => {
  const T = tvShapes(), box = (g) => new THREE.Box3().setFromBufferAttribute(g.attributes.position), b = box(T.parts.body), col = box(S.parts.column); assert.ok(b.min.x > 0.03 && b.min.z > 0.03, 'in front of the glass'); assert.ok(b.max.y < OFFICE.height && b.min.y > OFFICE.desk.height + 0.8); assert.ok(!b.intersectsBox(col), 'clear of the column');
  assert.ok(Math.abs(box(T.parts.pole).max.y - OFFICE.height) < 0.01, 'the pole reaches the ceiling'); assert.ok(Math.abs(T.w / T.h - 16 / 9) < 1e-6);
  for (const [w, h] of [[430, 932], [932, 430], [820, 1180]]) { const cam = applyLens(new THREE.PerspectiveCamera(), officeLens(w, h), w, h); cam.position.set(...OFFICE.eye); cam.updateMatrixWorld(true); const p = T.parts.body.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).project(cam); assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1, `${w}x${h}`); } }
  const eye = new THREE.Vector3(...OFFICE.eye).applyMatrix4(tvInverse(T)); assert.ok(eye.z > 1, 'the eye is in front of the picture');
});
test('the screen lights what it faces, and nothing behind it', () => {
  const s = officeShapes(), T = tvShapes(); for (const g of Object.values(s.parts)) g.setAttribute('aTv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); let r, it = lightTvBit(T, s, few); do r = it.next(); while (!r.done);
  const inv = tvInverse(T), v = new THREE.Vector3(); let most = 0; for (const [k, g] of Object.entries(s.parts)) { const p = g.attributes.position, a = g.attributes.aTv.array; for (let i = 0; i < p.count; i++) { assert.ok(a[i] >= 0 && a[i] < 1, k); most = Math.max(most, a[i]); if (a[i] > 0) assert.ok(v.fromBufferAttribute(p, i).applyMatrix4(M).applyMatrix4(inv).z > -0.05, `${k} is lit from behind the screen`); } }
  assert.ok(most > 0.02); for (const g of [...Object.values(T.parts), T.screen]) assert.equal(g.attributes.aLight.count, g.attributes.position.count);
});
