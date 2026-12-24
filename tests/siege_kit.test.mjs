// The siege kit (kits/siege) on the beast rig: every kind's shapes, acts and joints; the trebuchet's throw; feet that stay put; jaws that shut on time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEAST, beastShape, poseWriter, createBeasts } from '../src/beast_rig.js';
import { SIEGE_KINDS, TREBUCHET, trebuchet, trebuchetTrack, ELEPHANT, elephant, CROC, croc, SIEGE_MOVES, SIEGE_SIZE } from '../kits/siege/index.js';
import { driveBeasts } from '../src/beast_drive.js';
import { assertNoAlloc, NO_ALLOC } from './no_alloc.mjs';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not within ${e} of ${b}`);
const MOST = { near: 15500, middle: 5000, far: 700 };          // triangles a kind may use at each level
const at = (kind, J, c) => { J.reset(); kind.pose(J, { act: 'idle', t: 0, k: 0, speed: 0, dist: 0, age: 1, seed: 1, vary: null, ...c }); J.solve(); };
/** Lowest corner of a kind in a pose. */
function lowest(S, J, only = null) {
  let low = 9; const p = [0, 0, 0]; for (let v = 0; v < S.position.length / 3; v++) { if (only && !only(S, v)) continue; let y = 0; for (let i = 0; i < 4; i++) { const w = S.weight[v * 4 + i]; if (w) { J.point(S.bone[v * 4 + i], S.position[v * 3], S.position[v * 3 + 1], S.position[v * 3 + 2], p); y += w / 255 * p[1]; } } low = Math.min(low, y); } return low;
}

test('every kind: whole shapes within budget, joints in order, shade and tones in range', () => {
  for (const k of SIEGE_KINDS) {
    const n = [0, 1, 2].map((l) => { const S = beastShape(k, l), v = S.position.length / 3; assert.ok(S.position.every(Number.isFinite) && S.normal.every(Number.isFinite), k.name); assert.ok(S.index.every((i) => i < v)); assert.ok(S.bone.every((b) => b < k.joints.length)); for (let i = 0; i < v; i++) { assert.equal(S.weight[i * 4] + S.weight[i * 4 + 1] + S.weight[i * 4 + 2] + S.weight[i * 4 + 3], 255); near(Math.hypot(S.normal[i * 3], S.normal[i * 3 + 1], S.normal[i * 3 + 2]), 1, 0.03, k.name); } return S.index.length / 3; });
    assert.ok(n[0] <= MOST.near && n[1] <= MOST.middle && n[2] <= MOST.far && n[1] < n[0] / 2 && n[2] < n[1] / 3, `${k.name}: ${n}`); assert.ok(k.joints.length <= BEAST.joints); poseWriter(k);
  }
});

test('every act of every kind: finite, and no joint leaps between frames', () => {
  for (const k of SIEGE_KINDS) { const J = poseWriter(k); k.prepare?.(); for (const [act, a] of Object.entries(k.acts)) { let was = null; for (let i = 0; i <= a.seconds * 60; i++) { const t = i / 60; at(k, J, { act, t, k: Math.min(1, t / a.seconds), speed: 2, dist: t * 2, age: 1 + t }); assert.ok(J.p.every(Number.isFinite) && J.P.every(Number.isFinite) && J.R.every(Number.isFinite), `${k.name} ${act} ${t}`); if (was) for (let j = 0; j < J.count; j++) { if (J.p[j * 8 + 7] === 0 || was.s[j] === 0) continue; const d = Math.hypot(J.P[j * 3] - was.P[j * 3], J.P[j * 3 + 1] - was.P[j * 3 + 1], J.P[j * 3 + 2] - was.P[j * 3 + 2]); assert.ok(d < 0.75, `${k.name} ${act} ${k.joints[j].name} leaps ${d.toFixed(2)} m at ${t.toFixed(2)}`); } was = { P: J.P.slice(), s: Array.from({ length: J.count }, (_, j) => J.p[j * 8 + 7]) }; } } }
});

test('the throw: the stone leaves forward and up at the set angle, the weight clears the bed, the arm settles', () => {
  const K = trebuchetTrack(), r = K.release; assert.ok(r && r.t > 0.6 && r.t < 2, 'it lets go'); near(Math.atan2(r.vy, r.vz) * 180 / Math.PI, TREBUCHET.release, 1.5); assert.ok(r.speed > 20 && r.speed < 60, `${r.speed} m/s`);
  let low = 9; for (let i = 0; i <= K.n; i++) low = Math.min(low, TREBUCHET.axle - TREBUCHET.short * Math.sin(K.arm[i]) + TREBUCHET.hang * Math.sin(K.weight[i])); assert.ok(low - 0.8 > 0.6, `the weight clears the bed (${low})`);
  near(K.arm[K.n], K.arm[K.n - 12], 0.03, 'arm at rest');
});

test('the stone is where the throw says when it lets go, whichever way the machine faces', () => {
  const herd = createBeasts([trebuchet]), b = herd.add('trebuchet', { side: 1 }), r = trebuchetTrack().release; b.place(5, 2, -3, Math.PI / 2); b.act('throw', { at: r.t }); herd.update(0);
  const p = herd.anchor(b, 'stone'); near(p[0], 5 + r.z, 0.25); near(p[1], 2 + r.y, 0.25); near(p[2], -3, 1e-3);
});

test('an elephant walks and charges on planted feet, and stands on the ground', () => {
  const J = poseWriter(elephant), S = beastShape(elephant, 1); at(elephant, J, { act: 'idle' }); near(lowest(S, J), 0, 0.06, 'standing');
  for (const act of ['walk', 'charge']) {
    const G = ELEPHANT[act], feet = ['front_L', 'front_R', 'back_L', 'back_R'].map((n) => J.id[`${n}_foot`]), was = {}; let slip = 0;
    for (let i = 0; i <= 200; i++) { const dist = i / 200 * G.stride; at(elephant, J, { act, dist, speed: act === 'walk' ? 1.3 : 5 }); assert.ok(lowest(S, J) > -0.12, `${act}: a foot is ${lowest(S, J)} under the ground`); feet.forEach((f, n) => { const q = ((dist / G.stride + 1 - ELEPHANT.order[n]) % 1) / G.duty; if (q > 0.05 && q < 0.75) { const z = J.P[f * 3 + 2] + dist; if (was[n] !== undefined && q > was[`q${n}`]) slip = Math.max(slip, Math.abs(z - was[n])); else was[n] = z; was[`q${n}`] = q; } else delete was[n]; }); }
    assert.ok(slip < 0.07, `${act}: a planted foot slides ${slip.toFixed(3)} m`);
  }
});

test('a dead elephant lies on the ground, on its side', () => {
  const J = poseWriter(elephant), S = beastShape(elephant, 1); at(elephant, J, { act: 'fall', t: 9, k: 1 }); near(lowest(S, J, (s, v) => elephant.joints[s.bone[v * 4]].name === 'body' && s.tone[v] === 0), 0, 0.15); assert.ok(Math.abs(J.R[J.id.body * 9 + 4]) < 0.15);
});

test('a croc swims with its back out, walks on its feet, and its jaws shut when the config says', () => {
  const J = poseWriter(croc), S = beastShape(croc, 1), head = J.id.head, jaw = J.id.jaw, gape = (t) => { at(croc, J, { act: 'lunge', t }); const a = J.point(head, 0, 0.34, 2.1, [0, 0, 0]), b = J.point(jaw, 0, 0.32, 2.1, [0, 0, 0]); return Math.hypot(a[1] - b[1], a[2] - b[2]); };
  at(croc, J, { act: 'swim', speed: 2 }); const eye = J.point(head, 0.12, 0.6, 1.42, [0, 0, 0])[1], belly = J.point(J.id.body, 0, 0.08, 0, [0, 0, 0])[1]; assert.ok(eye > 0.04 && belly < -0.2, `${eye} ${belly}`);
  for (let i = 0; i < 20; i++) { at(croc, J, { act: 'walk', dist: i / 20 * CROC.stride }); near(lowest(S, J), 0, 0.09, 'walking'); }
  assert.ok(gape(CROC.lunge.bite - 0.15) > 0.6, 'wide open just before'); assert.ok(gape(CROC.lunge.bite) < 0.1, 'shut at the bite');
});

test('played from a sim: every move is a real act, and each blow lands on the sim\'s moment', () => {
  const herd = createBeasts(SIEGE_KINDS), d = driveBeasts(herd, SIEGE_MOVES);
  for (const [kind, M] of Object.entries(SIEGE_MOVES)) for (const m of Object.values(M)) for (const a of typeof m === 'string' ? [m] : [m.act, m.reload ?? m.act]) assert.ok(herd.kinds[kind].kind.acts[a], `${kind}: ${a}`);
  for (const k of SIEGE_KINDS) assert.ok(SIEGE_SIZE[k.name] >= 1, k.name);
  let i = 0; for (const [kind, M] of Object.entries(SIEGE_MOVES)) for (const [act, m] of Object.entries(M)) if (typeof m === 'object') { d.begin(0); const P = act === 'shoot' ? 9 : 2.8, at = act === 'shoot' ? 0.6 : 0.5; d.put(++i, kind, 0, 0, 0, 0, 0, act, P * at + 1e-6, P, at); const b = d.of(i); assert.equal(b.action, m.act, kind); near(b.t, m.hit, 0.02, kind); }
});

// Numbers passed to a pose function that the compiler doesn't inline are boxed (16 bytes each, up to about 60 for an elephant): allowed for. No arrays or objects.
test('update makes no garbage but boxed numbers', async () => {
  const herd = createBeasts(SIEGE_KINDS), cam = new THREE.PerspectiveCamera(45, 1, 0.1, 500); cam.position.set(0, 8, 30); for (const k of SIEGE_KINDS) for (const a of Object.keys(k.acts).slice(0, 4)) herd.add(k.name).act(a); const n = herd.live.length;
  await assertNoAlloc(() => { for (const b of herd.live) if (b.t > 3) b.t = 0; herd.update(0.016, cam); }, 'herd.update', { floatWrites: n * 60 }, { ...NO_ALLOC, warmup: 6000, iters: 6000 });
});
