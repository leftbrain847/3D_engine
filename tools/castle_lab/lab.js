// The castle lab: any piece of kits/castle in the game's daylight, one frame per call. A set file (tools/castle_lab/<set>.js) exports scenes: { name: (ctx) => ({ from, to, fov }) },
// where ctx = { THREE, scene, shapePen, mats: { blue, red }, level, add(geometry, x, y, z, ry, side), person(x, y, z), q }. Rendered by shot.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { shapePen } from '../../src/shape_pen.js';
import { castleTexture, castleMaterial, bakeShade } from '../../kits/castle/index.js';

const LAB = { bg: '#c9ccc8', fog: [130, 360], ground: '#8b9174', sun: ['#fff3df', 2.7, [-70, 105, 85]], hemi: ['#f3f6ff', '#8a8268', 1.05], env: 0.4, exposure: 0.92, shadow: 2048, person: 1.8 * 1.25 };
const Q = new URLSearchParams(location.search), W = +(Q.get('w') ?? 900), H = +(Q.get('h') ?? 700);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = LAB.exposure;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture, tex = castleTexture(THREE, +(Q.get('tex') ?? 256));
const mats = { blue: castleMaterial(THREE, tex, '#2f6fde', { envMapIntensity: LAB.env }), red: castleMaterial(THREE, tex, '#d8432f', { envMapIntensity: LAB.env }) };
const plastic = new THREE.MeshStandardMaterial({ color: '#2f6fde', roughness: 0.42, metalness: 0.02, envMapIntensity: LAB.env * 1.6 });
window.shot = async (set, name, level = 0, q = {}) => {
  const scenes = (await import(`./${set}.js`)).scenes, scene = new THREE.Scene(); scene.background = new THREE.Color(LAB.bg); scene.fog = new THREE.Fog(LAB.bg, ...LAB.fog); scene.environment = env; scene.environmentIntensity = LAB.env; /* three 0.163 and later read it here, older ones on each material */
  scene.add(new THREE.HemisphereLight(...LAB.hemi)); const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: LAB.ground, roughness: 0.92, envMapIntensity: LAB.env })); g.receiveShadow = true; scene.add(g);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const ctx = { THREE, scene, shapePen, mats, level, q, ground: g, add: (geo, x, y, z, ry, side = 'blue') => mesh(geo.attributes.paint && !geo.userData.shaded ? (geo.userData.shaded = true, bakeShade(geo)) : geo, mats[side], x, y, z, ry), person: (x, y, z) => { const h = LAB.person; mesh(new THREE.CapsuleGeometry(h * 0.13, h * 0.55, 6, 14), plastic, x, y + h * 0.4, z); mesh(new THREE.SphereGeometry(h * 0.075, 16, 12), plastic, x, y + h * 0.9, z); } };
  const view = await scenes[name](ctx), from = new THREE.Vector3(...view.from), to = new THREE.Vector3(...view.to), span = view.span ?? Math.max(14, from.distanceTo(to) * 0.55);
  const sun = new THREE.DirectionalLight(LAB.sun[0], LAB.sun[1]); sun.position.copy(to).add(new THREE.Vector3(...LAB.sun[2])); sun.target.position.copy(to); sun.castShadow = true; sun.shadow.mapSize.set(LAB.shadow, LAB.shadow); Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 10, far: 420 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const cam = new THREE.PerspectiveCamera(view.fov ?? 40, W / H, 0.2, 700); cam.position.copy(from); cam.lookAt(to); r.info.reset(); r.render(scene, cam);
  let built = 0; scene.traverse((o) => { if (o.isMesh && o !== g && o.geometry.index) built += Math.min(o.geometry.drawRange.count, o.geometry.index.count) / 3 * (o.count ?? 1); });
  return { url: r.domElement.toDataURL('image/jpeg', 0.92), triangles: Math.round(built), calls: r.info.render.calls, programs: r.info.programs.length };
};
window.ready = true;
