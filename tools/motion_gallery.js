// Motion gallery: step through every motion on several bodies and outfits, and film strips for the headless script
// (scripts/motion_strip.mjs). The page is a viewer: what it plays comes from tools/motion_sets.js.
import * as THREE from 'three';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { loadMotionLibrary, createMotion } from '../src/motion.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { addHands } from '../src/hands.js';
import { holdThings } from './motion_props.js';
import { GALLERY, actOf, gallerySets, galleryOutfit, actionGroups } from './motion_sets.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const L = GALLERY.light, canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: Q.has('strip') });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(L.sky);
const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2, near: 1, far: 20 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target, new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: floorTiles(), roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const camera = new THREE.PerspectiveCamera(GALLERY.fov, 1, 0.05, 100), props = new THREE.Group(); scene.add(props);

/** Half-metre tiles: a planted foot that slides is easy to see against them. */
function floorTiles() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = L.floor[0]; x.fillRect(0, 0, 256, 256); x.fillStyle = L.floor[1]; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const { gltf: motionsUrl, meta: metaUrl } = footballKit.motions;
const assets = await loadFigureAssets(footballKit.figures);
const base = await loadMotionLibrary(motionsUrl, footballMotionTable(await (await fetch(metaUrl)).json()));
const { lib, props: propOf } = gallerySets(base, assets.skeleton);

const S = { action: Q.get('action') || 'stand', speed: +(Q.get('speed') ?? 1.4), body: Q.get('body') || 'average', outfit: Q.get('outfit') || 'casual', cam: Q.get('cam') || 'three', playing: true };
let fig = null, motion = null, z = 0, t = 0, things = null;
const look = { yaw: 0.6, pitch: 0.1, dist: 3.6 };
const setCam = (k) => { Object.assign(look, GALLERY.cams[k]); };

