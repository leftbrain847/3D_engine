// A bench for the battle effects: any effect at any moment, near, at game distance or as a strip of moments. Driven by
// node tools/beast_shot.mjs views.json out/ tools/beast_fx_lab.html
// views.json: { "name": { effect, t | times: [..], cam, look, fov, w, h, params, shadows, live: draw during the run } }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBeastFx, lob, lobAt } from '../src/beast_fx.js';

const LAB = { sides: ['#2f6fde', '#d8432f'], step: 1 / 60 };
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 0.92;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;

const mat = (color, roughness = 0.42) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, envMapIntensity: 0.4 });
const body = new THREE.CapsuleGeometry(0.3, 1.1, 4, 10), head = new THREE.SphereGeometry(0.24, 12, 8), men = [mat(LAB.sides[0]), mat(LAB.sides[1])];
const timber = mat('#7a6247', 0.7), stonework = mat('#b9b4a8', 0.8), water = mat('#4f8a96', 0.25);

// the light of castle_wars docs/look, some stand-in soldiers for scale, a bit of wall and water
function stage(effect) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#c9ccc8'); s.fog = new THREE.Fog('#c9ccc8', 130, 360); s.environment = env; s.environmentIntensity = 0.4; // newer three takes this, older each material's envMapIntensity
  s.add(new THREE.HemisphereLight('#f3f6ff', '#8a8268', 1.05));
  const d = new THREE.DirectionalLight('#fff3df', 2.7); d.position.set(-40, 48, 32); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
  Object.assign(d.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 160 }); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.04; s.add(d, d.target);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat('#8b9174', 1)); g.receiveShadow = true; s.add(g);
  const man = (x, z, side) => { const a = new THREE.Mesh(body, men[side]), b = new THREE.Mesh(head, men[side]); a.position.set(x, 0.86, z); b.position.set(x, 1.95, z); a.castShadow = b.castShadow = true; s.add(a, b); };
  for (let i = 0; i < 6; i++) { man(-6.5 + i * 0.1, -5 + i * 2, 0); man(6.5 - i * 0.1, -5 + i * 2, 1); }
  if (effect === 'splash' || effect === 'all') { const w = new THREE.Mesh(new THREE.CircleGeometry(effect === 'all' ? 3.4 : 6.5, 48).rotateX(-Math.PI / 2), water); w.position.set(effect === 'all' ? -4 : 0, 0.01, effect === 'all' ? 3 : 0); w.receiveShadow = true; s.add(w); }
  if (effect === 'stone_hit' || effect === 'wood_hit') { const w = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 0.8), effect === 'stone_hit' ? stonework : timber); w.position.set(0, 1.6, -1.2); w.castShadow = w.receiveShadow = true; s.add(w); }
  return s;
}

