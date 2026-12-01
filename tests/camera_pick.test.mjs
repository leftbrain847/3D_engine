import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRig, CAMERA } from '../src/camera.js';
import { pickGround, pickColumn } from '../src/pick.js';

test('behind sits back and up from the target; the drag angle is kept, not undone', () => {
  const r = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 };
  let f = r.update(t, 1 / 30);
  assert.ok(Math.abs(f.pos.z + CAMERA.behind.dist) < 1e-6 && Math.abs(f.pos.y - CAMERA.behind.height) < 1e-6);
  r.dragStart(0, 0); r.dragMove(-CAMERA.dragYaw * Math.PI / 2, 0); r.dragEnd();
  const yaw = r.yaw; for (let i = 0; i < 300; i++) f = r.update(t, 1 / 30);
  assert.equal(r.yaw, yaw, 'no drift back to behind');
  assert.ok(f.pos.x < -CAMERA.behind.dist * 0.9, 'swung round to the side and stayed there');
});

test('clamp keeps the camera out of walls', () => {
  const r = createRig(), clamp = (p) => ({ ...p, x: Math.max(-1, Math.min(1, p.x)) });
  r.dragStart(0, 0); r.dragMove(-CAMERA.dragYaw * Math.PI / 2, 0); r.dragEnd();
  const f = r.update({ x: 0, y: 0, z: 0, heading: 0 }, 1 / 30, clamp); assert.ok(f.pos.x >= -1);
});

test('a tap finds the ground spot and the person under it', () => {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 500); cam.position.set(0, 2, -5); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const p = new THREE.Vector3(0, 0, 3).project(cam);
  const g = pickGround(cam, { x: p.x, y: p.y }); assert.ok(Math.hypot(g.x, g.z - 3) < 1e-3);
  const people = [{ id: 'a', x: 0, y: 0, z: 0 }, { id: 'b', x: 3, y: 0, z: 0 }];
  const mid = new THREE.Vector3(0, 0.9, 0).project(cam);
  assert.equal(pickColumn(cam, people, { x: mid.x, y: mid.y }).id, 'a');
  assert.equal(pickColumn(cam, people, { x: 0.9, y: 0.9 }), null);
});

test('pinch zoom pulls the behind camera in and out, within limits', () => {
  const r = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 };
  const d0 = -r.update(t, 1).pos.z;
  r.pinchStart(100); r.pinchMove(200); r.pinchEnd(); r.snap();
  const d1 = -r.update(t, 1).pos.z; assert.ok(Math.abs(d1 - d0 / 2) < 1e-6, `${d1} vs ${d0 / 2}`);
  r.pinchStart(100); r.pinchMove(10000); r.pinchEnd(); assert.equal(r.zoom, CAMERA.zoom.max);
  r.setMode('pov'); assert.ok(r.fov(52) < 52);
});

test('behind orbits up and down as well as around, and stays put', () => {
  const r = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 };
  const h0 = r.update(t, 1).pos.y;
  r.dragStart(0, 0); r.dragMove(0, CAMERA.dragPitch * 1.2); r.dragEnd(); r.snap();
  const top = r.update(t, 1).pos; assert.ok(top.y > h0 + 1.5, `rose to ${top.y}`); assert.ok(Math.abs(top.z) < 1.5, 'nearly overhead');
  for (let i = 0; i < 200; i++) r.update(t, 1 / 30); assert.ok(r.update(t, 1 / 30).pos.y > h0 + 1.5, 'no drift back');
  r.setMode('pov'); r.dragStart(0, 0); r.dragMove(0, -CAMERA.dragPitch * 3); r.dragEnd(); assert.equal(r.pitch, CAMERA.pitchLimit[1]);
});

test('explore can rise and sink: two-finger drag or step buttons, within limits', () => {
  const r = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 }; r.setMode('explore');
  const y0 = r.update(t, 1).pos.y;
  r.raise(1); r.raise(1); r.snap(); assert.ok(Math.abs(r.update(t, 1).pos.y - (y0 + 2 * CAMERA.lift.step)) < 1e-6);
  r.pinchStart(100, 500); r.pinchMove(100, 300); r.pinchEnd(); assert.ok(Math.abs(r.lift - (2 * CAMERA.lift.step + 200 * CAMERA.lift.perPx)) < 1e-6);
  for (let i = 0; i < 99; i++) r.raise(-1); assert.equal(r.lift, CAMERA.lift.min);
  r.setMode('behind'); r.pinchStart(100, 500); r.pinchMove(100, 0); assert.equal(r.lift, CAMERA.lift.min, 'only explore lifts');
});

test('flip settings reverse the drag, and the low end reaches the ground', () => {
  const a = createRig(), b = createRig(); b.setInvert(true, true);
  for (const r of [a, b]) { r.dragStart(0, 0); r.dragMove(50, 30); r.dragEnd(); }
  assert.equal(a.yaw, -b.yaw); assert.equal(a.pitch, -b.pitch);
  const r = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 }, ground = (q) => ({ ...q, y: Math.max(0.15, q.y) });
  r.dragStart(0, 0); r.dragMove(0, -CAMERA.dragPitch * 2); r.dragEnd();
  assert.ok(r.update(t, 1, ground).pos.y <= 0.2, 'behind can come down to the ground');
  r.setMode('explore'); for (let i = 0; i < 10; i++) r.raise(-1); r.snap();
  assert.ok(r.update(t, 1).pos.y < 0.3, 'explore sinks to ankle height');
});

test('the vehicle camera sits further back and higher than behind', () => {
  const a = createRig(), b = createRig(), t = { x: 0, y: 0, z: 0, heading: 0 }; b.setMode('vehicle');
  const pa = a.update(t, 1).pos, pb = b.update(t, 1).pos;
  assert.ok(pb.z < pa.z - 2 && pb.y > pa.y + 1, `${pb.z} ${pb.y}`);
  assert.ok(Math.abs(pb.z + CAMERA.vehicle.dist) < 1e-6 && Math.abs(pb.y - CAMERA.vehicle.height) < 1e-6);
  b.dragStart(0, 0); b.dragMove(0, 40); b.dragEnd(); assert.ok(b.pitch > 0, 'orbits like behind'); assert.equal(b.fov(52), 52);
});
