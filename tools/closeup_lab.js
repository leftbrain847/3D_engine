// The close-up lab: world_builder's character designer and inspector in one page, on the engine's own figure, plus
// what judging photorealism needs (real lenses, light rigs, technique switches, a reference photo to compare against,
// a pinned frame for before/after, PNG export and frame costs). Open tools/closeup_lab.html (see README: Preview).
//
//   Design   every character control (all groups, sections, presets from seeds, randomise with wildness, undo/redo,
//            saved looks, download/upload, the row as JSON). Controls the figure can't draw yet are marked.
//   Inspect  views, play/step/speed/scrub over any motion (or a transition from another), flagged frames, leg reads,
//            garments on/off, X-ray, skeleton, corrections (planting, lean), masks on/off/side by side, UI levels (H).
//   Look     framings with real lenses, light rigs and their turn, exposure, background, technique switches,
//            reference photo (side, wipe, onion), pin A and compare, export PNG, copy link.
//
// Settings live in LAB (lab_state.js) and INSPECT (lab_inspect_math.js); the URL carries the view (stateQuery).
import { wantsPhoneCheck, fpsMeter, gpuName, phoneLine } from './phone_check.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFigureAssets, makeFigure, teamCache, FIGURES, SKIN_REGIONS, setSkin } from '../src/figures.js';
import { casualOutfit } from '../src/casual_outfit.js';
import { tailoredOutfit } from '../src/tailored.js';
import { uniforms as soldiers } from '../kits/1924/uniforms.js';
import { staff } from '../kits/1924/staff.js';
// the uniforms and the staff dress, one table of cuts and palettes (staff cuts name no rank)
const uniforms = { cuts: { ...soldiers.cuts, ...staff.cuts }, palettes: { ...soldiers.palettes, ...staff.palettes }, ranks: soldiers.ranks };
import { expressionWeights } from '../src/expressions.js';
import { FACE_RENDER } from '../src/face_render.js';
import { strandsPending, buildPendingStrands } from '../src/hair_strands.js';
import { warmPrograms } from '../src/scene_pass.js';
import { measureHead, posedPositions, HEAD_NORMS, MEASURES, normScore } from './head_measure.js';
import { loadMotionLibrary, createMotion } from '../src/motion.js';
import { makeComposer, setPhoto, LOOK } from '../src/look.js';
import { BUDGETS } from '../src/budget.js';
import { faceSpec, FACES } from '../src/faces.js';
import { LOOKS, LOOKS_DIR, lookSpec } from '../src/looks.js';
import { CHARACTER, CHARACTER_CONTROLS, controlGroups } from '../src/character_controls.js';
import { clampCharacter, characterDiff, controlValue, randomCharacter } from '../src/character_spec.js';
import { footballKit, footballOutfit, withUniformDefaults, bodySpec, footballMotionTable, FOOTBALL_ACTION_LABELS } from '../kits/football/index.js';
import { LAB, parseState, stateQuery, lensFov, frameDistance, supersample, needsRebuild, drawn, outlineEdges } from './lab_state.js';
import { cardPatches, cardSize, patchCentre, COLOUR_CARD } from '../src/colour_card.js';
import { installNeutralTone } from '../src/tone.js';
import { INSPECT, readLegs, scanFlags, nextFlag, leftSide } from './lab_inspect_math.js';
import { LOAD_MARKS, timed, addSpan, loadBreakdown, closeBreakdown, breakdownLine } from '../src/load_marks.js';
LOAD_MARKS.on = !!LAB.load.marks; addSpan('modules', 0); const setup0 = performance.now(); // the page and its modules, from navigation start

// ---------------------------------------------------------------- settings for this page
const UI = {
  undo: 100, storageKey: 'lab.looks.v1', maxSaved: 40, wildness: 0.35, doubleTap: 320, rebuildDelay: 140,
  uiKey: 'lab.ui', modeKey: 'lab.mode', bones: { head: 'Head', hips: 'Hips', spine2: 'Spine1', hand: 'LeftHand', forearm: 'LeftForeArm', leg: 'LeftLeg' }, skinKey: 'lab.skin',
  palettes: {
    skin: ['#f6dcc8', '#eac2a4', '#d9a37f', '#c68e65', '#a8714d', '#8a5a3c', '#6b432c', '#4a2e1f', '#3f6fd6', '#6f9a3c', '#b8c8bf', '#9b3d3d'],
    hair: ['#1b1512', '#3a2a1e', '#5a3d2b', '#7a5434', '#a6744a', '#c9a06a', '#e6cf9a', '#b0472a', '#8a8580', '#dedad3', '#2f5fd0', '#d0408a'],
    eyes: ['#3b2a1e', '#6b4a2b', '#4a6b3a', '#3b6b8a', '#6f8ea8', '#8a8a8a', '#111111', '#c9a43a', '#b8302a', '#f2efe9'],
    cloth: ['#1e1e22', '#33312e', '#4a4f5a', '#283048', '#2f5d43', '#5b3d24', '#7a1f3d', '#8a2b2b', '#a8916b', '#d9d2c0', '#f2efe6', '#6f8ea8'],
  },
  paletteOf: (c) => (/^(skin|blush|makeup|lips|nails)/.test(c.id) ? 'skin' : /^(hair|brow|horn|tail)/.test(c.id) ? 'hair' : /^(iris|sclera)/.test(c.id) ? 'eyes' : 'cloth'),
  // sections inside the long tabs (as world_builder's designer): [title, test(control)]
  sections: {
    body: [['Overall', (c) => ['height', 'weight', 'muscle', 'age', 'gender', 'proportions'].includes(c.id)],
      ['Neck and torso', (c) => c.kind === 'morph' && /^(shoulders|chest|front_chest|pecs|back_muscle|vshape|bust|bust_firm|bust_height|bust_apart|underbust|waist|belly|belly_tone|torso_|back_length|waist_to_hip|hips|hip_|buttocks|neck_|double_chin)/.test(c.id)],
      ['Arms and hands', (c) => c.kind === 'morph' && /^(upperarm|forearm|shoulder_muscle|wrist|hand_|finger)/.test(c.id)],
      ['Legs and feet', (c) => c.kind === 'morph' && /^(thigh|shin|knees|calves|calf|bow_legs|ankles|foot)/.test(c.id)],
      ['Skeleton (beyond human)', (c) => c.kind === 'bone']],
    hair: [['Hair', (c) => /^hair/.test(c.id)], ['Beard', (c) => /^(beard|stubble)/.test(c.id)], ['Eyebrows', (c) => /^brow/.test(c.id) || c.id === 'brows'], ['Horns and tail', (c) => /^(horn|tail)/.test(c.id)]],
    clothes: [['Outfit', (c) => /^suit/.test(c.id)], ['Top', (c) => /^shirt/.test(c.id)], ['Hat', (c) => /^hat/.test(c.id)], ['Shoes', (c) => /^shoes/.test(c.id)]],
    colours: [['Hair and eyes', (c) => /^(hair|brow|iris|sclera)/.test(c.id)], ['Face and hands', (c) => /^(lips|nails|blush|makeup)/.test(c.id)],
      ['Outfit', (c) => /^suit/.test(c.id)], ['Top', (c) => /^shirt/.test(c.id)], ['Hat', (c) => /^hat/.test(c.id)], ['Shoes', (c) => /^shoes/.test(c.id)], ['Horns and tail', (c) => /^(horn|tail)/.test(c.id)]],
  },
  uniform: { number: 84, name: 'LAB' },
};

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (text, cls, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
const fmt = (c, v) => (c.kind === 'bone' ? `${Math.round(v * 100)}%` : c.unit === 'm' ? `${(v * 100).toFixed(1)} cm` : c.unit === '°' ? `${Math.round(v)}°` : (Math.round(v * 100) / 100).toFixed(2));
const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const deg = THREE.MathUtils.degToRad;

// ---------------------------------------------------------------- state
let S = parseState(location.search); // the view (URL)
const I = { playing: true, speed: 1, T: 0, action: 'idle', from: '', phase: 0.5, xray: 'off', skel: false, plant: true, lean: true, masks: 'on', hidden: new Set(), ui: 'full', compare: 'off', wipe: 50, refOpacity: 0.5, refSrc: 'ref' };
const root = $('lab'), stageEl = $('stage'), canvas = $('view'), hud = $('hud'), wait = $('wait');
try { const u = localStorage.getItem(UI.uiKey); if (u === 'full' || u === 'bar') I.ui = u; } catch { /* storage off */ }

// ---------------------------------------------------------------- renderer, scene, camera
installNeutralTone(); // tone 'neutral' (src/tone.js), before any program is built
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
// the environment (three's RoomEnvironment, neutral) once per white balance: a camera's white balance is a gain on all
// the light it sees, the environment's as well as the rig's lights (LAB.balanceEnv; off: the neutral room under every rig)
const pmrem = new THREE.PMREMGenerator(renderer), envs = new Map();
function envFor(wb) {
  const key = (LAB.balanceEnv && wb ? wb : [1, 1, 1]).join(','); let t = envs.get(key);
  if (!t) {
    const room = new RoomEnvironment(), g = new THREE.Color().setRGB(...key.split(',').map(Number), THREE.LinearSRGBColorSpace);
    room.traverse((o) => { if (o.isLight) o.color.multiply(g); else if (o.isMesh && o.material.isMeshBasicMaterial) o.material.color.multiply(g); }); // the emitters
    envs.set(key, t = pmrem.fromScene(room, 0.04).texture);
  }
  return t;
}
scene.environment = envFor();
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 60);
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = false;
let free = false; orbit.addEventListener('start', () => { free = true; });
const people = new THREE.Group(); scene.add(people);
// the inspector's stage: floor, 10 cm grid, centreline
const K = INSPECT.colors;
const floor = new THREE.Mesh(new THREE.CircleGeometry(INSPECT.gridSize, 64), new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grids = new THREE.Group(); scene.add(grids);
const minor = new THREE.GridHelper(INSPECT.gridSize, Math.round(INSPECT.gridSize / INSPECT.minorGrid), K.minor, K.minor); minor.position.y = 0.001;
const major = new THREE.GridHelper(INSPECT.gridSize, Math.round(INSPECT.gridSize / INSPECT.majorGrid), K.major, K.major); major.position.y = 0.002;
const centre = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.003, -INSPECT.gridSize / 2), new THREE.Vector3(0, 0.003, INSPECT.gridSize / 2)]), new THREE.LineBasicMaterial({ color: K.line }));
grids.add(minor, major, centre);
// lights: a rig that turns round the subject
const rig = new THREE.Group(); scene.add(rig);
const hemi = new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 0.3); scene.add(hemi);
let dirs = [];
function setLights() {
  for (const d of dirs) { d.shadow?.map?.dispose(); d.removeFromParent(); d.target.removeFromParent(); } dirs = [];
  const L = LAB.lights[S.light], at = focusPoint();
  // the camera's white balance for this rig (LAB.lights wb: linear gains), applied to the lights it balances
  const wb = new THREE.Color().setRGB(...(L.wb || [1, 1, 1]), THREE.LinearSRGBColorSpace);
  hemi.color.set(0xffffff).multiply(wb); hemi.groundColor.set(0x3a3a3a).multiply(wb); scene.environment = envFor(L.wb);
  L.dirs.forEach(([i, c, x, y, z], k) => {
    const d = new THREE.DirectionalLight(c, i); d.color.multiply(wb); d.position.set(x * 3, y * 3, z * 3); d.target.position.set(0, 0, 0);
    if (k === 0) { d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0002; d.shadow.normalBias = 0.02; d.shadow.radius = L.soft ? 8 : 2; const sc = d.shadow.camera; sc.left = sc.bottom = -1.4; sc.right = sc.top = 1.4; sc.near = 0.1; sc.far = 12; }
    rig.add(d, d.target); dirs.push(d);
  });
  rig.position.copy(at); rig.rotation.y = deg(S.turn); hemi.intensity = L.hemi; envStrength(L.env);
  for (const F of [fig, twin]) for (const m of skinMats(F)) { const U = m.userData.faceUniforms; if (U?.fKeySoft) U.fKeySoft.value = L.keySoft || 0; } // the key as an area light on the skin
  for (const d of dirs) d.castShadow = d === dirs[0] && S.shadows === 'on';
}
function envStrength(x) { scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) m.envMapIntensity = x; }); }
let composer = null;

