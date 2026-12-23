// The acts (src/acts.js and its sets): each enters, goes on and leaves without a snap, hands arrive where the act puts
// them, a held thing lands where tool() says, and the loader builds the same clips a piece at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { createMotionChecker } from '../src/motion_check.js';
import { withGaits } from '../src/gaits.js';
import { addHands, GRIP_NAMES } from '../src/hands.js';
import { withActs, actClips, actLoader, tool, touch, ACT_STAND } from '../src/acts.js';
import { createPoser } from '../src/motion_author.js';
import * as sets from './acts_sets.mjs';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const LIMITS = { /** mm a hand may miss its goal at a key, and degrees a joint may turn in one checker sample. */ reach: 30, snap: 25 };
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const base = withGaits(await readMotionLibrary(footballKit.motions.gltf, table, { read }), assets.skeleton), ACTS_ALL = sets.all, lib = withActs(base, assets.skeleton, ACTS_ALL);
const person = () => { const f = makeFigure(assets, { spec: { values: {} }, team: teamCache() }); f.bone = (n) => f.skeleton.bones.find((b) => b.name === n); return f; };

test('every act has a unique name, known grips, and an entry, a loop and an exit (or is done once)', () => {
  assert.equal(new Set(ACTS_ALL.map((a) => a.name)).size, ACTS_ALL.length);
  for (const a of ACTS_ALL) {
    for (const g of Object.values(a.grips || {})) assert.ok(GRIP_NAMES.includes(g), `${a.name}: ${g}`);
    const { actions } = actClips(a); assert.ok(actions[a.name]);
    if (a.loop) { assert.ok(actions[`${a.name}_loop`] && actions[`${a.name}_out`], a.name); assert.equal(actions[a.name].next, `${a.name}_loop`); assert.ok(lib.table.clips[`${a.name}_loop`].loop); }
    for (const x of Object.values(actions)) if (x.next) assert.ok(lib.table.actions[x.next], `${a.name} -> ${x.next}`);
  }
});

test('no act snaps a joint, inside a clip or across a loop\'s seam', () => {
  const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry }), bad = [];
  for (const n of Object.keys(lib.clips)) if (!base.clips[n]) for (const f of ck.check(lib.clips[n], lib.table.clips[n]).fails) { const m = /jumps ([\d.]+)/.exec(f); if (m && +m[1] > LIMITS.snap) bad.push(`${n}: ${f}`); }
  assert.deepEqual(bad, []);
});

test('hands arrive where each key puts them', () => {
  const f = person(), v = new THREE.Vector3(), g = new THREE.Vector3(), bad = [];
  for (const a of ACTS_ALL) {
    const m = createMotion(f, lib, { facing: false, plant: false }), at = a.once ? 0 : lib.table.clips[`${a.name}_in`].duration + a.seconds; let t = 0;
    for (const [k, o] of a.once || a.loop) {
      while (t < at + k - 1e-6) { const d = Math.min(1 / 60, at + k - t); m.setAction(a.name, {}); m.update(d); t += d; } f.root.updateMatrixWorld(true);
      for (const [c, b] of [['handL', 'LeftHand'], ['handR', 'RightHand']]) { const goal = c in o ? o[c] : a.loop ? a.pose?.[c] : null; if (goal && k > 0) { const mm = f.bone(b).getWorldPosition(v).distanceTo(g.set(...goal)) * 1000; if (mm > LIMITS.reach) bad.push(`${a.name} ${c} at ${k}: ${mm.toFixed(0)} mm`); } }
    }
    m.dispose?.();
  }
  assert.deepEqual(bad, []);
});

test('feet go where an act puts them, from wherever they stood', () => {
  const f = person(), v = new THREE.Vector3(), bad = [];
  for (const a of ACTS_ALL.filter((x) => x.loop)) { const m = createMotion(f, lib, { facing: false }), T = lib.table.clips[`${a.name}_in`].duration + a.seconds; for (let i = 0; i < 40; i++) { m.setAction('stand', { speed: 0 }); m.update(1 / 60); } for (let t = 0; t < T - 1e-6; t += 1 / 60) { m.setAction(a.name, {}); m.update(1 / 60); } f.root.updateMatrixWorld(true); const k0 = { ...a.pose, ...a.loop[0][1] }; for (const [c, b] of [['footL', 'LeftFoot'], ['footR', 'RightFoot']]) if (k0[c] && !a.pace) { const mm = f.bone(b).getWorldPosition(v).distanceTo(new THREE.Vector3(...k0[c])) * 1000; if (mm > LIMITS.reach) bad.push(`${a.name} ${c}: ${mm.toFixed(0)} mm`); } m.dispose?.(); }
  assert.deepEqual(bad, []);
});

