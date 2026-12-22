// Far stand-ins: the outline follows the model, a thin arm doesn't widen it, the lathe is light, and things swap by distance without flicker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { outlineOf, latheStandIn, createFarSwap, LATHE_LOD } from '../src/lathe_lod.js';

const lamp = () => { const g = new THREE.Group(), add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.position.set(x, y, z); g.add(m); }; add(new THREE.CylinderGeometry(0.05, 0.05, 3, 16, 40), 0, 1.5, 0); add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16, 8), 0, 3.25, 0); add(new THREE.BoxGeometry(1.2, 0.02, 0.02), 0, 2.6, 0); return g; };

test('the outline: thin post, wide head, the crossbar ignored, wherever the lamp stands', () => {
  const g = lamp(); g.position.set(40, 2, -7); g.rotation.y = 1; const L = outlineOf(g); assert.equal(L.length, LATHE_LOD.slices); const at = (y) => L.reduce((a, b) => (Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a))[0];
  assert.ok(at(1) < 0.08 && at(3.3) > 0.15, `${at(1)} ${at(3.3)}`); assert.ok(at(2.6) < 0.2, `the bar: ${at(2.6)}`); const s = latheStandIn(g); s.computeBoundingBox(); assert.ok(Math.abs(s.boundingBox.min.y) < 0.02 && Math.abs(s.boundingBox.max.y - 3.5) < 0.05); assert.ok(s.index.count / 3 < 400);
});
test('near, far, gone, and no flicker on the line', () => {
  const scene = new THREE.Group(), real = lamp(), F = createFarSwap({ near: 10, gone: 30, slack: 2 }); scene.add(real); const far = F.add(real, latheStandIn(real), new THREE.MeshBasicMaterial()); const see = (x) => { F.update({ x, z: 0 }); return [real.visible, far.visible]; };
  assert.deepEqual(see(5), [true, false]); assert.deepEqual(see(11), [true, false], 'still near: slack'); assert.deepEqual(see(13), [false, true]); assert.deepEqual(see(11), [false, true], 'still far'); assert.deepEqual(see(40), [false, false]);
});
