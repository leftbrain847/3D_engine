// The aviation kit (kits/aviation): a plane whose surfaces move the right way, an airfield, the sky, rings and the flight camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PLANE, AIRFIELD, RING, toyPlane, hullAt, airfield, runwayPaint, toyClouds, toyBalloon, skyRing, paintedSky, throughRing, createFlightCamera, FLIGHT_CAMERA } from '../kits/aviation/index.js';

const count = (root) => { let tris = 0, draws = 0; root.traverse((o) => { if (!o.geometry) return; draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return { tris, draws }; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('the plane is the size it says, stands on its wheels and is cheap', () => {
  const p = toyPlane(); p.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p.group), c = count(p.group);
  near(b.min.y, -PLANE.gear, 0.03); near(b.max.x - b.min.x, PLANE.span, 0.15); near(b.max.x + b.min.x, 0, 0.01);
  assert.ok(c.tris < 14000, `${c.tris} triangles`); assert.ok(c.draws <= 16, `${c.draws} draws`);
  p.group.traverse((o) => { if (o.geometry) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v), o.name); }); p.dispose();
});
test('the skin faces outward', () => {
  const p = toyPlane(), m = p.group.children[0], g = m.geometry, P = g.attributes.position, N = g.attributes.normal; let out = 0, all = 0;
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i), x = P.getX(i), q = hullAt(z); if (z < 2 && z > 0.6 && Math.abs(x) > q.w * 0.97 && Math.abs(x) < q.w * 1.01) { all++; if (N.getX(i) * x > 0) out++; } }
  assert.ok(all > 20 && out / all > 0.95, `${out} of ${all}`); p.dispose();
});
test('stick right lifts the right aileron, stick back lifts the elevator', () => {
  const p = toyPlane(), end = (g, z) => { g.updateMatrixWorld(true); const b = g.children[0].geometry.boundingBox ?? (g.children[0].geometry.computeBoundingBox(), g.children[0].geometry.boundingBox); return new THREE.Vector3((b.min.x + b.max.x) / 2, 0, b.min.z).applyQuaternion(g.quaternion).y; };
  p.update(0.1, { aileron: 1, elevator: 1 }); // +x is the left wing
  assert.ok(end(p.parts.flaps[0]) < -0.02, 'left aileron down'); assert.ok(end(p.parts.flaps[1]) > 0.02, 'right aileron up'); for (const e of p.parts.elevator) assert.ok(end(e) > 0.02, 'elevator up'); p.dispose();
});
test('first person hides the pilot and keeps the eye inside the opening', () => {
  const p = toyPlane(); p.inside(true); assert.equal(p.parts.pilot.visible, false); p.inside(false); assert.equal(p.parts.pilot.visible, true);
  assert.deepEqual(FLIGHT_CAMERA.cockpit.eye, PLANE.eye); assert.ok(PLANE.eye[1] > hullAt(PLANE.eye[2]).top + 0.2); assert.ok(PLANE.eye[2] > PLANE.cockpit.z[0] && PLANE.eye[2] < PLANE.cockpit.z[1]); p.dispose();
});
test('the runway paint stays on the runway, and buildings stay off it', () => {
  for (const [x, z, w, d] of runwayPaint()) { assert.ok(Math.abs(x) + w / 2 <= AIRFIELD.width / 2); assert.ok(Math.abs(z) + d / 2 <= AIRFIELD.length / 2); }
  const f = airfield({ at: { x: 10, y: 5, z: 20 } }); for (const s of f.solids) assert.ok(Math.abs(s.x - 10) - s.r > AIRFIELD.width / 2 + 5); f.update(1); assert.ok(count(f.group).tris < 20000); f.dispose();
});
test('a ring counts a pass through it from either side, and not a miss', () => {
  const c = { x: 0, y: 100, z: 0 }; assert.ok(throughRing({ x: 3, y: 100, z: -5 }, { x: 3, y: 101, z: 5 }, c, 0)); assert.ok(throughRing({ x: 5, y: 100, z: 1 }, { x: -5, y: 100, z: 1 }, c, Math.PI / 2));
  assert.ok(!throughRing({ x: RING.r + 1, y: 100, z: -5 }, { x: RING.r + 1, y: 100, z: 5 }, c, 0)); assert.ok(!throughRing({ x: 0, y: 100, z: -5 }, { x: 0, y: 100, z: -1 }, c, 0)); skyRing();
});
test('clouds stay round the camera, balloons and sky build', () => {
  const k = toyClouds({ count: 8, spread: 500 }), cam = new THREE.PerspectiveCamera(), M = new THREE.Matrix4(); cam.position.set(90000, 0, -4000); cam.updateMatrixWorld(); k.update(1, cam);
  for (const c of k.items) { k.group.children[c.m].getMatrixAt(c.k, M); assert.ok(Math.abs(M.elements[12] - 90000) <= 500.01 && Math.abs(M.elements[14] + 4000) <= 500.01); } k.dispose();
  const b = new THREE.Box3().setFromObject(toyBalloon()); assert.ok(b.max.y > 7 && b.min.y < -14); paintedSky().dispose();
});
test('the flight camera: eyes, behind, above, over the ground, and steady through a loop', () => {
  const cam = createFlightCamera(), at = { x: 5, y: 100, z: 7, f: [0, 0, 1], u: [0, 1, 0], speed: 0.5 };
  cam.set('cockpit'); let v = cam.update(0.016, at); near(v.pos[1], 101.12); near(v.pos[2], 6.58); assert.ok(v.look[2] > v.pos[2]);
  cam.set('behind'); v = cam.update(0.016, at); assert.ok(v.pos[2] < at.z - 10 && v.pos[1] > at.y); v = cam.update(0.016, at, 300); near(v.pos[1], 300 + FLIGHT_CAMERA.clearance);
  cam.cut(); const nearer = cam.update(0.016, at).pos[2]; cam.cut(); assert.ok(cam.update(0.016, { ...at, reach: 1.4 }).pos[2] < nearer - 4, 'reach steps back');
  cam.set('above'); v = cam.update(0.016, at); assert.ok(v.pos[1] > at.y + 50);
  cam.set('behind'); let was = null; for (let i = 0; i < 400; i++) { const a = (i / 200) * Math.PI * 2, w = cam.update(0.016, { ...at, f: [0, Math.sin(a), Math.cos(a)], u: [0, Math.cos(a), -Math.sin(a)] }); const p = [...w.pos]; assert.ok(p.every(Number.isFinite)); if (was) assert.ok(Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]) < 2); was = p; }
  assert.equal(cam.next(), 'above'); assert.throws(() => cam.set('sideways'));
});
