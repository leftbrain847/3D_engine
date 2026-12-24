// The siege kit's cannon (kits/siege/cannon.js): it fires on time, runs back and is run up again, loads through its mouth, and its crew are never run over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beastShape, poseWriter, createBeasts } from '../src/beast_rig.js';
import { CANNON, cannon, cannonBlast } from '../kits/siege/index.js';

const J = poseWriter(cannon), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not within ${e} of ${b}`);
const posed = (act, t, o = {}) => { const a = cannon.acts[act]; J.reset(); cannon.pose(J, { act, t, k: a.loop ? (t / a.seconds) % 1 : Math.min(1, t / a.seconds), speed: 0, dist: 0, age: t, seed: 1, vary: null, ...o }); J.solve(); return J; };
const point = (joint, x, y, z) => J.point(J.id[joint], x, y, z, [0, 0, 0]), anchor = (n) => point(cannon.anchors[n].joint, ...cannon.anchors[n].at), shown = (n) => J.p[J.id[n] * 8 + 7] !== 0;
const places = (act, t, o) => { posed(act, t, o); return cannon.joints.map((j, q) => (J.p[q * 8 + 7] === 0 ? null : [0, 1, 2].flatMap((a) => point(j.name, j.at[0] + (a === 0), j.at[1] + (a === 1), j.at[2] + (a === 2))))); };
const AIM = { vary: { pitch: 0.25, yaw: 0.1 } };

test('budget: at most 7500 triangles near, 2600 in the middle, 500 far', () => { const n = [0, 1, 2].map((l) => beastShape(cannon, l).index.length / 3); assert.ok(n[0] <= 7500 && n[1] <= 2600 && n[2] <= 500, `${n}`); });

test('it stands still until the shot, then runs back CANNON.recoil on turning wheels and stays there until loaded', () => {
  const z = (act, t) => { posed(act, t); return point('carriage', 0, CANNON.wheel.r, CANNON.wheel.z)[2]; }, home = z('ready', 0);
  for (let t = 0; t <= CANNON.release; t += 0.02) near(z('fire', t), home, 1e-6);
  near(z('fire', CANNON.acts.fire.seconds), home - CANNON.recoil, 1e-3); near(z('empty', 0), home - CANNON.recoil, 1e-6);
  posed('empty', 0); near(2 * Math.atan2(J.p[J.id.wheel_left * 8], J.p[J.id.wheel_left * 8 + 3]), -CANNON.recoil / CANNON.wheel.r, 1e-4, 'the wheels turn as far as it rolled');
  near(z('load', CANNON.acts.load.seconds), home, 1e-6, 'run up again');
});

test('each act starts where the last one ends, aimed or not, and no part jumps', () => {
  for (const o of [{}, AIM]) for (const [a, ta, b, tb] of [['ready', 0, 'fire', 0], ['fire', 1.6, 'empty', 0], ['empty', 0, 'load', 0], ['load', 7, 'ready', 0]]) { const p = places(a, ta, o), q = places(b, tb, o); p.forEach((v, j) => v && q[j] && v.forEach((e, i) => near(e, q[j][i], 0.004, `${a} to ${b}: ${cannon.joints[j].name}`))); }
  // wheels are left out unless they fall off: how far they turn is checked above. fire: 0.6 m back, fastest at the start (5 m/s); load: the rammer is carried 2.9 m in 0.8 s; wreck: a wheel tips over in under a second
  for (const [act, max] of Object.entries({ ready: 0.001, fire: 0.12, empty: 0.001, load: 0.12, wreck: 0.16 })) { let was = null; for (let i = 0; i <= cannon.acts[act].seconds * 60; i++) { const now = places(act, i / 60, AIM); if (was) now.forEach((v, j) => { if (!v || !was[j] || (act !== 'wreck' && /^wheel/.test(cannon.joints[j].name))) return; for (let k = 0; k < 9; k += 3) { const d = Math.hypot(v[k] - was[j][k], v[k + 1] - was[j][k + 1], v[k + 2] - was[j][k + 2]); assert.ok(d <= max, `${act} ${(i / 60).toFixed(2)}: ${cannon.joints[j].name} moved ${d.toFixed(3)} m`); } }); was = now; } }
});

test('loading: the rammer goes down the middle of the bore and never through the barrel, and the ball goes in by the mouth', () => {
  const B = CANNON.bore, R = CANNON.rod; let deepest = 9, ball = 0;
  for (let t = 0; t <= CANNON.acts.load.seconds; t += 1 / 60) {
    posed('load', t); const tip = point('rammer', R.x, R.y, R.z), mouth = anchor('muzzle'), off = Math.hypot(tip[0] - mouth[0], tip[1] - mouth[1]);
    if (off < CANNON.cheek.x - 0.1 && tip[2] < mouth[2]) { assert.ok(off < 0.02, `${t.toFixed(2)} s: ${off.toFixed(3)} m off the middle inside the barrel`); deepest = Math.min(deepest, tip[2] - mouth[2]); }
    if (shown('ball')) { ball++; const b = point('ball', 0, B.y, B.muzzle); if (b[2] < mouth[2]) assert.ok(Math.hypot(b[0] - mouth[0], b[1] - mouth[1]) < 0.02, 'in by the mouth'); }
  }
  assert.ok(deepest < -1.6, `rammed home: ${deepest}`); assert.ok(ball > 20, 'the ball is seen');
});

test('the crew stand on the ground, clear of wheels and carriage all the way back', () => {
  for (const n of ['gunner', 'rammer', 'loader', 'trail']) for (const [act, t] of [['ready', 0], ['fire', 0.5], ['empty', 0]]) {
    posed(act, t); const p = anchor(n); assert.equal(p[1], 0);
    for (const w of [['wheel_left', 1], ['wheel_right', -1]]) { const q = point(w[0], w[1] * CANNON.wheel.x, CANNON.wheel.r, CANNON.wheel.z); assert.ok(Math.abs(p[0] - q[0]) > 0.4 || Math.abs(p[2] - q[2]) > CANNON.wheel.r + 0.3, `${n} is in the way of a wheel`); }
    assert.ok(Math.abs(p[0]) > 0.6, `${n} is in line with the barrel`);
  }
});

test('nothing sinks into the ground, and the wrecked wheel lies flat', () => {
  const S = beastShape(cannon, 0);
  for (const [act, a] of Object.entries(cannon.acts)) for (let t = 0; t <= a.seconds; t += 0.1) { posed(act, t, AIM); let low = 9; for (let i = 0; i < S.tone.length; i++) if (J.p[S.bone[i * 4] * 8 + 7] !== 0) low = Math.min(low, J.point(S.bone[i * 4], S.position[i * 3], S.position[i * 3 + 1], S.position[i * 3 + 2], [0, 0, 0])[1]); assert.ok(low > -0.08, `${act} ${t.toFixed(1)}: ${low}`); }
  posed('wreck', 1.8); near(point('wheel_left', CANNON.wheel.x, CANNON.wheel.r, CANNON.wheel.z)[1], 0.1, 0.03);
  for (const z of [0, CANNON.rod.length]) near(point('rammer', CANNON.rod.x, CANNON.rod.y, CANNON.rod.z + z)[1], 0.1, 0.04, 'the rammer lies on the ground');
});

test('the blast: flame and smoke at the mouth, thrown the way it points, dust on the ground', () => {
  const herd = createBeasts([cannon]), b = herd.add('cannon', { scale: 1.35 }), said = [], log = (what) => (x, y, z, p) => said.push({ what, x, y, z, ...p }); b.place(10, 3, 5, Math.PI / 2); b.act('fire', { at: CANNON.release }); herd.update(0);
  cannonBlast({ fire: log('fire'), smoke: log('smoke'), dust: log('dust') }, herd, b);
  const mouth = herd.anchor(b, 'muzzle'), flames = said.filter((s) => s.what === 'fire'), smoke = said.filter((s) => s.what === 'smoke'), dust = said.filter((s) => s.what === 'dust'); assert.equal(flames.length, CANNON.blast.flame.length); assert.equal(smoke.length, 3); assert.equal(dust.length, 1);
  for (const s of [...flames, smoke[0], smoke[1]]) assert.ok(s.x > mouth[0] && Math.abs(s.z - mouth[2]) < 0.1, `${s.what} is in front of the mouth`);
  assert.ok(flames.at(-1).x - flames[0].x > 1.5, 'the flame reaches forward'); assert.ok(smoke[0].dx > 3 && Math.abs(smoke[0].dz) < 0.01, 'thrown forward'); assert.ok(smoke[2].x < 10, 'the touch hole is at the back'); assert.equal(dust[0].y, 3);
});