test('tool() puts the held thing\'s point on the target, pointing the way asked, for either hand', () => {
  const f = person(), hands = addHands(f);
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1, at = [s * 0.05, 1.05, 0.45], along = [-s * 0.5, -0.5, 0.7], keys = tool(side, 'spoon', { at, along, palm: [-s * 0.2, -0.6, -0.7], reach: 0.13 });
    const l = withActs(base, assets.skeleton, [{ name: 'probe', group: 'T', seconds: 1, still: true, grips: { [side]: 'spoon' }, pose: keys, loop: [[0, {}], [0.5, {}]] }]), m = createMotion(f, l, { facing: false }); for (let i = 0; i < 90; i++) { m.setAction('probe', {}); m.update(1 / 60); } f.root.updateMatrixWorld(true);
    const h = hands.hold(side, 'spoon'), b = hands.bone(side), p = b.localToWorld(h.position.clone()), y = new THREE.Vector3(0, 1, 0).applyQuaternion(h.quaternion).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(y.angleTo(new THREE.Vector3(...along)) < 0.12, `${side}: ${y.toArray()}`); assert.ok(p.addScaledVector(y, 0.13).distanceTo(new THREE.Vector3(...at)) < 0.02, side); m.dispose?.();
  }
});

test('touch() lays the palm on the point, and mirrors', () => {
  const l = touch('left', { at: [0.1, 1, 0.4], fingers: [-0.2, 0, 1], palm: [0, -1, 0] }), r = touch('right', { at: [-0.1, 1, 0.4], fingers: [0.2, 0, 1], palm: [0, -1, 0] });
  assert.ok(Math.abs(l.handL[0] + r.handR[0]) < 1e-9 && Math.abs(l.handL[1] - r.handR[1]) < 1e-9); assert.ok(l.handL[1] > 1.02 && l.handL[2] < 0.35);
});

test('the loader builds the same acts a few at a time, and one at once when needed', () => {
  const L = actLoader(base, assets.skeleton, ACTS_ALL), n = ACTS_ALL[5].name; assert.equal(L.has(n), false); assert.equal(L.need(n), true); assert.ok(L.lib.clips[`${n}_loop`] || L.lib.clips[n]); assert.equal(base.clips[`${n}_loop`], undefined);
  let left = L.step(0); assert.equal(left, ACTS_ALL.length - 2); while (left) left = L.step(4);
  assert.deepEqual(Object.keys(L.lib.table.actions).sort(), Object.keys(lib.table.actions).sort()); assert.ok(ACT_STAND.hips);
});

test('pairs: both people exist, meet where they should, and the walking ones share one step', async () => {
  const { ACT_PAIRS, pairAt, PAIR_ACTS } = await import('../src/acts_pair.js'), { GAIT_STYLES } = await import('../src/gait_styles.js');
  assert.throws(() => pairAt('waltz', { x: 0, z: 0 }), /no pair/);
  for (const [kind, p] of Object.entries(ACT_PAIRS)) {
    const at = pairAt(kind, { x: 3, z: -2, heading: 1 }), d = Math.hypot(at.b.x - 3, at.b.z + 2); assert.ok(d > 0.3 && d < 1.1, `${kind} ${d}`); assert.equal(at.walk, p.walk ?? 0);
    if (p.walk) { const a = GAIT_STYLES[p.a], b = GAIT_STYLES[p.b]; assert.deepEqual(a.speeds, b.speeds); assert.equal(a.style.cadence, b.style.cadence); assert.equal(a.speeds[0], p.walk); }
    else for (const n of [p.a, p.b]) assert.ok(PAIR_ACTS.some((x) => x.name === n), n);
  }
  // each hand in the other's space: the clasped right hands lie together, and both ends of the envelope are one envelope
  const poser = createPoser(assets.skeleton), when = (n, t, side = 'RightHand') => { const a = PAIR_ACTS.find((x) => x.name === n), d = actClips(a).defs[0]; poser.pose(d.sample(t)); return poser.joints()[side]; };
  const over = (kind, [x, y, z]) => { const { x: ax, z: az } = ACT_PAIRS[kind].align; return [ax - x, y, az - z]; }, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const t of [1.0, 1.17, 1.34, 1.7]) { const h = when('handshake', t), g = gap(h, over('handshake', h)); assert.ok(g > 0.1 && g < 0.2, `wrists ${g.toFixed(3)} m apart at ${t} s`); }
  for (const t of [1.45, 1.6]) { const g = gap(when('hand_over', t), over('hand_over', when('hand_take', t))); assert.ok(g > 0.2 && g < 0.42, `envelope: wrists ${g.toFixed(3)} m apart at ${t} s`); }
});
