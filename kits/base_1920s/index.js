// The base kit (a 1920s Latin American army base, its general's house and its town): furniture, tools, weapons and
// clutter with baked detail. Items come in sets that load together: a set is one small mesh file (every item at three
// levels of detail) and one shared texture sheet, so a furnished room is one material. Made by tools/base_1920s
// (Blender, author-time); what each item is, its size and what people do with it is plain data in sets/*.js.
// Kit rules: imports nothing; the game passes THREE and its loaders.
//
//   import { gltfMeshopt, textureBitmap } from '3d_engine/packed_assets.js';      // three's own loaders and decoder
//   const base = createBaseKit(THREE, { gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });
//   await base.load('kitchen');                       // ahead of need: a set, or the set an item is in
//   await base.warm(renderer, scene, camera);         // textures on the GPU and shaders built, so nothing hitches later
//   const stove = base.make('iron_range'); scene.add(stove);   // front +z, on the floor, centred; swaps detail by itself
//   stove.userData.prop;                              // { name, label, footprint: { w, d, h }, solid, spots, parts }
//   stove.userData.parts.door.rotation.y = -1.2;      // moving parts, when the item has them
//   base.many('tin_cup', [{ x, y, z, ry }, ...]);     // copies in one draw
//   base.unload('kitchen');
import { SETS } from './sets/index.js';

export const BASE_KIT = {
  assets: new URL('./assets/', import.meta.url).href,
  maps: ['color', 'normal', 'orm'], // orm: occlusion, roughness, metalness
  /** Detail swaps at a distance that grows with the item: lodK(size) = max(floor, size * per) metres; gone: not drawn beyond. */
  lod: { lod1: { floor: 4.5, per: 6 }, lod2: { floor: 11, per: 16 }, gone: { floor: 32, per: 60 }, hysteresis: 0.08 },
  /** What one item and one set may cost (tests/base_1920s.test.mjs). hero: the few big or handled pieces that need more. */
  budget: { tris: 5000, hero: 9000, lod1: 1200, lod2: 700, meshBytes: 450e3, sheetBytes: 2.4e6, phoneSheetBytes: 0.75e6 },
  glass: { color: 0xdfe8e4, roughness: 0.06, metalness: 0, opacity: 0.24, envMapIntensity: 1.6 },
  aniso: 4,
};

/** Every item: name -> { set, label, size: [w, h, d], solid, tris: [lod0, lod1, lod2], spots?, parts?, hero? }. */
export const BASE_ITEMS = Object.fromEntries(Object.values(SETS).flatMap((s) => Object.entries(s.items).map(([n, d]) => [n, { set: s.name, ...d }])));
export const BASE_SETS = Object.fromEntries(Object.values(SETS).map((s) => [s.name, { items: Object.keys(s.items), bytes: s.bytes }]));

const itemOf = (name) => { const d = BASE_ITEMS[name]; if (!d) throw new Error(`base_1920s: no item '${name}'`); return d; };

/** The files a set needs, for a game that loads or bundles them itself. */
export function baseSetUrls(set, { phone = false, K = BASE_KIT } = {}) {
  if (!BASE_SETS[set]) throw new Error(`base_1920s: no set '${set}' (have ${Object.keys(BASE_SETS).join(', ')})`);
  return { mesh: `${K.assets}${set}/${set}.glb`, ...Object.fromEntries(K.maps.map((m) => [m, `${K.assets}${set}/${set}_${m}${phone ? '.s' : ''}.webp`])) };
}

/** The items as town object kinds (footprint, height, solid), so a town spec can place them and people walk round them. */
export const baseObjectKinds = () => Object.fromEntries(Object.entries(BASE_ITEMS).filter(([, d]) => !d.partOf).map(([n, d]) => [n, { footprint: [d.size[0], d.size[2]], height: d.size[1], solid: d.solid !== false }]));

/** Where each detail level takes over for an item this big (m): [0, lod1, lod2, gone]. Pure. */
export function baseLodDistances(size, L = BASE_KIT.lod) { const s = Math.max(...size), at = (k) => Math.max(L[k].floor, s * L[k].per); return [0, at('lod1'), at('lod2'), at('gone')]; }

