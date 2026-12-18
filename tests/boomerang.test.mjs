import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOOMERANG, boomerangMesh, updateBoomerangSpin, disposeBoomerangs, disposeBoomerang, boomerangCacheSize, boomerangShownRate, boomerangInfo, boomerangOutline } from '../src/index.js';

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
  const st = boomerangOutline().stations, W = st.reduce((a, q) => a + q.w, 0);
  assert.ok(Math.abs(st.reduce((a, q) => a + q.w * q.x, 0) / W) < 0.005 && Math.abs(st.reduce((a, q) => a + q.w * q.z, 0) / W) < 0.005, 'width-weighted centroid at the origin');
  let down = 0, flat = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) === 0 && n.getY(i) < -0.9) down++; else if (p.getY(i) === 0) flat++;
  assert.ok(down >= 2 * BOOMERANG.curveSegments, 'underside normals face down');
});

test('blur is zero at rest and rises with spin; shown spin slows down', () => {
  const g = boomerangMesh(), o = (s) => { updateBoomerangSpin(g, s, 0.016); return g.userData.blurMat.opacity; };
  assert.equal(o(0), 0); assert.equal(g.userData.blur.visible, false);
  const a = o(10), b = o(22);
  assert.ok(a > 0 && b > a && Math.abs(b - BOOMERANG.blur.maxOpacity) < 1e-9);
  const h = boomerangMesh(); updateBoomerangSpin(h, 22, 1);
  const T = BOOMERANG.blur.threshold;
  assert.ok(Math.abs(h.userData.model.rotation.y - (T + (22 - T) * BOOMERANG.displayRatio)) < 1e-9);
  const l = boomerangMesh(); updateBoomerangSpin(l, 2, 1);
  assert.ok(Math.abs(l.userData.model.rotation.y - 2) < 1e-9);
});

test('spin update does not allocate', () => {
  const g = boomerangMesh();
  for (let i = 0; i < 1000; i++) updateBoomerangSpin(g, 22, 1 / 60);
  // heap growth over 200k updates, three tries (a GC in the middle of one try can only lower it, other tests' garbage can raise it)
  const growth = [0, 1, 2].map(() => { const b = process.memoryUsage().heapUsed; for (let i = 0; i < 200000; i++) updateBoomerangSpin(g, 22, 1 / 60); return process.memoryUsage().heapUsed - b; });
  assert.ok(Math.min(...growth) < 1e6, `heap grew ${growth}`);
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

test('shown rate is continuous and monotonic non-decreasing from 0 to 40 rad/s', () => {
  let prev = 0;
  for (let sp = 0; sp <= 40; sp += 0.25) {
    const r = boomerangShownRate(sp);
    assert.ok(r >= prev, `rate fell at ${sp}`); assert.ok(r - prev < 0.3 + 1e-9, `jump at ${sp}`); prev = r;
  }
  assert.equal(boomerangShownRate(-10), -boomerangShownRate(10));
  assert.ok(boomerangShownRate(22) / 60 < 0.12, 'under 0.12 rad per frame at 22 rad/s');
});

test('100 make/dispose cycles leave the cache at its starting size', () => {
  const a = boomerangMesh(), start = boomerangCacheSize();
  const root = new THREE.Group();
  for (let i = 0; i < 100; i++) { const g = boomerangMesh(); root.add(g); assert.equal(boomerangCacheSize().blurMaterials, start.blurMaterials + 1); disposeBoomerang(g); }
  assert.deepEqual(boomerangCacheSize(), start);
  assert.equal(root.children.length, 0);
  assert.ok(a.userData.blurMat);
});

test('caches are keyed by config; threshold equal to fullAt is safe', () => {
  const cfg = { ...BOOMERANG, span: 0.9, blur: { ...BOOMERANG.blur, threshold: 10, fullAt: 10 } };
  const a = boomerangMesh(), b = boomerangMesh({ config: cfg });
  assert.notEqual(a.userData.model.geometry, b.userData.model.geometry);
  assert.ok(Math.abs(box(b).getSize(new THREE.Vector3()).z - 0.9) < 0.03);
  updateBoomerangSpin(b, 9, 0.01); assert.equal(b.userData.blurMat.opacity, 0);
  updateBoomerangSpin(b, 10, 0.01); assert.equal(b.userData.blurMat.opacity, cfg.blur.maxOpacity);
  assert.ok(Number.isFinite(b.userData.model.rotation.y));
});

test('scale enlarges model and smear, not the group', () => {
  const g = boomerangMesh({ scale: BOOMERANG.gameScale }), s = box(g).getSize(new THREE.Vector3());
  assert.ok(Math.abs(s.z - BOOMERANG.span * BOOMERANG.gameScale) < 0.05);
  assert.equal(g.scale.x, 1);
  assert.equal(g.userData.blur.scale.x, BOOMERANG.gameScale);
});
