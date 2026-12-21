// Asset lab item: the street kit's 1924 vehicles (vehicles3d.js) and horses (horse.js): a car, a truck, a horse cart
// with its harnessed horse walking, and a saddled officer's horse trotting, each over its kind's footprint (outlined).
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { makeVehicleMesh, disposeVehicleMesh, CARS, HORSE, prepareHorse, makeHorse, disposeHorseModel } from '../../kits/street_1924/index.js';
import { vehicles } from '../../kits/1924/vehicles.js';
import { gltfUrl } from '../../src/asset_urls.js';

export const LAB_STREET_VEHICLES = { gap: 1.2, floor: { w: 20, d: 10, color: 0x6a5a48 }, sun: { color: 0xfff1dd, intensity: 2.4, pos: [5, 9, 7] }, cartSpeed: 1.2, riderSpeed: 2.6 };

export async function build({ THREE, scene }) {
  const L = LAB_STREET_VEHICLES, own = [], T = { THREE, mergeGeometries, SkeletonUtils, mergeVertices };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.w, L.floor.d), new THREE.MeshStandardMaterial({ color: L.floor.color, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor); own.push(floor);
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity); sun.position.set(...L.sun.pos); scene.add(sun); own.push(sun);
  const model = prepareHorse(T, await gltfUrl(HORSE.url));
  const meshes = [], row = [['car', 0x1c2a3a], ['truck', 0x2b3a2a], ['cart', 0]], horses = [];
  const widths = row.map(([k]) => vehicles[k].width), total = widths.reduce((a, b) => a + b + L.gap, -L.gap) + 1.2 + L.gap;
  let x = -total / 2;
  for (const [k, color] of row) {
    const m = makeVehicleMesh(T, k, { color }), w = vehicles[k].width; m.position.set(x + w / 2, 0, 0); scene.add(m); meshes.push(m);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, vehicles[k].length)), new THREE.LineBasicMaterial({ color: 0xff5533 }));
    edge.rotation.x = -Math.PI / 2; edge.position.set(x + w / 2, 0.01, 0); scene.add(edge); own.push(edge);
    if (k === 'cart') { const h = makeHorse(T, model, { color: 'bay', tack: 'harness' }); h.root.position.z = CARS.cart.horseAt - model.centre; m.add(h.root); horses.push([h, L.cartSpeed]); }
    x += w + L.gap;
  }
  const rider = makeHorse(T, model, { color: 'grey', tack: 'saddle' }); rider.root.position.set(x + 0.6, 0, 0); scene.add(rider.root); horses.push([rider, L.riderSpeed]); own.push(rider.root);
  return {
    update(t, dt) { for (const [h, s] of horses) h.update(dt, s); },
    views: [
      { name: 'all', pos: [0, 7, 13], target: [0, 1, 0] },
      { name: 'cart and horse', pos: [x - 3, 2.6, 6], target: [x - 1.5, 1.2, 0.5], t: 1.2 },
      { name: 'officer horse', pos: [x + 3.5, 2.4, 3.5], target: [x + 0.6, 1.3, 0], t: 1.2 },
    ],
    dispose() {
      for (const [h] of horses) h.dispose(); disposeHorseModel(model); for (const m of meshes) disposeVehicleMesh(m);
      for (const o of own) { scene.remove(o); o.geometry?.dispose(); o.material?.dispose(); }
    },
  };
}