// the colour card (src/colour_card.js; state card=1): Lambertian patches (no specular) beside the face, turned to the camera
const CARD = (() => {
  const g = new THREE.Group(), L = COLOUR_CARD.layout, [w, h] = cardSize(), patches = cardPatches();
  const lambert = (rgb) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...rgb, THREE.LinearSRGBColorSpace), roughness: 1, metalness: 0, specularIntensity: 0 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert([L.backing, L.backing, L.backing])); g.add(back);
  const quad = new THREE.PlaneGeometry(L.size, L.size);
  for (const p of patches) { const m = new THREE.Mesh(quad, lambert(p.albedo)); const [x, y] = patchCentre(p); m.position.set(x, y, 0.0005); g.add(m); }
  g.visible = false; g.name = 'colour-card'; scene.add(g);
  return { g, patches };
})();
const headAt = new THREE.Vector3();
function placeCard() {
  CARD.g.visible = S.card === '1'; if (!CARD.g.visible) return;
  const b = fig?.root.getObjectByName(UI.bones.head); if (b) b.getWorldPosition(headAt); else headAt.set(0, 1.65, 0);
  CARD.g.position.copy(headAt).add(new THREE.Vector3(...COLOUR_CARD.layout.at)); CARD.g.lookAt(camera.position);
}
/** Screen places (drawing-buffer pixels, y down) of the card's patches and the cheeks' measured site (FACE_RENDER.sites.cheek), for tools/colour_check.mjs. */
function probe() {
  const W = renderer.domElement.width, H = renderer.domElement.height, v = new THREE.Vector3();
  const px = (p) => { v.copy(p).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  CARD.g.updateMatrixWorld(true);
  const patches = CARD.patches.map((p, i) => {
    const m = CARD.g.children[i + 1], c = px(m.getWorldPosition(new THREE.Vector3())), e = px(m.localToWorld(new THREE.Vector3(COLOUR_CARD.layout.size / 2, 0, 0)));
    return { name: p.name, kind: p.kind, x: c[0], y: c[1], r: Math.hypot(e[0] - c[0], e[1] - c[1]) };
  });
  // the rig's direct light on a world normal (sum of intensity × N.L, no shadow): how lit a cheek is next to the card
  const direct = (n) => dirs.reduce((a, d) => a + d.intensity * Math.max(0, n.dot(d.getWorldPosition(new THREE.Vector3()).sub(d.target.getWorldPosition(new THREE.Vector3())).normalize())), 0);
  const cheeks = [], cardN = new THREE.Vector3(0, 0, 1).transformDirection(CARD.g.matrixWorld);
  const site = FACE_RENDER.sites.cheek; let mesh = null;
  fig?.root.traverseVisible((m) => { if (!mesh && m.isMesh && m.geometry.attributes.frest && m.material?.userData?.faceUniforms) mesh = m; });
  // rest normals to world: through the head bone's skinning matrix when the mesh is skinned (the head turns in a pose)
  const nWorld = (() => {
    const M = new THREE.Matrix4().copy(mesh?.matrixWorld ?? new THREE.Matrix4()), sk = mesh?.skeleton, hb = sk?.bones.findIndex((b) => b.name === UI.bones.head);
    if (sk && hb >= 0) M.multiply(mesh.bindMatrixInverse).multiply(sk.bones[hb].matrixWorld).multiply(sk.boneInverses[hb]).multiply(mesh.bindMatrix);
    return (n) => n.transformDirection(M);
  })();
  if (mesh) {
    const R = mesh.geometry.attributes.frest, eye = camera.getWorldPosition(new THREE.Vector3());
    for (const side of [1, -1]) {
      const pts = [], nrm = new THREE.Vector3();
      for (let i = 0; i < R.count; i++) {
        const dx = R.getX(i) - side * site.at[0], dy = R.getY(i) - site.at[1];
        if (R.getZ(i) >= site.z && dx * dx + dy * dy < site.r[0] ** 2) { pts.push(mesh.localToWorld(mesh.getVertexPosition(i, new THREE.Vector3()))); nrm.add(new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.normal, i)); }
      }
      if (!pts.length) continue;
      const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length), s = px(c);
      const r = Math.max(...pts.map((p) => { const q = px(p); return Math.hypot(q[0] - s[0], q[1] - s[1]); }));
      cheeks.push({ side: side > 0 ? 'left' : 'right', x: s[0], y: s[1], r, dist: c.distanceTo(eye), direct: direct(nWorld(nrm)) });
    }
  }
  // the nose tip and the ears (FACE_RENDER.probeSites: rest-space boxes), each as the screen disc of its vertices that face the camera
  const spots = [];
  if (mesh) {
    const R = mesh.geometry.attributes.frest, N = mesh.geometry.attributes.normal, eye = camera.getWorldPosition(new THREE.Vector3());
    for (const [name, box] of Object.entries(FACE_RENDER.probeSites)) {
      const pts = [];
      for (let i = 0; i < R.count; i++) {
        const p = [R.getX(i), R.getY(i), R.getZ(i)];
        if (!box.every(([a, b], k) => p[k] >= a && p[k] <= b)) continue;
        const w = mesh.localToWorld(mesh.getVertexPosition(i, new THREE.Vector3())), n = nWorld(new THREE.Vector3().fromBufferAttribute(N, i));
        if (n.dot(eye.clone().sub(w).normalize()) > 0.35) pts.push(w);
      }
      if (pts.length < 3) continue;
      const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length), s = px(c);
      // hidden behind the face (the far ear): the head's first surface on the way to the spot is nearer than it
      const ray = new THREE.Raycaster(eye, c.clone().sub(eye).normalize()), hit = ray.intersectObject(mesh, false)[0];
      if (hit && hit.distance < c.distanceTo(eye) - 0.01) continue;
      const d = pts.map((p) => { const q = px(p); return Math.hypot(q[0] - s[0], q[1] - s[1]); }).sort((a, b) => a - b);
      spots.push({ name, x: s[0], y: s[1], r: Math.max(1, d[Math.floor(d.length / 2)] * 0.6), n: pts.length });
    }
  }
  return { W, H, patches, cheeks, spots, cardDirect: direct(cardN) };
}

// ---------------------------------------------------------------- assets and the subject
addSpan('setup', setup0); // renderer, environment map, stage
wait.textContent = 'Loading the body and motions…';
// the game's morph set plus the full one, so every morph slider draws (football_game ships only the first)
const assets = await timed('assets', () => loadFigureAssets({ ...footballKit.figures, morphs: { extra: [footballKit.morphSets.full] } }));
const targets = new Set(assets.morphs?.targets || []);
const [table, lib] = await timed('motions', async () => { const t = footballMotionTable(await (await fetch(footballKit.motions.meta)).json()); return [t, await loadMotionLibrary(footballKit.motions.gltf, t)]; });
const ui0 = performance.now();
const ACTIONS = Object.keys(table.actions);
const teams = new Map(), teamFor = (k) => { let t = teams.get(k); if (!t) teams.set(k, t = teamCache()); return t; }; // one per outfit: material, atlas, pieces
const CONTROLS = CHARACTER_CONTROLS, groups = controlGroups(CONTROLS);
const xrayM = new THREE.MeshBasicMaterial({ color: K.xray, transparent: true, opacity: INSPECT.xrayOpacity, depthTest: false, depthWrite: false });

/** The look being designed: one character spec, a face from the seed on the chosen body type. */
function seedSpec() {
  const f = faceSpec(S.seed, { build: S.body, sex: LAB.sexes[S.sex], ...(S.age ? { age: S.age } : {}) }), b = bodySpec(S.body);
  return clampCharacter({ ...f, values: { ...(b.values || {}), ...f.values }, colors: { ...(b.colors || {}), ...f.colors }, choices: { ...(b.choices || {}), ...f.choices } }, CONTROLS);
}
let spec = globalThis.__labSpec ? { kind: 'character', version: 2, ...clampCharacter(globalThis.__labSpec, CONTROLS) } : seedSpec(); // __labSpec: a design set before load (render scripts), so the first build is that look
// a 1924 uniform (kits/1924/uniforms.js): the cut, in the chosen palette and rank ('cut': the cut's own)
const uniformFor = (id) => { const c = uniforms.cuts[id]; return tailoredOutfit(c, { colors: uniforms.palettes[S.pal === 'cut' ? c.palette : S.pal], rank: S.rank === 'cut' ? (c.rank ? uniforms.ranks[c.rank] : undefined) : uniforms.ranks[S.rank] }); };
const outfitFor = () => (S.outfit === 'none' ? null : S.outfit === 'casual' ? casualOutfit() : uniforms.cuts[S.outfit] ? uniformFor(S.outfit) : footballOutfit(withUniformDefaults({ headwear: S.outfit === 'helmet' ? 'helmet' : 'none' }), UI.uniform));
const teamKey = () => (uniforms.cuts[S.outfit] ? `${S.outfit}|${S.pal}|${S.rank}` : S.outfit); // a uniform's atlas and pieces hold its colours and rank
const buildSpec = () => (S.hair === 'off' ? { ...spec, choices: { ...spec.choices, hair: 'none', beard: 'clean' } } : spec);

