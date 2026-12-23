// Army lab: two sides on a daylight ground, sun with shadows. tools/army_lab.html?units=600&data=synthetic|castle
//   ?data=cavalry: the castle's toy lancers (their own caps and wider ranks)
//   &cam=near|game|wide &action=<ARMY_ACTIONS> &kind=<name> &level=0|1|2 &scale=1.25 &w=&h=
// Headless: window.__lab.shot({ cam, t, action, kind, level, units }) -> { url (jpeg), stats, programs, calls, triangles }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ARMY_ACTIONS, checkArmyBudget, createArmy, readArmyData } from '../src/army.js';

const LAB = {
  sides: ['#2f6fde', '#d8432f'], ground: '#8b9174', sky: '#c9ccc8', sun: 2.5, hemi: 0.75, exposure: 0.92, scale: 1.25,
  env: 0.55, // share of a room environment's light (the plastic's soft sheen)
  data: 'kits/castle/soldiers/assets/army',
  cams: { // [position, look at, vertical fov]
    near: [[2.6, 3.2, 7.4], [0, 1.1, 0], 36],
    game: [[-20, 26, 36], [0, 0, 0], 42],
    wide: [[-34, 46, 62], [0, 0, 0], 42],
  },
  cavalry: { data: 'kits/castle/soldiers/cavalry/assets/cavalry', caps: [3000, 800, 160], spacing: [2.6, 3.4], near: 2.6 },
  spacing: [1.7, 1.9], shadowSpan: 36, shadowMap: 2048, fps: 30,
};
const Q = new URLSearchParams(location.search);
if (Q.get('data') === 'cavalry') { LAB.data = LAB.cavalry.data; LAB.spacing = LAB.cavalry.spacing; }
const W = +Q.get('w') || innerWidth, H = +Q.get('h') || innerHeight;

async function load() {
  if (Q.get('data') === 'castle' || Q.get('data') === 'cavalry') {
    const [json, bin] = await Promise.all(['json', 'bin'].map(async (e) => {
      const r = await fetch(`../${LAB.data}.${e}`);
      if (!r.ok) throw new Error(`no ${LAB.data}.${e} (${r.status}): bake the soldiers first`);
      return e === 'json' ? r.json() : r.arrayBuffer();
    }));
    return readArmyData(json, bin);
  }
  const { synthArmy } = await import('../tests/army_synth.mjs');
  const s = synthArmy();
  return readArmyData(s.json, s.buffer);
}

const data = await load();
const caps = Q.get('data') === 'cavalry' ? { triCaps: LAB.cavalry.caps } : undefined;
try { checkArmyBudget(data, caps); } catch (e) { console.warn(e.message); }
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = LAB.exposure;
const scene = new THREE.Scene(); scene.background = new THREE.Color(LAB.sky);
const sun = new THREE.DirectionalLight('#fff3df', LAB.sun);
sun.position.set(-18, 40, 34); sun.castShadow = true; sun.shadow.mapSize.setScalar(LAB.shadowMap);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(new THREE.HemisphereLight('#f3f6ff', '#8a8268', LAB.hemi), sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: LAB.ground, roughness: 0.95 }));
ground.receiveShadow = true; scene.add(ground);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env; ground.material.envMapIntensity = LAB.env * 0.7;
const camera = new THREE.PerspectiveCamera(40, W / H, 0.3, 600);

let army = null;
/** Where man i of n stands: two blocks face to face; the first few in the middle of the view. */
function place(i, n, near) {
  const k = Q.get('data') === 'cavalry' ? LAB.cavalry.near : 1.5;
  if (near) return { x: (i % 4 - 1.5) * k + (i >= 4 ? 0.7 : 0), z: -Math.floor(i / 4) * (k + 0.3), heading: +(Q.get('heading') ?? 0.35), side: i % 4 < 2 ? 0 : 1 };
  const side = i & 1, j = i >> 1, cols = Math.max(4, Math.round(Math.sqrt(n * 1.6))), row = Math.floor(j / cols);
  return { x: (j % cols - (cols - 1) / 2) * LAB.spacing[0] + Math.sin(i * 7.3) * 0.25, z: (side ? -1 : 1) * (1.6 + row * LAB.spacing[1]) + Math.sin(i * 3.1) * 0.25, heading: side ? 0 : Math.PI, side, row };
}

function shot({ cam = Q.get('cam') || 'game', t = 1.3, action = Q.get('action'), kind = Q.get('kind'), level = Q.get('level'), units = +Q.get('units') || 600, then = null, after = 0 } = {}) {
  const near = cam === 'near', n = near ? Math.min(units, 8) : units;
  if (army) army.dispose();
  army = createArmy(data, { max: Math.max(700, n), sides: LAB.sides, scale: +Q.get('scale') || LAB.scale });
  army.material.envMapIntensity = LAB.env;
  scene.add(army.group);
  if (level !== null && level !== undefined && level !== '') Object.assign(army.cfg, { nearPx: +level === 0 ? 0 : Infinity, middlePx: +level === 2 ? Infinity : 0, trisBudget: Infinity });
  const [pos, look, fov] = LAB.cams[cam] ?? cam;
  camera.position.set(...pos); camera.lookAt(...look); camera.fov = fov; camera.updateProjectionMatrix();
  const span = near ? 8 : LAB.shadowSpan;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 160 });
  sun.shadow.camera.updateProjectionMatrix();
  const nK = data.kinds.length;
  const frame = (act) => {
    army.begin(1 / LAB.fps);
    for (let i = 0; i < n; i++) {
      const p = place(i, n, near), k = kind ? data.kindIndex[kind] : (near ? i % nK : Math.floor(i / 2) % nK);
      // a battle by default: the front two ranks fight, a few fall, the rest march up
      const a = act ?? (near ? ['hold', 'march', 'run', 'attack'][i % 4] : p.row < 2 ? (i % 11 === 3 ? 'fall' : 'attack') : p.row < 4 ? 'run' : 'march');
      army.put(i, k, p.side, p.x, 0, p.z, p.heading, ARMY_ACTIONS.indexOf(a), a === 'run' ? 3 : 1.3, -1);
    }
  };
  for (let f = 0; f < Math.round(t * LAB.fps); f++) frame(action);
  for (let f = 0; f < Math.round(after * LAB.fps) || (then && f < 1); f++) frame(then ?? action);
  frame(then ?? action);
  army.end(camera, H);
  renderer.render(scene, camera);
  const info = { stats: { ...army.stats() }, programs: renderer.info.programs.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  document.getElementById('info').textContent = `${info.stats.drawn} drawn, ${info.stats.tris} tris, ${info.stats.draws} army draws, levels ${info.stats.levels}`;
  return { url: renderer.domElement.toDataURL('image/jpeg', 0.93), ...info };
}
window.__lab = { shot, data };
if (!Q.has('headless')) shot();
window.ready = true;
