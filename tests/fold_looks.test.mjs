import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { foldLooks, whiteByDefault } from '../src/fold_looks.js'; import { primeJobs, PRIME } from '../src/prime.js';
const box = () => new THREE.BoxGeometry(1, 1, 1), std = (o) => new THREE.MeshStandardMaterial(o), coloured = () => { const g = box(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.5), 3)); return g; };

test('plain surfaces end up on the same switches, their colours and pictures untouched', () => {
  const s = new THREE.Group(), a = new THREE.Mesh(box(), std({ color: '#123456' })), b = new THREE.Mesh(coloured(), std({ vertexColors: true })), tex = new THREE.Texture(), c = new THREE.Mesh(box(), std({ map: tex })); s.add(a, b, c);
  assert.equal(foldLooks(s), 2); assert.ok(a.material.vertexColors); assert.equal(a.material.color.getHexString(), '123456'); assert.equal(a.geometry.attributes.color, undefined); assert.equal(c.material.map, tex); assert.equal(c.material.normalMap.name, 'flat_bump');
  assert.equal(foldLooks(s), 0, 'again: nothing to do');
});
test('colours that were left out on purpose stay out, and hand-written shaders are only touched when asked', () => {
  const s = new THREE.Group(), a = new THREE.Mesh(coloured(), std()), own = std(); own.onBeforeCompile = () => {}; const b = new THREE.Mesh(box(), own); s.add(a, b);
  assert.equal(foldLooks(s), 0); assert.equal(a.material.vertexColors, false); assert.equal(foldLooks(s, { also: (m) => m === own }), 1); assert.ok(own.vertexColors);
});
test('flat shading moves into the normals', () => {
  const g = new THREE.SphereGeometry(1, 6, 4), m = new THREE.Mesh(g, std({ flatShading: true })), was = g.attributes.normal.count, s = new THREE.Group(); s.add(m); foldLooks(s);
  assert.equal(m.material.flatShading, false); assert.equal(m.geometry.index, null); const n = m.geometry.attributes.normal; assert.ok(n.count > was); for (const k of [0, 1, 2]) assert.ok(Math.abs(n.getComponent(0, k) - n.getComponent(1, k)) < 1e-6);
});
test('copies without tints get white ones of their own', () => {
  const s = new THREE.Group(), a = new THREE.InstancedMesh(box(), std(), 4), b = new THREE.InstancedMesh(box(), std(), 2); s.add(a, b); foldLooks(s); assert.equal(a.instanceColor.count, 4); assert.notEqual(a.instanceColor, b.instanceColor); a.setColorAt(0, new THREE.Color('red')); assert.equal(b.instanceColor.array[1], 1);
});
test('a see-through two-sided sheet is drawn once, not twice', () => { const m = std({ transparent: true, side: THREE.DoubleSide, depthWrite: false }), s = new THREE.Group(); s.add(new THREE.Mesh(box(), m)); foldLooks(s); assert.ok(m.forceSinglePass); });
test('every slot of the context reads white, and three.js cannot put another value there', () => {
  const at = [], gl = { MAX_VERTEX_ATTRIBS: 1, getParameter: () => 8, vertexAttrib4f: (i, ...v) => { at[i] = v; }, vertexAttrib2fv: (i, v) => { at[i] = v; } }; whiteByDefault({ getContext: () => gl }); assert.equal(at.length, 8); gl.vertexAttrib2fv(3, [0, 0]); assert.deepEqual(at[3], [1, 1, 1, 1]);
});
test('what streams in is folded before its shaders are asked for', () => {
  const o = new THREE.Mesh(box(), std()), seen = []; const jobs = primeJobs({ compileAsync: (q) => { seen.push(q.material.vertexColors); return Promise.resolve(); } }, () => o, new THREE.Scene(), null, { ...PRIME, before: foldLooks }); jobs[0](); assert.deepEqual(seen, [true]);
});
