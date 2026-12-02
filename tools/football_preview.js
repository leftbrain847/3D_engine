// Football players preview: kits/football dressed on src/figures.js. See football_preview.html for the query.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit, footballOutfit, bodySpec, DEFAULT_UNIFORM, POSITION_BODY, withUniformDefaults } from '../kits/football/index.js';

const Q = new URLSearchParams(location.search);
const view = Q.get('view') || 'one', device = Q.get('device') || 'phone';

/** Sample uniforms (the team editor makes real ones). */
export const SAMPLE_UNIFORMS = {
  home: DEFAULT_UNIFORM,
  away: withUniformDefaults({
    helmet: { shell: '#b3262d', facemask: '#1d1d1d', finish: 'matte', mask: 'cage', stripe: { style: 'double', colors: ['#ffffff', '#111111'] }, decal: { kind: 'bolt', color: '#ffffff', placement: 'sides' } },
    jersey: { body: '#f4f4f0', sleeve: '#f4f4f0', yoke: '#f4f4f0', collar: '#b3262d', sleeveStripes: { count: 3, colors: ['#b3262d', '#111111', '#b3262d'] }, number: { fill: '#b3262d', outline: '#111111', font: 'block', onSleeves: true }, nameplate: { show: true, color: '#b3262d' } },
    pants: { color: '#f4f4f0', stripe: { style: 'triple', colors: ['#b3262d', '#111111'] } }, socks: { color: '#b3262d', stripe: { style: 'double', colors: ['#ffffff'] } }, cleats: '#f2f2f2', gloves: '#b3262d', undershirt: '#111111', visor: 'smoke',
  }),
  official: withUniformDefaults({
    headwear: 'cap', cap: '#111111', pads: false, helmet: { decal: { kind: 'none' } },
    jersey: { body: '#f2f2f2', sleeve: '#f2f2f2', yoke: '#f2f2f2', collar: '#111111', pattern: 'vstripes', sleeveStripes: { count: 0 }, number: { fill: '#111111', outline: null, font: 'sans', onSleeves: false }, nameplate: { show: false } },
    pants: { color: '#161616', stripe: { style: 'none' } }, socks: { color: '#111111', stripe: { style: 'none' } }, cleats: '#111111', gloves: null,
  }),
};

