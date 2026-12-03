// Football players preview: kits/football dressed on src/figures.js. See football_preview.html for the query.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { loadMotionLibrary, createMotion } from '../src/motion.js';
import { createBroadcast } from '../src/broadcast.js';
import { footballKit, footballOutfit, bodySpec, DEFAULT_UNIFORM, POSITION_BODY, withUniformDefaults, footballMotionTable, FOOTBALL_ACTION_LABELS, CONTACT_PAIRS, pairAction, travelAt } from '../kits/football/index.js';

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
const groundSize = Q.get('bcast') ? 160 : 40; if (Q.get('bcast')) turf.repeat.set(24, 24);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
let yaw = Q.get('yaw') != null ? Number(Q.get('yaw')) : { front: 0, back: Math.PI, side: Math.PI / 2, three: 0.6 }[Q.get('cam') || 'three'] ?? 0.6, pitch = Number(Q.get('pitch') ?? 0.12), dist = Number(Q.get('dist') ?? (view === 'one' ? 3.6 : 9)), target = new THREE.Vector3(0, Number(Q.get('ty') ?? 1.05), 0);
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
const motionMeta = await (await fetch(footballKit.motions.meta)).json();
const lib = await loadMotionLibrary(footballKit.motions.gltf, footballMotionTable(motionMeta));
const movers = [];
/** Play an action on a figure: locomotion travels (wrapping), one-shots restart every `every` s. */
function animate(f, action, params = {}) {
  const m = createMotion(f, lib); m.setAction(action, params); movers.push({ f, m, action, params, x0: f.root.position.clone(), age: 0 }); return m;
}
const TRAVEL = { run: 1, jog: 1, sprint: 1, carry: 1, backpedal: -1, qb_drop: -1, shuffle_left: 'L', shuffle_right: 'R', pass_rush: 1, tackle_wrap: 1, block_drive: 1, block: 1 };
const NAMES = ['Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Brooks', 'Moreau', 'Haddad', 'Kowalski', 'Mensah', 'Novak', 'Silva'];
if (view === 'one') {
  const u = Q.get('uniform') || 'home';
  const f = add({ type: Q.get('type') || 'big', number: Number(Q.get('number') ?? 84), name: Q.get('name') || 'Okafor', skin: Q.get('skin') || 'dark', uniform: u, names: [Q.get('name') || 'Okafor'] }, 0, 0);
  if (Q.get('action')) animate(f, Q.get('action'), { speed: Number(Q.get('speed') ?? 3), heading: 0, target: Q.get('target') ? Q.get('target').split(',').map(Number) : undefined });
} else if (view === 'strip') {
  // one action at several moments, side by side (left to right): &action=throw&times=0,0.3,0.6&gap=1.2
  const times = (Q.get('times') || '0,0.25,0.5,0.75,1').split(',').map(Number), gap = Number(Q.get('gap') ?? 1.1);
  times.forEach((t, k) => {
    const f = add({ type: Q.get('type') || 'skill', number: Number(Q.get('number') ?? 22), name: 'Okafor', skin: Q.get('skin') || 'medium', uniform: Q.get('uniform') || 'home', names: ['Okafor'] }, (k - (times.length - 1) / 2) * gap, 0, 0);
    const m = createMotion(f, lib); const params = { speed: Number(Q.get('speed') ?? 0), heading: Number(Q.get('heading') ?? 0), target: Q.get('target') ? Q.get('target').split(',').map(Number) : undefined };
    if (Q.get('from')) { m.setAction(Q.get('from'), params); for (let s = 0; s < Number(Q.get('fromT') ?? 0.5); s += 1 / 60) m.update(1 / 60); }
    m.setAction(Q.get('action') || 'idle', params); for (let s = 0; s < t - 1e-6; s += 1 / 60) m.update(Math.min(1 / 60, t - s)); m.update(0);
  });
  dist = Number(Q.get('dist') ?? Math.max(4, times.length * gap * 1.1)); target.set(0, Number(Q.get('ty') ?? 0.95), 0);
} else if (view === 'motions') {
  // every action, a player each, in rows of four
  const list = (Q.get('actions') || Object.keys(FOOTBALL_ACTION_LABELS).join(',')).split(',');
  const speeds = { run: 6, jog: 3, sprint: 7.5, carry: 6, backpedal: 2.5, qb_drop: 3, shuffle_left: 2.5, shuffle_right: 2.5, pass_rush: 5, tackle_wrap: 5, block_drive: 1, block: 0.5 };
  list.forEach((a, k) => {
    const types = ['skill', 'lineman', 'back', 'qb', 'big'];
    const f = add({ type: types[k % types.length], number: 10 + k, name: NAMES[k % NAMES.length], skin: ['dark', 'light', 'medium'][k % 3], uniform: k % 2 ? 'away' : 'home', names: NAMES }, (k % 4 - 1.5) * 1.6, -Math.floor(k / 4) * 2.4, 0);
    f.label = a; animate(f, a, { speed: speeds[a] ?? 0, heading: 0, target: a === 'catch' ? [0, 1.7, 0.5] : a === 'handoff' ? [-0.05, 1.05, 0.42] : undefined });
  });
  dist = Number(Q.get('dist') ?? 14); target.set(0, 1, -Math.floor(list.length / 4) * 1.2);
} else if (view === 'pair') {
  // a contact pair (kits/football/motion/contact.js): b at the origin facing +z, a placed by the pair's align
  // &pair=tackle_front&t=0.3 (freeze) &actions=a,b (the actions each plays; default the pair's clips)
  const p = CONTACT_PAIRS[Q.get('pair') || 'tackle_front'];
  const fb = add({ type: Q.get('typeB') || 'back', number: 28, name: 'Okafor', skin: 'dark', uniform: 'home', names: ['Okafor'] }, 0, 0, 0);
  const fa = add({ type: Q.get('typeA') || 'big', number: 54, name: 'Reyes', skin: 'light', uniform: 'away', names: ['Reyes'] }, p.align.x, p.align.z, p.align.yaw);
  const [aa, ab] = (Q.get('actions') || `${pairAction(p.a)},${pairAction(p.b)}`).split(',');
  animate(fb, ab, { hold: true }); animate(fa, aa, { hold: true });
  dist = Number(Q.get('dist') ?? 5); target.set(p.align.x / 2, Number(Q.get('ty') ?? 0.8), p.align.z / 2);
} else if (view === 'team') {
  const roster = [['T', 72, 'dark'], ['QB', 7, 'light'], ['WR', 11, 'medium'], ['RB', 28, 'dark'], ['LB', 54, 'light'], ['REF', 0, 'medium']];
  roster.forEach(([pos, n, skin], k) => add({ type: POSITION_BODY[pos], number: pos === 'REF' ? null : n, name: NAMES[k], skin, uniform: pos === 'REF' ? 'official' : k % 2 ? 'away' : 'home', names: NAMES }, (k - (roster.length - 1) / 2) * 1.15, 0, 0));
} else { // field: 11 v 11 and officials, for the budget
  const off = ['C', 'G', 'G', 'T', 'T', 'TE', 'WR', 'WR', 'WR', 'RB', 'QB'], def = ['DT', 'DT', 'DE', 'DE', 'LB', 'LB', 'LB', 'CB', 'CB', 'S', 'S'];
  off.forEach((p, k) => add({ type: POSITION_BODY[p], number: 50 + k, name: NAMES[k % NAMES.length], skin: ['light', 'medium', 'dark'][k % 3], uniform: 'home', names: NAMES }, (k - 5) * 1.6, 1.2 + (p === 'QB' ? 4 : p === 'RB' ? 6 : 0), Math.PI));
  def.forEach((p, k) => add({ type: POSITION_BODY[p], number: 20 + k, name: NAMES[(k + 3) % NAMES.length], skin: ['dark', 'light', 'medium'][k % 3], uniform: 'away', names: NAMES }, (k - 5) * 1.6, -1.2 - (p === 'S' ? 9 : p === 'CB' ? 5 : p === 'LB' ? 4 : 0), 0));
  for (let k = 0; k < 7; k++) add({ type: 'official', number: null, skin: ['medium', 'light', 'dark'][k % 3], uniform: 'official' }, -12 + k * 4, 14, Math.PI);
  dist = Number(Q.get('dist') ?? 26); pitch = Number(Q.get('pitch') ?? 0.35);
  // &bcast=auto|behind|sideline|endzone: the line in its stances, framed by the broadcast rig (src/broadcast.js)
  if (Q.get('bcast')) {
    const pos = [...off, ...def];
    figs.slice(0, 22).forEach((f, k) => {
      const p = pos[k], line = ['C', 'G', 'T', 'DT', 'DE'].includes(p);
      f.root.position.z = k < 11 ? (p === 'QB' ? 5 : p === 'RB' ? 7 : line || p === 'TE' ? 1.0 : 1.4) : -(p === 'S' ? 11 : p === 'CB' ? 6 : p === 'LB' ? 4.5 : 1.0);
      if (p.startsWith('WR')) f.root.position.x *= 1.9;
      animate(f, line ? 'stance3' : p === 'QB' || p === 'RB' ? 'idle' : 'stance2', { heading: f.root.rotation.y });
    });
    const cam = createBroadcast({ variant: Q.get('bcast') }), keep = figs.slice(0, 22).map((f) => ({ x: f.root.position.x, y: 1, z: f.root.position.z }));
    let shot; for (let k = 0; k < 2; k++) shot = cam.update({ focus: { x: 0, z: 2 }, keep, zoom: Number(Q.get('zoom') ?? 0.6), dir: -1, aspect: innerWidth / innerHeight }, 1 / 30);
    window.__shot = shot;
  }
}
place();
let frames = 0, last = performance.now();
const freeze = Q.get('t') != null ? Number(Q.get('t')) : null;
function step(dt) {
  for (const mv of movers) {
    mv.age += dt;
    const dir = TRAVEL[mv.action], v = mv.params.speed || 0;
    if (dir && v && view === 'motions' && Q.get('travel') !== '0') { const d = (mv.age * v) % 6 - 3; if (dir === 'L' || dir === 'R') mv.f.root.position.x = mv.x0.x + (dir === 'L' ? 1 : -1) * d * 0.25; else mv.f.root.position.z = mv.x0.z + dir * d; }
    const out = mv.m.update(dt);
    if (out.events.some((e) => e.event === 'end') && !mv.params.hold) { /* one-shots restart after a beat */ mv.restartIn = 0.8; }
    if (mv.restartIn != null && (mv.restartIn -= dt) <= 0) { mv.restartIn = null; mv.m.setAction(mv.action, { ...mv.params, restart: true }); }
  }
}
if (freeze != null) { for (let t = 0; t < freeze; t += 1 / 30) step(Math.min(1 / 30, freeze - t)); }
function frame() {
  if (window.__paused) { requestAnimationFrame(frame); return; }
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (freeze == null) step(dt);
  if (window.__shot) { const s = window.__shot; camera.position.set(s.pos.x, s.pos.y, s.pos.z); camera.lookAt(s.look.x, s.look.y, s.look.z); camera.fov = s.fov; camera.far = 400; camera.updateProjectionMatrix(); } else place();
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
// tooling: pose the first figure at a moment of an action and draw it (a headless browser takes a frame per call)
// __seek('throw', { heading: 0 }, 0.6, { from: 'idle', fromT: 0.5, cam: { yaw, pitch, dist, ty } })
window.__seek = (action, params, t, o = {}) => {
  window.__paused = true; const f = figs[0]; movers.length = 0; f.root.position.x = 0; f.root.position.z = 0;
  window.__m?.dispose(); const m = window.__m = createMotion(f, lib);
  if (o.from) { m.setAction(o.from, params); for (let s = 0; s < (o.fromT ?? 0.5); s += 1 / 60) m.update(1 / 60); }
  m.setAction(action, { ...params, restart: true }); for (let s = 0; s < t - 1e-6; s += 1 / 60) m.update(Math.min(1 / 60, t - s)); m.update(0);
  if (o.cam) { if (o.cam.yaw != null) yaw = o.cam.yaw; if (o.cam.pitch != null) pitch = o.cam.pitch; if (o.cam.dist != null) dist = o.cam.dist; if (o.cam.ty != null) target.y = o.cam.ty; }
  if (o.cam?.follow) { const h = f.skeleton.bones.find((b) => b.name === 'Hips').getWorldPosition(new THREE.Vector3()); target.x = h.x; target.z = h.z; } else { target.x = 0; target.z = 0; }
  place(); f.update(camera.position); renderer.render(scene, camera);
};
// a contact pair at a moment: __seekPair('tackle_front', 0.4, { yaw, pitch, dist, ty })
window.__seekPair = (name, t, cam = {}) => {
  window.__paused = true; const p = CONTACT_PAIRS[name]; movers.length = 0;
  const [fb, fa] = figs; fb.root.position.set(0, fb.root.position.y, 0); fb.root.rotation.y = 0;
  fa.root.position.set(p.align.x, fa.root.position.y, p.align.z); fa.root.rotation.y = p.align.yaw;
  for (const m of window.__pm || []) m.dispose();
  const [aa, ab] = cam.actions || [pairAction(p.a), pairAction(p.b)];
  const ms = window.__pm = [[fb, p.delay ? (cam.before || 'carry') : ab], [fa, aa]].map(([f, a]) => { const m = createMotion(f, lib); m.setAction(a, { restart: true, fade: 0, speed: a === 'carry' ? 6 : 0 }); return m; });
  let started = !p.delay;
  for (let s = 0; s < t - 1e-6; s += 1 / 60) { if (!started && s >= p.delay) { started = true; ms[0].setAction(ab, { restart: true, fade: 0.06 }); } for (const m of ms) m.update(Math.min(1 / 60, t - s)); }
  for (const m of ms) m.update(0);
  // a clip that records its own travel (the stumble) moves its root by it, as the game does (kits/football/contact.js placeAt)
  const tr = motionMeta.clips[p.b]?.travel;
  if (tr) { const [x, z] = travelAt({ fps: motionMeta.clips[p.b].fps, path: tr }, t - (p.delay ?? 0)); fb.root.position.x = x; fb.root.position.z = z; }
  if (cam.yaw != null) yaw = cam.yaw; if (cam.pitch != null) pitch = cam.pitch; if (cam.dist != null) dist = cam.dist; if (cam.ty != null) target.y = cam.ty;
  const hp = (f) => f.skeleton.bones.find((b) => b.name === 'Hips').getWorldPosition(new THREE.Vector3());
  const c = hp(fa).add(hp(fb)).multiplyScalar(0.5); target.x = c.x; target.z = c.z;
  place(); for (const f of figs) f.update(camera.position); renderer.render(scene, camera);
};
window.__ready = true;
