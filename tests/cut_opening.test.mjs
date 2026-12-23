import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { cutGeometry, cutOpening } from '../src/cut_opening.js';
const area = (g) => { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0; const n = g.index ? g.index.count : p.count, at = (i) => (g.index ? g.index.getX(i) : i); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, at(i)); b.fromBufferAttribute(p, at(i + 1)); c.fromBufferAttribute(p, at(i + 2)); s += b.sub(a).cross(c.sub(a)).length() / 2; } return s; };

test('a doorway in a wall takes exactly its own area, and the wall keeps its uvs and facing', () => {
  const g = new THREE.PlaneGeometry(6, 4), cut = cutGeometry(g, new THREE.Matrix4().makeTranslation(-0.5, 0.5, 0), [1.2, 2.5, 0.8]);
  assert.ok(Math.abs(area(cut) - (24 - 3)) < 1e-4); const p = cut.attributes.position, uv = cut.attributes.uv, n = cut.attributes.normal;
  for (let i = 0; i < p.count; i++) { assert.ok(Math.abs(uv.getX(i) - (p.getX(i) + 3) / 6) < 1e-5); assert.ok(n.getZ(i) > 0.999); }
  const ray = new THREE.Raycaster(new THREE.Vector3(0.5, -0.5, 5), new THREE.Vector3(0, 0, -1)), m = new THREE.Mesh(cut, new THREE.MeshBasicMaterial()); m.updateMatrixWorld(); assert.equal(ray.intersectObject(m).length, 0); ray.ray.origin.set(2, 0, 5); assert.equal(ray.intersectObject(m).length, 1);
});
test('what is not in the way is left as it is', () => {
  assert.equal(cutGeometry(new THREE.PlaneGeometry(1, 1), new THREE.Matrix4().makeTranslation(9, 0, 0), [1, 1, 1]), null);
  const corner = new THREE.BufferGeometry(); corner.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-3, 0, 0, 0, 3, 0, 3, 3, 0]), 3)); assert.equal(cutGeometry(corner, new THREE.Matrix4(), [1, 1, 1]), null, 'a triangle whose box overlaps but which misses it');
});
test('through a turned building, every mesh, whatever its material groups', () => {
  const b = new THREE.Group(); b.position.set(20, 0, -7); b.rotation.y = 0.7; const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 0.4), [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshBasicMaterial())), sill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.2), new THREE.MeshBasicMaterial()), far = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); far.position.x = 9; const was = far.geometry; b.add(wall, sill, far);
  assert.equal(cutOpening(b, { at: { x: 0, y: 0, z: 0 }, size: [2, 2, 1] }).meshes, 2); assert.equal(far.geometry, was); assert.equal(wall.geometry.groups.length, 6); assert.equal(sill.geometry.attributes.position.count, 0);
});
test('the piece taken out can be kept, and the two together are the whole', () => {
  const b = new THREE.Group(), wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial()); wall.position.z = 0.2; b.add(wall); const { plug } = cutOpening(b, { at: { x: 1, y: 0, z: 0 }, size: [2, 1, 1], keep: true });
  assert.equal(plug.length, 1); assert.equal(plug[0].material, wall.material); assert.ok(Math.abs(area(plug[0].geometry) - 2) < 1e-4); assert.ok(Math.abs(area(wall.geometry) - 22) < 1e-4); assert.equal(plug[0].position.z, 0.2);
});
test('of an instanced mesh, the copies in the box go and the others stay', () => {
  const b = new THREE.Group(), w = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1, 0.1), new THREE.MeshBasicMaterial(), 3), m = new THREE.Matrix4(); [-3, 0.2, 3].forEach((x, i) => w.setMatrixAt(i, m.makeTranslation(x, 0, 0))); b.add(w);
  assert.equal(cutOpening(b, { at: { x: 0, y: 0, z: 0 }, size: [1, 1, 1] }).meshes, 1); assert.equal(w.count, 2); w.getMatrixAt(1, m); assert.equal(m.elements[12], 3);
});
