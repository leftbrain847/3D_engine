// Venue preview: a field (fields.js) from the kits' presets, lit and graded through look.js, seen from a few fixed
// cameras (or orbit). ?shot hides the panels for screenshots.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useKit, buildField, makeComposer, LOOK, BUDGETS } from '../src/index.js';
import { footballKit } from '../kits/football/index.js';
import { soccerKit } from '../kits/soccer/index.js';

// settings for this page
const CFG = {
  fields: { pro_field: 'football', college_field: 'football', pro_turf: 'football', pitch: 'soccer' },
  views: { // camera position and look point in metres (field frame: long axis on z, side A at -x)
    sideline: { pos: [-62, 30, -8], look: [0, 0, 4], fov: 36 },
    high: { pos: [-48, 62, 0], look: [0, 0, 0], fov: 50 },
    end: { pos: [0, 24, -88], look: [0, 0, -20], fov: 40 },
    top: { pos: [0, 150, 0.01], look: [0, 0, 0], fov: 55 },
    low: { pos: [-30, 2.2, -20], look: [0, 0, -8], fov: 50 },
  },
  sun: { color: 0xfff1dc, intensity: 2.2, dir: [-0.45, 0.8, 0.35] },
  hemi: { sky: 0xcfe2ff, ground: 0x4a5a3a, intensity: 0.7 },
  sky: [0x6f9fd8, 0xcfe0f0],
  exposure: 1.0,
  logo: { text: 'LOGO', ring: '#f4f4ef', fill: '#14305e', ink: '#f4f4ef' },
};
useKit(footballKit); useKit(soccerKit);
const qs = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
if (qs.has('shot')) document.body.classList.add('shot');
const phone = matchMedia('(max-width: 820px)').matches, device = qs.get('device') || (phone ? 'phone' : 'desktop');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = CFG.exposure;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
{ // a sky gradient behind everything
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, `#${CFG.sky[0].toString(16).padStart(6, '0')}`); g.addColorStop(1, `#${CFG.sky[1].toString(16).padStart(6, '0')}`); x.fillStyle = g; x.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.add(new THREE.HemisphereLight(CFG.hemi.sky, CFG.hemi.ground, CFG.hemi.intensity));
const sun = new THREE.DirectionalLight(CFG.sun.color, CFG.sun.intensity); sun.position.set(...CFG.sun.dir.map((v) => v * 150)); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 }); sun.shadow.mapSize.setScalar(BUDGETS[device].shadow);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49;
let composer = null;

function logoCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), L = CFG.logo;
  x.fillStyle = L.ring; x.beginPath(); x.arc(256, 256, 250, 0, Math.PI * 2); x.fill();
  x.fillStyle = L.fill; x.beginPath(); x.arc(256, 256, 222, 0, Math.PI * 2); x.fill();
  x.fillStyle = L.ink; x.font = '900 150px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L.text, 256, 262);
  return c;
}

let field = null;
async function load(name) {
  const kit = CFG.fields[name] || 'football', spec = await (await fetch(`../kits/${kit}/presets/${name}.json`)).json();
  if (field) { scene.remove(field.group); field.dispose(); }
  field = buildField(spec, { device, renderer, logo: logoCanvas() });
  scene.add(field.group);
  $('stats').textContent = `${spec.name} · ${field.stats.tris} tris · ${field.stats.draws} draws · ${(field.stats.texture_bytes / 1048576).toFixed(1)} MB textures (${device})`;
}
function setView(v) {
  const V = CFG.views[v] || CFG.views.sideline;
  camera.position.set(...V.pos); controls.target.set(...V.look); camera.fov = V.fov; camera.updateProjectionMatrix(); controls.update();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(); composer = makeComposer(renderer, scene, camera, w * pr, h * pr, { ao: false }, LOOK);
}
for (const n of Object.keys(CFG.fields)) $('field').append(new Option(n.replace(/_/g, ' '), n));
for (const n of Object.keys(CFG.views)) $('view').append(new Option(n, n));
$('field').value = qs.get('field') || 'pro_field'; $('view').value = qs.get('view') || 'sideline';
$('field').addEventListener('change', () => load($('field').value)); $('view').addEventListener('change', () => setView($('view').value));
addEventListener('resize', resize); resize();
await load($('field').value); setView($('view').value);
renderer.setAnimationLoop(() => { controls.update(); composer.render(); });
window.__ready = true;
// ?cam=x,y,z,lx,ly,lz,fov: any camera (for close checks)
if (qs.has('cam')) { const c = qs.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); } controls.update(); }
