// The detailed horse: a 15.1-hand carriage horse sculpted to a real horse's measurements, with mane, tail and tack, that
// stands, walks (four beats), trots (diagonal pairs) and canters with its hooves planted. It has the same interface as the
// low-poly horse.js (root, bit, seat, gait, update(dt, speed), dispose), so a game swaps one for the other.
// Made by tools/horse (author-time); facts about the file (clip speeds, where reins and riders go) are in fine_horse_data.js.
// Kit rules: imports nothing from src/ or three; the game passes T = { THREE, SkeletonUtils } and its loaders.
//
//   const model = await loadFineHorse(T, { gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });   // once
//   const h = makeFineHorse(T, model, { coat: 'bay', tack: 'harness' });     // 'harness' | 'saddle' | 'none'
//   scene.add(h.root); h.update(dt, speed, distance);                       // m/s, and metres to the camera for its detail
//   h.pin('harness_bit_L');                                                 // an Object3D on the bone: bits, terrets, stirrups
//   const reins = makeReins(T); scene.add(reins.mesh); reins.update([bitL, terretL, handL], [bitR, terretR, handR]);
import { FINE_HORSE_DATA } from './fine_horse_data.js';

export const FINE_HORSE = {
  assets: new URL('./assets/animals/fine_horse/', import.meta.url).href,
  height: 1.55, // m at the withers
  /** Coat, points (mane, tail, legs, muzzle) and how rough the hair is. */
  coats: {
    bay: { coat: '#683c22', points: '#15100d' }, dark_bay: { coat: '#3b2216', points: '#0f0c0a' }, chestnut: { coat: '#7d4426', points: '#6b3a20' }, liver: { coat: '#4a281a', points: '#3c2016' },
    black: { coat: '#1d1816', points: '#0d0b0a' }, grey: { coat: '#a9a59d', points: '#6d6a66' }, dun: { coat: '#a8834f', points: '#241a13' },
  },
  /** Above `from` m/s the gait starts; it drops back `hold` below. rate: how far a clip may be sped or slowed. */
  gaits: { stand: { from: 0 }, walk: { from: 0.12, rate: [0.55, 1.45] }, trot: { from: 2.3, rate: [0.72, 1.3] }, canter: { from: 4.6, rate: [0.8, 1.5] } },
  hold: 0.25, fade: 0.3,
  lod: [9, 26, 90], // m: middle from, far from, gone from
  hair: { alphaTest: 0.34, roughness: 0.7, shine: 0.45, root: 0.45 },
  shoulder: 1.95, // m: radius of a sphere that always holds the whole horse, for culling
};

/** The gait for a speed (m/s), with a margin so it doesn't flicker at a boundary. Pure. */
export function fineGait(speed, was = null, H = FINE_HORSE) {
  const s = Math.abs(speed), names = Object.keys(H.gaits); let k = 0; names.forEach((n, i) => { if (i && s >= H.gaits[n].from) k = i; });
  const w = names.indexOf(was); if (w > k && s >= H.gaits[was].from * (1 - H.hold)) k = w; return names[k];
}
/** How fast the gait's clip plays so the hooves keep still on the ground (1 = as made), within its limits. Pure. */
export function fineRate(gait, speed, H = FINE_HORSE, D = FINE_HORSE_DATA) { const c = D.clips[gait], r = H.gaits[gait].rate; return c.speed && r ? Math.max(r[0], Math.min(r[1], Math.abs(speed) / c.speed)) : 1; }

/** Load the horse once. gltf(url) -> { scene, animations } (meshopt-compressed), texture(url) -> Texture. */
export async function loadFineHorse(T, { gltf, texture, phone = false, H = FINE_HORSE } = {}) {
  const u = (f) => `${H.assets}${f}`, s = phone ? '.s' : '', [g, color, normal, mask, tc, tn, to, hair] = await Promise.all([gltf(u('horse.glb')), ...['horse_color', 'horse_normal', 'horse_mask', 'tack_color', 'tack_normal', 'tack_orm'].map((n) => texture(u(`${n}${s}.webp`))), texture(u('hair.webp'))]);
  const { THREE } = T; for (const t of [color, normal, mask, tc, tn, to, hair]) { t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; } color.colorSpace = tc.colorSpace = THREE.SRGBColorSpace;
  const tack = new THREE.MeshStandardMaterial({ map: tc, normalMap: tn, aoMap: to, roughnessMap: to, metalnessMap: to, roughness: 1, metalness: 1 }); tack.name = 'horse_tack';
  g.scene.updateMatrixWorld(true); return { scene: g.scene, clips: g.animations, textures: { color, normal, mask, hair, tc, tn, to }, tack, coats: new Map(), dispose() { g.scene.traverse((m) => m.geometry?.dispose()); for (const t of Object.values(this.textures)) t.dispose(); tack.dispose(); for (const c of this.coats.values()) { c.body.dispose(); c.hair.dispose(); } this.coats.clear(); } };
}

