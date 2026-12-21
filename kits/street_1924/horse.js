// Horses for 1924 streets: Quaternius' CC0 rigged horse (assets/animals/horse; clips idle and walk, a trot made from
// the walk) with a coat, harness for a cart or a saddle for a mounted officer, and a gait picked and paced from the
// ground speed so the hooves don't slide. Moved from world_builder web/street_horse.js and web/horse_gait.js.
// Kit rules: imports nothing; the game passes T = { THREE, SkeletonUtils, mergeVertices } (three and its addons).
//
//   import * as THREE from 'three'; import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
//   import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
//   const T = { THREE, SkeletonUtils, mergeVertices };
//   const model = prepareHorse(T, await gltfUrl(HORSE.url));             // once
//   const h = makeHorse(T, model, { color: 0x5a3a22, tack: 'saddle' });   // 'harness' (cart) | 'saddle' (rider) | 'none'
//   scene.add(h.root); h.update(dt, speed);                               // every frame: idle / walk / trot by speed
//   h.seat;  // saddle only: an Object3D where a rider's hips go (world position via getWorldPosition)

export const GAIT = {
  stop: 0.12, // m/s: below this the horse stands (idle)
  trot: 1.9, // m/s: at or above this it trots...
  back: 0.3, // ...and only drops back to a walk below trot - back (and starts walking above stop + back / 2)
  // each gait's clip, the ground speed it covers at rate 1 (m/s at HORSE.height; measured from the planted hooves) and
  // how far the rate may go either way
  clips: {
    idle: { clip: 'idle', speed: 0, min: 1, max: 1 },
    walk: { clip: 'walk', speed: 1.0, min: 0.6, max: 1.8 }, // four-beat
    trot: { clip: 'trot', speed: 1.45, min: 1.2, max: 2.1 }, // two-beat: diagonal pairs together (made from the walk)
  },
  // the pack has no trot: the front legs' timing moves on by `shift` of a cycle so each lifts with its diagonal hind leg
  trotFrom: { clip: 'walk', legs: '^(Front|FF)', shift: 0.19, samples: 48 },
  fade: 0.35, // s: one gait cross-fades into the next over this long
};

export const HORSE = {
  url: new URL('./assets/animals/horse/horse.gltf', import.meta.url).href,
  height: 2.2, // m: ear tips above the ground at rest (a 15-hand draught horse)
  smooth: true, // smooth the low-poly model's faceted normals (once, at load)
  coat: { roughness: 0.62, sheen: 0.35, shade: { Main: 1, Main_Dark: 0.6, Main_Light: 1.35 } },
  colors: { Hair: 0x18110c, Hooves: 0x2a2520, Muzzle: 0x1f1813, Eye_White: 0x6b6258, Eye_Black: 0x050505 },
  coats: { bay: 0x5a3a22, chestnut: 0x7a4426, black: 0x1c1714, grey: 0x8d8a84, dun: 0xa08458 }, // named coat colours
  leather: 0x2a1c12, brass: 0xa88848,
  // tack on the bones (m, in the horse's rest frame, from the bone)
  harness: {
    collar: { bone: 'Neck1', r: 0.27, tube: 0.09, tilt: -0.55, at: [0, 0.02, 0.0] }, // padded collar round the neck's base
    girth: { bone: 'Torso2', r: 0.36, tube: 0.03, at: [0, 0.06, 0] }, // a band round the barrel behind the shoulders
  },
  saddle: {
    bone: 'Torso2', at: [0, 0.3, -0.05], // over the withers' back, where the girth runs
    seat: { w: 0.42, l: 0.55, t: 0.08 }, // m: the seat's width, length, thickness
    flap: { w: 0.04, h: 0.42, l: 0.4 }, // leather flaps down each side
    blanket: { color: 0x2e3a4f, w: 0.62, l: 0.8, t: 0.02 }, // a saddle cloth under it (an officer's)
    stirrup: { drop: 0.62, r: 0.06 }, // m below the seat
    rider: [0, 0.07, 0], // the rider's hips above the seat's centre
  },
  bit: { bone: 'Head', at: [0, -0.22, 0.42] }, // where reins meet the mouth, from the head bone
};

/** The gait for speed (m/s, either direction), given the gait now (null at first). Pure. */
export function gaitFor(speed, prev = null, G = GAIT) {
  const s = Math.abs(speed);
  if (prev === 'trot') return s >= G.trot - G.back ? 'trot' : s < G.stop ? 'idle' : 'walk';
  if (prev === 'walk') return s >= G.trot ? 'trot' : s < G.stop ? 'idle' : 'walk';
  if (prev === 'idle') return s >= G.trot ? 'trot' : s >= G.stop + G.back / 2 ? 'walk' : 'idle';
  return s >= G.trot ? 'trot' : s >= G.stop ? 'walk' : 'idle';
}

