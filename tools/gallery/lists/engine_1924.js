// A gallery list from what the engine already ships for the 1920s: the small props, the scanned street props, the vehicles
// and the horse. An example of a list, and the "before" pictures for whatever replaces a piece.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { PROPS, PROP_NAMES, buildProp, disposeProp } from '../../../kits/1924/props.js';
import { STREET_PROPS, loadStreetProp } from '../../../kits/street_1924/props.js';
import { CARS, makeVehicleMesh, disposeVehicleMesh } from '../../../kits/street_1924/vehicles3d.js';
import { HORSE, prepareHorse, makeHorse } from '../../../kits/street_1924/horse.js';
import { gltfUrl } from '../../../src/asset_urls.js';

const T = { THREE, SkeletonUtils, mergeGeometries, mergeVertices }, words = (s) => s.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()), metres = (s) => `${s.map((x) => x.toFixed(2)).join(' x ')} m`;
let horse = null; const model = async () => (horse ??= prepareHorse(T, await gltfUrl(HORSE.url)));
const gaits = (h) => { let speed = 1; return { plays: true, update: (dt) => h.update(dt, speed), tools: [{ label: 'Gait', options: ['Stand', 'Walk', 'Trot'], value: 1, pick: (i) => { speed = [0, 1, 2.4][i]; } }], shotAt: 0.6 }; };

export const items = [
  { id: 'old_horse', name: 'Horse in harness', group: 'Horse and vehicles', build: async () => { const h = makeHorse(T, await model(), { color: 'bay', tack: 'harness' }); return { object: h.root, az: 60, radius: 1.5, focus: [0, 1.05, 0], ...gaits(h), dispose: () => h.dispose() }; } },
  { id: 'old_horse_saddle', name: 'Horse under saddle', group: 'Horse and vehicles', variantOf: 'Horse in harness', build: async () => { const h = makeHorse(T, await model(), { color: 'chestnut', tack: 'saddle' }); return { object: h.root, az: 60, radius: 1.5, focus: [0, 1.05, 0], ...gaits(h), dispose: () => h.dispose() }; } },
  { id: 'old_cart_horse', name: 'Horse and cart', group: 'Horse and vehicles', build: async () => { const g = new THREE.Group(), c = makeVehicleMesh(T, 'cart'), m = await model(), h = makeHorse(T, m, { tack: 'harness' }); h.root.position.z = CARS.cart.horseAt - m.centre; c.add(h.root); g.add(c); return { object: g, az: 60, radius: 2.3, focus: [0, 1, 0], ...gaits(h), dispose() { h.dispose(); disposeVehicleMesh(c); } }; } },
  ...['car', 'truck'].map((k) => ({ id: `old_${k}`, name: words(k), group: 'Horse and vehicles', build: async () => { const m = makeVehicleMesh(T, k); return { object: m, az: 40, dispose: () => disposeVehicleMesh(m) }; } })),
  ...PROP_NAMES.map((n) => ({ id: `prop_${n}`, name: words(n), group: 'Small props', size: metres(PROPS[n].size), build: async () => { const g = buildProp(THREE, n); return { object: g, dispose: () => disposeProp(g) }; } })),
  ...Object.entries(STREET_PROPS.props).map(([n, p]) => ({ id: `street_${n}`, name: p.label, group: 'Street props', size: metres(p.size), build: async (c) => ({ object: await loadStreetProp(THREE, n, { gltf: gltfUrl, phone: c.phone }) }) })),
];