let fig = null, twin = null, motion = null, motionTwin = null, buildMs = 0, built = null;
function disposeFigure(F) {
  if (!F) return;
  F.root.traverse((m) => { // the lab's own copies go; each mesh wears its own material again before the figure frees its own
    if (!m.isMesh) return;
    if (m.userData.mat0) m.material = m.userData.mat0;
    m.userData.wire?.dispose(); m.userData.own?.dispose(); m.userData.owned?.dispose();
  });
  F.root.removeFromParent(); F.dispose?.();
}
/** A figure for the current spec and settings; x0: where it stands (side by side). */
function makeOne(x0, fullBody) {
  const F = makeFigure(assets, { spec: buildSpec(), face: buildSpec(), outfit: outfitFor(), team: teamFor(teamKey()), names: [UI.uniform.name], device: S.detail, faceDetail: true, hairStrands: S.strands === 'on', skinLobes: S.lobes === 'auto' ? undefined : S.lobes === 'on', level: 0 });
  F.root.position.set(x0, F.ground, 0); F.x0 = x0;
  F.root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.mat0 = m.material; } });
  if (fullBody) { const b = F.meshes.body, src = assets.meshes.body?.geometry; if (b && src && b.geometry.index !== src.index) { const g = b.geometry.clone(); g.setIndex(src.index); b.geometry = g; b.userData.owned = g; } }
  people.add(F.root); return F;
}
/** Drop cached bodies and gear the figure no longer uses (a slider makes a new one each move). */
function evict() {
  const keep = new Set(); for (const F of [fig, twin]) F?.root.traverse((m) => { if (m.geometry) keep.add(m.geometry); });
  const bodyKeys = [...assets.cache.keys()].filter((k) => /^(body|gear)\|/.test(k));
  for (const k of bodyKeys.slice(0, Math.max(0, bodyKeys.length - 6))) {
    const v = assets.cache.get(k); assets.cache.delete(k);
    const seen = new Set(), walk = (x) => { if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x); if (x.isBufferGeometry) { if (!keep.has(x)) x.dispose(); return; } for (const y of Object.values(x)) walk(y); };
    walk(v);
  }
}
function rebuild() {
  const t0 = performance.now();
  disposeFigure(fig); disposeFigure(twin); motion?.dispose(); motionTwin?.dispose(); fig = twin = motion = motionTwin = null;
  const both = I.masks === 'both';
  fig = makeOne(both ? -INSPECT.compareGap / 2 : 0, I.masks === 'off');
  if (both) twin = makeOne(INSPECT.compareGap / 2, true);
  buildMs = performance.now() - t0; built = { ...S }; addSpan('figure', t0); const t1 = performance.now();
  evict(); applySkin(); startMotion(); applyLook(); setLights(); buildChips(); scan(); placeCamera(); syncAll();
  addSpan('scene', t1); // load_marks.js: motion, look, lights, inspector scan
  wait.hidden = true;
}
let rebuildTimer = 0;
const rebuildSoon = () => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(() => { rebuildTimer = 0; rebuild(); }, UI.rebuildDelay); };

// ---------------------------------------------------------------- motion (inspector time)
const durationOf = (a) => { const t = table.actions[a]; const clip = t?.clip ?? t?.blend?.[0]; return lib.clips[clip]?.duration ?? 2; };
const span = () => Math.max(0.2, durationOf(I.action));
const frames = () => Math.max(1, Math.round(span() * INSPECT.fps));
const frameAt = (T) => Math.round(T * INSPECT.fps) % frames();
function newMotion(F) { const m = createMotion(F, lib, { facing: false }); m.layers.plant = I.plant; m.layers.lean = I.lean; return m; }
/** Motion from the start: the transition's first action for `phase` seconds, then the action. */
function startMotion() {
  motion?.dispose(); motionTwin?.dispose();
  motion = fig ? newMotion(fig) : null; motionTwin = twin ? newMotion(twin) : null;
  for (const m of [motion, motionTwin]) { if (!m) continue; if (I.from) { m.setAction(I.from); for (let s = 0; s < I.phase; s += 1 / 60) m.update(1 / 60); } m.setAction(I.action, { restart: true }); m.update(0); }
  I.at = 0;
}
/** Put the figures at time T (s) from the action's start, stepping from the start when going back. */
function poseAt(T) {
  if (!motion) return;
  if (T < (I.at ?? 0) - 1e-6) startMotion();
  let at = I.at ?? 0;
  while (at < T - 1e-6) { const h = Math.min(1 / 60, T - at); for (const m of [motion, motionTwin]) m?.update(h); at += h; }
  I.at = at;
  for (const F of [fig, twin]) if (F) { F.root.position.set(F.x0, F.ground, 0); F.root.rotation.set(0, 0, 0); F.root.updateMatrixWorld(true); }
}

// ---------------------------------------------------------------- measuring (inspector)
const v3 = new THREE.Vector3(), qi = new THREE.Quaternion();
function joints(F) {
  if (!F) return null; const J = {}, r = F.root; r.updateMatrixWorld(true);
  for (const [k, name] of Object.entries(INSPECT.joints)) { const b = r.getObjectByName(name); if (!b) return null; b.getWorldPosition(v3); r.worldToLocal(v3); J[k] = [v3.x, v3.y + F.ground, v3.z]; }
  r.getWorldQuaternion(qi).invert();
  for (const [k, name] of [['lfx', 'LeftFoot'], ['rfx', 'RightFoot']]) { v3.setFromMatrixColumn(r.getObjectByName(name).matrixWorld, 0).normalize().applyQuaternion(qi); J[k] = [v3.x, v3.y, v3.z]; }
  return J;
}
let reads = [], flags = { cross: [], jump: [], shoe: [] };
function scan() {
  reads = []; if (!fig) return; startMotion();
  const n = frames(); for (let f = 0; f < n; f++) { poseAt(f / INSPECT.fps); const J = joints(fig); if (J) reads.push(readLegs(J, INSPECT)); }
  flags = scanFlags(reads, INSPECT, !I.from); startMotion(); poseAt(I.T % span());
}

// ---------------------------------------------------------------- how the figure is drawn (inspector)
let parts = [];
function buildChips() {
  parts = [];
  const gear = fig?.meshes.body_gear, names = gear?.geometry.userData.garments || [], ranges = gear?.geometry.userData.garmentRanges || [];
  names.forEach((n, i) => { if (ranges[i]) parts.push({ key: `gear:${n}`, label: n, range: ranges[i] }); });
  fig?.root.traverse((m) => { if (m.isMesh && !/^body|^eyes/.test(m.name) && m.visible !== false) parts.push({ key: `mesh:${m.name || m.uuid}`, label: m.name || 'part', mesh: m }); });
  parts.push({ key: 'body', label: 'body', body: true });
  if (inspectUI) inspectUI.chips();
}
function applyLook() {
  const wire = I.xray === 'wire' || I.xray === 'both', thru = I.xray === 'body' || I.xray === 'both';
  for (const F of [fig, twin]) {
    if (!F) continue;
    const body = F.meshes.body;
    if (body) { body.material = thru ? xrayM : body.userData.mat0; body.renderOrder = thru ? 10 : 0; body.visible = !I.hidden.has('body'); }
    for (const [n, m] of Object.entries(F.meshes)) {
      if (!/_gear$/.test(n)) continue;
      const base = m.userData.mat0;
      if (wire) { m.userData.wire ||= Object.assign(base.clone(), { wireframe: true }); if (base.onBeforeCompile) { m.userData.wire.onBeforeCompile = base.onBeforeCompile; m.userData.wire.customProgramCacheKey = base.customProgramCacheKey; } m.material = m.userData.wire; } else m.material = base;
      if (n === 'body_gear') { // garments on and off: draw only the shown ranges (a copy, so the shared gear stays whole)
        const ranges = m.geometry.userData.garmentRanges, names = m.geometry.userData.garments || [];
        if (ranges && names.some((x) => I.hidden.has(`gear:${x}`))) {
          if (!m.userData.own) { m.userData.own = m.geometry.clone(); m.userData.own.userData = m.geometry.userData; m.geometry = m.userData.own; }
          m.geometry.clearGroups(); names.forEach((x, i) => { if (!I.hidden.has(`gear:${x}`)) m.geometry.addGroup(ranges[i][0], ranges[i][1], 0); });
          m.material = [m.material]; m.visible = m.geometry.groups.length > 0;
        } else { m.geometry.clearGroups(); m.visible = true; }
      }
    }
    F.root.traverse((m) => { if (m.isMesh && !F.meshes[m.name] && parts.some((p) => p.mesh === m)) m.visible = !I.hidden.has(`mesh:${m.name || m.uuid}`); });
  }
  overlay.visible = I.skel; skelHelper?.removeFromParent(); skelHelper = null;
  if (I.skel && fig) { skelHelper = new THREE.SkeletonHelper(fig.root); skelHelper.material.depthTest = false; skelHelper.renderOrder = 20; scene.add(skelHelper); }
  grids.visible = LAB.cameras[S.cam]?.group === 'view' || I.skel;
}
// skeleton overlay: joints and the feet's direction on the floor
const overlay = new THREE.Group(); overlay.renderOrder = 20; scene.add(overlay); let skelHelper = null;
const dot = (c, r = INSPECT.joint) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); m.renderOrder = 21; overlay.add(m); return m; };
const marks = { hips: dot(K.hips, INSPECT.joint * 1.4), lu: dot(K.hips), ru: dot(K.hips), ll: dot(K.knee), rl: dot(K.knee), lf: dot(K.foot), rf: dot(K.foot), lt: dot(K.foot, INSPECT.joint * 0.7), rt: dot(K.foot, INSPECT.joint * 0.7) };
const footLine = (c) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true })); l.renderOrder = 22; overlay.add(l); return l; };
const feet = { L: footLine(K.left), R: footLine(K.right) };
function placeMarks() {
  for (const [k, m] of Object.entries(marks)) { const b = fig?.root.getObjectByName(INSPECT.joints[k]); if (b) b.getWorldPosition(m.position); }
  for (const [leg, a, t] of [['L', 'lf', 'lt'], ['R', 'rf', 'rt']]) {
    const p = feet[leg].geometry.attributes.position, A = marks[a].position, d = new THREE.Vector3().subVectors(marks[t].position, A).setY(0).normalize().multiplyScalar(0.3);
    p.setXYZ(0, A.x, 0.004, A.z); p.setXYZ(1, A.x + d.x, 0.004, A.z + d.z); p.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- camera
function focusPoint(out = new THREE.Vector3()) {
  const C = LAB.cameras[S.cam] || LAB.cameras.face, b = fig?.root.getObjectByName(UI.bones[C.bone] || 'Head');
  if (!b) return out.set(0, C.bone === 'head' ? 1.65 : 1.0, 0);
  b.getWorldPosition(out); if (twin && C.group === 'view') out.x = 0;
  out.y += C.up || 0; out.x += C.side || 0; return out;
}
// After a drag the view is the user's: keep its angle and distance, but follow the aim point when a rebuild moves it
// (a shorter man, a head loaded from Looks), so the face doesn't drop out of frame.
let aimed = null;
function placeCamera() {
  if (free) {
    const at = focusPoint();
    if (aimed) { const d = at.clone().sub(aimed); camera.position.add(d); orbit.target.add(d); orbit.update(); }
    aimed = at; return;
  }
  const C = LAB.cameras[S.cam], mm = S.mm || C.mm, at = focusPoint(); aimed = at.clone(); const w = stageEl.clientWidth || 1, h = stageEl.clientHeight || 1;
  camera.fov = lensFov(mm); camera.aspect = w / h; camera.near = 0.01; camera.updateProjectionMatrix();
  const wide = C.group === 'view' && twin ? 2.4 : 1, d = frameDistance(C.fill, mm, S.zoom) * Math.max(1, wide * (h / w) * 0.6);
  const yaw = deg((C.yaw || 0) + S.orbit), tilt = deg(Math.min(89.5, (C.tilt || 0) + S.tilt));
  camera.position.set(at.x + Math.sin(yaw) * Math.cos(tilt) * d, at.y + Math.sin(tilt) * d, at.z + Math.cos(yaw) * Math.cos(tilt) * d);
  orbit.target.copy(at); camera.lookAt(at); orbit.update();
}

// ---------------------------------------------------------------- renderer settings (techniques)
const TONES = { neutral: THREE.CustomToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, reinhard: THREE.ReinhardToneMapping, linear: THREE.LinearToneMapping };
let sw = 0, sh = 0, ssUsed = 1;
function applyRenderer(force) {
  const w = stageEl.clientWidth || 1, h = stageEl.clientHeight || 1;
  const f = supersample(S.ss, w, h, Math.min(2, window.devicePixelRatio || 1));
  if (force || w !== sw || h !== sh || f !== ssUsed) { sw = w; sh = h; ssUsed = f; renderer.setPixelRatio(f); renderer.setSize(w, h, false); composer?.setSize(w, h); composer?.setPixelRatio?.(f); placeCamera(); }
  renderer.toneMapping = TONES[S.tone]; renderer.toneMappingExposure = S.exp * (LAB.lights[S.light].exp ?? 1) * LAB.exposure.bias; // the rig's metered exposure (LAB.lights exp) × the slider × the portrait bias
  scene.background = new THREE.Color(S.bg); renderer.shadowMap.enabled = S.shadows === 'on';
  // post and the photo camera share one composer; rebuilt when either changes
  // (and still-frame accumulation: the composer's scene pass draws MSAA and averages jittered still frames)
  const still = S.still === 'off' ? 0 : Number(S.still);
  const msaa = BUDGETS[S.detail === 'phone' ? 'phone' : 'desktop'].msaa; // the detail's device, not this window's width
  const want = S.post === 'on' || S.photo === 'on' || still ? `${S.post}|${S.photo}|${still}|${msaa}` : null;
  if (composer && composer.key !== want) { composer.dispose?.(); composer = null; }
  if (want && !composer) { composer = makeComposer(renderer, scene, camera, w, h, { post: S.post === 'on', photo: S.photo === 'on', still, msaa }); composer.key = want; composer.setPixelRatio?.(f); composer.setSize(w, h); }
  if (composer?.photo) setPhoto(composer.photo, LOOK.photo, f, w / h);
}

// ---------------------------------------------------------------- GPU time (where the browser offers a timer query)
const glc = renderer.getContext(), tq = glc.getExtension('EXT_disjoint_timer_query_webgl2');
let query = null, gpuMs = null;
function gpuBegin() { if (!tq || query) return false; query = glc.createQuery(); glc.beginQuery(tq.TIME_ELAPSED_EXT, query); return true; }
function gpuEnd(began) { if (began) glc.endQuery(tq.TIME_ELAPSED_EXT); }
function gpuPoll() {
  if (!query) return;
  if (glc.getQueryParameter(query, glc.QUERY_RESULT_AVAILABLE)) { if (!glc.getParameter(tq.GPU_DISJOINT_EXT)) gpuMs = glc.getQueryParameter(query, glc.QUERY_RESULT) / 1e6; glc.deleteQuery(query); query = null; }
}

// ---------------------------------------------------------------- the panel
const modes = $('modes'), panes = { design: $('design'), inspect: $('inspect'), skin: $('skin'), look: $('look') };
let mode = 'design'; try { const m = localStorage.getItem(UI.modeKey); if (panes[m]) mode = m; } catch { /* storage off */ }
for (const [k, t] of [['design', 'Design'], ['inspect', 'Inspect'], ['skin', 'Skin'], ['look', 'Look']]) { const b = btn(t); b.dataset.mode = k; modes.append(b); }
modes.addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (!b) return; mode = b.dataset.mode; try { localStorage.setItem(UI.modeKey, mode); } catch { /* storage off */ } syncAll(); });
const field = (host, label, ...kids) => { const f = el('label', 'field'); f.append(el('span', null, label), ...kids); host.append(f); return f; };
const range = (min, max, step, value, oninput) => { const r = el('input'); r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(value); r.addEventListener('input', () => oninput(+r.value)); return r; };
const segOf = (items, current, pick) => { const g = el('div', 'seg'); for (const [v, t] of items) { const b = btn(t); b.dataset.v = v; b.addEventListener('click', () => pick(v)); g.append(b); } g.sync = (cur) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(cur))); g.sync(current); return g; };
let sheet = null;
function openSheet(fill) { closeSheet(); const veil = el('div', 'veil'), s = el('div', 'sheet'); veil.addEventListener('click', closeSheet); fill(s); document.body.append(veil, s); sheet = [veil, s]; }
function closeSheet() { if (sheet) for (const x of sheet) x.remove(); sheet = null; }

