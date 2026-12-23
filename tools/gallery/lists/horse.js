// The detailed horse in the gallery: each coat and tack, standing, walking, trotting and cantering, at each detail level.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FINE_HORSE, loadFineHorse, makeFineHorse } from '../../../kits/street_1924/fine_horse.js';
import { FINE_HORSE_DATA } from '../../../kits/street_1924/fine_horse_data.js';
import { gltfMeshopt, textureBitmap } from '../../../src/asset_urls.js';

const T = { THREE, SkeletonUtils }, speeds = { Stand: 0, Walk: 1.6, Trot: 3.5, Canter: 5.5 }, coats = Object.keys(FINE_HORSE.coats), D = FINE_HORSE_DATA.tris; let model = null;
const words = (s) => s.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()), tris = (k, tack) => D[`horse_lod${k}`] + D[`hair_lod${k}`] + (tack === 'none' ? 0 : D[`${tack}_lod${k ? 1 : 0}`]);
const horse = (id, name, tack, coat, start = 'Walk', extra = {}) => ({
  id, name, group: 'Horses', tris: tris(0, tack), size: '1.55 m at the withers', ...extra,
  async build() {
    model ??= await loadFineHorse(T, { gltf: gltfMeshopt, texture: textureBitmap }); let speed = speeds[start], h = null; const object = new THREE.Group(); let detail = 0;
    const dress = (c) => { h?.dispose(); h = makeFineHorse(T, model, { coat: c, tack }); object.add(h.root); h.detail(detail); h.update(0.4, speed); }; dress(coat);
    return { object, az: 62, el: 6, radius: 1.45, focus: [0, 1.0, 0.15], plays: true, shotAt: start === 'Stand' ? 0 : 0.9, update: (dt) => h.update(dt, speed), dispose: () => h.dispose(),
      tools: [{ label: 'Gait', options: Object.keys(speeds), value: Object.keys(speeds).indexOf(start), pick: (i) => { speed = Object.values(speeds)[i]; } }, { label: 'Coat', options: coats.map(words), value: coats.indexOf(coat), pick: (i) => dress(coats[i]) }, { label: 'Detail', options: [0, 1, 2].map((k) => `${['Near', 'Middle', 'Far'][k]}, ${tris(k, tack)}`), pick: (i) => { detail = i; h.detail(i); } }] };
  },
});
export const items = [horse('horse_harness', 'Carriage horse', 'harness', 'bay'), horse('horse_saddle', "Officer's horse", 'saddle', 'chestnut'), horse('horse_bare', 'Horse without tack', 'none', 'dark_bay', 'Stand')];

// and what it pulls
import { street1924Kit } from '../../../kits/street_1924/index.js';
import { makeFineCarriage } from '../../../kits/street_1924/fine_carriage.js';
import { createPropSets } from '../../../src/prop_sets.js';
const kit = street1924Kit.base; let props = null;
const driven = (id, name, kind, coat) => ({
  id, name, group: 'Carriages', size: kind === 'victoria' ? '5.4 m with its horse' : '4.6 m with its horse', note: 'People can: drive, sit',
  tris: tris(0, 'harness') + kit.sets.carriage.items[kind].tris[0] + Object.values(kit.sets.carriage.items[kind].parts).reduce((a, p) => a + kit.sets.carriage.items[p.item].tris[0], 0),
  async build() {
    model ??= await loadFineHorse(T, { gltf: gltfMeshopt, texture: textureBitmap }); props ??= createPropSets(kit.sets, { base: kit.assets, gltf: gltfMeshopt, texture: textureBitmap }); await props.load('carriage');
    const c = makeFineCarriage(T, props, model, { kind, coat, gone: false }); let speed = 1.6, steer = 0, level = 0; const force = () => { c.horse.detail(level); c.body.traverse((o) => { if (o.isLOD) { o.autoUpdate = false; o.levels.forEach((l, i) => { l.object.visible = i === level; }); } }); }; force(); c.update(0.4, { speed });
    return { object: c.root, az: 58, el: 9, radius: 2.5, focus: [0, 0.95, kind === 'victoria' ? 1.9 : 1.4], plays: true, shotAt: 0.9, update: (dt) => c.update(dt, { speed, steer }), dispose: () => c.dispose(),
      tools: [{ label: 'Gait', options: Object.keys(speeds), value: 1, pick: (i) => { speed = Object.values(speeds)[i]; } }, { label: 'Detail', options: ['Near', 'Middle', 'Far'], pick: (i) => { level = i; force(); } }, ...(kind === 'victoria' ? [{ label: 'Steer', press: (on) => { steer = on ? 0.45 : 0; } }] : [])] };
  },
});
items.push(driven('victoria', "The general's victoria", 'victoria', 'black'), driven('farm_cart', 'Farm cart', 'farm_cart', 'dun'));
