// The stake fence as a defence: a close row of logs, one level of points from far to near, a gap you can run through, and a gate taller than a spear.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { WALLS, castleWall, castleCorner, castleGate } from '../kits/castle/walls.js';

const deps = { shapePen }, S = WALLS.stakes;
const hits = (g, from, dir) => new THREE.Raycaster(from, dir).intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
const wall = (o) => castleWall(THREE, deps, { kind: 'stakes', length: 20, ...o });
/** share of a row of rays through the wall at height y that get past everything */
const open = (g, y, x0 = -9, x1 = 9) => { let n = 0, all = 0; for (let x = x0; x <= x1; x += 0.05, all++) if (!hits(g, new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)).length) n++; return n / all; };

test('near and at game distance the main row is close: little shows through between the logs', () => {
  for (const level of [0, 1]) for (const seed of [1, 2, 7]) assert.ok(open(wall({ level, seed }), 1.7) < 0.3, `level ${level} seed ${seed}: ${open(wall({ level, seed }), 1.7)}`);
});
test('every level tops out at the same height, so the switch does not move the line', () => {
  for (const level of [0, 1, 2]) { const top = wall({ level }).boundingBox.max.y; assert.ok(Math.abs(top - (S.height + S.uneven * 0.75)) < 0.3, `level ${level}: ${top}`); }
});
test('broken: a way at least 2 m wide at waist height, stumps still standing in it', () => {
  for (const level of [0, 1, 2]) for (const seed of [1, 2, 7]) {
    const g = wall({ level, seed, damage: 2 }); let run = 0, best = 0, at = 0; for (let x = -9; x <= 9; x += 0.1) { run = hits(g, new THREE.Vector3(x, 1, 5), new THREE.Vector3(0, 0, -1)).length ? 0 : run + 0.1; if (run > best) { best = run; at = x - run / 2; } }
    assert.ok(best >= 2, `level ${level} seed ${seed}: ${best}`); assert.ok(open(g, 1.7, at - best / 2, at + best / 2) > 0.8);
  }
});
test('corner: one cluster standing proud of the rows, inside the corner\'s reach', () => {
  for (const level of [0, 1, 2]) { const b = castleCorner(THREE, deps, { kind: 'stakes', level }).boundingBox; assert.ok(b.max.y > S.height + 0.2, `level ${level}: ${b.max.y}`); assert.ok(b.max.x < 1.1 && b.min.x > -1.1); }
});
test('gate: posts and lintel stand above a spear, the way under them is clear', () => {
  for (const level of [0, 1, 2]) {
    const g = castleGate(THREE, deps, { kind: 'stakes', level }).frame; assert.ok(g.boundingBox.max.y >= S.post.height, `level ${level}: ${g.boundingBox.max.y}`);
    const under = hits(g, new THREE.Vector3(0, 0.5, -0.1 + S.post.radius + 0.08), new THREE.Vector3(0, 1, 0)); assert.ok(under.length && under[0].point.y > 3.2, `level ${level}: lintel at ${under[0]?.point.y}`);
  }
});