// ---------- Design (world_builder's designer, every control)
const design = (() => {
  const P = panes.design; let tab = groups[0].id, wild = UI.wildness, seed = (Date.now() >>> 0) || 1, gesture = false;
  const past = [], future = [], rows = new Map(), rnd = () => seeded(seed = (seed * 1103515245 + 12345) >>> 0)();
  const top = el('div', 'bar'), bUndo = btn('↶', 'btn', 'Undo'), bRedo = btn('↷', 'btn', 'Redo'), bDice = btn('⚄', 'btn', 'Randomise everything'), bLooks = btn('Looks', 'btn'), bRow = btn('Row', 'btn', 'The look as one row (JSON)'), bMeasure = btn('Measure', 'btn', 'Head and face measurements against published norms');
  const note = el('span', 'note');
  top.append(bUndo, bRedo, bDice, bLooks, bRow, bMeasure, note);
  const tabs = el('div', 'tabs seg'), list = el('div'), foot = el('div', 'foot');
  for (const g of groups) { const t = btn(g.label); t.dataset.tab = g.id; tabs.append(t); }
  const bResetTab = btn('Reset tab', 'btn'), bRandTab = btn('Randomise tab', 'btn'), wildBox = el('label', 'wild'), wildIn = range(0, 1, 0.01, wild, (x) => { wild = x; });
  wildBox.append(el('span', null, 'Ordinary'), wildIn, el('span', null, 'Wild')); foot.append(bResetTab, bRandTab, wildBox);
  P.append(top, tabs, list, foot);
  const bag = (c) => (c.kind === 'color' ? 'colors' : c.kind === 'choice' ? 'choices' : 'values');
  const options = (c) => c.options || (c.slot && FACES[`${c.slot}Styles`] ? Object.keys(FACES[`${c.slot}Styles`]) : c.slot === 'hair' || c.slot === 'beard' || c.slot === 'brows' ? [c.default] : ['keep', 'none']);
  const label = (v) => String(v).replace(/^keep$/, 'As built').replace(/^none$/, 'None').replace(/_/g, ' ');
  const remember = () => { past.push(JSON.stringify(spec)); if (past.length > UI.undo) past.shift(); future.length = 0; syncUndo(); };
  const syncUndo = () => { bUndo.disabled = !past.length; bRedo.disabled = !future.length; };
  function set(c, v, record = true) { if (record && !gesture) remember(); const b = bag(c); spec = { ...spec, [b]: { ...spec[b], [c.id]: v } }; syncRow(c); rebuildSoon(); }
  function rowFor(c) {
    const r = el('div', 'row'), lb = el('span', 'lbl', c.label), val = el('span', 'val'), rst = btn('↺', 'rst', `Reset ${c.label}`);
    r.append(lb, val, rst); r.dataset.id = c.id; if (!drawn(c, targets)) { r.classList.add('off'); r.title = 'The engine figure does not draw this control yet.'; } else if (c.help) r.title = c.help;
    let input;
    if (c.kind === 'color') {
      input = el('input'); input.type = 'color'; input.addEventListener('input', () => { if (!gesture) { remember(); gesture = true; } set(c, input.value, false); }); input.addEventListener('change', () => { gesture = false; });
      const sw2 = el('div', 'chips'); for (const h of UI.palettes[UI.paletteOf(c)]) { const s = btn('', 'chip sw', h); s.dataset.v = h; s.style.background = h; s.addEventListener('click', () => set(c, h)); sw2.append(s); }
      r.append(input, sw2);
    } else if (c.kind === 'choice') {
      input = el('div', 'chips'); for (const v of options(c)) { const ch = btn(label(v), 'chip'); ch.dataset.v = v; ch.addEventListener('click', () => set(c, v)); input.append(ch); } r.append(input);
    } else {
      input = el('input'); input.type = 'range'; input.min = String(c.min); input.max = String(c.max); input.step = String(c.step || CHARACTER.step);
      input.addEventListener('pointerdown', () => { remember(); gesture = true; }); input.addEventListener('input', () => { if (!gesture) remember(); set(c, +input.value, false); }); input.addEventListener('change', () => { gesture = false; });
      r.append(input);
    }
    rst.addEventListener('click', () => set(c, c.default));
    let lastTap = 0; lb.addEventListener('pointerup', () => { const t = performance.now(); if (t - lastTap < UI.doubleTap) set(c, c.default); lastTap = t; });
    rows.set(c.id, { r, input, val, rst }); return r;
  }
  function syncRow(c) {
    const x = rows.get(c.id); if (!x) return; const v = controlValue(spec, c), moved = v !== c.default;
    x.r.classList.toggle('moved', moved); x.rst.disabled = !moved;
    if (c.kind === 'color') { x.input.value = v; x.val.textContent = v; x.r.querySelectorAll('.chip').forEach((ch) => ch.classList.toggle('on', ch.dataset.v === v)); }
    else if (c.kind === 'choice') { x.val.textContent = label(v); x.input.querySelectorAll('.chip').forEach((ch) => ch.classList.toggle('on', ch.dataset.v === v)); }
    else { if (+x.input.value !== v) x.input.value = String(v); x.val.textContent = fmt(c, v); x.r.classList.toggle('beyond', c.kind === 'morph' && Math.abs(v) > 1); }
  }
  function renderTab() {
    tabs.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    list.replaceChildren(); rows.clear();
    const g = groups.find((x) => x.id === tab), secs = UI.sections[tab], used = new Set();
    if (secs) for (const [t, test] of secs) { const cs = g.controls.filter((c) => !used.has(c.id) && test(c)); if (!cs.length) continue; list.append(el('div', 'sec', t)); for (const c of cs) { used.add(c.id); list.append(rowFor(c)); } }
    const rest = g.controls.filter((c) => !used.has(c.id)); if (rest.length && secs) list.append(el('div', 'sec', 'More'));
    for (const c of rest) list.append(rowFor(c));
    for (const c of g.controls) syncRow(c);
    const off = g.controls.filter((c) => !drawn(c, targets)).length;
    note.textContent = `${CONTROLS.length} controls · this tab ${g.controls.length}${off ? `, ${off} not drawn yet` : ''}`;
  }
  function setSpec(s, record = true) { if (record) remember(); spec = { kind: 'character', version: 2, ...clampCharacter(s, CONTROLS) }; renderTab(); rebuildSoon(); }
  tabs.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; renderTab(); } });
  bUndo.addEventListener('click', () => { if (!past.length) return; future.push(JSON.stringify(spec)); setSpec(JSON.parse(past.pop()), false); syncUndo(); });
  bRedo.addEventListener('click', () => { if (!future.length) return; past.push(JSON.stringify(spec)); setSpec(JSON.parse(future.pop()), false); syncUndo(); });
  bResetTab.addEventListener('click', () => { remember(); const g = groups.find((x) => x.id === tab); let s = spec; for (const c of g.controls) { const b = bag(c); s = { ...s, [b]: { ...s[b], [c.id]: c.default } }; } setSpec(s, false); });
  const randOpts = () => ({ wildness: wild, from: spec, options: Object.fromEntries(CONTROLS.filter((c) => c.kind === 'choice' && !c.options).map((c) => [c.id, options(c)])), keepChoices: wild < 0.15 });
  bRandTab.addEventListener('click', () => setSpec(randomCharacter(rnd, { ...randOpts(), groups: [tab] }, CONTROLS)));
  bDice.addEventListener('click', () => setSpec(randomCharacter(rnd, randOpts(), CONTROLS)));
  const lean = () => ({ kind: 'character', version: 2, seed: S.seed, body: S.body, ...characterDiff(spec, CONTROLS) });
  const saved = () => { try { return JSON.parse(localStorage.getItem(UI.storageKey) || '[]'); } catch { return []; } };
  const keepSaved = (a) => { try { localStorage.setItem(UI.storageKey, JSON.stringify(a.slice(0, UI.maxSaved))); } catch { /* storage off */ } };
  const card = (t, sub, run) => { const b = btn(''); b.append(el('b', null, t), el('span', null, sub)); b.addEventListener('click', () => { run(); closeSheet(); }); return b; };
  /** A stock look: its fitted design (designs/looks, tools/fit_looks.mjs), or the unfitted seed face if that won't load. */
  async function loadLook(L) {
    setState({ body: L.body, sex: L.sex === 'female' ? 'f' : 'm', ...LAB.heads.view, ...(LAB.dressed[S.outfit] ? { outfit: LAB.dressed[S.outfit] } : {}) });
    try { const r = await fetch(new URL(`${LOOKS_DIR}${L.id}.json`, import.meta.url)); if (!r.ok) throw new Error(`HTTP ${r.status}`); const d = await r.json(); measureNorm = d.normId || measureNorm; setSpec(d.spec); }
    catch { setSpec(lookSpec(L)); }
  }
  bMeasure.addEventListener('click', () => openSheet((s) => {
    s.append(el('h3', null, 'Measure'), el('p', 'note', 'This face at rest, in mm, against a published norm (SD: standard deviations from its mean). Yellow markers show the landmarks. Ear norms are unverified; NAW and AA width SDs borrow the Kenyan SD.'));
    const tbl = el('div', 'measure'), fill = () => {
      const m = landmarks(true), N = HEAD_NORMS[measureNorm]; tbl.replaceChildren(); if (!m) return;
      const sc = normScore(m, N);
      for (const [k, label] of Object.entries(MEASURES)) { const r = el('div', 'mrow'), z = sc.z[k]; r.append(el('span', null, label), el('b', null, `${m[k]}`), el('span', 'soft', N[k] ? `${N[k][0]} ± ${N[k][1]}` : '—'), el('span', z == null ? 'soft' : Math.abs(z) > 2 ? 'bad' : Math.abs(z) > 1 ? 'warn' : 'ok', z == null ? '' : `${z > 0 ? '+' : ''}${z} SD`)); tbl.append(r); }
      tbl.append(el('p', 'note', `Overall ${sc.rms} SD (root mean square).`));
    };
    const norms = segOf(Object.keys(HEAD_NORMS).map((k) => [k, HEAD_NORMS[k].label.replace(', male', ' ♂').replace(', female', ' ♀')]), measureNorm, (k) => { measureNorm = k; norms.sync(k); fill(); });
    field(s, 'Norm', norms); s.append(tbl);
    const off = btn('Hide markers', 'btn'); off.addEventListener('click', () => { landmarks(false); closeSheet(); }); const a = el('div', 'foot'); a.append(off); s.append(a);
    fill();
  }));
  bLooks.addEventListener('click', () => openSheet((s) => {
    s.append(el('h3', null, 'Looks'));
    s.append(el('div', 'sec', 'Ten looks'), el('p', 'note', 'Stock men and women across ages and styles (src/looks.js): seeded faces with the hair and beard pinned.'));
    const gL = el('div', 'cards'); s.append(gL);
    for (const L of LOOKS) gL.append(card(L.label, `${L.profile.replace(/_/g, ' ')} · ${L.body}`, () => loadLook(L)));
    s.append(el('div', 'sec', 'Random face from a seed'), el('p', 'note', 'Any seed on a body build (the engine\'s faceSpec).'));
    const seedIn = el('input'); seedIn.type = 'number'; seedIn.value = String(S.seed); seedIn.min = '0';
    const ageIn = el('input'); ageIn.type = 'number'; ageIn.value = String(S.age); ageIn.min = '0'; ageIn.max = String(LAB.ages.max);
    field(s, 'Seed', seedIn); field(s, 'Age (0: seed\'s)', ageIn);
    const bodies = segOf(LAB.bodies.map((b) => [b, b]), S.body, (b) => { S.body = b; bodies.sync(b); }); field(s, 'Body type', bodies);
    const sexes = segOf(Object.keys(LAB.sexes).map((k) => [k, k === 'f' ? 'Woman' : 'Man']), S.sex, (k) => { S.sex = k; if (k === 'f' && LAB.dressed[S.outfit]) S.outfit = LAB.dressed[S.outfit]; sexes.sync(k); fillSeeds(+g1.dataset.from || S.seed); }); field(s, 'Sex', sexes);
    const go = btn('New face from seed', 'btn pri'); go.addEventListener('click', () => { S.seed = Math.max(0, +seedIn.value | 0); S.age = Math.max(0, Math.min(LAB.ages.max, +ageIn.value | 0)); setSpec(seedSpec()); closeSheet(); syncUrl(); });
    const next = btn('Next 12 seeds', 'btn'); const g1 = el('div', 'cards');
    const fillSeeds = (from) => { g1.replaceChildren(); for (let i = 0; i < 12; i++) { const sd = from + i, f = faceSpec(sd, { build: S.body, sex: LAB.sexes[S.sex] }); g1.append(card(`Seed ${sd}`, `${f.age} · ${Object.keys(f.ancestry).join(' / ').replace(/_/g, ' ')}`, () => { S.seed = sd; setSpec(seedSpec()); syncUrl(); })); } };
    next.addEventListener('click', () => fillSeeds(+g1.dataset.from + 12 || S.seed + 12)); g1.dataset.from = String(S.seed); fillSeeds(S.seed);
    const a1 = el('div', 'foot'); a1.append(go, next); s.append(a1, g1);
    const mine = saved(); s.append(el('div', 'sec', `Saved on this device (${mine.length})`));
    const g2 = el('div', 'cards'); for (const m of mine) g2.append(card(m.name || 'Untitled', `seed ${m.spec?.seed ?? '?'}`, () => setSpec(m.spec))); s.append(g2);
    const acts = el('div', 'foot'), bSave = btn('Save this look', 'btn'), bDown = el('a', 'btn', 'Download'), bUp = btn('Upload', 'btn'), file = el('input');
    file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true;
    bSave.addEventListener('click', () => { keepSaved([{ name: `Seed ${S.seed} · ${new Date().toLocaleString()}`, spec: lean() }, ...saved()]); closeSheet(); });
    bDown.href = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(lean(), null, 1))}`; bDown.download = `look_seed_${S.seed}.json`; bDown.style.lineHeight = '36px';
    bUp.addEventListener('click', () => file.click());
    file.addEventListener('change', () => { const f = file.files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(String(rd.result)); if (d?.kind !== 'character') throw new Error('not a character design'); setSpec(d); closeSheet(); } catch (err) { s.append(el('p', 'note', `That file isn't a character design (${String(err.message || err).slice(0, 60)}).`)); } }; rd.readAsText(f); });
    acts.append(bSave, bDown, bUp, file); s.append(acts);
  }));
  bRow.addEventListener('click', () => openSheet((s) => {
    const row = lean(); s.append(el('h3', null, 'This look as one row'), el('p', 'note', `${Object.keys(row.values || {}).length + Object.keys(row.colors || {}).length + Object.keys(row.choices || {}).length} values differ from the defaults; everything else is the default. This JSON rebuilds the same person.`));
    const ta = el('textarea'); ta.value = JSON.stringify(row, null, 1); ta.readOnly = true; s.append(ta);
    const c = btn('Copy', 'btn pri'); c.addEventListener('click', () => navigator.clipboard?.writeText(ta.value)); s.append(c);
  }));
  syncUndo(); renderTab();
  return { renderTab, setSpec, set: (id, v) => set(CONTROLS.find((c) => c.id === id), v), get tab() { return tab; }, set tab(t) { tab = t; renderTab(); }, past: () => past.length };
})();