export function createBaseKit(THREE, { gltf, texture, phone = false, K = BASE_KIT } = {}) {
  const sets = new Map(), glassMat = new Map();
  const setOf = (n) => (BASE_SETS[n] ? n : itemOf(n).set);

  function load(name) {
    const set = setOf(name); if (sets.has(set)) return sets.get(set).ready;
    const u = baseSetUrls(set, { phone, K }), S = { name: set, geo: new Map(), material: null, tints: new Map(), textures: [], live: new Set() }; sets.set(set, S);
    S.ready = Promise.all([gltf(u.mesh), ...K.maps.map((m) => texture(u[m]))]).then(([g, color, normal, orm]) => {
      color.colorSpace = THREE.SRGBColorSpace;
      for (const t of [color, normal, orm]) { t.flipY = false; t.anisotropy = K.aniso; t.needsUpdate = true; }
      S.textures = [color, normal, orm];
      S.material = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 }); S.material.name = `base_${set}`;
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((m) => { if (!m.isMesh) return; let n = m; while (n && !/_lod\d$/.test(n.name)) n = n.parent; if (!n) return; const geo = m.geometry; geo.userData.at = m.matrixWorld.clone(); S.geo.set(n.name, geo); }); // the mesh file's positions are small integers: `at` puts them back in metres
      return S;
    });
    S.ready.catch(() => sets.delete(set)); return S.ready;
  }
  const loaded = (name) => { const S = sets.get(itemOf(name).set); if (!S?.material) throw new Error(`base_1920s: load('${itemOf(name).set}') before making '${name}'`); return S; };
  function materialFor(S, name, tint) {
    if (/_glass$/.test(name)) { const k = 'glass'; if (!glassMat.has(k)) glassMat.set(k, new THREE.MeshStandardMaterial({ ...K.glass, transparent: true, depthWrite: false })); return glassMat.get(k); }
    if (tint == null) return S.material;
    if (!S.tints.has(tint)) { const m = S.material.clone(); m.color.set(tint); S.tints.set(tint, m); } return S.tints.get(tint);
  }
  function lods(S, name, o) {
    const d = itemOf(name), D = baseLodDistances(o.size ?? d.size, K.lod), L = new THREE.LOD(); L.name = name;
    for (let i = 0; i < 3; i++) {
      const geo = S.geo.get(`${name}_lod${i}`); if (!geo) continue;
      const m = new THREE.Mesh(geo, materialFor(S, name, o.tint)); m.name = `${name}_lod${i}`; m.matrixAutoUpdate = false; m.matrix.copy(geo.userData.at);
      const glass = m.material.transparent; m.castShadow = o.shadow !== false && !glass; m.receiveShadow = !glass; L.addLevel(m, D[i], i ? K.lod.hysteresis : 0);
    }
    if (o.gone !== false) L.addLevel(new THREE.Object3D(), D[3], K.lod.hysteresis);
    return L;
  }
  /** One item. o: { tint: multiplies the colour, shadow: false, gone: false to keep drawing it at any distance }. */
  function make(name, o = {}) {
    const d = itemOf(name), S = loaded(name), g = new THREE.Group(); g.name = `base_${name}`; g.add(lods(S, name, o)); const parts = {};
    for (const [k, p] of Object.entries(d.parts ?? {})) { // a part turns about its own origin, placed at p.at; the item's size sets its detail swaps, so all of it changes together
      const pivot = new THREE.Group(); pivot.name = k; pivot.position.set(...p.at); if (p.rot) pivot.rotation.set(...p.rot); pivot.add(lods(S, p.item, { ...o, size: d.size })); g.add(pivot); parts[k] = pivot;
    }
    g.userData.prop = { name, label: d.label, footprint: { w: d.size[0], d: d.size[2], h: d.size[1] }, solid: d.solid !== false, spots: d.spots ?? [], parts: d.parts ?? {} }; g.userData.parts = parts; S.live.add(g); return g;
  }
  /** Many copies in one draw at one detail level (0 near, 1, 2). at: [{ x, y, z, ry, s }]. Parts are not drawn. */
  function many(name, at, { lod = 1, tint, shadow = true } = {}) {
    const S = loaded(name), geo = S.geo.get(`${name}_lod${lod}`), m = new THREE.InstancedMesh(geo, materialFor(S, name, tint), at.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), V = new THREE.Vector3();
    at.forEach((a, i) => { M.compose(P.set(a.x ?? 0, a.y ?? 0, a.z ?? 0), Q.setFromAxisAngle(Y, a.ry ?? 0), V.setScalar(a.s ?? 1)).multiply(geo.userData.at); m.setMatrixAt(i, M); });
    m.castShadow = shadow; m.receiveShadow = true; m.name = `base_${name}_x${at.length}`; m.computeBoundingSphere(); S.live.add(m); return m;
  }
  /** Upload every loaded texture and build the shaders now, behind a loading moment, so nothing stalls in play. */
  async function warm(renderer, scene, camera) {
    for (const S of sets.values()) { if (!S.material) continue; for (const t of S.textures) renderer.initTexture(t); }
    const g = new THREE.Group(); for (const S of sets.values()) if (S.material) { const m = new THREE.Mesh(S.geo.values().next().value, S.material); m.receiveShadow = true; g.add(m); }
    scene.add(g); if (renderer.compileAsync) await renderer.compileAsync(g, camera, scene); else renderer.compile(scene, camera); scene.remove(g);
  }
  /** Free a set and take its items off the scene. */
  function unload(name) {
    const set = setOf(name), S = sets.get(set); if (!S?.material) return false; sets.delete(set);
    for (const g of S.live) { g.removeFromParent(); if (g.isInstancedMesh) g.dispose(); }
    for (const x of S.geo.values()) x.dispose(); for (const t of S.textures) t.dispose(); for (const m of [S.material, ...S.tints.values()]) m.dispose(); return true;
  }
  return { load, make, many, warm, unload, loaded: () => [...sets.values()].filter((S) => S.material).map((S) => S.name), dispose() { for (const n of [...sets.keys()]) unload(n); for (const m of glassMat.values()) m.dispose(); glassMat.clear(); } };
}

export const base1920sKit = { name: 'base_1920s', objects: baseObjectKinds(), base: { create: createBaseKit, items: BASE_ITEMS, sets: BASE_SETS, urls: baseSetUrls, config: BASE_KIT } };
export { SETS };
export default base1920sKit;
