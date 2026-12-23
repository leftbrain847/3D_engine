// Defects seen in the castle's pictures, held down: build steps left as hollow shells, a drawbridge taller than its gate, soldiers' heads in the watchtower's roof.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { builtTo } from '../kits/castle/index.js';
import { castleWall } from '../kits/castle/walls.js';
import { castleTower } from '../kits/castle/towers.js';
import { GATEHOUSE, castleGatehouse } from '../kits/castle/gatehouse.js';

const deps = { shapePen }, SOLDIER = 2.25;
const hits = (g, from, dir) => new THREE.Raycaster(from, dir).intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));

test('looking down on a half built stone wall or round tower never shows the inside of a shell', () => {
  const down = new THREE.Vector3(0, -1, 0);
  for (const level of [0, 1, 2]) for (const [name, g, pts] of [
    ['wall', castleWall(THREE, deps, { kind: 'stone', length: 10, level }), [[-3.1, 0.3], [0.7, -0.4], [3.3, 0.5]]],
    ['tower', castleTower(THREE, deps, { kind: 'round', level }), [[0.2, 0.3], [-0.9, 0.4]]],
  ]) g.userData.steps.forEach((_, i, S) => {
    builtTo(g, (i + 1) / S.length);
    for (const [x, z] of pts) { const h = hits(g, new THREE.Vector3(x, 40, z), down)[0]; if (h) assert.ok(h.face.normal.y > 0, `${name} level ${level} step ${i}: a face seen from behind at ${h.point.toArray()}`); }
  });
});
test('the drawbridge: a leaf that stands under the parapet, and a fixed part on trestles that carries the way over the moat', () => {
  const B = GATEHOUSE.bridge;
  for (const level of [0, 1, 2]) {
    const g = castleGatehouse(THREE, deps, { level }), leaf = g.bridge.geometry.boundingBox, F = g.frame.boundingBox;
    assert.ok(leaf.max.z < B.length * B.leaf + 0.3, `leaf ${leaf.max.z}`);
    assert.ok(g.bridge.y + leaf.max.z * Math.sin(-g.bridge.up) < GATEHOUSE.walk - 1, 'the raised leaf reaches the parapet');
    assert.ok(F.max.z > B.z + B.length - 0.3, `the way ends at ${F.max.z}`); assert.ok(F.min.y <= -5, `trestles reach ${F.min.y}`);
    for (const c of g.chains) assert.ok(c.b[2] <= leaf.max.z, 'a chain holds nothing');
    assert.equal(g.frame.userData.steps.at(-1), g.frame.index.count);
  }
});
test('a soldier stands clear under the watchtower roof', () => {
  for (const level of [0, 1]) { const g = castleTower(THREE, deps, { kind: 'watch', level });
    for (const p of g.userData.posts) { const h = hits(g, new THREE.Vector3(p.x, p.y + 0.5, p.z), new THREE.Vector3(0, 1, 0))[0]; assert.ok(h && h.distance + 0.5 > SOLDIER + 0.2, `level ${level}: ${h?.distance}`); } }
});
