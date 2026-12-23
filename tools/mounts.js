// Something to sit on, for the motion gallery: the 1924 horse and vehicles, placed so that their seat is where an act of
// src/acts_ride.js expects it. -> { object, lift (m: how far off the ground that puts the rider's root), update(dt, speed), dispose() }
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS, makeVehicleMesh, disposeVehicleMesh, seatLocal } from '../kits/street_1924/vehicles3d.js';
import { HORSE, prepareHorse, makeHorse } from '../kits/street_1924/horse.js';
import { vehicles } from '../kits/1924/vehicles.js';
import { gltfUrl } from '../src/asset_urls.js';
import { RIDE } from '../src/acts_ride.js';

const T = { THREE, SkeletonUtils, mergeGeometries, mergeVertices }; let model = null; const horseModel = async () => (model ??= prepareHorse(T, await gltfUrl(HORSE.url)));
export async function loadMount(kind, side) {
  const g = new THREE.Group(); let horse = null, car = null, at;
  if (kind === 'saddle' || kind === 'cart') { const m = await horseModel(); horse = makeHorse(T, m, { color: 'bay', tack: kind === 'cart' ? 'harness' : 'saddle' }); if (kind === 'cart') horse.root.position.z = CARS.cart.horseAt - m.centre; }
  if (kind === 'saddle') { g.add(horse.root); horse.update(0, 0); g.updateMatrixWorld(true); at = horse.seat.getWorldPosition(new THREE.Vector3()); at.y -= RIDE.hips; }
  else { car = makeVehicleMesh(T, kind); if (horse) car.add(horse.root); g.add(car); const s = vehicles[kind].seatsAt, i = side ? Math.max(0, s.findIndex((q, k) => k && q.side === side)) : 0, p = seatLocal({ type: kind }, i, s); at = new THREE.Vector3(p.x, p.y - RIDE.seat, p.z); if (kind === 'truck') at.z = Math.max(...car.userData.wheels.map((w) => w.getWorldPosition(new THREE.Vector3()).z)) - 1.53; } // the truck's seat as it is drawn: the kit's seatsAt puts it on the bonnet
  g.position.set(-at.x, -at.y, -at.z); const v = new THREE.Vector3(), from = at.clone();
  // reins from his hands to the bit
  const lines = horse && !side ? [0, 1].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: 0x2a1c12 })); l.frustumCulled = false; g.add(l); return l; }) : [], bit = new THREE.Vector3();
  return { object: g, lift: at.y, hold(hands) { if (!lines.length) return; g.updateWorldMatrix(true, true); g.worldToLocal(horse.bit.getWorldPosition(bit)); lines.forEach((l, i) => { const p = l.geometry.attributes.position; g.worldToLocal(v.copy(hands[i])); p.setXYZ(0, v.x, v.y, v.z); p.setXYZ(1, bit.x + (i ? -0.05 : 0.05), bit.y, bit.z); p.needsUpdate = true; }); }, update(dt, speed = 0) { horse?.update(dt, speed); for (const w of car?.userData.wheels ?? []) w.rotation.x += (speed * dt) / (car.userData.r || 0.4); },
    /** How far the saddle has moved from where it stood, with the horse's back. */
    seat(out) { if (kind !== 'saddle') return out.set(0, 0, 0); g.updateWorldMatrix(true, true); return g.worldToLocal(horse.seat.getWorldPosition(v)), out.set(v.x - from.x, v.y - RIDE.hips - from.y, v.z - from.z); }, dispose() { for (const l of lines) { l.geometry.dispose(); l.material.dispose(); } horse?.dispose(); if (car) disposeVehicleMesh(car); } };
}