const canvas = document.getElementById('view'), hud = document.getElementById('hud');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#9fb6c8');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight('#dfe9f5', '#4a5a3a', 0.7));
const sun = new THREE.DirectionalLight('#fff4e0', 2.6); sun.position.set(4, 9, 6); sun.castShadow = Q.get('shadows') !== '0';
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun);
// a turf ground with yard lines
const turf = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#3f7a3a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${20 + Math.random() * 40},${80 + Math.random() * 60},${20 + Math.random() * 30},0.35)`; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 2); }
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, 250, 512, 10);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
let yaw = { front: 0, back: Math.PI, side: Math.PI / 2, three: 0.6 }[Q.get('cam') || 'three'] ?? 0.6, pitch = Number(Q.get('pitch') ?? 0.12), dist = Number(Q.get('dist') ?? (view === 'one' ? 3.6 : 9)), target = new THREE.Vector3(0, Number(Q.get('ty') ?? 1.05), 0);
function place() { camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(target); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let drag = null; const pts = new Map();
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', (e) => {
  if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); const other = [...pts.entries()].find(([k]) => k !== e.pointerId)[1]; const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]); dist = Math.min(40, Math.max(1, dist * d0 / Math.max(1, d1))); return; }
  yaw -= (e.clientX - prev[0]) * 0.008; pitch = Math.min(1.3, Math.max(-0.2, pitch + (e.clientY - prev[1]) * 0.005));
});
canvas.addEventListener('pointerup', (e) => pts.delete(e.pointerId));
canvas.addEventListener('wheel', (e) => { dist = Math.min(40, Math.max(1, dist * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });

const assets = await loadFigureAssets(footballKit.figures);
const teams = { home: teamCache(), away: teamCache(), official: teamCache() };
const figs = [];
function add(o, x, z, heading = 0) {
  const uni = SAMPLE_UNIFORMS[o.uniform] || SAMPLE_UNIFORMS.home;
  const outfit = footballOutfit(uni, { number: o.number, name: o.name });
  if (Q.get('drop')) { const drop = Q.get('drop').split(','); outfit.garments = outfit.garments.filter((g) => !drop.includes(g.name)); outfit.key += `|-${drop}`; }
  const f = makeFigure(assets, { spec: bodySpec(o.type), skin: o.skin, outfit, team: teams[o.uniform] || teams.home, names: o.names, device, level: Number(Q.get('level') ?? 0) });
  f.root.position.set(x, f.ground, z); f.root.rotation.y = heading; scene.add(f.root); figs.push(f); return f;
}
const NAMES = ['Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Brooks', 'Moreau', 'Haddad', 'Kowalski', 'Mensah', 'Novak', 'Silva'];
if (view === 'one') {
  const u = Q.get('uniform') || 'home';
  add({ type: Q.get('type') || 'big', number: Number(Q.get('number') ?? 84), name: Q.get('name') || 'Okafor', skin: Q.get('skin') || 'dark', uniform: u, names: [Q.get('name') || 'Okafor'] }, 0, 0);
} else if (view === 'team') {
  const roster = [['T', 72, 'dark'], ['QB', 7, 'light'], ['WR', 11, 'medium'], ['RB', 28, 'dark'], ['LB', 54, 'light'], ['REF', 0, 'medium']];
  roster.forEach(([pos, n, skin], k) => add({ type: POSITION_BODY[pos], number: pos === 'REF' ? null : n, name: NAMES[k], skin, uniform: pos === 'REF' ? 'official' : k % 2 ? 'away' : 'home', names: NAMES }, (k - (roster.length - 1) / 2) * 1.15, 0, 0));
} else { // field: 11 v 11 and officials, for the budget
  const off = ['C', 'G', 'G', 'T', 'T', 'TE', 'WR', 'WR', 'WR', 'RB', 'QB'], def = ['DT', 'DT', 'DE', 'DE', 'LB', 'LB', 'LB', 'CB', 'CB', 'S', 'S'];
  off.forEach((p, k) => add({ type: POSITION_BODY[p], number: 50 + k, name: NAMES[k % NAMES.length], skin: ['light', 'medium', 'dark'][k % 3], uniform: 'home', names: NAMES }, (k - 5) * 1.6, 1.2 + (p === 'QB' ? 4 : p === 'RB' ? 6 : 0), Math.PI));
  def.forEach((p, k) => add({ type: POSITION_BODY[p], number: 20 + k, name: NAMES[(k + 3) % NAMES.length], skin: ['dark', 'light', 'medium'][k % 3], uniform: 'away', names: NAMES }, (k - 5) * 1.6, -1.2 - (p === 'S' ? 9 : p === 'CB' ? 5 : p === 'LB' ? 4 : 0), 0));
  for (let k = 0; k < 7; k++) add({ type: 'official', number: null, skin: ['medium', 'light', 'dark'][k % 3], uniform: 'official' }, -12 + k * 4, 14, Math.PI);
  dist = Number(Q.get('dist') ?? 26); pitch = Number(Q.get('pitch') ?? 0.35);
}
place();
let frames = 0;
function frame() {
  place();
  if (Q.get('level') == null) for (const f of figs) f.update(camera.position);
  renderer.render(scene, camera);
  if (frames++ % 30 === 0) {
    const cost = figs.reduce((a, f) => { const c = f.cost(); return { tris: a.tris + c.tris, draws: a.draws + c.draws }; }, { tris: 0, draws: 0 });
    hud.textContent = `${figs.length} figures  ${(cost.tris / 1000).toFixed(0)}k tris  ${cost.draws} draws  (render ${renderer.info.render.calls} calls, ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris)`;
  }
  requestAnimationFrame(frame);
}
frame();
window.__figs = figs;
window.__ready = true;