// ---------- Inspect (world_builder's inspector, every function)
let inspectUI = null;
inspectUI = (() => {
  const P = panes.inspect, speedName = (s) => ({ 1: '1×', 0.5: '½×', 0.25: '¼×', 0.125: '⅛×' })[s] ?? `${s}×`;
  const bar = el('div', 'bar'), bPrevFlag = btn('⏮', 'btn', 'Previous flagged frame'), bBack = btn('◀', 'btn', 'One frame back'), bPlay = btn('❚❚', 'btn pri', 'Play or pause'), bFwd = btn('▶', 'btn', 'One frame forward'), bNextFlag = btn('⏭', 'btn', 'Next flagged frame');
  const bSpeed = btn('1×', 'btn', 'Speed'), bFold = btn('⌄', 'btn', 'Fold to the play bar'), bClear = btn('Clear', 'btn', 'Only the person (H)');
  bar.append(bPrevFlag, bBack, bPlay, bFwd, bNextFlag, bSpeed, bFold, bClear);
  const scrub = el('input', 'scrub'); scrub.type = 'range'; scrub.min = '0'; scrub.step = '1';
  const strip = el('canvas', 'strip'); strip.height = 36;
  const body = el('div', 'pane-body'), readEl = el('div'), flagEl = el('p', 'note');
  P.append(bar, scrub, strip, body); body.append(readEl, flagEl);
  const views = segOf(Object.entries(LAB.cameras).filter(([, c]) => c.group === 'view').map(([k, c]) => [k, c.label]), S.cam, (k) => setState({ cam: k }));
  field(body, 'View', views);
  const actSel = el('select'), fromSel = el('select');
  for (const a of ACTIONS) { const o = el('option', null, FOOTBALL_ACTION_LABELS[a] || a); o.value = a; actSel.append(o); }
  { const o = el('option', null, '— none —'); o.value = ''; fromSel.append(o); } for (const a of ACTIONS) { const o = el('option', null, FOOTBALL_ACTION_LABELS[a] || a); o.value = a; fromSel.append(o); }
  actSel.value = I.action; fromSel.value = I.from;
  field(body, 'Motion', actSel); field(body, 'From (blend)', fromSel);
  const phaseOut = el('span', 'note'); const phaseIn = range(0, 3, 0.05, I.phase, (x) => { I.phase = x; phaseOut.textContent = `${x.toFixed(2)} s`; scan(); });
  field(body, 'Blend after', phaseIn, phaseOut);
  const clothes = el('div', 'chips'); field(body, 'Garments', clothes);
  const xray = segOf([['off', 'Off'], ['body', 'Body'], ['wire', 'Wire'], ['both', 'Both']], I.xray, (v) => { I.xray = v; applyLook(); sync(); }); field(body, 'X-ray', xray);
  const bSkel = btn('Skeleton', 'chip'), bPlant = btn('Planting', 'chip'), bLean = btn('Lean', 'chip'); const ov = el('div', 'chips'); ov.append(bSkel, bPlant, bLean); field(body, 'Overlay / corrections', ov);
  const masks = segOf([['on', 'On'], ['off', 'Off'], ['both', 'Side by side']], I.masks, (v) => { I.masks = v; rebuild(); }); field(body, 'Masks', masks);
  body.append(el('p', 'note', 'Masks: the skin under the gear is cut away (coverBody); Off shows the whole body under it, Side by side shows both. Corrections are the motion layers the engine adds at runtime: foot planting (two-bone IK) and the lean.'));
  const stepFrame = (d) => { I.playing = false; const n = frames(); I.T = ((((frameAt(I.T) + d) % n) + n) % n) / INSPECT.fps; poseAt(I.T); sync(); };
  const gotoFrame = (f) => { I.playing = false; I.T = f / INSPECT.fps; poseAt(I.T); sync(); };
  bPlay.addEventListener('click', () => { I.playing = !I.playing; if (I.playing) I.T = frameAt(I.T) / INSPECT.fps; sync(); });
  bBack.addEventListener('click', () => stepFrame(-1)); bFwd.addEventListener('click', () => stepFrame(1));
  bPrevFlag.addEventListener('click', () => { const f = nextFlag(flags, frameAt(I.T), frames(), -1); if (f != null) gotoFrame(f); });
  bNextFlag.addEventListener('click', () => { const f = nextFlag(flags, frameAt(I.T), frames(), 1); if (f != null) gotoFrame(f); });
  bSpeed.addEventListener('click', () => { I.speed = INSPECT.speeds[(INSPECT.speeds.indexOf(I.speed) + 1) % INSPECT.speeds.length]; sync(); });
  bFold.addEventListener('click', () => setUi(I.ui === 'bar' ? 'full' : 'bar')); bClear.addEventListener('click', () => setUi('clear'));
  scrub.addEventListener('input', () => gotoFrame(+scrub.value));
  strip.addEventListener('click', (e) => { const r = strip.getBoundingClientRect(), n = reads.length; if (n) gotoFrame(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); });
  actSel.addEventListener('change', () => { I.action = actSel.value; I.T = 0; scan(); sync(); });
  fromSel.addEventListener('change', () => { I.from = fromSel.value; I.T = 0; scan(); sync(); });
  bSkel.addEventListener('click', () => { I.skel = !I.skel; applyLook(); sync(); });
  bPlant.addEventListener('click', () => { I.plant = !I.plant; scan(); sync(); });
  bLean.addEventListener('click', () => { I.lean = !I.lean; scan(); sync(); });
  clothes.addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (!b) return; const k = b.dataset.part; I.hidden.has(k) ? I.hidden.delete(k) : I.hidden.add(k); applyLook(); sync(); });
  function chips() { clothes.replaceChildren(); for (const p of parts) { const b = btn(p.label, 'chip'); b.dataset.part = p.key; clothes.append(b); } sync(); }
  const sgn = (x, u = '') => (x > 0 ? '+' : '') + x.toFixed(1) + u;
  const jumpAt = (f, leg) => f != null && flags.jump.some((j) => j.f === f && j.leg === leg);
  function readout(r, f, n) {
    readEl.replaceChildren(); if (!r) { readEl.append(el('p', 'note', 'No legs to read.')); return; }
    const g = el('div', 'grid'), cell = (t, cls) => g.append(el('span', cls, t)), line = (name, a, b, bad) => { cell(name, 'k'); cell(a, bad?.[0] ? 'bad' : ''); cell(b, bad?.[1] ? 'bad' : ''); };
    cell('', 'h'); cell('Left', 'h l'); cell('Right', 'h r');
    line('Knee bend', `${r.L.knee.toFixed(1)}°`, `${r.R.knee.toFixed(1)}°`);
    line('Foot yaw (+ out)', sgn(r.L.yaw, '°'), sgn(r.R.yaw, '°'), [jumpAt(f, 'L'), jumpAt(f, 'R')]);
    line('From centreline', sgn(r.L.off, ' cm'), sgn(r.R.off, ' cm'), [r.L.off < 0, r.R.off < 0]);
    line('Knee off hip-ankle', sgn(r.L.kneeOut, ' cm'), sgn(r.R.kneeOut, ' cm'));
    const s = el('p', 'sum'); s.textContent = `Hips ${r.hip.toFixed(1)} cm · feet ${r.width.toFixed(1)} cm apart · ${f == null ? 'playing' : `frame ${f}/${n - 1}`}${r.cross ? ' · FOOT CROSSES' : ''}`; if (r.cross) s.classList.add('bad');
    readEl.append(g, s);
  }
  function flagText() {
    const runs = (list) => { const out = []; for (const f of list) { const l = out[out.length - 1]; if (l && f === l[1] + 1) l[1] = f; else out.push([f, f]); } return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', '); };
    const c = flags.cross.length ? `A foot's middle crosses the centreline: frames ${runs(flags.cross)}` : "No foot's middle crosses the centreline";
    const j = flags.jump.length ? `Yaw jumps over ${INSPECT.yawJump}°: ${flags.jump.map((x) => `f${x.f} ${x.leg} ${sgn(x.d, '°')}`).join(', ')}` : `No foot yaw jump over ${INSPECT.yawJump}°`;
    flagEl.textContent = `${c}. ${j}.`;
  }
  function drawStrip(f) {
    const n = reads.length, w = strip.clientWidth || 300, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (strip.width !== Math.round(w * dpr)) strip.width = Math.round(w * dpr);
    const x = strip.getContext('2d'), W = strip.width, H = strip.height; x.clearRect(0, 0, W, H); if (!n) return;
    const cw = W / n, jumps = new Set(flags.jump.map((j) => j.f)), cross = new Set(flags.cross);
    for (let i = 0; i < n; i++) {
      const both = cross.has(i) && jumps.has(i);
      x.fillStyle = cross.has(i) ? '#ff5b4d' : jumps.has(i) ? '#f2b64e' : 'rgba(255,255,255,.12)';
      x.fillRect(i * cw + 1, both ? H / 2 : 4, Math.max(1, cw - 2), both ? H / 2 - 4 : H - 8);
      if (both) { x.fillStyle = '#f2b64e'; x.fillRect(i * cw + 1, 4, Math.max(1, cw - 2), H / 2 - 4); }
    }
    if (f != null) { x.strokeStyle = '#fff'; x.lineWidth = 2 * dpr; x.strokeRect(f * cw + 1, 1, Math.max(2, cw - 2), H - 2); }
  }
  let lastF = -1;
  function tick() { const f = frameAt(I.T); if (f !== lastF || !I.playing) { readout(fig ? readLegs(joints(fig), INSPECT) : null, I.playing ? null : f, frames()); drawStrip(I.playing ? null : f); scrub.value = String(f); lastF = f; } }
  function sync() {
    const on = (b, v) => { b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', String(!!v)); };
    bPlay.textContent = I.playing ? '❚❚' : '▶︎'; bSpeed.textContent = speedName(I.speed); scrub.max = String(frames() - 1);
    views.sync(S.cam); xray.sync(I.xray); masks.sync(I.masks); on(bSkel, I.skel); on(bPlant, I.plant); on(bLean, I.lean);
    phaseIn.disabled = !I.from; phaseOut.textContent = `${I.phase.toFixed(2)} s`;
    clothes.querySelectorAll('[data-part]').forEach((b) => on(b, !I.hidden.has(b.dataset.part)));
    bFold.textContent = I.ui === 'bar' ? '☰' : '⌄'; flagText(); lastF = -1; tick();
  }
  return { sync, chips, tick, gotoFrame };
})();
const onKey = (e) => { if (e.target.closest?.('input,select,textarea') || e.key.toLowerCase() !== 'h' || e.metaKey || e.ctrlKey || e.altKey) return; setUi(I.ui === 'clear' ? prevUi : 'clear'); };
window.addEventListener('keydown', onKey);
let prevUi = I.ui === 'clear' ? 'full' : I.ui;
function setUi(u) { if (u !== 'clear') { prevUi = u; try { localStorage.setItem(UI.uiKey, u); } catch { /* storage off */ } } I.ui = u; if (u === 'bar') mode = 'inspect'; syncAll(); }
$('show').addEventListener('click', () => setUi(prevUi));

