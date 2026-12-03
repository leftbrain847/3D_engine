// Lot preview: a sample two-storey house built with the lot engine's own edits, drawn by createLotView with the
// modern kit's finishes and furniture, under a sky, a sun and look.js. For screenshots and tuning.
//   tools/lot_preview.html?walls=up|cutaway|down &roof=gable|hip|flat &level=0|1 &device=phone &post=0
//   &az=30 &el=40 &dist=30 (camera, degrees and metres)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  useKit, buildFurniture, furnitureTransform, makeComposer, LOOK,
  configureLot, emptyLot, addRoomWalls, addWall, addOpening, projectOnWall, fillFloor, paintWalls, roomAt, roomWallSides,
  addStairs, setRoof, addFence, addLandscape, createLotView, createLotMaterials, nextWallMode,
} from '../src/index.js';
import { modernKit, SHAPES } from '../kits/modern/index.js';

useKit(modernKit);
configureLot(modernKit.lot.settings);

const SHOW = { // preview settings
  exposure: 1.0, hemi: 0.5, sun: 2.6, sunAz: 35, sunEl: 48, shadow: { desktop: 4096, phone: 1024 },
  sky: { top: '#5d93c9', mid: '#a9cbe6', bot: '#e9eef0' }, ground: '#5f7f45',
};
const P = new URLSearchParams(location.search);
const device = P.get('device') || (innerWidth < 700 ? 'phone' : 'desktop');

// ---------------------------------------------------------------- the sample house (engine edits only)
function sampleLot() {
  let lot = emptyLot({ id: 'sample', w: 26, d: 20 });
  const open = (x, z, item, level = 0) => {
    const w = lot.levels[level].walls.find((wl) => projectOnWall(wl, x, z).dist < 1e-6);
    lot = addOpening(lot, level, w.id, projectOnWall(w, x, z).s, item);
  };
  const paint = (x, z, mat, level = 0) => { lot = paintWalls(lot, level, roomWallSides(lot, level, roomAt(lot, level, x, z).index), mat); };
  // ground floor: living room (west), kitchen (north-east), study (south-east); a cut corner on the living room
  lot = addRoomWalls(lot, 0, 6, 4, 20, 13, { outside: 'siding_grey' });
  lot = addWall(lot, 0, 13, 4, 13, 13);
  lot = addWall(lot, 0, 13, 8, 20, 8);
  lot = fillFloor(lot, 0, 6, 4, 12, 12, 'oak_planks');
  lot = fillFloor(lot, 0, 13, 4, 19, 7, 'tile_checker');
  lot = fillFloor(lot, 0, 13, 8, 19, 12, 'carpet_beige');
  open(9.5, 13, 'door_glass'); open(13, 6, 'door_basic'); open(13, 10.5, 'door_basic');
  open(7.5, 13, 'window_basic'); open(11.5, 13, 'window_basic'); open(6, 7, 'window_wide'); open(16.5, 13, 'window_wide');
  open(16.5, 4, 'window_basic'); open(20, 6, 'window_basic'); open(20, 10.5, 'window_tall'); open(9.5, 4, 'window_basic');
  paint(9, 8, 'paint_sage'); paint(16, 6, 'tile_white'); paint(16, 10, 'wood_panel');
  // stairs up from the living room, and an upstairs bedroom over the west half
  lot = addStairs(lot, 0, 6, 8, 0);
  lot = addRoomWalls(lot, 1, 6, 4, 13, 13, { outside: 'siding_grey' });
  lot = fillFloor(lot, 1, 6, 4, 12, 12, 'walnut_planks');
  open(9.5, 13, 'window_wide', 1); open(9.5, 4, 'window_basic', 1); open(6, 10, 'window_basic', 1); open(13, 8, 'window_basic', 1);
  paint(10, 8, 'paint_sky', 1);
  // site
  lot = fillFloor(lot, 0, 9, 14, 10, 19, 'stone_patio');
  lot = setRoof(lot, { style: P.get('roof') || 'gable', color: '#6c727b' });
  lot = addFence(lot, 0, 0, 26, 0); lot = addFence(lot, 0, 0, 0, 14); lot = addFence(lot, 26, 0, 26, 14);
  for (const [x, z, kind, s] of [[3, 3, 'tree', 1.1], [23, 16, 'tree', 0.9], [22, 3, 'tree', 1], [7, 14.5, 'shrub', 1], [12, 14.5, 'shrub', 0.9], [17, 14.5, 'hedge', 1]]) lot = addLandscape(lot, { kind, x, z, s });
  return lot;
}
const FURNITURE = [ // [id, x, z, rot, level]
  ['sofa_3', 8, 11, 2, 0], ['tv_flat', 8, 7, 0, 0], ['rug_rect', 8, 8.5, 0, 0], ['plant_floor', 12, 12, 0, 0], ['bookshelf', 12, 5, 0, 0],
  ['fridge_basic', 19, 4, 0, 0], ['counter_kitchen', 18, 4, 0, 0], ['stove_basic', 17, 4, 0, 0], ['counter_kitchen', 16, 4, 0, 0],
  ['table_dining_4', 15, 6, 0, 0], ['chair_dining', 15, 7, 2, 0], ['chair_dining', 16, 7, 2, 0],
  ['bed_double', 9, 5, 0, 1], ['nightstand', 8, 5, 0, 1], ['nightstand', 11, 5, 0, 1], ['lamp_floor', 12, 12, 0, 1],
];

