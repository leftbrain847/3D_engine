// Quick steps (kits/football/steps.js): a man turning on his feet steps round instead of dragging them, one foot at a time,
// and every bone goes back as the motion had it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion, twoBoneIK } from '../src/motion.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { createQuickSteps, stepHeight, QUICK_STEPS } from '../kits/football/steps.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const lib = await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read });

/** A man standing in his clip, turned `rate` rad/s for a second and a half. -> how far his grounded toes were dragged (m), and more. */
const spin = (rate, on, o = {}) => {
  const fig = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: null, team: teamCache(), device: 'phone', level: 1 });
  const motion = createMotion(fig, lib, { facing: false }), steps = createQuickSteps(fig.skeleton, { twoBoneIK });
  const toe = (s) => fig.skeleton.bones.find((b) => b.name === `${s}ToeBase`).getWorldPosition(new THREE.Vector3());
  let dragged = 0, both = 0, stepped = 0, low = Infinity, was = null; const pose = [], feet = [];
  for (let k = 0; k < (o.frames ?? 90); k++) {
    if (k === 5 && o.jump) fig.root.position.x += 4;
    if (k >= (o.from ?? 0)) fig.root.rotation.y += rate / 60; if (o.speed) fig.root.position.z += o.speed / 60;
    if (on) steps.release();
    const action = o.script ? o.script(k) : o.action ?? 'idle'; motion.setAction(action, { speed: o.speed ?? 0 }); motion.update(1 / 60);
    if (on && !(k >= o.skip?.[0] && k < o.skip[1])) steps.step(motion.feet, 1 / 60);
    fig.root.updateMatrixWorld(true);
    const now = [toe('Left'), toe('Right')];
    low = Math.min(low, now[0].y, now[1].y);
    if (was) now.forEach((p, i) => { if (p.y < 0.045) dragged += Math.hypot(p.x - was[i].x, p.z - was[i].z); });
    was = now;
    feet.push(['Left', 'Right'].map((s) => fig.skeleton.bones.find((b) => b.name === `${s}Foot`).getWorldPosition(new THREE.Vector3()).y));
    if (steps.stepping('left')) stepped++;
    if (steps.stepping('left') && steps.stepping('right')) both++;
    pose.push(fig.skeleton.bones.map((b) => b.quaternion.toArray()));
  }
  return { dragged, both, stepped, low, pose, feet };
};

test('turning on the spot he steps round, a foot at a time: his feet drag less than half as far', () => {
  for (const rate of [2, 4, 7]) {
    const off = spin(rate, false), on = spin(rate, true);
    assert.ok(on.dragged < 0.5 * off.dragged, `${rate} rad/s: ${on.dragged} m against ${off.dragged}`);
    assert.ok(on.stepped > 10 && on.both <= 5, `${on.stepped} frames stepping, ${on.both} with both feet up`);
    assert.ok(on.low > off.low - 0.004, `a toe goes no lower: ${on.low} against ${off.low}`);
  }
});

test('running straight, or standing still, he is drawn bone for bone as before', () => {
  for (const o of [{ action: 'run', speed: 5 }, { action: 'run', speed: 8 }, {}]) assert.deepEqual(spin(0, true, o).pose, spin(0, false, o).pose, JSON.stringify(o));
});

test('lying, or falling, he does not step: every bone as before', () => {
  for (const action of ['down', 'fall_back', 'down_back']) assert.deepEqual(spin(0, true, { action }).pose, spin(0, false, { action }).pose, action);
});

test('back on his feet, or in a three-point stance, he steps round', () => {
  const up = { frames: 360, from: 260, script: (k) => (k < 30 || k >= 250 ? 'idle' : k < 90 ? 'down' : 'get_up') };
  for (const o of [up, { action: 'stance3', frames: 180 }]) { const off = spin(4, false, o), on = spin(4, true, o); assert.ok(on.dragged < 0.5 * off.dragged, `${o.action ?? 'after getting up'}: ${on.dragged} m against ${off.dragged}`); }
});