// ---------- Look (close-up tools)
const look = (() => {
  const P = panes.look;
  const frames2 = segOf(Object.entries(LAB.cameras).filter(([, c]) => c.group !== 'view').map(([k, c]) => [k, c.label]), S.cam, (k) => setState({ cam: k }));
  field(P, 'Framing', frames2);
  const mmOut = el('span', 'note'); const mmIn = range(0, 200, 1, S.mm, (x) => setState({ mm: x })); field(P, 'Lens (mm, 0 auto)', mmIn, mmOut);
  const orbitIn = range(-180, 180, 1, S.orbit, (x) => setState({ orbit: x })); field(P, 'Orbit', orbitIn);
  const tiltIn = range(-60, 60, 1, S.tilt, (x) => setState({ tilt: x })); field(P, 'Tilt', tiltIn);
  const zoomIn = range(0.2, 5, 0.01, S.zoom, (x) => setState({ zoom: x })); field(P, 'Zoom', zoomIn);
  const bRe = btn('Re-frame', 'btn', 'Back to the framing after a drag'); bRe.addEventListener('click', () => { free = false; placeCamera(); }); P.append(bRe);
  const lights = segOf(Object.entries(LAB.lights).map(([k, l]) => [k, l.label]), S.light, (k) => setState({ light: k })); field(P, 'Light', lights);
  const turnIn = range(-180, 180, 1, S.turn, (x) => setState({ turn: x })); field(P, 'Light turn', turnIn);
  const expIn = range(LAB.exposure.min, LAB.exposure.max, 0.01, S.exp, (x) => setState({ exp: x })); field(P, 'Exposure', expIn);
  const bgIn = el('input'); bgIn.type = 'color'; bgIn.value = S.bg; bgIn.addEventListener('input', () => setState({ bg: bgIn.value })); field(P, 'Background', bgIn);
  P.append(el('div', 'sec', 'Techniques (A/B)'));
  const exprSeg = segOf(LAB.expressions.map((c) => [c, c]), S.expr, (v) => setState({ expr: v })); field(P, 'Expression', exprSeg);
  const techs = {}; for (const [k, t] of Object.entries(LAB.techniques)) { techs[k] = segOf(t.choices.map((c) => [c, c]), S[k], (v) => setState({ [k]: v })); field(P, t.label, techs[k]); }
  const bodies = segOf(LAB.bodies.map((b) => [b, b]), S.body, (b) => { setState({ body: b }); design.setSpec(seedSpec()); }); field(P, 'Body type', bodies);
  const sexes = segOf(Object.keys(LAB.sexes).map((k) => [k, k === 'f' ? 'Woman' : 'Man']), S.sex, (k) => { setState({ sex: k, ...(k === 'f' && LAB.dressed[S.outfit] ? { outfit: LAB.dressed[S.outfit] } : {}) }); design.setSpec(seedSpec()); }); field(P, 'Sex (seeded faces)', sexes);
  const outfits = segOf(LAB.outfits.map((o) => [o, o]), S.outfit, (o) => setState({ outfit: o })); field(P, 'Outfit', outfits);
  const pals = segOf(LAB.uniforms.palettes.map((k) => [k, k === 'cut' ? 'Cut' : uniforms.palettes[k].label]), S.pal, (k) => setState({ pal: k })); field(P, 'Uniform palette', pals);
  const ranks = segOf(LAB.uniforms.ranks.map((k) => [k, k === 'cut' ? 'Cut' : uniforms.ranks[k].label]), S.rank, (k) => setState({ rank: k })); field(P, 'Uniform rank', ranks);
  P.append(el('div', 'sec', 'Compare'));
  const refIn = el('input'); refIn.type = 'file'; refIn.accept = 'image/*'; field(P, 'Reference photo', refIn);
  const img = $('refimg'), box = $('refbox'); let refUrl = null, pinUrl = null;
  refIn.addEventListener('change', () => { const f = refIn.files?.[0]; if (!f) return; if (refUrl) URL.revokeObjectURL(refUrl); refUrl = URL.createObjectURL(f); I.refSrc = 'ref'; if (I.compare === 'off') I.compare = 'side'; show(); });
  const bPin = btn('Pin A (this frame)', 'btn'); bPin.addEventListener('click', () => { pinUrl = canvas.toDataURL('image/png'); I.refSrc = 'pin'; if (I.compare === 'off') I.compare = 'wipe'; show(); });
  const src = segOf([['ref', 'Reference'], ['pin', 'Pinned A']], I.refSrc, (v) => { I.refSrc = v; show(); });
  const cmp = segOf([['off', 'Off'], ['side', 'Side'], ['wipe', 'Wipe'], ['onion', 'Onion']], I.compare, (v) => { I.compare = v; show(); });
  const wipeIn = range(0, 100, 1, I.wipe, (x) => { I.wipe = x; show(); }), opIn = range(0, 1, 0.01, I.refOpacity, (x) => { I.refOpacity = x; show(); });
  P.append(bPin); field(P, 'Compare with', src); field(P, 'Mode', cmp); field(P, 'Wipe', wipeIn); field(P, 'Onion opacity', opIn);
  function show() {
    const url = I.refSrc === 'pin' ? pinUrl : refUrl; box.hidden = I.compare === 'off' || !url; if (box.hidden) return;
    img.src = url; box.className = `refbox${I.compare === 'side' ? ' side' : ''}`;
    img.style.clipPath = I.compare === 'wipe' ? `inset(0 0 0 ${I.wipe}%)` : 'none'; img.style.opacity = I.compare === 'onion' ? String(I.refOpacity) : '1';
    src.sync(I.refSrc); cmp.sync(I.compare);
  }
  P.append(el('div', 'sec', 'Output'));
  const out = el('div', 'foot'), bPng = btn('Export PNG', 'btn pri'), bLink = btn('Copy link', 'btn');
  bPng.addEventListener('click', () => { const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = `closeup_${stateQuery(S).replace(/[&=]/g, '_') || 'default'}.png`; a.click(); });
  bLink.addEventListener('click', () => navigator.clipboard?.writeText(location.href)); out.append(bPng, bLink); P.append(out);
  function sync() {
    frames2.sync(S.cam); lights.sync(S.light); bodies.sync(S.body); outfits.sync(S.outfit); pals.sync(S.pal); ranks.sync(S.rank); for (const [k, g] of Object.entries(techs)) g.sync(S[k]);
    mmIn.value = String(S.mm); mmOut.textContent = `${S.mm || LAB.cameras[S.cam].mm} mm`; orbitIn.value = String(S.orbit); tiltIn.value = String(S.tilt); zoomIn.value = String(S.zoom); turnIn.value = String(S.turn); expIn.value = String(S.exp); bgIn.value = S.bg;
  }
  return { sync, show };
})();