/** A coat's two materials. The colour sheet is a shade over the coat's own colour; the mask says where the points are and
 *  what is not coat at all (hoof, eye), so every coat shares the same three textures. */
function coatOf(T, model, coat, H) {
  const { THREE } = T, key = typeof coat === 'string' ? coat : JSON.stringify(coat); if (model.coats.has(key)) return model.coats.get(key);
  const C = typeof coat === 'string' ? H.coats[coat] : coat; if (!C) throw new Error(`fine_horse: no coat '${coat}' (have ${Object.keys(H.coats).join(', ')})`); const X = model.textures, uniforms = { coatColor: { value: new THREE.Color(C.coat) }, pointColor: { value: new THREE.Color(C.points) }, maskMap: { value: X.mask } };
  const body = new THREE.MeshStandardMaterial({ map: X.color, normalMap: X.normal, roughness: 1, metalness: 0 }); body.name = `horse_${key}`;
  body.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 coatColor, pointColor; uniform sampler2D maskMap; vec3 horseMask;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n horseMask = texture2D(maskMap, vMapUv).rgb; { vec3 c = diffuseColor.rgb; float m = smoothstep(0.1, 0.9, horseMask.r), shade = min(dot(c, vec3(0.3333)) / max(1.0 - horseMask.r, 0.3), 0.36) * 4.0; vec3 own = max(c - (1.0 - horseMask.r) * 0.25, 0.004); diffuseColor.rgb = mix(mix(coatColor, pointColor, horseMask.b) * shade, own, m); }') // 4: mid grey (0.5 in the file) means the colour as given
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = horseMask.g;');
  };
  body.customProgramCacheKey = () => 'fine_horse';
  const hair = new THREE.MeshStandardMaterial({ map: X.hair, alphaTest: H.hair.alphaTest, side: THREE.DoubleSide, alphaToCoverage: true, roughness: H.hair.roughness, metalness: 0, color: new THREE.Color(C.points).multiplyScalar(1.1) }); hair.name = `horse_hair_${key}`; // the strands are drawn mid grey
  hair.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
    .replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= mix(${H.hair.root.toFixed(2)}, 1.15, smoothstep(0.0, 0.7, 1.0 - vMapUv.y));`) // darker toward the root, where locks shade each other
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n material.specularColor *= ${H.hair.shine.toFixed(2)}; material.specularF90 *= ${H.hair.shine.toFixed(2)};`); }; // black hair stays black in sky light
   hair.customProgramCacheKey = () => 'fine_horse_hair'; // a lock is lit by the way the neck faces, from either side
  const out = { body, hair, uniforms }; model.coats.set(key, out); return out;
}

