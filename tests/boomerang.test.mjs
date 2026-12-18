import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOOMERANG, boomerangMesh, updateBoomerangSpin, disposeBoomerangs, boomerangInfo, boomerangOutline } from '../src/index.js';

const box = (g) => new THREE.Box3().setFromObject(g.userData.model);

test('no DOM: builds with plain colours', () => {
  assert.equal(typeof document, 'undefined');
  const g = boomerangMesh();
  assert.equal(g.userData.model.material.map, null);
  assert.equal(g.userData.blurMat.map, null);
});

test('size, flatness and triangle budget', () => {
  const g = boomerangMesh(), b = box(g), s = b.getSize(new THREE.Vector3());
  assert.ok(Math.abs(s.z - BOOMERANG.span) < 0.03, `z ${s.z}`);
  assert.ok(s.x > 0.2 && s.x < 0.5, `x ${s.x}`);
  assert.ok(s.y > 0.012 && s.y < 0.025, `thick ${s.y}`);
  assert.ok(b.min.y >= -1e-6, 'flat underside at y=0');
  assert.ok(boomerangInfo().triangles <= 1500);
  // arm angle: tip directions from the elbow
  const st = boomerangOutline().stations, a = st[0], e = st[Math.floor(st.length / 2)], z = st[st.length - 1];
  const ang = Math.acos(((a.x - e.x) * (z.x - e.x) + (a.z - e.z) * (z.z - e.z)) / (Math.hypot(a.x - e.x, a.z - e.z) * Math.hypot(z.x - e.x, z.z - e.z)));
  assert.ok(ang * 180 / Math.PI > 95 && ang * 180 / Math.PI < 125, `angle ${ang * 180 / Math.PI}`);
});

test('centre of mass is the origin and normals point up on top', () => {
  const g = boomerangMesh(), n = g.userData.model.geometry.attributes.normal, p = g.userData.model.geometry.attributes.position;
  let up = 0, top = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.008) { top++; if (n.getY(i) > 0) up++; }
  assert.ok(top > 20 && up === top);
  assert.ok(Math.abs(boomerangOutline().centre.x) < 0.2);
});

test('blur is zero at rest and rises with spin; shown spin slows down', () => {
  const g = boomerangMesh(), o = (s) => { updateBoomerangSpin(g, s, 0.016); return g.userData.blurMat.opacity; };
  assert.equal(o(0), 0); assert.equal(g.userData.blur.visible, false);
  const a = o(10), b = o(22);
  assert.ok(a > 0 && b > a && Math.abs(b - BOOMERANG.blur.maxOpacity) < 1e-9);
  const h = boomerangMesh(); updateBoomerangSpin(h, 22, 1);
  assert.ok(Math.abs(h.userData.model.rotation.y - 22 * BOOMERANG.displayRatio) < 1e-9);
  const l = boomerangMesh(); updateBoomerangSpin(l, 2, 1);
  assert.ok(Math.abs(l.userData.model.rotation.y - 2) < 1e-9);
});

test('spin update does not allocate', () => {
  const g = boomerangMesh();
  for (let i = 0; i < 1000; i++) updateBoomerangSpin(g, 22, 1 / 60);
  const before = process.memoryUsage().heapUsed;
  for (let i = 0; i < 200000; i++) updateBoomerangSpin(g, 22, 1 / 60);
  assert.ok(process.memoryUsage().heapUsed - before < 2e6);
});

test('geometry and model material are shared, blur materials are per group', () => {
  const a = boomerangMesh(), b = boomerangMesh();
  assert.equal(a.userData.model.geometry, b.userData.model.geometry);
  assert.equal(a.userData.model.material, b.userData.model.material);
  assert.equal(a.userData.blur.geometry, b.userData.blur.geometry);
  assert.notEqual(a.userData.blurMat, b.userData.blurMat);
});

test('dispose frees the caches and a new build works', () => {
  const g = boomerangMesh(); let n = 0;
  g.userData.model.geometry.addEventListener('dispose', () => n++);
  g.userData.model.material.addEventListener('dispose', () => n++);
  g.userData.blurMat.addEventListener('dispose', () => n++);
  disposeBoomerangs();
  assert.equal(n, 3);
  assert.notEqual(boomerangMesh().userData.model.geometry, g.userData.model.geometry);
});

test('config: bands are inside the length and texture is at most 256', () => {
  assert.ok(BOOMERANG.grainSize <= 256 && BOOMERANG.blur.textureSize <= 256);
  for (const b of BOOMERANG.bands) assert.ok(b.at - b.width / 2 >= 0 && b.at + b.width / 2 <= 1);
  assert.ok(BOOMERANG.bands.length >= 3 && BOOMERANG.bands.length <= 8);
});