/** How fast a gait's clip plays at speed (1 = as made), held within its limits. Pure. */
export function gaitRate(gait, speed, G = GAIT) {
  const c = G.clips[gait]; if (!c || !c.speed) return 1;
  return Math.max(c.min, Math.min(c.max, Math.abs(speed) / c.speed));
}

/** A copy of a looping clip with the tracks of bones matching legs played shift of a cycle later (resampled at n keys). */
export function shiftClip(THREE, clip, name, legs, shift, n) {
  const D = clip.duration, tracks = clip.tracks.map((tr) => {
    if (!legs.test(tr.name.split('.')[0])) return tr.clone();
    const it = tr.createInterpolant(), size = tr.getValueSize(), times = new Float32Array(n + 1), values = new Float32Array((n + 1) * size);
    for (let i = 0; i <= n; i++) { times[i] = (D * i) / n; const t = (((times[i] - shift * D) % D) + D) % D; values.set(it.evaluate(t), i * size); }
    return new tr.constructor(tr.name, times, values);
  });
  return new THREE.AnimationClip(name, D, tracks);
}

/** Get a loaded horse glTF ready once: scale to HORSE.height, smooth normals, add the trot. -> model for makeHorse. */
export function prepareHorse(T, gltf, H = HORSE, G = GAIT) {
  const { THREE } = T;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene), k = H.height / Math.max(1e-6, box.max.y - box.min.y);
  if (H.smooth && T.mergeVertices) gltf.scene.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const geo = m.geometry; geo.deleteAttribute('normal');
    const sm = T.mergeVertices(geo, 1e-4); sm.computeVertexNormals(); m.geometry = sm; geo.dispose();
  });
  const F = G.trotFrom, walk = gltf.animations.find((a) => a.name === F.clip);
  if (walk && !gltf.animations.some((a) => a.name === 'trot')) gltf.animations.push(shiftClip(THREE, walk, 'trot', new RegExp(F.legs), F.shift, F.samples));
  return { gltf, scale: k, length: (box.max.z - box.min.z) * k, centre: ((box.max.z + box.min.z) / 2) * k, floor: -box.min.y * k };
}

/** Free a prepared model's geometries and materials once no horse made from it is shown (clones share them). */
export function disposeHorseModel(model) {
  model.gltf.scene.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); for (const mat of [].concat(m.material)) mat.dispose(); });
}

/**
 * One horse. o: { color (hex or a HORSE.coats name), tack: 'harness' | 'saddle' | 'none', blanket (hex) }.
 * -> { root, bit, seat (saddle only), gait, update(dt, speed), dispose() }. Origin: between the hooves on the ground,
 * facing +z (the model's own front).
 */
