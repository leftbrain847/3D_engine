// Rooms you walk into: the four occupied-town rooms have their stations and a hiding place you can reach, a room lands with its door on the
// building's, the building fades and comes back, dressing hangs on its own wall, and box UVs are in metres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useKit, clearContent, buildInterior } from '../src/index.js';
import { kit1924 } from '../kits/1924/index.js';
import { placeRoomAt, roomToWorld, worldToRoom, createRoofLift, ROOF_LIFT } from '../src/roof_lift.js';
import { dressRoom, stretches, wallThings, wallFrame, PICTURE_KINDS } from '../src/room_dressing.js';
import { boxUV, texturedRoom } from '../src/box_uv.js';

clearContent(); useKit(kit1924);
const SIZE = { telegraph: [8, 7], barracks: [9, 7], card_room: [8, 7], quarters: [8, 7] }, build = (k) => buildInterior(k, { w: SIZE[k][0], d: SIZE[k][1], h: 3.4 }, {}, 11);
const WANT = { telegraph: ['operator', 'window', 'sorter', 'waiting'], barracks: ['bunk_0', 'bunk_1', 'mess_a', 'corporal'], card_room: ['player_0', 'player_3', 'barman', 'onlooker'], quarters: ['commander', 'bed', 'map', 'visitor'] };

test('each room has its stations, somewhere to hide, and fits the phone budget', () => {
  for (const k of Object.keys(SIZE)) { const r = build(k), names = r.spots.map((s) => s.name); for (const n of WANT[k]) assert.ok(names.includes(n), `${k}: ${n} (has ${names})`); assert.ok(r.spots.some((s) => s.verb === 'hide'), `${k}: hide`); assert.ok(r.stats.draws <= 40 && r.stats.tris < 30000, k); }
});
test('the same seed, the same room', () => { for (const k of Object.keys(SIZE)) assert.deepEqual(build(k).furniture, build(k).furniture); });
test("a room's door meets the building's, whichever way it faces, and points come back", () => {
  for (const heading of [0, Math.PI / 2, Math.PI, -1]) { const door = { x: 10, z: -4, heading }, at = placeRoomAt({ door, size: { w: 8, d: 6 }, inset: 0 }), w = roomToWorld(at, { x: 0, z: 3 }); assert.ok(Math.hypot(w.x - 10, w.z + 4) < 1e-9); const b = worldToRoom(at, roomToWorld(at, { x: 1, z: 2 })); assert.ok(Math.hypot(b.x - 1, b.z - 2) < 1e-9); }
});
test('the roof: up and gone when you walk in, back and solid when you leave', () => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), L = createRoofLift(); L.open('a', o); for (let i = 0; i < 40; i++) L.update(0.05); assert.equal(o.visible, false); assert.equal(L.openKey, 'a'); assert.equal(o.position.y, ROOF_LIFT.rise);
  L.close(); for (let i = 0; i < 40; i++) L.update(0.05); assert.ok(o.visible && o.material.opacity === 1 && !o.material.transparent && o.position.y === 0);
});
test('dressing: panels leave the doorway clear, pictures hang on their wall and go with it, curtains are at the windows', () => {
  const r = build('quarters'); assert.ok(r.windows.length >= 2 && r.windows.every((w) => w.top > w.sill)); const d = dressRoom(r, { panel: { h: 0.8, color: '#553311' }, rail: '#ccaa55', curtains: '#772222', rugs: [{ x: 0, z: 0, w: 3, d: 2 }], pictures: PICTURE_KINDS.map((kind, i) => ({ wall: 'back', u: i - 1.5, kind })), sconces: [{ wall: 'left', u: 0 }], chandeliers: [{ x: 0, z: 0 }] });
  const front = r.group.getObjectByName('dressing_front'), P = front.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 1.8) assert.ok(Math.abs(P.getX(i) - r.door.x) >= r.door.width / 2, 'nothing across the door');
  assert.equal(r.group.getObjectByName('dressing_back').parent.name, 'wall_back'); wallThings(r.group, (w) => w.name !== 'wall_back'); assert.equal(r.group.getObjectByName('dressing_back').visible, false); assert.equal(front.visible, true); d.dispose(); assert.equal(r.group.getObjectByName('dressing_back'), undefined);
});
test('stretches and frames', () => { assert.deepEqual(stretches(10, [[-1, 1]]), [[-5, -1], [1, 5]]); const f = wallFrame({ w: 8, d: 6 }, 'left'); assert.ok(f.at(0, 1, 0)[0] < -3.8 && f.len < 6); });
test('box UVs: one tile per N metres', () => {
  const g = boxUV(new THREE.BoxGeometry(4, 2, 6), 2), u = g.attributes.uv; let lo = Infinity, hi = -Infinity; for (let i = 0; i < u.count; i++) { lo = Math.min(lo, u.getX(i)); hi = Math.max(hi, u.getX(i)); } assert.equal(hi - lo, 3); const r = build('card_room'); texturedRoom(r.group, { floor: 2 }); assert.ok(r.group.getObjectByName('floor').geometry.attributes.uv);
});
test('an inner door hangs on its wall and the panelling stops at its frame', () => {
  const r = build('quarters'), d = dressRoom(r, { panel: { h: 0.8, color: '#ff0000', edge: '#ff0000' }, skirting: '#ff0000', doors: [{ wall: 'right', u: 0, color: '#0000ff', trim: '#0000ff', knob: '#0000ff' }] }), o = r.group.getObjectByName('dressing_right'), P = o.geometry.attributes.position, K = o.geometry.attributes.color; let blue = 0;
  for (let i = 0; i < P.count; i++) { if (K.getZ(i) > 0.05 && K.getX(i) < 0.05) blue++; if (K.getX(i) > 0.5) assert.ok(Math.abs(P.getZ(i)) >= 0.5, 'no panel across the door'); } assert.ok(blue > 100); d.dispose();
});
