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
  let dragged = 0, both = 0, stepped = 0, low = Infinity, was = null; const pose = [];
  for (let k = 0; k < 90; k++) {
    fig.root.rotation.y += rate / 60; if (o.speed) fig.root.position.z += o.speed / 60;
    if (on) steps.release();
    motion.setAction(o.action ?? 'idle', { speed: o.speed ?? 0 }); motion.update(1 / 60);
    if (on) steps.step(motion.feet, 1 / 60);
    fig.root.updateMatrixWorld(true);
    const now = [toe('Left'), toe('Right')];
    low = Math.min(low, now[0].y, now[1].y);
    if (was) now.forEach((p, i) => { if (p.y < 0.045) dragged += Math.hypot(p.x - was[i].x, p.z - was[i].z); });
    was = now;
    if (steps.stepping('left')) stepped++;
    if (steps.stepping('left') && steps.stepping('right')) both++;
    pose.push(fig.skeleton.bones.map((b) => b.quaternion.toArray()));
  }
  return { dragged, both, stepped, low, pose };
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
