// 1924 vehicle meshes and horses in the street kit (E1 #12, 2026-12-21), moved from world_builder: each mesh fits its
// kind's footprint in kits/1924/vehicles.js with wheels to spin and steer; the horse loads with the engine's own glTF
// parser (no request code), gets a trot, picks its gait from speed with hysteresis, and carries harness or a saddle
// with a rider's seat on its back; everything it made is freed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { parseGltf } from '../src/gltf.js';
import { vehicles } from '../kits/1924/vehicles.js';
import { makeVehicleMesh, disposeVehicleMesh, seatPose, GAIT, HORSE, gaitFor, gaitRate, prepareHorse, makeHorse, disposeHorseModel, street1924Kit } from '../kits/street_1924/index.js';

const T = { THREE, mergeGeometries, SkeletonUtils, mergeVertices };
const boxOf = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

test('each vehicle mesh sits on the ground inside its kind\'s footprint, with wheels to spin and steer', () => {
  const want = { car: [4, 2], truck: [4, 2], cart: [2, 0] };
  for (const kind of ['car', 'truck', 'cart']) {
    const m = makeVehicleMesh(T, kind, { color: 0x223344 }), b = boxOf(m), K = vehicles[kind];
    assert.ok(Math.abs(b.min.y) < 0.02, `${kind} on the ground (${b.min.y})`);
    assert.ok(b.max.z - b.min.z <= K.length + 0.01, `${kind} length ${(b.max.z - b.min.z).toFixed(2)} <= ${K.length}`);
    assert.ok(b.max.x - b.min.x <= K.width + 0.1, `${kind} width ${(b.max.x - b.min.x).toFixed(2)} ~ ${K.width}`); // a car's running boards stand 5 cm out
    assert.deepEqual([m.userData.wheels.length, m.userData.front.length], want[kind], kind);
    let meshes = 0; m.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes <= 30, `${kind}: ${meshes} meshes (merged per material)`);
    disposeVehicleMesh(m);
  }
  assert.throws(() => makeVehicleMesh(T, 'rover'), /no vehicle mesh/);
});

test('the driver\'s seat pose puts the hands ahead of the seat and the head looking ahead', () => {
  const v = { type: 'cart', x: 3, z: 4, heading: 0 };
  const p = seatPose(v, 0, vehicles.cart.seatsAt);
  assert.ok(p.grip && p.grip.l.z > p.z && p.grip.r.z > p.z);
  assert.ok(p.lookAt.z > p.z + 5);
  assert.equal(seatPose(v, 1, vehicles.cart.seatsAt).grip, null);
});

test('gaits: idle, walk, trot by speed, with hysteresis at the trot edge; rates held in range', () => {
  assert.equal(gaitFor(0), 'idle'); assert.equal(gaitFor(1), 'walk'); assert.equal(gaitFor(3), 'trot');
  assert.equal(gaitFor(GAIT.trot - 0.1, 'trot'), 'trot', 'stays trotting just under the edge');
  assert.equal(gaitFor(GAIT.trot - 0.1, 'walk'), 'walk');
  assert.equal(gaitFor(GAIT.stop + 0.05, 'idle'), 'idle', 'needs a little more to start walking');
  assert.equal(gaitRate('walk', 1), 1); assert.equal(gaitRate('walk', 10), GAIT.clips.walk.max); assert.equal(gaitRate('idle', 3), 1);
});

const dir = new URL('../kits/street_1924/assets/animals/horse/', import.meta.url);
const read = async (p) => { const b = readFileSync(new URL(p, dir)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('the horse loads with the engine\'s parser, stands 2.2 m to the ears on the ground, and trots', async () => {
  const model = prepareHorse(T, await parseGltf(await read('horse.gltf'), { read }));
  assert.ok(model.gltf.animations.some((a) => a.name === 'trot'), 'a trot made from the walk');
  const h = makeHorse(T, model, { color: 'chestnut' }), b = boxOf(h.root);
  assert.ok(Math.abs(b.min.y) < 0.02 && Math.abs(b.max.y - HORSE.height) < 0.02, `height ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}`);
  assert.equal(h.tack, 'harness');
  for (let i = 0; i < 60; i++) h.update(1 / 30, 2.6);
  assert.equal(h.gait, 'trot'); assert.ok(h.weights().trot > 0.95);
  for (let i = 0; i < 60; i++) h.update(1 / 30, 0);
  assert.equal(h.gait, 'idle');
  h.dispose(); disposeHorseModel(model);
});

test('a saddled horse has a rider\'s seat on its back, over the middle of the horse', async () => {
  const model = prepareHorse(T, await parseGltf(await read('horse.gltf'), { read }));
  const h = makeHorse(T, model, { color: 'grey', tack: 'saddle' }), b = boxOf(h.root), p = new THREE.Vector3();
  assert.ok(h.seat); h.seat.getWorldPosition(p);
  assert.ok(p.y > 1.4 && p.y < 1.8, `seat height ${p.y.toFixed(2)} m`);
  assert.ok(p.z > b.min.z + 0.6 && p.z < b.max.z - 0.9, `seat ${p.z.toFixed(2)} along ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)}`);
  assert.ok(Math.abs(p.x) < 0.02);
  assert.equal(makeHorse(T, model, { tack: 'none' }).seat, null);
  h.dispose(); disposeHorseModel(model);
});

test('the kit object carries the vehicles and horses', () => {
  assert.equal(street1924Kit.vehicleMeshes.make, makeVehicleMesh);
  assert.equal(street1924Kit.horses.make, makeHorse);
});
