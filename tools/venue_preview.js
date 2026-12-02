// Venue preview: a field (fields.js) from the kits' presets, lit and graded through look.js, seen from a few fixed
// cameras (or orbit). ?shot hides the panels for screenshots.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useKit, buildField, buildStadium, lightVenue, makeComposer, LOOK } from '../src/index.js';
import { footballKit } from '../kits/football/index.js';
import { soccerKit } from '../kits/soccer/index.js';

// settings for this page
const CFG = {
  fields: { pro_field: 'football', college_field: 'football', pro_turf: 'football', pitch: 'soccer' },
  stadiums: { none: null, pro_bowl: 'football', pro_canopy: 'football', college_u_shape: 'football', high_school: 'football', arena: 'soccer' },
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
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 3000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49;
let composer = null;

function logoCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), L = CFG.logo;
  x.fillStyle = L.ring; x.beginPath(); x.arc(256, 256, 250, 0, Math.PI * 2); x.fill();
  x.fillStyle = L.fill; x.beginPath(); x.arc(256, 256, 222, 0, Math.PI * 2); x.fill();
  x.fillStyle = L.ink; x.font = '900 150px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L.text, 256, 262);
  return c;
}

let field = null, stadium = null, light = null, look = LOOK;
const preset = async (kit, name) => (await fetch(`../kits/${kit}/presets/${name}.json`)).json();
async function load() {
  const sname = $('stadium').value, skit = CFG.stadiums[sname], sspec = skit ? await preset(skit, sname) : null;
  const fname = sspec?.field || $('field').value, fspec = await preset(CFG.fields[fname] || 'football', fname);
  $('field').value = fname;
  for (const x of [field, stadium]) if (x) { scene.remove(x.group); x.dispose(); }
  light?.dispose();
  field = buildField(fspec, { device, renderer, logo: logoCanvas() }); scene.add(field.group);
  stadium = sspec ? buildStadium(sspec, { field: field.plan, device, renderer }) : null; if (stadium) scene.add(stadium.group);
  light = lightVenue(scene, renderer, qs.get('time') || sspec?.light?.time || 'day', stadium?.plan || null, { device });
  look = { ...LOOK, ...light.look }; resize();
  if (qs.has('cheer')) stadium?.cheer(+qs.get('cheer'), true);
  $('stats').textContent = `${fspec.name}${stadium ? ` · ${sspec.name}: ${stadium.plan.capacity.toLocaleString()} seats` : ''} · ${field.stats.tris + (stadium?.stats.tris || 0)} tris · ${field.stats.draws + (stadium?.stats.draws || 0)} draws (${device})`;
}
function setView(v) {
  const V = CFG.views[v] || CFG.views.sideline;
  camera.position.set(...V.pos); controls.target.set(...V.look); camera.fov = V.fov; camera.updateProjectionMatrix(); controls.update();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(); composer = makeComposer(renderer, scene, camera, w * pr, h * pr, { ao: false }, look);
}
for (const n of Object.keys(CFG.fields)) $('field').append(new Option(n.replace(/_/g, ' '), n));
for (const n of Object.keys(CFG.stadiums)) $('stadium').append(new Option(n.replace(/_/g, ' '), n));
$('stadium').value = qs.get('stadium') || (qs.has('field') ? 'none' : 'pro_bowl');
for (const n of Object.keys(CFG.views)) $('view').append(new Option(n, n));
$('field').value = qs.get('field') || 'pro_field'; $('view').value = qs.get('view') || 'sideline';
$('field').addEventListener('change', () => { $('stadium').value = 'none'; load(); }); $('stadium').addEventListener('change', () => load()); $('view').addEventListener('change', () => setView($('view').value));
addEventListener('resize', resize); resize();
await load(); setView($('view').value);
let last = performance.now();
renderer.setAnimationLoop((t) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; stadium?.update(dt); controls.update(); composer.render(); });
window.__ready = true;
// ?cam=x,y,z,lx,ly,lz,fov: any camera (for close checks)
if (qs.has('cam')) { const c = qs.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); } controls.update(); }
