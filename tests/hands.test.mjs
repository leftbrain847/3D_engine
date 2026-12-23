// Real fingers (src/hands.js): opt-in, near level only, on the body's own skin; grips close toward the palm, both hands
// mirror each other, a clip's own curl still works, and a new outfit gets the fingers too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { addHands, GRIPS, GRIP_NAMES, FINGERS } from '../src/hands.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const person = (values = {}, outfit) => makeFigure(assets, { spec: { values }, outfit, team: teamCache() });
const at = (f, n) => f.skeleton.bones.find((b) => b.name === n).getWorldPosition(new THREE.Vector3());
/** A finger's last joint, in the hand's frame at rest: [thumb side, fingers, palm] (m). */
function tip(f, side, finger) { const S = side === 'left' ? 'Left' : 'Right', s = f.hands.sides[side], b = f.hands.bone(side); f.root.updateMatrixWorld(true); const p = at(f, `${S}_${finger}_last`).sub(b.getWorldPosition(new THREE.Vector3())).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).applyQuaternion(s.hq), F = s.J.frame; return [p.dot(F.x), p.dot(F.y), p.dot(F.z)]; }

test('nothing changes without addHands; with it the skeleton gains 15 joints a hand and only the near mesh is reskinned', () => {
  const plain = person(), n = plain.skeleton.bones.length, near = plain.meshes.body.geometry; const f = person(); addHands(f);
  assert.equal(plain.skeleton.bones.length, n); assert.equal(plain.meshes.body.geometry, near); assert.equal(plain.hands, undefined);
  assert.equal(f.skeleton.bones.length, n + 30); assert.equal(f.skeleton.boneInverses.length, n + 30);
  assert.ok(f.meshes.body.geometry.userData.fingers); assert.ok(!f.meshes.body_lod1.geometry.userData.fingers); assert.equal(f.meshes.body.geometry.attributes.position, near.attributes.position, 'the same skin, not a copy');
  assert.equal(addHands(f), f.hands, 'once per figure');
});

test('every vertex keeps a full weight, and hands are the only skin that changed', () => {
  const plain = person(), f = person(); addHands(f); const a = plain.meshes.body.geometry.attributes, b = f.meshes.body.geometry.attributes, names = plain.skeleton.bones.map((x) => x.name), G = ['getX', 'getY', 'getZ', 'getW']; let hand = 0;
  for (let i = 0; i < a.position.count; i++) {
    const w = G.reduce((s, k) => s + b.skinWeight[k](i), 0); assert.ok(Math.abs(w - 1) < 1e-4, `vertex ${i}: ${w}`);
    if (G.some((k) => a.skinWeight[k](i) > 0 && /Hand|Finger|Thumb/.test(names[a.skinIndex[k](i)]))) { hand++; continue; }
    const m = (g) => { const o = {}; for (const k of G) if (g.skinWeight[k](i) > 1e-4) o[g.skinIndex[k](i)] = (o[g.skinIndex[k](i)] || 0) + g.skinWeight[k](i); return o; }, p = m(a), q = m(b); for (const k in p) assert.ok(Math.abs(p[k] - (q[k] || 0)) < 2e-3);
  }
  assert.ok(hand > 2000);
});

test('a fist closes into the palm, an open hand doesn\'t, a pointing finger stays out; left and right mirror', () => {
  const f = person(); addHands(f); const set = (g) => { f.hands.grip('left', g, { fade: 0 }).grip('right', g, { fade: 0 }); f.hands.update(1 / 60); };
  set('flat'); const flat = tip(f, 'right', 'middle'); set('fist'); const fist = tip(f, 'right', 'middle'); set('point'); const point = tip(f, 'right', 'index'), curled = tip(f, 'right', 'middle');
  assert.ok(flat[1] - fist[1] > 0.04, 'fingers draw back'); assert.ok(fist[2] > 0.02, `into the palm: ${fist}`); assert.ok(point[1] - curled[1] > 0.04, 'the index stays out');
  for (const g of GRIP_NAMES) { set(g); for (const k of FINGERS) { const l = tip(f, 'left', k), r = tip(f, 'right', k); l.forEach((x, i) => assert.ok(Math.abs(x - r[i]) < 1e-3, `${g} ${k}`)); } }
});

