// Venue preview: a field (fields.js) from the kits' presets, lit and graded through look.js, seen from a few fixed
// cameras (or orbit). ?shot hides the panels for screenshots.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useKit, buildField, buildStadium, lightVenue, makeComposer, LOOK, createBroadcast, fieldPoint } from '../src/index.js';
import { playFraming } from '../kits/football/index.js';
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
const preset = async (kit, name) => (await fetch(`../kits/presets/${kit}/${name}.json`)).json();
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
// ?bcast=auto|sideline|endzone|behind&play=run|pass (&t=seconds to freeze): a scripted play, framed by the broadcast rig
const play = qs.get('play') || (qs.has('bcast') ? 'pass' : null), rig = qs.has('bcast') ? createBroadcast({ variant: qs.get('bcast') || 'auto', field: field.plan, stadium: stadium?.plan }) : null;
const men = new THREE.Group(); scene.add(men);
if (play) {
  const geo = new THREE.CapsuleGeometry(0.32, 1.1, 4, 8).translate(0, 0.87, 0), O = new THREE.MeshStandardMaterial({ color: 0x14305e, roughness: 0.6 }), D = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 });
  for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(geo, i < 11 ? O : D); m.castShadow = true; men.add(m); }
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8).scale(1, 1, 1.6), new THREE.MeshStandardMaterial({ color: 0x6b3a1e })); ballM.name = 'ball'; ballM.castShadow = true; scene.add(ballM);
}
/** A scripted play at time t (s): positions in metres, offense going +z from the 25. */
function playAt(t, kind) {
  const Y = (yd) => yd * 0.9144, los = fieldPoint(field.plan, 25).z, P = (x, yd) => ({ x: Y(x), z: los + Y(yd) });
  const go = Math.max(0, t - 0.4);
  const wr = [[-22, 0, 14, -3], [-14, -1, 18, 6], [20, 0, 22, -2], [10, -1, 9, 8]].map(([x, d, dz, dx]) => { const k = Math.min(1, go / 2.4); return P(x + dx * Math.max(0, k - 0.5) * 2, d + dz * k + Math.max(0, go - 2.4) * 6); });
  const qb = P(0, -5 - Math.min(2, go * 2)), rbStart = P(0, -7);
  const carrier = kind === 'run' ? P(1.5 + Math.min(3, go * 2), -7 + Math.max(0, go - 0.3) * 7.5) : rbStart;
  const ol = [-4, -2, 0, 2, 4].map((x) => P(x, -1 + Math.min(1, go)));
  const dl = [-5, -2, 2, 5].map((x) => P(x, 1 + (kind === 'run' ? Math.min(2, go) : -Math.min(1.5, go))));
  const lb = [-6, 0, 6].map((x, i) => ({ ...P(x, 5 + Math.min(3, go * 2)), x: Y(x) + (carrier.x - Y(x)) * Math.min(0.6, go * 0.3) }));
  const db = wr.map((w) => ({ x: w.x + 1.2, z: w.z + Y(3) }));
  const thrown = kind === 'pass' && t > 2.8, target = wr[1], fl = Math.min(1, (t - 2.8) / 1.3);
  const ball = kind === 'run' ? { x: carrier.x, z: carrier.z } : thrown ? { x: qb.x + (target.x - qb.x) * fl, z: qb.z + (target.z - qb.z) * fl, y: 2 + Math.sin(fl * Math.PI) * 6, vx: (target.x - qb.x) / 1.3, vz: (target.z - qb.z) / 1.3 } : { ...qb };
  return { phase: 'live', kind, thrown, caught: thrown && fl >= 1, ball, carrier: kind === 'run' ? carrier : target, qb, receivers: wr, target, route_ends: wr, players: [...ol, qb, carrier, ...wr.slice(0, 3), wr[3], ...dl, ...lb, ...db].slice(0, 22), dir: 1 };
}
let last = performance.now(), clock = 0;
const freeze = qs.has('t') ? +qs.get('t') : null;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.1, (t - last) / 1000); last = t; clock += dt; stadium?.update(dt);
  if (play) {
    const pt = freeze ?? (clock % 6), st = playAt(pt, play);
    st.players.forEach((p, i) => men.children[i]?.position.set(p.x, 0, p.z));
    scene.getObjectByName('ball').position.set(st.ball.x, st.ball.y ?? 1.1, st.ball.z);
    if (rig) {
      const shot = rig.update({ ...playFraming(st), dir: 1, aspect: camera.aspect }, freeze != null ? 1 / 30 : dt);
      camera.position.set(shot.pos.x, shot.pos.y, shot.pos.z); camera.lookAt(shot.look.x, shot.look.y, shot.look.z); camera.fov = shot.fov; camera.updateProjectionMatrix();
      composer.render(); return;
    }
  }
  controls.update(); composer.render();
});
window.__ready = true;
// ?cam=x,y,z,lx,ly,lz,fov: any camera (for close checks)
if (qs.has('cam')) { const c = qs.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); } controls.update(); }