// ---------- Skin (live tuning of FIGURES.skin and the face's light, whole body)
// The engine's defaults, then this device's saved tuning; every change goes straight to the uniforms (no rebuild).
const SKIN_DEF = () => ({ ...JSON.parse(JSON.stringify(FIGURES.skin)), show: false, wrap: [...FACE_RENDER.wrap], sheen: FACE_RENDER.sheen, cheekRough: FACE_RENDER.cheekRough });
let SK = SKIN_DEF();
try { const saved = JSON.parse(localStorage.getItem(UI.skinKey) || 'null'); if (saved) SK = { ...SK, ...saved, regions: { ...SK.regions, ...(saved.regions || {}) } }; } catch { /* storage off */ }
function skinMats(F) {
  const out = new Set();
  F?.root.traverse((m) => { for (const x of [m.material, m.userData?.mat0]) for (const y of [x].flat()) if (y?.userData?.skin) out.add(y); });
  return [...out];
}
function applySkin() {
  stillReset();
  for (const F of [fig, twin]) for (const m of skinMats(F)) {
    setSkin(m, SK);
    const U = m.userData.faceUniforms; if (U) { U.fWrap.value.set(...SK.wrap); U.fShineK?.value.set(SK.sheen, SK.cheekRough); }
  }
  try { localStorage.setItem(UI.skinKey, JSON.stringify(SK)); } catch { /* storage off */ }
}
const skinUI = (() => {
  const P = panes.skin, inputs = [];
  P.append(el('p', 'note', 'Live: every slider changes the skin on the whole body at once. Tuning is kept on this device; Copy gives it as engine config.'));
  const views = segOf([['face', 'Face'], ['skin', 'Cheek'], ['hand', 'Hand'], ['elbow', 'Elbow'], ['knee', 'Knee'], ['body', 'Body']], S.cam, (k) => setState({ cam: k, ...(k === 'face' || k === 'skin' ? {} : { outfit: 'none' }) }));
  field(P, 'Look at', views);
  const show = segOf([['0', 'Off'], ['1', 'On']], SK.show ? '1' : '0', (v) => { SK.show = v === '1'; applySkin(); sync(); }); field(P, 'Show regions', show);
  P.append(el('p', 'note', 'Regions: head red, neck orange, torso grey, arms blue, hands cyan, legs green, feet olive, joints magenta.'));
  const slider = (label, min, max, step, get, set, fmt = (x) => x.toFixed(2)) => {
    const out = el('span', 'val'), r = range(min, max, step, get(), (x) => { set(x); out.textContent = fmt(x); applySkin(); });
    const row = el('div', 'row'); const rst = btn('↺', 'rst', `Reset ${label}`);
    row.append(el('span', 'lbl', label), out, rst, r); P.append(row);
    const item = { r, out, get, fmt, set }; inputs.push(item);
    rst.addEventListener('click', () => { const d = SKIN_DEF(); const tmp = SK; SK = d; const v = get(); SK = tmp; set(v); applySkin(); sync(); });
    out.textContent = fmt(get()); return item;
  };
  P.append(el('div', 'sec', 'Whole body'));
  slider('Pores (strength)', 0, 1.5, 0.01, () => SK.pores, (x) => { SK.pores = x; });
  slider('Pore size (cells per m)', 500, 8000, 50, () => SK.poreCells, (x) => { SK.poreCells = x; }, (x) => x.toFixed(0));
  slider('Pits (higher: fewer)', 0.3, 0.95, 0.01, () => SK.pits, (x) => { SK.pits = x; });
  slider('Grain between pores', 0, 1.5, 0.01, () => SK.grain, (x) => { SK.grain = x; });
  slider('Pore depth (mm)', 0, 5, 0.05, () => SK.depth * 1000, (x) => { SK.depth = x / 1000; });
  slider('Pore roughness', 0, 0.3, 0.005, () => SK.poreRough, (x) => { SK.poreRough = x; });
  slider('Sharpen texture', 0, 1.5, 0.01, () => SK.sharpen, (x) => { SK.sharpen = x; });
  slider('Texture bumps (normal map)', 0, 2, 0.01, () => SK.normalScale, (x) => { SK.normalScale = x; });
  slider('Roughness', 0.2, 0.95, 0.01, () => SK.roughness, (x) => { SK.roughness = x; });
  P.append(el('div', 'sec', 'Per region'));
  let reg = SK.pick || 'hands'; SK.pick = reg;
  const regs = segOf(SKIN_REGIONS.map((k) => [k, k]), reg, (k) => { reg = k; SK.pick = k; applySkin(); sync(); }); P.append(regs);
  P.append(el('p', 'note', 'With Show regions on, the region picked here stays coloured and the rest turn grey.'));
  const R = () => (SK.regions[reg] ||= { pores: 1, size: 1, rough: 0 });
  slider('Pores ×', 0, 2.5, 0.01, () => R().pores, (x) => { R().pores = x; });
  slider('Pore size ×', 0.3, 2.5, 0.01, () => R().size, (x) => { R().size = x; });
  slider('Roughness +', -0.2, 0.3, 0.005, () => R().rough, (x) => { R().rough = x; });
  P.append(el('div', 'sec', 'Light in the skin (face set)'));
  slider('Wrap red', 0, 0.8, 0.01, () => SK.wrap[0], (x) => { SK.wrap[0] = x; });
  slider('Wrap green', 0, 0.8, 0.01, () => SK.wrap[1], (x) => { SK.wrap[1] = x; });
  slider('Wrap blue', 0, 0.8, 0.01, () => SK.wrap[2], (x) => { SK.wrap[2] = x; });
  slider('T-zone sheen', 0, 0.6, 0.01, () => SK.sheen, (x) => { SK.sheen = x; });
  slider('Cheek roughness', 0, 0.3, 0.005, () => SK.cheekRough, (x) => { SK.cheekRough = x; });
  const foot = el('div', 'foot'), bReset = btn('Reset all', 'btn'), bCopy = btn('Copy as config', 'btn pri'), txt = el('textarea'); txt.hidden = true; txt.readOnly = true;
  bReset.addEventListener('click', () => { SK = SKIN_DEF(); applySkin(); sync(); });
  bCopy.addEventListener('click', () => {
    const { show: _s, pick: _p, wrap, sheen, cheekRough, ...skin } = SK;
    const text = `// src/figures.js FIGURES.skin\nskin: ${JSON.stringify(skin)},\n// src/face_config.js FACE_RENDER\nwrap: ${JSON.stringify(wrap)}, sheen: ${sheen}, cheekRough: ${cheekRough},`;
    txt.value = text; txt.hidden = false; navigator.clipboard?.writeText(text).catch(() => {});
  });
  foot.append(bReset, bCopy); P.append(foot, txt);
  function sync() {
    views.sync(S.cam); show.sync(SK.show ? '1' : '0'); regs.sync(reg);
    for (const i of inputs) { const v = i.get(); i.r.value = String(v); i.out.textContent = i.fmt(v); }
  }
  return { sync };
})();