test('a grip fades in, null goes back to the clip, unknown names throw; every grip is complete', () => {
  const f = person(), h = addHands(f); h.grip('right', 'flat', { fade: 0 }).update(0.1); const a = tip(f, 'right', 'middle')[1]; h.grip('right', 'fist', { fade: 0.2 }); h.update(0.1); const b = tip(f, 'right', 'middle')[1]; h.update(0.2); const c = tip(f, 'right', 'middle')[1];
  assert.ok(a > b && b > c); assert.equal(h.right, 'fist'); h.grip('right', null); assert.equal(h.right, null); assert.throws(() => h.grip('right', 'paw'), /no grip/); assert.throws(() => h.grip('middle', 'fist'), /no hand/);
  for (const [n, g] of Object.entries(GRIPS)) for (const k of FINGERS) { assert.equal(g[k].length, 4, `${n} ${k}`); assert.ok(g[k].slice(0, 3).every((x) => x >= -20 && x <= 125), `${n} ${k}`); }
});

test('the clip\'s own curl moves the fingers when no grip is set', () => {
  const f = person(), h = addHands(f), b = h.sides.right.rig.curl, q = b.quaternion.clone(); h.grip('right', null, { fade: 0 }); h.update(1); const open = tip(f, 'right', 'ring')[1];
  b.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.8)); h.update(1); assert.ok(open - tip(f, 'right', 'ring')[1] > 0.015);
});

test('a held thing sits on the palm side; shaped bodies and new outfits get the fingers', () => {
  for (const values of [{}, { height: -0.7 }, { weight: 0.85 }]) { const f = person(values), h = addHands(f), s = h.sides.right, o = h.hold('right', 'cup'), p = o.position.clone().applyQuaternion(s.hq); assert.ok(p.dot(s.J.frame.z) > 0.02 && p.dot(s.J.frame.y) > 0.03); assert.equal(h.hold('right', 'fist'), null); }
  const f = person(); addHands(f); f.setOutfit(casualOutfit(CASUAL.colors)); assert.ok(f.meshes.body.geometry.userData.fingers); assert.ok(f.meshes.body.geometry.attributes.jointAt);
});

test('an action\'s grips are taken while it plays and let go after; hands with `follow` move with the target, held to the limit', async () => {
  const { createMotion, readMotionLibrary } = await import('../src/motion.js'), { MOTION } = await import('../src/motion_state.js'), { withGaits } = await import('../src/gaits.js'), { footballMotionTable } = await import('../kits/football/index.js');
  const lib = withGaits(await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read }), assets.skeleton);
  lib.table.actions.work = { clip: 'gait_stand', grips: { right: 'cup' }, follow: { hands: ['right'], anchor: [0, 1, 0.4] }, fade: 0, turn: false };
  const f = person(), h = addHands(f), m = createMotion(f, lib, { facing: false }), go = (a, p) => { for (let k = 0; k < 30; k++) { m.setAction(a, p); m.update(1 / 60); } f.root.updateMatrixWorld(true); return at(f, 'RightHand'); };
  go('stand'); assert.equal(h.right, null); const a = go('work', { target: [0, 1, 0.4] }); assert.equal(h.right, 'cup'); const b = go('work', { target: [0, 1.1, 0.4] });
  assert.ok(Math.abs(b.y - a.y - 0.1) < 0.01 && Math.abs(b.z - a.z) < 0.01, `moved ${b.clone().sub(a).toArray()}`);
  const far = go('work', { target: [0, 9, 0.4] }); assert.ok(far.distanceTo(a) <= MOTION.follow.max + 0.01); go('stand'); assert.equal(h.right, null);
});