export function makeHorse(T, model, o = {}, H = HORSE, G = GAIT) {
  const { THREE } = T, clone = T.SkeletonUtils ? T.SkeletonUtils.clone : (s) => s.clone(true);
  const rig = clone(model.gltf.scene); rig.scale.setScalar(model.scale); rig.position.y = model.floor; rig.userData.animal = true;
  const root = new THREE.Group(); root.name = 'horse'; root.add(rig);
  const color = typeof o.color === 'string' ? (H.coats[o.color] ?? Number.parseInt(o.color.replace('#', ''), 16)) : (o.color ?? H.coats.bay);
  const base = new THREE.Color(color), own = [], geos = [], mats = new Map();
  rig.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; // a skinned body's bones move it out of its rest sphere
    const list = [].concat(m.material).map((src) => {
      if (mats.has(src.name)) return mats.get(src.name);
      const shade = H.coat.shade[src.name], c = shade != null ? base.clone().multiplyScalar(shade) : new THREE.Color(H.colors[src.name] ?? src.color.getHex());
      const mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: H.coat.roughness, metalness: 0, sheen: shade != null ? H.coat.sheen : 0, sheenColor: c.clone().multiplyScalar(1.6), sheenRoughness: 0.5, shadowSide: THREE.BackSide });
      mats.set(src.name, mat); own.push(mat); return mat;
    });
    m.material = Array.isArray(m.material) ? list : list[0];
  });
  const leather = new THREE.MeshStandardMaterial({ color: H.leather, roughness: 0.7 }), brass = new THREE.MeshStandardMaterial({ color: H.brass, roughness: 0.35, metalness: 1 });
  own.push(leather, brass);
  rig.updateMatrixWorld(true);
  const onBone = (name, obj, at) => { // at: m from the bone in the horse's frame
    const bone = rig.getObjectByName(name); if (!bone) return null;
    const ws = new THREE.Vector3(); bone.getWorldScale(ws); const wq = new THREE.Quaternion(); bone.getWorldQuaternion(wq);
    const p = new THREE.Vector3(); bone.getWorldPosition(p); p.add(new THREE.Vector3(at[0], at[1], at[2]));
    bone.add(obj); obj.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); obj.quaternion.copy(wq.invert()); obj.position.copy(bone.worldToLocal(p));
    obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; geos.push(m.geometry); } });
    return obj;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const tack = o.tack ?? 'harness';
  if (tack === 'harness') {
    const C = H.harness.collar, collar = new THREE.Group();
    const pad = mesh(new THREE.TorusGeometry(C.r, C.tube, 10, 28), leather); pad.scale.set(0.78, 1.12, 1); collar.add(pad);
    for (const s of [-1, 1]) { const hame = mesh(new THREE.CylinderGeometry(0.022, 0.022, C.r * 2.3, 6), brass, s * C.r * 0.82, 0.04, 0.03); hame.rotation.z = s * 0.12; collar.add(hame); }
    collar.rotation.x = C.tilt; const cw = new THREE.Group(); cw.add(collar); onBone(C.bone, cw, C.at);
    const Gt = H.harness.girth, girth = mesh(new THREE.TorusGeometry(Gt.r, Gt.tube, 6, 28), leather); girth.scale.set(0.82, 1.02, 1.6);
    onBone(Gt.bone, girth, Gt.at);
  }
  let seat = null;
  if (tack === 'saddle') {
    const S = H.saddle, g = new THREE.Group();
    const blanketMat = new THREE.MeshStandardMaterial({ color: o.blanket ?? S.blanket.color, roughness: 0.9 }); own.push(blanketMat);
    g.add(mesh(new THREE.BoxGeometry(S.blanket.w, S.blanket.t, S.blanket.l), blanketMat, 0, -S.seat.t / 2, 0));
    const sm = mesh(new THREE.CylinderGeometry(S.seat.w / 2, S.seat.w / 2, S.seat.l, 12, 1, false, -Math.PI / 2, Math.PI), leather); sm.rotation.x = Math.PI / 2; sm.scale.set(1, 1, 0.35); g.add(sm);
    g.add(mesh(new THREE.BoxGeometry(S.seat.w * 0.5, 0.1, 0.08), leather, 0, 0.06, S.seat.l / 2 - 0.04)); // pommel
    g.add(mesh(new THREE.BoxGeometry(S.seat.w * 0.8, 0.12, 0.06), leather, 0, 0.07, -S.seat.l / 2 + 0.03)); // cantle
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(S.flap.w, S.flap.h, S.flap.l), leather, s * (S.seat.w / 2 + 0.03), -S.flap.h / 2, 0));
      const st = mesh(new THREE.TorusGeometry(S.stirrup.r, 0.008, 6, 14), brass, s * (S.seat.w / 2 + 0.06), -S.stirrup.drop, 0.04); st.rotation.y = Math.PI / 2; g.add(st);
    }
    seat = new THREE.Object3D(); seat.name = 'horse_seat'; seat.position.set(...S.rider); g.add(seat);
    onBone(S.bone, g, S.at);
  }
  const bit = new THREE.Object3D(); onBone(H.bit.bone, bit, H.bit.at);
  const mixer = new THREE.AnimationMixer(rig), clipOf = (n) => model.gltf.animations.find((a) => a.name === n);
  const act = {};
  for (const [gait, c] of Object.entries(G.clips)) { const clip = clipOf(c.clip); if (!clip) continue; const a = mixer.clipAction(clip); a.play(); a.weight = gait === 'idle' ? 1 : 0; act[gait] = a; }
  const w = { idle: 1, walk: 0, trot: 0 };
  const api = {
    root, bit, seat, gait: 'idle', tack,
    /** Pick and pace the gait from the ground speed (m/s). */
    update(dt, speed) {
      api.gait = gaitFor(speed, api.gait, G);
      const k = G.fade > 0 ? Math.min(1, dt / G.fade) : 1;
      for (const g of Object.keys(w)) { w[g] += ((g === api.gait ? 1 : 0) - w[g]) * k; if (act[g]) { act[g].weight = w[g]; act[g].timeScale = gaitRate(g, speed, G); } }
      mixer.update(dt);
    },
    weights: () => ({ ...w }),
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(rig); root.removeFromParent();
      for (const m of own) m.dispose(); for (const g of geos) g.dispose();
      rig.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.dispose(); });
    },
  };
  return api;
}