function dress() {
  if (fig) { things?.dispose(); things = null; scene.remove(fig.root); motion.dispose(); fig.dispose?.(); }
  fig = makeFigure(assets, { spec: { kind: 'character', values: { ...GALLERY.bodies[S.body] } }, outfit: galleryOutfit(S.outfit), team: teamCache(), skin: 'medium', device: 'desktop', level: +(Q.get('level') ?? 0) });
  if (!Q.has('mitts')) addHands(fig); if (S.grip) for (const k of ['left', 'right']) fig.hands?.grip(k, S.grip, { fade: 0 });
  scene.add(fig.root); motion = createMotion(fig, lib, { facing: false }); z = 0; t = 0;
}
const travels = (a) => { const x = lib.table.actions[a]; return !!(x?.blend || (x?.clip && lib.table.clips[x.clip]?.speed)); };
const nominal = (a) => { const x = lib.table.actions[a]; return x?.blend ? lib.table.clips[x.blend[0]].speed : lib.table.clips[x?.clip]?.speed ?? 0; };
/** One step: the game's part (moving the root) and the motion's. */
function step(dt, o = {}) {
  const v = travels(S.action) ? (o.speed ?? S.speed) : 0, dir = lib.table.actions[S.action]?.back ? -1 : 1;
  motion.setAction(S.action, { speed: v, heading: 0, ...(o.params || {}) }); z += dir * v * dt; t += dt;
  fig.root.position.set(0, fig.ground, z); motion.update(dt); fig.stepCloth?.(dt); fig.root.updateMatrixWorld(true); things?.update(motion.state.entries.at(-1)?.name, t); props.children[0]?.userData.follow?.(fig, t, motion.state.entries.at(-1)?.name);
}
const eye = new THREE.Vector3();
/** A camera round the body, or round a bone (`at: 'RightHand'`). */
function place(c = look) {
  const b = c.at && fig.skeleton.bones.find((x) => x.name === c.at); if (b) b.getWorldPosition(eye); else { eye.set(c.tx ?? 0, c.ty ?? 0.95, z); if (actOf(S.action)?.goes) { const h = fig.skeleton.bones.find((x) => x.name === 'Hips').getWorldPosition(new THREE.Vector3()); eye.y += (h.y - 0.95) * 0.7; eye.z = h.z * 0.7; } }
  { const a = actOf(S.action); floor.position.y = a?.stage ? -a.stage : a?.treads || a?.rungs ? -1.2 : 0; }
  camera.position.set(eye.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, eye.y + Math.sin(c.pitch) * c.dist, eye.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  camera.lookAt(eye); sun.position.set(...L.sun.pos).add(new THREE.Vector3(0, 0, z)); sun.target.position.set(0, 0.9, z);
}
function showProps() { props.clear(); const p = propOf(S.action); if (p) props.add(p); things?.dispose(); things = holdThings(fig, actOf(S.action)); }

// ---- strips: the same figure at N moments across one row, one row per camera ----
/** o: { action, speed, from (s played first), span (s across the row; default one cycle or the clip), n, cams, w, h, body, outfit, params } */
window.__strip = async (o) => {
  Object.assign(S, { action: o.action, speed: o.speed ?? nominal(o.action) }); let redo = false;
  for (const k of ['body', 'outfit']) if (o[k] && o[k] !== S[k]) { S[k] = o[k]; redo = true; }
  if (redo || !fig) dress(); else { motion.dispose(); motion = createMotion(fig, lib, { facing: false }); z = 0; t = 0; }
  S.grip = o.grip ?? null; if (S.grip) for (const k of ['left', 'right']) fig.hands?.grip(k, S.grip, { fade: 0 });
  showProps(); if (o.held) { things?.dispose(); things = holdThings(fig, { held: o.held, grips: { left: o.grip, right: o.grip } }); }
  const a = lib.table.actions[S.action], n = o.n ?? 8, cams = o.cams ?? ['side'], w = o.w ?? 200, h = o.h ?? 380;
  let span = o.span, ac = actOf(S.action); if (span == null && ac?.loop && S.action === ac.name) span = lib.table.clips[`${ac.name}_in`].duration + ac.seconds; if (span == null) span = a.blend ? cycleOf(a.blend, S.speed) : lib.table.clips[a.clip].duration;
  renderer.setPixelRatio(1); renderer.setSize(w * n, h * cams.length, false); renderer.setScissorTest(true); camera.aspect = w / h; camera.updateProjectionMatrix();
  const dt = 1 / 60, from = o.from ?? (a.once ? 0 : 2); for (let s = 0; s < from; s += dt) step(dt, o);
  let clock = 0; if (a.once) step(1e-4, o);
  for (let i = 0; i < n; i++) {
    const until = (i * span) / (a.once ? n - 1 : n); while (clock < until - 1e-6) { const d = Math.min(dt, until - clock); step(d, o); clock += d; }
    cams.forEach((c, r) => { { const k = GALLERY.cams[c] ?? c, v = actOf(S.action)?.view; place(v && c === 'three' ? { ...k, yaw: v } : k); } renderer.setViewport(w * i, h * (cams.length - 1 - r), w, h); renderer.setScissor(w * i, h * (cams.length - 1 - r), w, h); renderer.render(scene, camera); });
  }
  return { w: w * n, h: h * cams.length, span };
};
function cycleOf(names, v) { const c = names.map((n) => lib.table.clips[n]).sort((p, q) => p.speed - q.speed); let b = c[0]; for (const x of c) if (Math.abs(x.speed - v) < Math.abs(b.speed - v)) b = x; return b.duration; }

// ---- the page ----
if (Q.has('strip')) { document.body.classList.add('strip'); canvas.style.cssText = 'position:static;width:auto;height:auto'; window.__ready = true; } else page();
function page() {
  const names = []; for (const [g, list] of Object.entries(actionGroups(lib))) { const og = document.createElement('optgroup'); og.label = g; for (const n of list) { names.push(n); og.append(new Option(n.replace(/_/g, ' '), n)); } $('action').append(og); }
  for (const k of Object.keys(GALLERY.bodies)) $('body').append(new Option(k, k)); for (const k of GALLERY.outfits) $('outfit').append(new Option(k.replace(/_/g, ' '), k)); for (const k of Object.keys(GALLERY.cams)) $('cam').append(new Option(k, k));
  const pick = (a) => { S.action = a; look.yaw = actOf(a)?.view ?? GALLERY.cams[S.cam].yaw; $('action').value = a; if (travels(a)) S.speed = nominal(a) || S.speed; $('speed').value = S.speed; $('title').textContent = a.replace(/_/g, ' '); motion.dispose(); motion = createMotion(fig, lib, { facing: false }); z = 0; t = 0; showProps(); };
  $('action').onchange = (e) => pick(e.target.value); const go = (d) => pick(names[(names.indexOf(S.action) + d + names.length) % names.length]); $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
  $('body').onchange = (e) => { S.body = e.target.value; dress(); }; $('outfit').onchange = (e) => { S.outfit = e.target.value; dress(); }; $('cam').onchange = (e) => setCam(e.target.value); $('speed').oninput = (e) => { S.speed = +e.target.value; };
  $('play').onclick = () => { S.playing = !S.playing; $('play').textContent = S.playing ? 'Pause' : 'Play'; };
  const length = () => { const a = lib.table.actions[S.action]; return a.blend ? cycleOf(a.blend, S.speed) : lib.table.clips[a.clip].duration; };
  $('scrub').oninput = (e) => { S.playing = false; $('play').textContent = 'Play'; const to = +e.target.value * length(); motion.dispose(); motion = createMotion(fig, lib, { facing: false }); z = 0; t = 0; for (let s = 0; s < to; s += 1 / 60) step(1 / 60); };
  const pts = new Map(); canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); }; canvas.onpointerup = canvas.onpointercancel = (e) => pts.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY];
    if (pts.size === 2) { const o = [...pts].find(([k]) => k !== e.pointerId)[1]; look.dist = Math.min(12, Math.max(0.5, (look.dist * Math.hypot(p[0] - o[0], p[1] - o[1])) / Math.max(1, Math.hypot(q[0] - o[0], q[1] - o[1])))); } else { look.yaw -= (q[0] - p[0]) * 0.008; look.pitch = Math.min(1.4, Math.max(-0.1, look.pitch + (q[1] - p[1]) * 0.006)); }
    pts.set(e.pointerId, q);
  };
  canvas.onwheel = (e) => { look.dist = Math.min(12, Math.max(0.5, look.dist * Math.exp(e.deltaY * 0.001))); };
  const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  $('body').value = S.body; $('outfit').value = S.outfit; $('cam').value = S.cam; setCam(S.cam); dress(); const sp = S.speed; pick(lib.table.actions[S.action] ? S.action : 'stand'); if (Q.has('speed')) { S.speed = sp; $('speed').value = sp; }
  let last = performance.now(), held = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (S.playing) step(dt);
    const a = lib.table.actions[S.action]; if (S.playing && a.once && !a.next && t > length() + 0.6) { held = 1; } if (held) { held = 0; const keep = S.action; motion.dispose(); motion = createMotion(fig, lib, { facing: false }); t = 0; S.action = keep; }
    if (S.playing) $('scrub').value = a.once ? Math.min(1, t / length()) : (t % length()) / length(); $('speedOut').textContent = travels(S.action) ? `${S.speed.toFixed(1)} m/s` : 'in place'; $('facts').textContent = `${length().toFixed(2)} s`;
    place(); renderer.render(scene, camera);
  });
  window.__ready = true;
}
