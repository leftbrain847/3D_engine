// The motion checker (src/motion_check.js): it passes the captured walk and the stand, and names each kind of fault
// when one is put into a clean clip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets } from '../src/figures.js';
import { readMotionLibrary } from '../src/motion.js';
import { withLocomotion } from '../src/locomotion.js';
import { createMotionChecker, SKIN_JOINTS } from '../src/motion_check.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const lib = withLocomotion(await readMotionLibrary(footballKit.motions.gltf, table, { read }), assets.skeleton);
const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry });
const walk = () => { const c = lib.clips.loco_walk.clone(); return [c, { ...lib.table.clips.loco_walk }]; };
const track = (c, n) => c.tracks.find((t) => t.name === n);

test('the walk and the stand are clean, and the rig is left in its rest pose', () => {
  for (const n of ['loco_walk', 'loco_stand']) assert.deepEqual(ck.check(lib.clips[n], lib.table.clips[n]).fails, [], n);
  const a = ck.check(lib.clips.loco_walk, lib.table.clips.loco_walk).m, b = ck.check(lib.clips.loco_walk, lib.table.clips.loco_walk).m;
  assert.deepEqual(a, b); assert.ok(a.bone < 1e-4); assert.ok(a.bob > 0.01 && a.bob < 0.08);
});

test('the skin is measured at the shoulders, elbows, hips and knees', () => {
  for (const j of ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR', 'kneeL', 'kneeR']) { assert.ok(SKIN_JOINTS[j]); assert.ok(ck.rest[j] > 0.02 && ck.rest[j] < 0.2, `${j} ${ck.rest[j]}`); }
  assert.ok(Math.abs(ck.rest.shoulderL - ck.rest.shoulderR) < 0.002);
});

test('a sliding foot, a foot under the floor, a spike and an open seam are each named', () => {
  let [c, i] = walk(); assert.match(ck.check(c, { ...i, speed: i.speed * 1.5 }).fails.join(';'), /foot slides/);
  [c, i] = walk(); const h = track(c, 'Hips.position'), up = assets.skeleton.bones[0].parent.getWorldQuaternion(new THREE.Quaternion()).invert(), d = new THREE.Vector3(0, -0.05, 0).applyQuaternion(up);
  for (let k = 0; k < h.values.length; k += 3) { h.values[k] += d.x; h.values[k + 1] += d.y; h.values[k + 2] += d.z; }
  assert.match(ck.check(c, i).fails.join(';'), /under the floor/);
  [c, i] = walk(); const s = track(c, 'Spine.quaternion'), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.2), m = 4 * Math.floor(s.values.length / 8);
  new THREE.Quaternion().fromArray(s.values, m).multiply(q).toArray(s.values, m); assert.match(ck.check(c, i).fails.join(';'), /Spine frame \d+ jumps/);
  [c, i] = walk(); const n = track(c, 'Head.quaternion'), T = n.times[n.times.length - 1];
  for (let k = 0; k < n.times.length; k++) new THREE.Quaternion().fromArray(n.values, k * 4).multiply(q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (0.4 * n.times[k]) / T)).toArray(n.values, k * 4);
  assert.match(ck.check(c, i).fails.join(';'), /loop seam/);
});

test('a knee bent the wrong way is named', () => {
  const [c, i] = walk(), k = track(c, 'LeftLeg.quaternion'), b = assets.skeleton.bones.find((x) => x.name === 'LeftLeg');
  const hinge = new THREE.Vector3(1, 0, 0).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()), back = new THREE.Quaternion().setFromAxisAngle(hinge, -1.6);
  for (let j = 0; j < k.values.length; j += 4) new THREE.Quaternion().fromArray(k.values, j).multiply(back).toArray(k.values, j);
  assert.match(ck.check(c, i).fails.join(';'), /knee bends -/);
});