/** One horse. o: { coat: a name or { coat, points }, tack, phase: 0..1 (so two never step together) }. */
export function makeFineHorse(T, model, o = {}, H = FINE_HORSE, D = FINE_HORSE_DATA) {
  const { THREE } = T, tackName = o.tack ?? 'harness', M = coatOf(T, model, o.coat ?? 'bay', H), rig = T.SkeletonUtils.clone(model.scene), root = new THREE.Group(); root.name = 'fine_horse'; root.add(rig); rig.userData.animal = true;
  const levels = [[], [], []]; let skeleton = null; const drop = [];
  rig.traverse((m) => {
    if (!m.isMesh) return; let n = m; while (n && !/_lod\d/.test(n.name)) n = n.parent; const [, part, k] = (n?.name ?? '').match(/^(\w+?)_lod(\d)/) ?? []; const worn = part === 'harness' || part === 'saddle';
    if (!part || (worn && part !== tackName)) { drop.push(m); return; }
    m.material = part === 'hair' ? M.hair : worn ? model.tack : M.body; m.castShadow = part !== 'hair' || k === '0'; m.receiveShadow = true;
    if (m.isSkinnedMesh) { skeleton ??= m.skeleton; if (m.skeleton !== skeleton) { m.skeleton.dispose(); m.skeleton = skeleton; } m.frustumCulled = false; }
    if (worn) { if (k === '0') levels[0].push(m); else { levels[1].push(m); levels[2].push(m); } } else levels[+k].push(m);
  });
  for (const m of drop) m.removeFromParent();
  root.updateMatrixWorld(true); const rest = new Map(); rig.traverse((b) => { if (b.isBone) rest.set(b.name, b.getWorldQuaternion(new THREE.Quaternion())); });
  const mixer = new THREE.AnimationMixer(rig), act = {}, w = {}, names = Object.keys(H.gaits), all = [...new Set(levels.flat())];
  for (const n of names) { const c = model.clips.find((a) => a.name === n); if (!c) throw new Error(`fine_horse: no clip '${n}'`); const a = mixer.clipAction(c); a.play(); a.time = (o.phase ?? 0) * c.duration; w[n] = a.weight = n === 'stand' ? 1 : 0; act[n] = a; }
  const pins = new Map(), pin = (name) => {
    if (pins.has(name)) return pins.get(name); const P = D.pins[name]; if (!P) throw new Error(`fine_horse: nothing to hold at '${name}' (have ${Object.keys(D.pins).join(', ')})`);
    // the offset is given in the horse's own axes at rest: turn it into the bone's
    const bone = rig.getObjectByName(P.bone), q = new THREE.Object3D(); q.name = name; bone.add(q); q.quaternion.copy(rest.get(P.bone)).invert(); q.position.set(...P.at).applyQuaternion(q.quaternion); pins.set(name, q); return q;
  };
  let lod = -1; const setLod = (k) => { if (k === lod) return; lod = k; for (const m of all) m.visible = false; for (const m of levels[k] ?? []) m.visible = true; }; setLod(0);
  const api = {
    root, gait: 'stand', tack: tackName, pin, bit: pin(tackName === 'saddle' ? 'saddle_bit_L' : 'harness_bit_L'), seat: tackName === 'saddle' ? pin('saddle_seat') : null,
    /** Which detail shows: 0 near, 1 middle, 2 far, 3 none. */
    detail(k) { setLod(k); return lod; },
    /** speed: m/s over the ground. distance: metres to the camera (leave it out to keep the detail as it is). */
    update(dt, speed = 0, distance = null) {
      if (distance != null) { const L = H.lod; let k = 0; while (k < 3 && distance > L[k] * (lod > k ? 0.92 : 1)) k++; setLod(k); } if (lod === 3) return;
      const was = api.gait; api.gait = fineGait(speed, was, H); const f = Math.min(1, dt / H.fade);
      if (api.gait !== was && w[api.gait] < 0.02 && was !== 'stand') { const a = act[was]; act[api.gait].time = ((a.time / a.getClip().duration) % 1) * act[api.gait].getClip().duration; } // legs carry on from where they were
      for (const n of names) { w[n] += ((n === api.gait ? 1 : 0) - w[n]) * f; act[n].weight = w[n]; act[n].enabled = w[n] > 0.001; act[n].timeScale = fineRate(n, speed, H, D); }
      mixer.update(dt);
    },
    weights: () => ({ ...w }),
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(rig); root.removeFromParent(); skeleton?.dispose(); },
  };
  api.update(0, 0); return api;
}

/** Two reins as one mesh: each from the bit through its ring to a hand, sagging a little. update(left, right) takes three
 *  world points each and allocates nothing. */
export function makeReins(T, { segments = 12, width = 0.011, sag = 0.05, color = '#1c120b' } = {}) {
  const { THREE } = T, n = segments + 1, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 4 * 2 * 3), idx = []; geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  for (let r = 0; r < 2; r++) for (let i = 0; i < segments; i++) for (let k = 0; k < 4; k++) { const a = (r * n + i) * 4 + k, b = (r * n + i) * 4 + ((k + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); } geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide })), N = geo.attributes.normal.array; mesh.name = 'reins'; mesh.frustumCulled = false; mesh.castShadow = true;
  function lay(r, a, b, c) {
    const la = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), lb = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z), cut = Math.max(1, Math.min(segments - 1, Math.round((segments * la) / (la + lb || 1))));
    for (let i = 0; i < n; i++) {
      const first = i <= cut, t = first ? i / cut : (i - cut) / (segments - cut), p = first ? a : b, q = first ? b : c, s = sag * (first ? la : lb) * 4 * t * (1 - t), x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t - s, z = p.z + (q.z - p.z) * t;
      for (let k = 0; k < 4; k++) { const j = ((r * n + i) * 4 + k) * 3, u = k === 0 ? 1 : k === 2 ? -1 : 0, v = k === 1 ? 1 : k === 3 ? -1 : 0; pos[j] = x + (v * width) / 4; pos[j + 1] = y + (u * width) / 2; pos[j + 2] = z; N[j] = v; N[j + 1] = u; N[j + 2] = 0; }
    }
  }
  return { mesh, update(left, right) { lay(0, left[0], left[1], left[2]); lay(1, right[0], right[1], right[2]); geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; }, dispose() { mesh.removeFromParent(); geo.dispose(); mesh.material.dispose(); } };
}
