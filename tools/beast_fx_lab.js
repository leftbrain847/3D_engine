// A bench for the battle effects: any effect at any moment, near, at game distance or as a strip of moments. Driven by
// node tools/beast_shot.mjs views.json out/ tools/beast_fx_lab.html
// views.json: { "name": { effect, t | times: [..], cam, look, fov, w, h, params, shadows } }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBeastFx, lob, lobAt } from '../src/beast_fx.js';

const LAB = { sides: ['#2f6fde', '#d8432f'], step: 1 / 60 };
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 0.92;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;

const mat = (color, roughness = 0.42) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, envMapIntensity: 0.4 });
const body = new THREE.CapsuleGeometry(0.3, 1.1, 4, 10), head = new THREE.SphereGeometry(0.24, 12, 8), men = [mat(LAB.sides[0]), mat(LAB.sides[1])];
const stonework = mat('#b9b4a8', 0.8), water = mat('#4f8a96', 0.25);

// the light of castle_wars docs/look, some stand-in soldiers for scale, a bit of wall and water
function stage(effect) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#c9ccc8'); s.fog = new THREE.Fog('#c9ccc8', 130, 360); s.environment = env;
  s.add(new THREE.HemisphereLight('#f3f6ff', '#8a8268', 1.05));
  const d = new THREE.DirectionalLight('#fff3df', 2.7); d.position.set(-40, 48, 32); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
  Object.assign(d.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 160 }); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.04; s.add(d, d.target);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat('#8b9174', 1)); g.receiveShadow = true; s.add(g);
  const man = (x, z, side) => { const a = new THREE.Mesh(body, men[side]), b = new THREE.Mesh(head, men[side]); a.position.set(x, 0.86, z); b.position.set(x, 1.95, z); a.castShadow = b.castShadow = true; s.add(a, b); };
  for (let i = 0; i < 6; i++) { man(-6.5 + i * 0.1, -5 + i * 2, 0); man(6.5 - i * 0.1, -5 + i * 2, 1); }
  if (effect === 'splash' || effect === 'all') { const w = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32).rotateX(-Math.PI / 2), water); w.position.set(effect === 'all' ? -4 : 0, 0.01, effect === 'all' ? 3 : 0); w.receiveShadow = true; s.add(w); }
  if (effect === 'stone_hit') { const w = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 0.8), stonework); w.position.set(0, 1.6, -1.2); w.castShadow = w.receiveShadow = true; s.add(w); }
  return s;
}

/** Each effect: start(fx) once at time 0, step(fx, t, dt) every frame, still(fx, t) for what is redrawn each frame. */
const path = (i) => lob({ x: -5, y: 2, z: (i % 9 - 4) * 0.55 }, { x: 5 + (i * 0.37 % 1.5), y: 0, z: (i % 9 - 4) * 0.7 }, { angle: 0.55 + (i % 4) * 0.04 });
const stonePath = lob({ x: -6, y: 1.5, z: 0 }, { x: 5, y: 0, z: 0 }, { angle: 0.75 });
const out = [0, 0, 0];
const EFFECTS = {
  dust: { start: (fx, p) => fx.dust(0, 0, 0, { size: 1.4, amount: 1.5, ...p }) },
  feet: { step: (fx, t) => { if (Math.round(t / LAB.step) % 8 === 0 && t < 2) for (let i = 0; i < 4; i++) fx.dust(-3 + t * 3 - (i % 2), 0, i * 1.3 - 2, { size: 0.55, amount: 0.34, dx: -0.6 }); } },
  smoke: { step: (fx, t) => { if (Math.round(t / LAB.step) % 14 === 0) fx.smoke(0, 0.3, 0, { amount: 0.4, dx: 0.35 }); } },
  stone_hit: { start: (fx) => fx.impact(0, 1.7, -0.75, { kind: 'stone', power: 1.3, nx: 0, ny: 0.25, nz: 1 }) },
  wood_hit: { start: (fx) => fx.impact(0, 1.2, 0, { kind: 'wood', power: 1.3 }) },
  earth_hit: { start: (fx) => fx.impact(0, 0.1, 0, { kind: 'earth', power: 1.5 }) },
  splash: { start: (fx) => fx.splash(0, 0.02, 0, { size: 1.2 }) },
  arrows: {
    still: (fx, t) => { for (let i = 0; i < 36; i++) { const s = path(i), u = (t + i * 0.031) % s.t; lobAt(s, u, out); fx.shots.arrow(out[0], out[1], out[2], s.vx, s.vy - s.g * u, s.vz, i % 2); } },
    start: (fx) => { for (let i = 0; i < 40; i++) { const x = -1 + (i * 0.618 % 1) * 6, z = 1.2 + (i * 0.414 % 1) * 3.4; fx.shots.stuck(x, 0, z, 0.55 + (i % 3) * 0.12, -0.75, ((i % 5) - 2) * 0.08, i % 2); } },
  },
  stone: {
    step: (fx, t) => { if (t < stonePath.t && Math.round(t / LAB.step) % 3 === 0) { lobAt(stonePath, t, out); fx.trail(out[0], out[1], out[2], { size: 1.2 }); } if (Math.abs(t - stonePath.t) < LAB.step / 2) fx.impact(5, 0.1, 0, { kind: 'earth', power: 2 }); },
    still: (fx, t) => { if (t < stonePath.t) { lobAt(stonePath, t, out); fx.shots.stone(out[0], out[1], out[2], 0, 0.55, t * 5); } lobAt(stonePath, (t + 0.5) % stonePath.t, out); fx.shots.stone(out[0], out[1], out[2] - 3, 1, 0.45, t * 4); },
  },
  all: {
    start: (fx) => { fx.dust(2, 0, 1, { size: 1.3 }); fx.smoke(-2, 0, -4); fx.impact(4, 0.1, -2, { kind: 'earth' }); fx.impact(-1, 1, 2, { kind: 'wood' }); fx.splash(-4, 0.02, 3); EFFECTS.arrows.start(fx); },
    still: (fx, t) => EFFECTS.arrows.still(fx, t),
  },
};

function frame({ effect, cam, look, fov, w, h, params, shadows }, t) {
  r.setSize(w, h, false); const s = stage(effect), E = EFFECTS[effect];
  const fx = createBeastFx({ sides: LAB.sides, shadows }); s.add(fx.group); E.start?.(fx, params);
  for (let i = 0, n = Math.round(t / LAB.step); i < n; i++) { E.step?.(fx, i * LAB.step, LAB.step); fx.update(LAB.step); }
  fx.shots.begin(); E.still?.(fx, t); fx.shots.end();
  const c = new THREE.PerspectiveCamera(fov, w / h, 0.3, 600); c.position.set(...cam); c.lookAt(...look);
  r.info.autoReset = false; r.info.reset(); r.render(s, c);
  const info = { calls: r.info.render.calls, programs: r.info.programs.length, fx: fx.group.children.filter((m) => m.visible).length };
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
