// The land lab: terrain, water and trees on a made-up map, in Castle Wars' daylight. Each piece is wired up in its own
// use_*.js, so one piece can change without the others. Shots: node tools/land_lab/shot.mjs <view,view> --out <folder>
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sampleGround } from './ground.js';

const Q = new URLSearchParams(location.search), W = +(Q.get('w') || 1400), H = +(Q.get('h') || 900), parts = (Q.get('parts') || 'land,water,trees').split(',');
export const VIEWS = { // camera, target, field of view
  game: [[6, 62, 118], [2, 0, 22], 36], far: [[30, 95, 175], [10, 0, -20], 38], near: [[14, 9, 76], [2, 5, 44], 40],
  cliff: [[52, 9, -22], [74, 8, -66], 42], cliff_game: [[60, 50, 14], [80, 6, -76], 36], shore: [[-36, 7, 44], [-66, -1, 16], 42], lake: [[-60, 46, 88], [-88, -2, 8], 36],
  dunes: [[96, 14, 88], [120, 2, 30], 40], woods: [[-40, 26, -20], [-66, 6, -82], 38], phone: [[4, 74, 96], [0, 0, 14], 40], top: [[0, 330, 1], [0, 0, 0], 60],
};
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 0.92;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#c9ccc8'); scene.fog = new THREE.Fog('#c9ccc8', 130, 360);
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const hemi = new THREE.HemisphereLight('#f3f6ff', '#8a8268', 1.05), sun = new THREE.DirectionalLight('#fff3df', 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.09; scene.add(hemi, sun, sun.target);
const ground = sampleGround(), lab = { THREE, scene, renderer: r, ground, sun, live: {}, errors: [] }; window.lab = lab;
for (const p of parts) { try { lab.live[p] = await (await import(`./use_${p}.js`)).default(lab); } catch (e) { lab.errors.push(`${p}: ${e.message}`); console.warn(`${p} not drawn: ${e.stack}`); } }

const camera = new THREE.PerspectiveCamera(40, W / H, 0.5, 700);
/** Draw one view at time t (seconds) and hand back a JPEG. o.at: [camera, target, fov] instead of a named view. */
window.shot = (name, t = 2, o = {}) => {
  const [p, q, f] = o.at || VIEWS[name]; camera.position.set(...p); camera.lookAt(...q); camera.fov = f; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sun.target.position.set(q[0], 0, q[2]); sun.position.set(q[0] - 70, 105, q[2] + 70);
  const focus = new THREE.Vector3(...q); for (const k in lab.live) lab.live[k]?.update?.({ t, camera, focus, dt: 1 / 60 });
  r.info.reset(); r.render(scene, camera); lab.info = { calls: r.info.render.calls, triangles: r.info.render.triangles, programs: r.info.programs.length };
  return r.domElement.toDataURL('image/jpeg', 0.92);
};
window.ready = true;
