import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFloors, FLOORS } from '../src/floors.js';
import { staircase, stairPlan, STAIRCASE } from '../src/staircase.js';

/** A hall with a dog-leg stair up to a landing round it. */
function house() {
  const S = staircase({ rise: 5, width: 1.3, turn: 'left' }), [a, , c] = S.ramps, in0 = (x, z) => x > -6 && x < 4 && z > -3 && z < 6, well = (x, z) => x > c.x0 - 0.05 && x < a.x1 + 0.05 && z > 0 && z < S.size.depth;
  return { S, H: createFloors({ bounds: { x0: -6, z0: -3, x1: 4, z1: 6 }, floors: [{ y: 0, open: (x, z) => in0(x, z) && !well(x, z) }, { y: 5, open: (x, z) => in0(x, z) && !well(x, z) }], ramps: S.ramps }) };
}

test('floors: two people one above the other stand at their own heights; nobody falls down a stairwell or steps off a flight\'s side', () => {
  const { H } = house(); assert.deepEqual(H.heights(3, -2), [0, 5]); assert.equal(H.stand(3, -2, 0), 0); assert.equal(H.stand(3, -2, 5), 5); assert.equal(H.stand(3, -2, 2.5), null);
  const up = { x: 3, y: 5, z: 2 }; for (let i = 0; i < 200; i++) H.walk(up, -0.05, 0); assert.equal(up.y, 5); assert.ok(up.x > 0.6, 'stopped at the well');
  const mid = { x: 0, y: 2, z: 2.9 }; mid.y = H.heights(0, 2.9).find((y) => y > 1 && y < 4); for (let i = 0; i < 100; i++) H.walk(mid, 0.05, 0); assert.ok(mid.x < 0.65, 'stopped by the banister');
});

test('floors: walking up the stairs takes you up, smoothly, and round the half landing', () => {
  const { H } = house(), p = { x: 0, y: 0, z: -1 }; let last = 0, most = 0; const go = (dx, dz, n) => { for (let i = 0; i < n; i++) { H.walk(p, dx, dz); most = Math.max(most, Math.abs(p.y - last)); last = p.y; } };
  go(0, 0.05, 110); assert.ok(Math.abs(p.y - 2.5) < 1e-6, `on the half landing: ${p.y}`); go(-0.05, 0, 28); go(0, -0.05, 120); assert.equal(p.y, 5); assert.ok(p.z < 0); assert.ok(most < 0.2, `no jolt: ${most.toFixed(2)} m`);
});

test('floors: the smallest steps find no crack at the foot or the head of a flight', () => { const { H } = house(), p = { x: 0, y: 0, z: -0.3 }; for (let i = 0; i < 3000 && p.z < 4.3; i++) assert.ok(H.walk(p, 0, 0.004), `stuck at ${p.z.toFixed(3)}`); assert.ok(Math.abs(p.y - 2.5) < 1e-6); });

test('floors: a way is found over the stairs, there and back, and none where there is none', () => {
  const { H } = house(), a = { x: 3, y: 0, z: -2 }, b = { x: 3, y: 5, z: 3 }, w = H.path(a, b), back = H.path(b, a); assert.ok(w && back); assert.ok(w.some((p) => Math.abs(p.y - 2.5) < 0.1), 'by the half landing'); assert.ok(w.length <= 9);
  for (const way of [w, back]) for (let i = 1; i < way.length; i++) assert.ok(H.straight(way[i - 1], way[i]), `leg ${i} can be walked`); assert.equal(H.path(a, { x: 30, y: 0, z: 0 }), null); assert.deepEqual(H.path(a, { x: 2, y: 0, z: -2 }).length, 2);
});

test('staircase: every step is a comfortable one, the last lands on the floor above, and what you walk on is what you see', () => {
  for (const rise of [2.6, 3.4, 5]) for (const straight of [true, false]) { const P = stairPlan({ rise, straight }); assert.ok(P.h <= STAIRCASE.riser + 1e-9 && P.h > 0.14); assert.ok(Math.abs(P.h * P.n - rise) < 1e-9); }
  const S = staircase({ rise: 5, width: 1.3, turn: 'right' }), g = new THREE.Mesh(S.geometry.tread, new THREE.MeshBasicMaterial({ side: 2 })), up = S.ramps[0]; assert.ok(S.plan.off > 0);
  for (let k = 0; k < S.plan.a - 1; k++) { const z = (k + 0.5) * STAIRCASE.run, y = up.y0 + ((up.y1 - up.y0) * z) / up.z1, hit = new THREE.Raycaster(new THREE.Vector3(0.5, y + 0.5, z), new THREE.Vector3(0, -1, 0)).intersectObject(g)[0]; assert.ok(Math.abs(hit.point.y - y) < 0.02, `tread ${k}`); }
  let tris = 0; for (const q of Object.values(S.geometry)) { tris += (q.index?.count ?? q.attributes.position.count) / 3; for (const v of q.attributes.position.array) assert.ok(Number.isFinite(v)); } assert.ok(tris < 16_000, `${tris} triangles`); assert.ok(FLOORS.step > STAIRCASE.riser);
});
