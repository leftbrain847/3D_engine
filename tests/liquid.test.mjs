// src/liquid.js: preset shape (lava and water), exact footprint, shared cached materials, one shared time
// uniform, dispose, and the no-DOM path (node has no document: no env map, the noise texture still exists).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertNoAlloc, floatWriteBaseline } from './no_alloc.mjs';
import * as THREE from 'three';
import { LIQUID, liquidMaterial, liquidEdgeMaterial, liquidSurface, liquidEdgeGeometry, updateLiquids, disposeLiquids, liquidStats, liquidCells, liquidValueNoise } from '../src/liquid.js';

const KEYS = ['lift', 'renderOrder', 'repeat', 'opacity', 'fresnel', 'reflect', 'depth', 'roughness', 'metalness', 'envIntensity', 'env', 'base', 'pattern', 'flow', 'emissive', 'normal', 'ripple', 'edge'];

test('every preset has the shared shape (so water fits the same shader)', () => {
  assert.ok(LIQUID.presets.lava);
  for (const [k, P] of Object.entries(LIQUID.presets)) {
    for (const key of KEYS) assert.ok(key in P, `${k}.${key}`);
    assert.ok(['plates', 'lines'].includes(P.pattern.mode), k);
    assert.equal(P.roughness.length, 2); assert.equal(P.flow.speed.length, 2);
    assert.ok(P.opacity > 0 && P.opacity <= 1 && P.repeat > 0 && P.edge.width >= 0, k);
    for (const c of [P.base, P.pattern.color, P.emissive.color, P.emissive.hot, P.edge.color]) assert.match(c, /^#[0-9a-f]{6}$/i);
  }
  assert.ok(LIQUID.noise.size <= 256);
});

test('liquidSurface matches the len x wid footprint exactly; edge ring hugs it; 10 triangles, 2 draws', () => {
  for (const [len, wid] of [[4, 2], [0.7, 5.3], [12, 1]]) {
    const g = liquidSurface('lava', { len, wid, seed: 2 }), [surf, edge] = g.children;
    surf.geometry.computeBoundingBox(); const b = surf.geometry.boundingBox;
    assert.ok(Math.abs(b.max.x - b.min.x - len) < 1e-6 && Math.abs(b.max.z - b.min.z - wid) < 1e-6);
    assert.ok(Math.abs(b.min.x + len / 2) < 1e-6 && Math.abs(b.min.z + wid / 2) < 1e-6 && b.max.y - b.min.y < 1e-9);
    assert.equal(surf.position.y, LIQUID.presets.lava.lift);
    const w = LIQUID.presets.lava.edge.width, p = edge.geometry.attributes.position, uv = edge.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const inner = uv.getX(i) === 1, ex = inner ? len / 2 : len / 2 + w, ez = inner ? wid / 2 : wid / 2 + w;
      assert.ok(Math.abs(Math.abs(p.getX(i)) - ex) < 1e-6 && Math.abs(Math.abs(p.getZ(i)) - ez) < 1e-6);
    }
    assert.ok(edge.position.y < surf.position.y);
    const tris = (geo) => geo.index.count / 3;
    assert.equal(tris(surf.geometry) + tris(edge.geometry), 10);
  }
  // edge ring faces up
  const e = liquidEdgeGeometry(2, 1, 0.5); e.computeVertexNormals();
  assert.ok(e.attributes.normal.getY(0) > 0.99);
  assert.throws(() => liquidSurface('lava', { len: 0, wid: 1 }));
  assert.throws(() => liquidSurface('nope', { len: 1, wid: 1 }));
  disposeLiquids();
});

test('materials are cached per preset and shared by every surface; seeds shift the uvs', () => {
  const a = liquidSurface('lava', { len: 3, wid: 1, seed: 1 }), b = liquidSurface('lava', { len: 2, wid: 2, seed: 5 });
  assert.equal(a.children[0].material, b.children[0].material); assert.equal(a.children[1].material, b.children[1].material);
  assert.equal(liquidMaterial('lava'), a.children[0].material); assert.equal(liquidEdgeMaterial('lava'), a.children[1].material);
  assert.notEqual(a.children[0].geometry.attributes.uv.getX(0), b.children[0].geometry.attributes.uv.getX(0));
  const m = liquidMaterial('lava');
  assert.equal(typeof m.onBeforeCompile, 'function'); assert.match(m.customProgramCacheKey(), /^liquid/);
  // the patch applies cleanly to three's own standard shader
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh);
  for (const s of ['vLiqUv = uv', 'lqMolten = ', 'roughnessFactor = mix', 'normal = normalize(abs(det)', 'totalEmissiveRadiance = (hot']) assert.ok((sh.vertexShader + sh.fragmentShader).includes(s), s);
  assert.ok(sh.uniforms.uTime && sh.uniforms.uLiqNoise.value);
  disposeLiquids();
});