/** Each effect: start(fx) once at time 0, step(fx, t, dt) every frame, still(fx, t) for what is redrawn each frame. */
const path = (i) => lob({ x: -5, y: 2, z: (i % 9 - 4) * 0.55 }, { x: 5 + (i * 0.37 % 1.5), y: 0, z: (i % 9 - 4) * 0.7 }, { angle: 0.55 + (i % 4) * 0.04 });
const stonePath = lob({ x: -7, y: 1.5, z: 0 }, { x: 5, y: 0, z: 0 }, { angle: 0.75 });
const out = [0, 0, 0];
const every = (t, n) => Math.round(t / LAB.step) % n === 0;
// scattered, not ranked: a low-discrepancy sprinkle round a spot
const volley = (fx) => { for (let i = 0; i < 46; i++) { const a = i * 2.39996, d = 2.6 * Math.sqrt((i + 0.5) / 46) * (0.8 + (i * 0.7548 % 1) * 0.4); fx.shots.stuck(2 + Math.cos(a) * d * 1.3, 0, 2.3 + Math.sin(a) * d * 0.8, 0.55, -0.75, 0.05, (i * 7) % 13 < 6 ? 0 : 1); } };
const EFFECTS = {
  dust: { start: (fx, p) => fx.dust(0, 0, 0, { size: 1.4, burst: true, ...p }) },
  feet: { step: (fx, t) => { if (every(t, 8) && t < 2) for (let i = 0; i < 4; i++) fx.dust(-3 + t * 3 - (i % 2), 0, i * 1.3 - 2, { size: 0.55, amount: 0.34, dx: -0.6 }); } },
  smoke: { step: (fx, t) => { if (every(t, 24)) fx.smoke(0, 0.3, 0, { amount: 0.4 }); } },
  fire: { step: (fx, t) => { if (every(t, 8)) fx.fire(0, 0.05, 0, { size: 1.2 }); if (every(t, 20)) fx.smoke(0, 1.6, 0, { amount: 0.35, size: 0.9 }); } },
  stone_hit: { start: (fx) => { fx.impact(0, 1.7, -0.75, { kind: 'stone', power: 1.3, nx: 0, ny: 0.25, nz: 1 }); fx.scar(0, 1.7, -0.8, { size: 0.8, nx: 0, ny: 0, nz: 1 }); } },
  wood_hit: { start: (fx) => { fx.impact(0, 1.4, -0.75, { kind: 'wood', power: 1.3, nx: 0, ny: 0.2, nz: 1 }); fx.scar(0, 1.4, -0.8, { size: 0.7, nx: 0, ny: 0, nz: 1 }); } },
  earth_hit: { start: (fx) => { fx.impact(0, 0.1, 0, { kind: 'earth', power: 1.5 }); fx.scar(0, 0, 0, { size: 1.6 }); } },
  splash: { start: (fx) => fx.splash(0, 0.02, 0, { size: 1 }) },
  arrows: {
    still: (fx, t) => { for (let i = 0; i < 36; i++) { const s = path(i), u = (t + i * 0.031) % s.t; lobAt(s, u, out); fx.shots.arrow(out[0], out[1], out[2], s.vx, s.vy - s.g * u, s.vz, i % 2); } },
    start: volley,
  },
  stuck: { start: volley },
  stone: {
    step: (fx, t) => { if (t < stonePath.t && every(t, 3)) { lobAt(stonePath, t, out); fx.trail(out[0], out[1], out[2], { size: 1.2 }); } if (Math.abs(t - stonePath.t) < LAB.step / 2) { fx.impact(5, 0.1, 0, { kind: 'earth', power: 2 }); fx.scar(5, 0, 0, { size: 1.6 }); } },
    still: (fx, t) => { if (t < stonePath.t) { lobAt(stonePath, t, out); fx.shots.stone(out[0], out[1], out[2], 0, 0.55, t * 6); } fx.shots.stone(-1.5, 0.5, 2.5, 1, 0.55, t * 6); fx.shots.stone(0.2, 0.5, 2.5, 0, 0.55, t * 6 + 2); },
  },
  // use with live: true, so frames are drawn between the bursts and only the written range goes to the card
  bursts: {
    step: (fx, t) => { const i = Math.round(t / LAB.step); if (i !== 6 && i !== 36 && i !== 66) return; const k = (i - 6) / 30, x = -5 + k * 5; fx.impact(x, 0.1, 0, { kind: 'earth' }); fx.scar(x, 0, 0); fx.splash(x, 0.02, -5, { size: 0.5 }); fx.shots.stuck(x, 0, 3, 0.4, -0.8, 0, k % 2); fx.shots.stuck(x + 0.5, 0, 3.3, 0.4, -0.8, 0, k % 2); },
  },
  all: {
    start: (fx) => { fx.dust(2, 0, 1, { burst: true }); fx.impact(4, 0.1, -2, { kind: 'earth' }); fx.scar(4, 0, -2); fx.impact(-1, 0.3, 3, { kind: 'wood' }); fx.splash(-4, 0.02, 3, { size: 0.7 }); volley(fx); },
    step: (fx, t) => { if (every(t, 8)) fx.fire(-2, 0.05, -4, {}); if (every(t, 24)) fx.smoke(-2, 1.2, -4, { amount: 0.4 }); },
    still: (fx, t) => { EFFECTS.arrows.still(fx, t); fx.shots.stone(0, 3, -1, 0, 0.55, t * 6); },
  },
};

function frame({ effect, cam, look, fov, w, h, params, shadows, live }, t) {
  r.setSize(w, h, false); const s = stage(effect), E = EFFECTS[effect];
  const fx = createBeastFx({ sides: LAB.sides, shadows }); s.add(fx.group); E.start?.(fx, params);
  const c = new THREE.PerspectiveCamera(fov, w / h, 0.3, 600); c.position.set(...cam); c.lookAt(...look);
  const redraw = (at) => { fx.shots.begin(); E.still?.(fx, at); fx.shots.end(); };
  for (let i = 0, n = Math.round(t / LAB.step); i < n; i++) { E.step?.(fx, i * LAB.step, LAB.step); fx.update(LAB.step); if (live && i % 6 === 3) { redraw((i + 1) * LAB.step); r.render(s, c); } }
  redraw(t);
  r.info.autoReset = false; r.info.reset(); r.render(s, c);
  const info = { calls: r.info.render.calls, programs: r.info.programs.length, fx: fx.group.children.filter((m) => m.visible).length, fxPrograms: r.info.programs.filter((q) => /beast_fx/.test(`${q.name} ${q.cacheKey}`)).length };
  fx.dispose(); return info;
}
window.shot = (v) => {
  const q = { effect: 'dust', t: 0.3, cam: [0, 5, 10], look: [0, 1, 0], fov: 38, w: 900, h: 600, ...v };
  if (!q.times) { const info = frame(q, q.t); return { url: r.domElement.toDataURL('image/jpeg', 0.93), info }; }
  const sheet = document.createElement('canvas'); sheet.width = q.w * q.times.length; sheet.height = q.h; const x = sheet.getContext('2d'); let info;
  q.times.forEach((t, i) => { info = frame(q, t); x.drawImage(r.domElement, i * q.w, 0); x.font = '20px system-ui, sans-serif'; x.fillStyle = '#222'; x.fillText(`${t} s`, i * q.w + 10, 26); x.fillRect(i * q.w, 0, 2, q.h); });
  return { url: sheet.toDataURL('image/jpeg', 0.92), info };
};
window.ready = true;