// ---------------------------------------------------------------- renderer, sky, light
const host = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, device === 'phone' ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = SHOW.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.47;
const skyMat = (c) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color(c.top) }, mid: { value: new THREE.Color(c.mid) }, bot: { value: new THREE.Color(c.bot) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : bot; c = mix(bot, c, smoothstep(-0.02, 0.12, h)); gl_FragColor = vec4(c, 1.0); }',
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat(SHOW.sky)));
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat({ top: '#8db0d4', mid: '#c9d8e4', bot: '#9a9580' })));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture;
scene.add(new THREE.HemisphereLight('#dfeaf5', '#7a7458', SHOW.hemi));
const sun = new THREE.DirectionalLight('#ffeed6', SHOW.sun);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(SHOW.shadow[device]);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- the lot
const lot = sampleLot();
const mats = createLotMaterials({ device, finishes: modernKit.lot.finishes });
const view = createLotView(lot, { materials: mats, device });
scene.add(view.group);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: SHOW.ground, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.set(lot.w / 2, -0.02, lot.d / 2); ground.receiveShadow = true;
scene.add(ground);
const furniture = [new THREE.Group(), new THREE.Group()];
for (const [id, x, z, rot, level] of FURNITURE) {
  const o = buildFurniture(id, { device });
  const t = furnitureTransform(SHAPES[id].footprint, x, z, rot);
  o.position.set(t.px, level * 3 + 0.016, t.pz); o.rotation.y = t.ry;
  furniture[level].add(o);
}
for (const g of furniture) scene.add(g);
const target = new THREE.Vector3(lot.w / 2, 1, lot.d / 2 - 1);
controls.target.copy(target);
const R = sun.shadow.camera; Object.assign(R, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 }); R.updateProjectionMatrix();
const az = THREE.MathUtils.degToRad(SHOW.sunAz), el = THREE.MathUtils.degToRad(SHOW.sunEl);
sun.position.set(target.x + Math.sin(az) * Math.cos(el) * 50, Math.sin(el) * 50, target.z + Math.cos(az) * Math.cos(el) * 50);
sun.target.position.copy(target);
function orbit(azDeg, elDeg, dist) {
  const a = THREE.MathUtils.degToRad(azDeg), e = THREE.MathUtils.degToRad(elDeg);
  camera.position.set(target.x + Math.sin(a) * Math.cos(e) * dist, target.y + Math.sin(e) * dist, target.z + Math.cos(a) * Math.cos(e) * dist);
  controls.update();
}
orbit(+(P.get('az') ?? 25), +(P.get('el') ?? 38), +(P.get('dist') ?? 32));

// ---------------------------------------------------------------- controls bar
let mode = P.get('walls') || 'up', level = +(P.get('level') ?? lot.levels.length - 1);
const bar = document.getElementById('bar');
function apply() {
  view.setWalls(mode); view.setLevel(level);
  furniture[1].visible = level >= 1;
  bar.replaceChildren(...[
    [`Walls: ${mode}`, () => { mode = nextWallMode(mode); apply(); }, false],
    ['Floor 1', () => { level = 0; apply(); }, level === 0],
    ['Floor 2', () => { level = 1; apply(); }, level === 1],
  ].map(([text, fn, on]) => { const b = document.createElement('button'); b.textContent = text; b.className = on ? 'on' : ''; b.onclick = fn; return b; }));
}
apply();

let composer = null;
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (device !== 'phone' && P.get('post') !== '0') {
    const pr = renderer.getPixelRatio();
    composer = makeComposer(renderer, scene, camera, innerWidth * pr, innerHeight * pr, {}, { ...LOOK, bloom: { strength: 0.06, radius: 0.4, threshold: 0.97 } });
  }
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let frames = 0;
const stats = document.getElementById('stats');
function loop() {
  controls.update();
  view.update(camera, Math.min(clock.getDelta(), 0.1));
  if (composer) composer.render(); else renderer.render(scene, camera);
  if (++frames % 30 === 1) stats.textContent = `${device} · ${renderer.info.render.calls} calls · ${renderer.info.render.triangles} tris`;
  requestAnimationFrame(loop);
}
loop();
window.__lot = { get frames() { return frames; }, lot, view, renderer, orbit };
