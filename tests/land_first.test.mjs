// Land and trees together on one grid: what a game calls, and digging a moat while it runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLand } from '../src/land.js';
import { createToyTrees, plantForest, TOY_TREES } from '../src/toy_trees.js';
import { sampleGround, SAMPLE } from '../tools/land_lab/ground.js';

const look = (p, q) => { const c = new THREE.PerspectiveCamera(36, 1.5, 0.5, 700); c.position.set(...p); c.lookAt(...q); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; };

test('the ground a game stands things on is the ground that is drawn', () => {
  const G = sampleGround({ castle: false }), land = createLand(G, { sand: G.sand }); land.update(look([6, 62, 118], [2, 0, 22])); land.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); let n = 0;
  for (const ch of land.chunks) { const g = ch.mesh.geometry; g.setDrawRange(...(({ start, count }) => [start, count])(g.drawRange)); }
  for (let a = 0; a < 40; a++) {
    const x = 40 * Math.cos(a * 2.4) * Math.sqrt(a / 40), z = 40 + 40 * Math.sin(a * 2.4) * Math.sqrt(a / 40); if (land.slope(x, z) > 0.4) continue;
    ray.set(new THREE.Vector3(x, 90, z), down); const hit = ray.intersectObject(land.group, true)[0]; assert.ok(hit, `no ground at ${x},${z}`);
    assert.ok(Math.abs(hit.point.y - land.height(x, z)) < 0.12, `${x},${z}: drawn ${hit.point.y}, asked ${land.height(x, z)}`); n++;
  }
  assert.ok(n > 25); land.dispose(); assert.equal(land.group.children.length, 0);
});

test('digging a moat while the game runs: ground drops, only near chunks are rewritten', () => {
  const G = sampleGround({ castle: false }), land = createLand(G), ring = SAMPLE.moat;
  const versions = land.chunks.map((c) => c.mesh.geometry.attributes.position.version), rect = { x0: -46, z0: -46, x1: 46, z1: 46 };
  for (let j = 0; j < G.n; j++) for (let i = 0; i < G.n; i++) { const d = Math.hypot(i * G.cell - G.size / 2, j * G.cell - G.size / 2); if (d > ring.r0 && d < ring.r1) G.h[j * G.n + i] = -2; }
  land.setHeights(rect);
  assert.ok(land.height(37, 0) < -1.5);
  const redone = land.chunks.filter((c, i) => c.mesh.geometry.attributes.position.version !== versions[i]).length; assert.ok(redone > 0 && redone < land.chunks.length / 2, `${redone} of ${land.chunks.length}`);
  land.dispose();
});

test('woods grow the same way every time, stay out of the castle, and stay inside the triangle budget', () => {
  const G = sampleGround(), keepOut = [{ x: 0, z: 0, r: 60 }], list = plantForest(G, G.forest, { seed: 3, keepOut });
  assert.ok(list.length > 200); assert.deepEqual(plantForest(G, G.forest, { seed: 3, keepOut }), list); assert.ok(list.every((t) => Math.hypot(t.x, t.z) >= 60));
  const trees = createToyTrees(list, { seed: 3 }); trees.update(look([30, 95, 175], [10, 0, -20]), { x: 0, z: 0, r: 10 }, null, 1 / 60);
  assert.ok(trees.group.children.length <= 12); assert.ok(trees.stats.visible > 50 && trees.stats.triangles <= TOY_TREES.triBudget, JSON.stringify(trees.stats));
  trees.dispose();
});