test('a step under way is never cut off: no foot drops faster than a step does', () => {
  for (const action of ['block_drive', 'bull_rush', 'shuffle_left', 'stance3', 'down']) {
    const o = { frames: 120, speed: 2, script: (k) => (k < 30 ? 'idle' : action) }, off = spin(5, false, o), on = spin(5, true, o);
    for (const n of [0, 1]) for (let k = 1; k < on.feet.length; k++) {
      const lift = (i) => on.feet[i][n] - off.feet[i][n];
      assert.ok(Math.abs(lift(k) - lift(k - 1)) < 0.07, `${action}, frame ${k}: ${lift(k - 1)} to ${lift(k)}`);
    }
  }
});

test('left out for a while (a block or a tackle holds him), he steps again after, without a jump', () => {
  for (const from of [50, 54]) {
    const o = { frames: 280, skip: [from, 120], script: (k) => (k >= from && k < 120 ? 'block_engage' : 'idle') }, off = spin(4, false, o), on = spin(4, true, o), late = { ...o, frames: 130 };
    const after = (on_) => spin(4, on_, o).dragged - spin(4, on_, late).dragged;
    assert.ok(after(true) < 0.5 * after(false), `${after(true)} m against ${after(false)}`);
    for (const n of [0, 1]) assert.ok(Math.abs(on.feet[120][n] - off.feet[120][n]) < 0.07, 'the first frame back');
  }
});

test('put down somewhere else, he still steps round when he turns there', () => {
  const off = spin(4, false, { jump: true }), on = spin(4, true, { jump: true });
  assert.ok(on.stepped > 10 && on.dragged - off.dragged < -1, `${on.dragged} m against ${off.dragged}`);
});

test('at the top of a step the knee is bent forward, the toes hang below the heel\'s turn, and the other foot waits', () => {
  const fig = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: null, team: teamCache(), device: 'phone', level: 1 });
  const motion = createMotion(fig, lib, { facing: false }), steps = createQuickSteps(fig.skeleton, { twoBoneIK }), at = (n) => fig.skeleton.bones.find((b) => b.name === n).getWorldPosition(new THREE.Vector3());
  motion.setAction('idle', { speed: 0 }); motion.update(1 / 60); fig.root.updateMatrixWorld(true);
  const flat = { knee: at('LeftLeg'), foot: at('LeftFoot'), toe: at('LeftToeBase') }, let_go = () => ({ planted: false, reason: 'slip', needLift: true }), feet = { left: let_go(), right: let_go() };
  let top = null; for (let k = 0; k < 4; k++) { steps.release(); steps.step(feet, 1 / 60); feet.left.reason = feet.right.reason = null; fig.root.updateMatrixWorld(true); assert.ok(!steps.stepping('right')); }
  top = { knee: at('LeftLeg'), foot: at('LeftFoot'), toe: at('LeftToeBase') };
  assert.ok(top.foot.y > flat.foot.y + 0.06, 'up');
  assert.ok(top.knee.z > flat.knee.z + 0.03, `the knee goes forward: ${flat.knee.z} to ${top.knee.z}`);
  assert.ok(top.foot.y - top.toe.y > flat.foot.y - flat.toe.y + 0.015, 'toes dropped');
});

test('release puts back what the step changed', () => {
  const fig = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: null, team: teamCache(), device: 'phone', level: 1 });
  const steps = createQuickSteps(fig.skeleton, { twoBoneIK }), pose = () => fig.skeleton.bones.map((b) => b.quaternion.toArray()), before = pose();
  const feet = { left: { planted: false, reason: 'slip', needLift: true }, right: { planted: true, reason: null, needLift: false } };
  steps.step(feet, 1 / 60); feet.left.reason = null; steps.release(); steps.step(feet, 1 / 60);
  assert.notDeepEqual(pose(), before); assert.ok(steps.stepping('left') && !steps.stepping('right'));
  steps.release(); assert.deepEqual(pose(), before);
  for (let k = 0; k < 20; k++) { steps.step(feet, 1 / 60); steps.release(); }
  assert.equal(feet.left.needLift, false, 'landed: the motion may plant it again');
});

test('a step starts and ends on the ground', () => {
  assert.equal(stepHeight(0), 0); assert.equal(stepHeight(1), 0);
  assert.ok(Math.abs(Math.max(...Array.from({ length: 101 }, (_, k) => stepHeight(k / 100))) - QUICK_STEPS.up) < 1e-3);
});
