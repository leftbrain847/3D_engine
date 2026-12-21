// The street kit's props: Poly Haven CC0 models moved from world_builder (public/street/models), each a glTF with 1k
// textures plus a phone copy (<name>_1k.s.gltf, textures/s/ at 256 px, same .bin; tools/phone_assets.py). Plain data
// plus one small builder; imports nothing (the game passes THREE and its glTF loader), like every kit.
//
//   import { streetProps, loadStreetProp } from './vendor/3d_engine/kits/street_1924/props.js';
//   import { gltfUrl } from './vendor/3d_engine/asset_urls.js';         // or your own loader: (url) -> Promise<gltf>
//   const lamp = await loadStreetProp(THREE, 'street_lamp', { gltf: gltfUrl, phone: PHONE });
//   lamp.position.set(x, 0, z); scene.add(lamp);   // origin: footprint centre on the ground, front +z
//   lamp.userData.prop;                             // { name, footprint: { w, d, h }, solid }
//
// Several props come out of one file (Poly Haven ships sets): `nodes` picks root nodes by name. `size` is the picked
// nodes' box in metres (tools/gltf_bounds.mjs; tests/street_kit.test.mjs re-measures it). `solid`: blocks walking
// (a manhole cover doesn't). Every asset is credited in CREDITS.md.

export const STREET_PROPS = {
  base: new URL('./assets/models/', import.meta.url).href,
  props: {
    barrel: { file: 'wooden_barrels_01', nodes: /_barrel01$/, size: [0.743, 0.917, 0.743], solid: true, label: 'Wooden barrel' },
    barrel_b: { file: 'wooden_barrels_01', nodes: /_barrel02$/, size: [0.743, 0.92, 0.743], solid: true, label: 'Wooden barrel (second)' },
    drum: { file: 'barrel_03', size: [0.634, 0.93, 0.639], solid: true, label: 'Steel drum' },
    barrel_stove: { file: 'barrel_stove', size: [0.593, 0.856, 0.593], solid: true, label: 'Barrel stove' },
    crate: { file: 'wooden_crate_01', size: [0.825, 0.35, 0.409], solid: true, label: 'Crate' },
    crate_long: { file: 'wooden_crate_02', size: [0.529, 0.464, 1.166], solid: true, label: 'Long crate' },
    hand_truck: { file: 'hand_truck', size: [0.593, 1.403, 0.693], solid: true, label: 'Hand truck' },
    ladder: { file: 'ladder_sectioned_01', size: [0.662, 2.135, 0.178], solid: true, label: 'Sectioned ladder' },
    stool: { file: 'folding_wooden_stool', size: [0.528, 0.442, 0.547], solid: true, label: 'Folding stool' },
    bench: { file: 'painted_wooden_bench', size: [1.165, 0.889, 0.497], solid: true, label: 'Painted bench' },
    street_lamp: { file: 'street_lamp_01', size: [0.704, 3.871, 0.386], solid: true, label: 'Street lamp' },
    trash_can: { file: 'metal_trash_can', nodes: /^metal_trash_can(_handle_left|_handle_right|_lid)?$/, size: [0.847, 0.906, 0.556], solid: true, label: 'Trash can' },
    trash_can_rusty: { file: 'metal_trash_can', nodes: /^metal_trash_can_rust/, size: [0.85, 0.906, 0.549], solid: true, label: 'Rusty trash can' },
    manhole_cover: { file: 'water_manhole_cover', size: [0.691, 0.068, 0.691], solid: false, label: 'Manhole cover' },
  },
};

/** The glTF path of a prop (the phone copy when phone is true). */
export function streetPropUrl(name, { phone = false, P = STREET_PROPS } = {}) {
  const p = P.props[name];
  if (!p) throw new Error(`street_1924: no prop '${name}' (have ${Object.keys(P.props).join(', ')})`);
  return `${P.base}${p.file}/${p.file}_1k${phone ? '.s' : ''}.gltf`;
}

/** The prop's own nodes from a loaded glTF scene, centred on its footprint with its base on y = 0. */
export function pickStreetProp(THREE, name, scene, P = STREET_PROPS) {
  const p = P.props[name];
  if (!p) throw new Error(`street_1924: no prop '${name}'`);
  const group = new THREE.Group(); group.name = `street_${name}`;
  const keep = scene.children.filter((c) => !p.nodes || p.nodes.test(c.name || ''));
  for (const c of keep) group.add(c.clone());
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group), inner = new THREE.Group();
  for (const c of [...group.children]) inner.add(c);
  inner.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  group.add(inner);
  group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  group.userData.prop = { name, footprint: { w: p.size[0], d: p.size[2], h: p.size[1] }, solid: p.solid };
  return group;
}

const cache = new Map();
/** Load a prop: gltf(url) -> Promise<{ scene }> (the engine's asset_urls.gltfUrl, or your own). Files load once. */
export async function loadStreetProp(THREE, name, { gltf, phone = false, P = STREET_PROPS } = {}) {
  const url = streetPropUrl(name, { phone, P });
  if (!cache.has(url)) cache.set(url, gltf(url));
  return pickStreetProp(THREE, name, (await cache.get(url)).scene, P);
}
