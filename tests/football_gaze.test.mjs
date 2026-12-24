// Where a player looks (kits/football/gaze.js): the head reaches the point within a neck's reach, eases, gives up on what
// is behind him, and leaves every bone as the clip had it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { createGaze, gazeGoal, GAZE } from '../kits/football/gaze.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const lib = await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read });
const DEG = 180 / Math.PI;
const man = (heading = 0) => { const fig = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: null, team: teamCache(), device: 'phone', level: 1 }); fig.root.rotation.y = heading; return { fig, motion: createMotion(fig, lib, { facing: false }), gaze: createGaze(fig.skeleton) }; };
const bone = (m, n) => m.fig.skeleton.bones.find((b) => b.name === n);
const headFacing = (m) => { const i = m.fig.skeleton.bones.findIndex((b) => b.name === 'Head'), f = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m.fig.skeleton.boneInverses[i]))); return f.applyQuaternion(bone(m, 'Head').getWorldQuaternion(new THREE.Quaternion())); };
const step = (m, point, frames, action = 'idle', speed = 0) => { for (let i = 0; i < frames; i++) { m.gaze.release(); m.motion.setAction(action, { speed }); m.motion.update(1 / 60); m.gaze.look(point, 1 / 60); m.fig.root.updateMatrixWorld(true); } };
const headAt = (m) => bone(m, 'Head').getWorldPosition(new THREE.Vector3());

test('the head comes round to the point, whichever way he faces', () => {
  for (const heading of [0, 2.2]) for (const [side, y] of [[-50, 1.6], [0, 1.6], [50, 1.6], [0, 9], [20, -4]]) {
    const m = man(heading), a = heading + side / DEG, point = { x: Math.sin(a) * 20, y, z: Math.cos(a) * 20 }; step(m, point, 60);
    const f = headFacing(m), h = headAt(m), want = new THREE.Vector3(point.x - h.x, point.y - h.y, point.z - h.z).normalize();
    assert.ok(f.angleTo(want) * DEG < 4, `heading ${heading} side ${side} height ${y}: ${(f.angleTo(want) * DEG).toFixed(1)}`);
  }
});

test('a neck goes only so far, and what is behind him he lets go', () => {
  const side = gazeGoal({ x: 10, y: 0, z: -3 }, { x: 0, y: 0, z: 1 }), behind = gazeGoal({ x: 0.1, y: 0, z: -10 }, { x: 0, y: 0, z: 1 });
  assert.ok(Math.abs(side.yaw * DEG - GAZE.yaw) < 1e-6); assert.equal(behind, null);
  assert.ok(gazeGoal({ x: 0, y: 50, z: 1 }, { x: 0, y: 0, z: 1 }).pitch * DEG <= GAZE.up + 1e-6);
});

test('it eases: no frame turns the head faster than 12 degrees', () => {
  const m = man(); step(m, null, 5); let was = headFacing(m), worst = 0;
  for (const p of [{ x: 20, y: 1, z: 6 }, { x: -20, y: 6, z: 6 }, null]) for (let i = 0; i < 40; i++) { step(m, p, 1); const f = headFacing(m); worst = Math.max(worst, f.angleTo(was) * DEG); was = f; }
  assert.ok(worst < 12, `${worst.toFixed(1)}`);
});

test('released, every bone is as the clip left it: looking for a while changes nothing after', () => {
  const a = man(), b = man(); step(a, { x: 20, y: 1.5, z: 5 }, 90, 'run', 5); step(b, null, 90, 'run', 5); a.gaze.release(); a.fig.root.updateMatrixWorld(true);
  for (const x of a.fig.skeleton.bones) { const q = bone(b, x.name).quaternion.toArray(); x.quaternion.toArray().forEach((v, i) => assert.ok(Math.abs(v - q[i]) < 1e-6, x.name)); }
});

test('down, falling or diving he keeps the clip\'s head: nobody\'s neck is wrung at a tackle', () => {
  for (const [action, at] of [['down', 30], ['down_back', 30], ['fall', 60], ['tackle_dive', 45]]) {
    const a = man(), b = man(); for (const m of [a, b]) step(m, null, 10); step(a, { x: 3, y: 1, z: 8 }, at, action); step(b, null, at, action);
    const d = headFacing(a).angleTo(headFacing(b)) * DEG; assert.ok(d < 5, `${action}: ${d.toFixed(0)}`);
  }
});

test('a point that is not a number, or his own head, is no point; a good one after it works', () => {
  const m = man(); for (const p of [{ x: NaN, y: 1, z: 2 }, headAt(m)]) step(m, p, 5);
  for (const x of m.fig.skeleton.bones) assert.ok(x.quaternion.toArray().every(Number.isFinite), x.name);
  step(m, { x: 6, y: 1.6, z: 20 }, 60); assert.ok(headFacing(m).x > 0.15);
});