// ---------- head landmarks and measurements (mm) against a published norm
let marks3 = null, measureNorm = 'naw_m';
/** Measure a still copy of the person at rest (no motion), then pin markers to the live head so they ride its motion. */
function landmarks(on) {
  if (marks3) { marks3.parent?.remove(marks3); marks3.traverse((o) => o.geometry?.dispose()); marks3 = null; }
  if (!on || !fig) return null;
  const T = makeFigure(assets, { spec: buildSpec(), face: buildSpec(), device: S.detail, faceDetail: true, level: 0 });
  T.root.updateMatrixWorld(true);
  const m = measureHead(posedPositions(T.meshes.body, T.root), assets.morphs);
  const hT = T.root.getObjectByName('Head'), toHead = hT.matrixWorld.clone().invert().multiply(T.root.matrixWorld);
  marks3 = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: '#ffe14d', depthTest: false }), geo = new THREE.SphereGeometry(0.0018, 10, 8);
  for (const p of Object.values(m.at)) { const s = new THREE.Mesh(geo, mat); s.position.fromArray(p).applyMatrix4(toHead); s.renderOrder = 10; marks3.add(s); }
  fig.root.getObjectByName('Head').add(marks3);
  T.dispose(); return m;
}

// ---------------------------------------------------------------- state changes, URL, sync
function syncUrl() { const q = stateQuery(S); history.replaceState(null, '', q ? `?${q}` : location.pathname); }
function setState(patch) {
  const before = S; S = parseState(stateQuery({ ...S, ...patch })); syncUrl();
  if ('cam' in patch || 'mm' in patch || 'orbit' in patch || 'tilt' in patch || 'zoom' in patch) free = false;
  if (needsRebuild(before, S)) { rebuildSoon(); } else { applyRenderer(); setLights(); applyLook(); placeCamera(); }
  syncAll();
}
function syncAll() {
  stillReset();
  root.dataset.ui = I.ui; $('show').hidden = I.ui !== 'clear';
  modes.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  for (const [k, p] of Object.entries(panes)) p.hidden = k !== mode;
  inspectUI.sync(); look.sync(); skinUI.sync();
}

// ---------------------------------------------------------------- the frame loop
let last = 0, ms = 0;
// the phone check (tools/phone_check.js): always measured (cheap), shown with ?perf=1 or by tapping the stats line
const phone = { show: wantsPhoneCheck(location.search), fps: fpsMeter(), gpu: gpuName(renderer.getContext()), readyMs: null, rate: null };
hud.addEventListener('click', () => { phone.show = !phone.show; });

// "No polygons": project the visible skin's outline edges and measure them in device pixels. Segments past
// LAB.facets.maxPx are where facets show. Occlusion is ignored, so it errs toward flagging.
let facetRead = null, facetAt = 0;
function facets() {
  const m = fig && ['body', 'body_lod1', 'body_lod2'].map((k) => fig.meshes[k]).find((x) => x && x.visible !== false && x.geometry);
  if (!m) return null;
  m.updateWorldMatrix(true, false);
  const g = m.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); pos[3 * i] = v.x; pos[3 * i + 1] = v.y; pos[3 * i + 2] = v.z; }
  const index = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  const W = stageEl.clientWidth * devicePixelRatio, H = stageEl.clientHeight * devicePixelRatio, a = new THREE.Vector3(), b = new THREE.Vector3();
  const lens = [];
  for (const [i, j] of outlineEdges(pos, index, camera.position.toArray())) {
    a.fromArray(pos, 3 * i).project(camera); b.fromArray(pos, 3 * j).project(camera);
    if (Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y)) > 1 || a.z > 1 || b.z > 1) continue;
    lens.push(Math.hypot(((a.x - b.x) * W) / 2, ((a.y - b.y) * H) / 2));
  }
  lens.sort((x, y) => x - y);
  const q = (f) => (lens.length ? lens[Math.min(lens.length - 1, Math.floor(f * lens.length))] : 0);
  return { edges: lens.length, p90: +q(0.9).toFixed(1), max: +q(1).toFixed(1), over: lens.filter((x) => x > LAB.facets.maxPx).length, limit: LAB.facets.maxPx };
}

// Still frames: the composer's scene pass averages jittered frames while nothing moves. It sees the camera itself; the
// lab restarts it on everything else (a state or skin change, any UI input, a new figure, a moving expression, play).
let stillKey = '', stillShown = false;
function stillReset() { composer?.scenePass?.reset(); stillShown = false; }
for (const ev of ['input', 'change', 'pointerdown', 'wheel', 'keydown']) document.addEventListener(ev, stillReset, true);
function stillTick(ew) {
  const p = composer?.scenePass; if (!p) return true;
  const key = `${I.playing}|${fig?.root.uuid}|${twin?.root.uuid}|${ew ? Array.from(ew, (x) => x.toFixed(4)).join(',') : ''}`;
  if (key !== stillKey || p.cameraMoved()) { stillKey = key; stillReset(); } // the camera too: a converged frame isn't drawn, so the pass can't see it move
  p.still = !I.playing;
  if (p.done && stillShown) return false; // converged and on screen (the canvas keeps it): nothing to draw
  stillShown = p.done; return true;
}

let clothMs = null, drawsBeforeReady = 0;
function frame(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
  applyRenderer();
  if (fig && I.playing) { I.T = (I.T + dt * I.speed) % span(); if (I.T < (I.at ?? 0)) startMotion(); poseAt(I.T); for (const F of [fig, twin]) { const c = F?.stepCloth?.(dt * I.speed); if (c) clothMs = c.cost; } }
  const ew = globalThis.__exprW || expressionWeights(S.expr, I.playing ? now / 1000 : null); for (const F of [fig, twin]) F?.setExpression?.(ew); // __exprW: weights set from outside (render scripts); paused: talking's still frame (an open vowel)
  const draw = stillTick(ew);
  if (I.skel && fig) placeMarks();
  placeCard();
  inspectUI.tick();
  gpuPoll(); const began = gpuBegin(); const t0 = performance.now();
  if (composer?.photo) composer.photo.uniforms.seed.value = I.playing ? now * 0.06 : 0; // live grain moves; a still keeps one
  if (!draw) { /* the still frame is done and on screen */ } else if (composer) composer.render(); else renderer.render(scene, camera);
  gpuEnd(began); ms = ms * 0.9 + (performance.now() - t0) * 0.1; addSpan(drawsBeforeReady++ ? 'frames' : 'frame1', t0); // load_marks.js: draw calls until ready
  if (LAB.load.strandsAfterDraw && strandsPending() && fig) { glc.flush(); for (const F of [fig, twin]) if (F) buildPendingStrands(F.root); } // the groom's CPU build while the GPU draws this frame
  const info = renderer.info.render;
  hud.textContent = `${(info.triangles / 1000).toFixed(0)}k tris · ${info.calls} draws · cpu ${ms.toFixed(1)} ms${gpuMs != null ? ` · gpu ${gpuMs.toFixed(1)} ms` : ''} · ${ssUsed.toFixed(2)}× pixels · build ${buildMs.toFixed(0)} ms · ${LAB.cameras[S.cam].label}, ${S.mm || LAB.cameras[S.cam].mm} mm`;
  if (now - facetAt > 1000 && fig) { facetAt = now; facetRead = facets(); }
  if (clothMs != null && S.outfit === 'casual') hud.textContent += ` · cloth ${clothMs.toFixed(1)} ms`;
  if (facetRead) hud.textContent += ` · outline ${facetRead.p90} px p90${facetRead.over ? ` · ${facetRead.over} faceted` : ''}`;
  phone.rate = phone.fps(now) ?? phone.rate; if (phone.readyMs == null && window.__lab.ready()) { phone.readyMs = performance.now(); phone.load = closeBreakdown(loadBreakdown(), phone.readyMs); LOAD_MARKS.on = false; } // the breakdown stops at ready
  if (phone.show) {
    hud.textContent = `${phoneLine({ readyMs: phone.readyMs, fps: phone.rate, dpr: renderer.getPixelRatio(), gpu: phone.gpu, heapMb: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : null })}${phone.load ? ` · ${breakdownLine(phone.load)}` : ''} · ${hud.textContent}`;
  }
  requestAnimationFrame(frame);
}
new ResizeObserver(() => applyRenderer()).observe(stageEl);

// for tests and screenshots
window.__lab = {
  state: () => ({ ...S }), inspect: () => ({ action: I.action, from: I.from, T: I.T, frame: frameAt(I.T), frames: frames(), playing: I.playing, speed: I.speed, xray: I.xray, skel: I.skel, plant: I.plant, lean: I.lean, masks: I.masks, hidden: [...I.hidden], ui: I.ui, parts: parts.map((p) => p.key) }),
  set: (patch) => setState(patch), spec: () => spec, setSpec: (s) => design.setSpec(s), control: (id, v) => design.set(id, v), mode: (m) => { mode = m; syncAll(); },
  action: (a, from = '') => { I.action = a; I.from = from; I.T = 0; scan(); syncAll(); }, frame: (f) => inspectUI.gotoFrame(f), pause: () => { I.playing = false; syncAll(); },
  xray: (x) => { I.xray = x; applyLook(); syncAll(); }, skeleton: (on) => { I.skel = !!on; applyLook(); syncAll(); }, masks: (m) => { I.masks = m; rebuild(); }, hide: (keys) => { I.hidden = new Set(keys); applyLook(); syncAll(); }, ui: (u) => setUi(u),
  reads: () => reads, flags: () => flags, read: () => (fig ? readLegs(joints(fig), INSPECT) : null), ready: () => !!fig && wait.hidden && !rebuildTimer && !strandsPending(), built: () => built, phone: () => ({ readyMs: phone.readyMs, fps: phone.rate, gpu: phone.gpu, load: phone.load ?? loadBreakdown() }),
  facets: () => facets(),
  probe: () => probe(),
  still: () => { const p = composer?.scenePass; return p ? { frames: p.frames, of: p.accumulate, samples: p.samples, done: p.done } : null; },
  landmarks: (on = true) => { const m = landmarks(on); return m && { ...m, at: undefined }; },
  skinDebug: () => { const o = []; fig?.root.traverse((m) => { if (m.isMesh) { const a = m.geometry.attributes; o.push({ n: m.name, vis: m.visible, skin: !!m.material?.userData?.skin, face: !!m.material?.userData?.faceUniforms, A: !!a.skRegA, rest: !!a.frest, show: m.material?.userData?.skin?.skShow?.value, sample: a.skRegA ? [...a.skRegA.array.slice(0, 8)].map((x) => +x.toFixed(2)) : null }); } }); return o; },
  undrawn: () => CONTROLS.filter((c) => !drawn(c, targets)).map((c) => c.id), counts: () => ({ controls: CONTROLS.length, drawn: CONTROLS.filter((c) => drawn(c, targets)).length }),
};
wait.textContent = 'Building the figure…';
addSpan('ui', ui0); // the panels
applyRenderer(true); rebuild(); syncAll();
if (LAB.load.warm) await timed('warm', () => warmPrograms(renderer, scene, camera, { target: composer?.scenePass?.target ?? null }));
requestAnimationFrame(frame);
