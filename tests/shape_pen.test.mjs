import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';

const outward = (draw, name) => { const p = shapePen(3); draw(p); const G = p.S.a; let bad = 0, thin = 0; for (let t = 0; t < G.i.length; t += 3) { const [i, j, k] = [G.i[t], G.i[t + 1], G.i[t + 2]].map((q) => new THREE.Vector3(...G.p.slice(q * 3, q * 3 + 3))), n = j.clone().sub(i).cross(k.clone().sub(i)); if (n.length() < 1e-10) { thin++; continue; } const m = new THREE.Vector3(); for (const q of [G.i[t], G.i[t + 1], G.i[t + 2]]) m.add(new THREE.Vector3(...G.n.slice(q * 3, q * 3 + 3))); if (n.dot(m) <= 0) bad++; } assert.equal(bad, 0, `${name}: ${bad} faces point the wrong way`); assert.ok(thin < G.i.length / 3 * 0.35, name); };
test('pen: every face looks the way its light says it does, whatever it is turned by', () => {
  outward((p) => p.at(2, 1, 0.7, () => p.board('a', '#fff', 0, 1, 0, 1.2, 0.05, 0.4, { rx: 0.3, rz: 0.2 })), 'board'); outward((p) => p.turned('a', '#fff', 1, 0, 0, [[0, 0], [0.1, 0], [0.05, 0.4], [0.2, 0.8], [0, 0.9]], { rx: 0.4 }), 'turned');
  outward((p) => p.rod('a', '#fff', [0, 0, 0], [0.4, 1, -0.6], 0.02), 'rod'); outward((p) => p.cushion('a', '#fff', 0, 0, 0, 0.5, 0.1, 0.5), 'cushion'); outward((p) => p.sheet('a', '#fff', (u, v) => [u, v, 0.1 * Math.sin(u * 6)]), 'sheet');
});
test('pen: a rod ends where it is told to, a board has the size it is given, and it is the same every time', () => {
  const p = shapePen(3); p.rod('a', '#fff', [1, 2, 3], [2, 2.5, 1], 0.001); const g = p.shapes(THREE).a; g.computeBoundingBox(); const b = g.boundingBox; assert.ok(b.min.distanceTo(new THREE.Vector3(1, 2, 1)) < 0.01 && b.max.distanceTo(new THREE.Vector3(2, 2.5, 3)) < 0.01, JSON.stringify(b));
  const q = shapePen(3).board('a', '#fff', 0, 0, 0, 1, 0.2, 0.4).shapes(THREE).a; q.computeBoundingBox(); assert.ok(q.boundingBox.getSize(new THREE.Vector3()).distanceTo(new THREE.Vector3(1, 0.2, 0.4)) < 1e-6); assert.equal(q.index.count / 3, 44);
  const again = () => shapePen(9).board('a', '#a52', 0, 0, 0, 1, 1, 1).S.a.u; assert.deepEqual(again(), again());
});