test('updateLiquids writes one shared uniform and allocates nothing (counts GCs)', async () => {
  const m = liquidMaterial('lava'), e = liquidEdgeMaterial('lava');
  assert.equal(m.userData.liquid.uniforms.uTime, e.uniforms.uTime); // one object shared by all
  const u = e.uniforms.uTime;
  updateLiquids(3.25); assert.equal(u.value, 3.25); assert.equal(liquidStats().time, 3.25);
  assert.doesNotMatch(updateLiquids.toString(), /new |\[|\{\s*\w+:/); // no objects or arrays made per frame
  await assertNoAlloc((i) => updateLiquids(i / 60), 'updateLiquids', { baseline: floatWriteBaseline() }); // one float uniform write
  disposeLiquids();
});

test('disposeLiquids frees materials, the noise texture and geometries, and later calls rebuild', () => {
  const g = liquidSurface('lava', { len: 2, wid: 1 }), m = g.children[0].material;
  const noise = m.userData.liquid.uniforms.uLiqNoise.value;
  let freed = 0; for (const o of [m, g.children[1].material, g.children[0].geometry, g.children[1].geometry, noise]) o.addEventListener('dispose', () => freed++);
  assert.deepEqual(liquidStats().materials, 2);
  disposeLiquids();
  assert.equal(freed, 5); assert.deepEqual(liquidStats(), { materials: 0, geometries: 0, groups: 0, noise: false, time: liquidStats().time });
  assert.notEqual(liquidMaterial('lava'), m); disposeLiquids();
});

test('no DOM: no env map, a real noise DataTexture, tileable cell and value noise', () => {
  assert.equal(typeof document, 'undefined');
  const m = liquidMaterial('lava');
  assert.equal(m.envMap, null);
  const t = m.userData.liquid.uniforms.uLiqNoise.value;
  assert.ok(t.isDataTexture); assert.equal(t.image.width, LIQUID.noise.size); assert.equal(t.wrapS, THREE.RepeatWrapping);
  const n = 32, c = liquidCells(n, 4, 3), v = liquidValueNoise(n, 3, 3);
  for (const a of [c.edge, c.id, v]) assert.ok(a.every(Number.isFinite));
  assert.ok(Math.min(...c.edge) < 0.1 && Math.max(...c.edge) > 0.3); // cracks and plate centres both present
  assert.ok(Math.min(...v) === 0 && Math.max(...v) === 1);
  // tiles: the wrap-around neighbours are as close as interior neighbours
  let wrap = 0, inner = 0; for (let y = 0; y < n; y++) { wrap = Math.max(wrap, Math.abs(c.edge[y * n] - c.edge[y * n + n - 1])); inner = Math.max(inner, Math.abs(c.edge[y * n + 1] - c.edge[y * n])); }
  assert.ok(wrap <= inner * 2.5 + 1e-6, `${wrap} vs ${inner}`);
  disposeLiquids();
});

test('contract: the group goes at the floor y; the surface and ring add their own lifts above it', () => {
  const P = LIQUID.presets.lava, floorY = 3.5, scene = new THREE.Scene(), g = liquidSurface('lava', { len: 2, wid: 1 });
  g.position.y = floorY; scene.add(g); scene.updateMatrixWorld(true);
  const [surf, edge] = g.children, w = new THREE.Vector3();
  assert.ok(Math.abs(surf.getWorldPosition(w).y - (floorY + P.lift)) < 1e-9);
  assert.ok(Math.abs(edge.getWorldPosition(w).y - (floorY + P.edge.lift)) < 1e-9);
  assert.ok(P.edge.lift > 0 && P.edge.lift < P.lift); // ring above the floor, under the surface
  disposeLiquids();
});

test('materials are keyed per renderer, so each renderer gets its own env map', () => {
  const r1 = {}, r2 = {}; // stand-ins: without a DOM no PMREM runs, only the cache keying is under test
  const a = liquidMaterial('lava', { renderer: r1 }), b = liquidMaterial('lava', { renderer: r2 });
  assert.notEqual(a, b); assert.equal(liquidMaterial('lava', { renderer: r1 }), a);
  assert.notEqual(liquidMaterial('lava'), a);
  assert.equal(liquidSurface('lava', { len: 1, wid: 1, renderer: r2 }).children[0].material, b);
  assert.equal(a.userData.liquid.uniforms.uTime, b.userData.liquid.uniforms.uTime); // one clock for all
  disposeLiquids();
});

test('disposeLiquids detaches live groups from their parents', () => {
  const scene = new THREE.Scene(), a = liquidSurface('lava', { len: 1, wid: 1 }), b = liquidSurface('lava', { len: 2, wid: 1 });
  scene.add(a); const holder = new THREE.Group(); holder.add(b); scene.add(holder);
  disposeLiquids();
  assert.equal(a.parent, null); assert.equal(b.parent, null); assert.equal(holder.children.length, 0);
});

test('edge glow outputs its colour once (the blend applies alpha), shader tunables come from LIQUID', () => {
  const e = liquidEdgeMaterial('lava');
  assert.match(e.fragmentShader, /gl_FragColor = vec4\(uColor, a\)/);
  assert.equal(e.blending, THREE.AdditiveBlending);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  liquidMaterial('lava').onBeforeCompile(sh);
  const S = LIQUID.shader;
  assert.deepEqual(sh.uniforms.uShape.value.toArray(), [S.softness, S.hotBase, S.hotDetail, S.pulseDetail]);
  assert.deepEqual(sh.uniforms.uFresnel.value.toArray(), [LIQUID.presets.lava.fresnel, S.fresnelPower]);
  disposeLiquids();
});

// ---------- water: a preset of the same system ----------
const snap = (m) => Object.fromEntries(Object.entries(m.userData.liquid.uniforms).filter(([k]) => k !== 'uTime' && k !== 'uLiqNoise')
  .map(([k, u]) => [k, typeof u.value === 'number' ? u.value : u.value.toArray()]));

test('water preset: same shape as lava, foam lines, no crust or glow, a wet rim instead of a heat ring', () => {
  const W = LIQUID.presets.water, Lv = LIQUID.presets.lava;
  assert.deepEqual(Object.keys(W).sort(), Object.keys(Lv).sort());
  for (const k of ['pattern', 'flow', 'emissive', 'normal', 'ripple', 'edge', 'depth', 'renderOrder', 'env']) assert.deepEqual(Object.keys(W[k]).sort(), Object.keys(Lv[k]).sort(), k);
  assert.equal(W.pattern.mode, 'lines');
  for (const v of [W.normal.plate, W.pattern.heatIntensity, W.pattern.breakMelt, W.pattern.channel, W.emissive.intensity]) assert.equal(v, 0);
  assert.ok(W.opacity < 1 && W.fresnel > 0 && W.reflect > 0 && W.ripple.amount > 0 && W.depth.amount > 0);
  assert.ok(W.pattern.amount < 1, 'foam stays subtle');
  assert.equal(W.edge.blending, 'normal'); assert.ok(W.edge.width > 0 && W.edge.opacity > 0);
  // lava keeps the no-op values of the water-side keys (so it renders as before they existed)
  assert.deepEqual([Lv.reflect, Lv.ripple.amount, Lv.depth.amount, Lv.depth.alpha, Lv.pattern.amount, Lv.pattern.alpha, Lv.pattern.breakup], [0, 0, 0, 0, 1, 0, 0]);
});

test('water is transparent with depthWrite off and draws first among transparents; lava stays opaque', () => {
  const w = liquidMaterial('water'), l = liquidMaterial('lava');
  assert.equal(w.transparent, true); assert.equal(w.depthWrite, false); assert.equal(w.opacity, LIQUID.presets.water.opacity);
  assert.equal(l.transparent, false); assert.equal(l.depthWrite, true);
  assert.notEqual(w, l); assert.equal(w.customProgramCacheKey(), l.customProgramCacheKey()); // one shader program
  const e = liquidEdgeMaterial('water');
  assert.equal(e.blending, THREE.NormalBlending); assert.equal(e.depthWrite, false);
  const g = liquidSurface('water', { len: 2.4, wid: 2.4 }), [surf, edge] = g.children;
  assert.equal(surf.renderOrder, LIQUID.presets.water.renderOrder.surface); assert.equal(edge.renderOrder, LIQUID.presets.water.renderOrder.edge);
  assert.ok(edge.renderOrder < surf.renderOrder && surf.renderOrder < 0); // rim, then water, then other transparent things
  const lg = liquidSurface('lava', { len: 1, wid: 1 });
  assert.deepEqual([lg.children[0].renderOrder, lg.children[1].renderOrder], [0, 1]);
  disposeLiquids();
});

test("lava's material uniforms are unchanged by adding water (and by building water first)", () => {
  const alone = snap(liquidMaterial('lava')); disposeLiquids();
  liquidSurface('water', { len: 6, wid: 3 }); const after = snap(liquidMaterial('lava'));
  assert.deepEqual(after, alone);
  const P = LIQUID.presets.lava;
  assert.deepEqual(after.uRipple, [0, P.ripple.scale, 0, 0]); assert.deepEqual(after.uPatAmt, [1, 0, 0, P.pattern.breakupAt]);
  assert.equal(after.uDepth[0], 0); assert.equal(after.uReflect, 0);
  const water = snap(liquidMaterial('water')); assert.notDeepEqual(water, after);
  // the shader patch also lands the water-side parts on three's standard shader
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  liquidMaterial('water').onBeforeCompile(sh);
  for (const s of ['vLiqEdge = vec4(position.xz, liqHalf)', 'lqRipG = vec2(', 'lqDepth = uDepth.x', 'indirectSpecular *= 1.0 + uReflect']) assert.ok((sh.vertexShader + sh.fragmentShader).includes(s), s);
  disposeLiquids();
});

test('water: exact footprint, half-size attribute for the depth term, floor-y contract, 10 triangles', () => {
  const P = LIQUID.presets.water;
  for (const [len, wid] of [[2.4, 2.4], [6, 3]]) {
    const g = liquidSurface('water', { len, wid, seed: 4 }), [surf, edge] = g.children;
    surf.geometry.computeBoundingBox(); const b = surf.geometry.boundingBox;
    assert.ok(Math.abs(b.max.x - b.min.x - len) < 1e-6 && Math.abs(b.max.z - b.min.z - wid) < 1e-6 && Math.abs(b.min.x + len / 2) < 1e-6);
    const h = surf.geometry.attributes.liqHalf; assert.equal(h.count, surf.geometry.attributes.position.count);
    for (let i = 0; i < h.count; i++) assert.ok(Math.abs(h.getX(i) - len / 2) < 1e-6 && Math.abs(h.getY(i) - wid / 2) < 1e-6); // float32
    const p = edge.geometry.attributes.position; let mx = 0; for (let i = 0; i < p.count; i++) mx = Math.max(mx, Math.abs(p.getX(i)));
    assert.ok(Math.abs(mx - (len / 2 + P.edge.width)) < 1e-6);
    assert.equal(surf.geometry.index.count / 3 + edge.geometry.index.count / 3, 10);
    const floorY = -1.25, scene = new THREE.Scene(); g.position.y = floorY; scene.add(g); scene.updateMatrixWorld(true);
    const w = new THREE.Vector3();
    assert.ok(Math.abs(surf.getWorldPosition(w).y - (floorY + P.lift)) < 1e-9 && Math.abs(edge.getWorldPosition(w).y - (floorY + P.edge.lift)) < 1e-9);
    assert.ok(P.edge.lift > 0 && P.edge.lift < P.lift);
  }
  disposeLiquids();
});

test('dispose with both presets frees every material, geometry and the shared noise, and detaches both', () => {
  const holder = new THREE.Group(), w = liquidSurface('water', { len: 2.4, wid: 2.4 }), l = liquidSurface('lava', { len: 2.4, wid: 2.4 });
  holder.add(w, l);
  const noise = w.children[0].material.userData.liquid.uniforms.uLiqNoise.value;
  assert.equal(noise, l.children[0].material.userData.liquid.uniforms.uLiqNoise.value); // one noise texture for both
  const objs = [noise, ...[w, l].flatMap((g) => g.children.flatMap((c) => [c.material, c.geometry]))];
  let freed = 0; for (const o of objs) o.addEventListener('dispose', () => freed++);
  assert.equal(liquidStats().materials, 4); assert.equal(liquidStats().geometries, 4);
  disposeLiquids();
  assert.equal(freed, objs.length); assert.equal(holder.children.length, 0);
  assert.deepEqual(liquidStats(), { materials: 0, geometries: 0, groups: 0, noise: false, time: liquidStats().time });
});
