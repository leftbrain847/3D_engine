// src/land_dressing.js: scattering (deterministic, kept out, off paths, reeds at the waterline only), triangle and draw
// budgets, levels, shadow casters, setKeepOut, no allocation per frame, the shader patches and dispose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { assertNoAlloc } from './no_alloc.mjs';
import { createDressing, scatterDressing, patchDressingShader, DRESSING } from '../src/land_dressing.js';
import { sampleGround } from '../tools/land_lab/ground.js';

const G = sampleGround();
const opts = { waterLevel: G.level, sand: G.sand, forest: G.forest, seed: 3, keepOut: [{ x: 0, z: 0, r: 50 }] };
const LIST = scatterDressing(G, opts);
const camAt = (at, to, fov = 40) => { const c = new THREE.PerspectiveCamera(fov, 14 / 9, 0.5, 700); c.position.set(...at); c.lookAt(...to); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; };
const game = () => camAt([6, 62, 118], [2, 0, 22], 36);
const item = (kind, x, z, s = 1) => ({ kind, x, y: 0, z, s, ry: 0, sink: 0.1, sx: 0, sz: 0, moss: 0.5, dry: 0, speck: false });

test('scattering is deterministic, has every kind and keeps out of keepOut and paths', () => {
  assert.deepEqual(scatterDressing(G, opts), LIST);
  assert.notDeepEqual(scatterDressing(G, { ...opts, seed: 4 }), LIST);
  for (const k of ['boulder', 'stone', 'reed', 'tuft']) assert.ok(LIST.filter((t) => t.kind === k).length > 50, k);
  for (const t of LIST) assert.ok(Math.hypot(t.x, t.z) >= 50);
  assert.equal(scatterDressing(G, { ...opts, keepOut: () => true }).length, 0);
  assert.equal(scatterDressing(G, { ...opts, path: new Float32Array(G.n * G.n).fill(1) }).length, 0);
  const half = scatterDressing(G, { ...opts, keepOut: [{ x0: -220, z0: -220, x1: 0, z1: 220 }] });
  assert.ok(half.length > 100 && half.every((t) => t.x > 0));
});

test('reeds stand only at the waterline, tufts and boulders out of the water, families have one big stone', () => {
  for (const t of LIST) {
    const d = t.y - G.level;
    if (t.kind === 'reed') assert.ok(d <= 0.4 && d >= -0.5, `reed at ${d}`);
    if (t.kind === 'tuft') assert.ok(d >= 0.35);
    if (t.kind === 'boulder') assert.ok(d >= 0);
    if (t.kind === 'stone') assert.ok(d >= -0.81);
  }
  assert.equal(scatterDressing(G, { ...opts, isWater: () => false }).filter((t) => t.kind === 'reed').length, 0);
  const s = LIST.filter((t) => t.kind === 'boulder').map((t) => t.s);
  assert.ok(Math.max(...s) > 2 && Math.min(...s) < 0.4);
});

test('the lab map stays inside the draw and triangle budgets in the game view and others', () => {
  const D = createDressing(LIST, { seed: 3 });
  assert.ok(D.slotTriangles[0] <= 340 && D.slotTriangles[1] <= 96 && D.slotTriangles[2] <= 27, String(D.slotTriangles));
  assert.equal(D.group.children.length, 3);
  assert.equal(new Set(D.group.children.map((m) => m.material)).size, 1);
  for (const cam of [game(), camAt([14, 9, 76], [2, 5, 44]), camAt([-60, 46, 88], [-88, -2, 8], 36), camAt([96, 14, 88], [120, 2, 30])]) {
    D.update(cam, 1);
    assert.ok(D.stats.triangles < 45000, `triangles ${D.stats.triangles}`);
    assert.ok(D.stats.draws <= 3 && D.stats.visible > 0);
  }
  D.dispose();
});

test('boulders step down three levels with distance, tufts two, and small things are dropped far off', () => {
  const D = createDressing([item('boulder', 0, 0, 1.5), item('tuft', 1, 0)]);
  const levelAt = (z) => { D.update(camAt([0, 5, z], [0, 0, 0]), 0); return [D.info(0).level, D.info(1).level, D.stats.visible]; };
  assert.deepEqual(levelAt(20).slice(0, 2), [0, 0]);
  assert.deepEqual(levelAt(120).slice(0, 2), [1, 1]);
  assert.equal(levelAt(300)[0], 2);
  assert.equal(levelAt(300)[2], 1, 'the tuft is gone, the big stone stays');
  levelAt(20); levelAt(69); assert.equal(D.info(0).level, 0, 'a margin holds the level at the line');
  D.dispose();
});

test('only big boulders cast shadows, and the count is whole again for the main pass', () => {
  const D = createDressing([item('tuft', 2, 0), item('boulder', 0, 0, 0.5), item('boulder', 4, 0, 2), item('boulder', 8, 0, 1.8), item('reed', 3, 3)]);
  D.update(camAt([0, 8, 24], [0, 0, 0]), 0);
  assert.equal(D.stats.shadow, 2); assert.equal(D.stats.visible, 5);
  const [near, mid, small] = D.group.children;
  assert.equal(near.count, 2); assert.equal(mid.count, 0); assert.equal(small.castShadow, false);
  near.onBeforeRender(); assert.equal(near.count, 2);
  small.onBeforeRender(); assert.equal(small.count, 1); small.onAfterRender(); assert.equal(small.count, 0);
  D.dispose();
});

test('setKeepOut hides what stands in circles and rects, and restores it', () => {
  const D = createDressing(LIST, { seed: 3 }), cam = game();
  D.update(cam, 0); const all = D.stats.visible, built = D.group.children.map((m) => m.geometry);
  D.setKeepOut([{ x: 0, z: 70, r: 25 }, { x0: -80, z0: 30, x1: -40, z1: 90 }]); D.update(cam, 0);
  assert.ok(D.stats.hidden > 20 && D.stats.visible < all);
  LIST.forEach((t, i) => assert.equal(D.info(i).hidden, Math.hypot(t.x, t.z - 70) < 25 || (t.x >= -80 && t.x <= -40 && t.z >= 30 && t.z <= 90)));
  assert.deepEqual(D.group.children.map((m) => m.geometry), built, 'nothing is rebuilt');
  D.setKeepOut([]); D.update(cam, 0);
  assert.equal(D.stats.hidden, 0); assert.equal(D.stats.visible, all);
  D.dispose();
});

test('update() allocates nothing, standing still or rebuilding', async () => {
  const D = createDressing(LIST, { seed: 3 }), a = game(), b = camAt([16, 62, 118], [12, 0, 22], 36);
  await assertNoAlloc((i) => { D.update(a, i * 0.016); }, 'land_dressing update', { floatWrites: 2 });
  await assertNoAlloc((i) => { D.update(i & 1 ? a : b, i * 0.016); }, 'land_dressing rebuild', { floatWrites: 2 });
  D.dispose();
});

test('the shader patch lands in three\'s standard and depth shaders', () => {
  const D = createDressing([]), lib = THREE.ShaderLib.standard;
  const s = patchDressingShader({ uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }, D.uniforms);
  for (const w of ['texelFetch( uShape', 'aData', 'aLook', 'uSway', 'vPatch']) assert.ok(s.vertexShader.includes(w), w);
  for (const w of ['uGrain', 'vLook.rgb', 'normalize( vNormal )', 'uPatch']) assert.ok(s.fragmentShader.includes(w), w);
  assert.ok(!s.vertexShader.includes('#include <begin_vertex>') && !s.vertexShader.includes('#include <beginnormal_vertex>'));
  const d = THREE.ShaderLib.depth, q = patchDressingShader({ uniforms: {}, vertexShader: d.vertexShader, fragmentShader: d.fragmentShader }, D.uniforms, true);
  assert.ok(q.vertexShader.includes('texelFetch( uShape') && q.vertexShader.includes('uSway'));
  for (const m of D.group.children) assert.ok(m.receiveShadow && m.customDepthMaterial === D.materials[1]);
  D.dispose();
});

test('dispose frees the geometries, materials and textures and leaves the scene', () => {
  const D = createDressing(LIST.slice(0, 20)), scene = new THREE.Scene(); scene.add(D.group);
  let freed = 0; for (const x of [...D.group.children.map((m) => m.geometry), ...D.materials, D.texture, D.uniforms.uGrain.value]) x.addEventListener('dispose', () => freed++);
  D.dispose();
  assert.equal(freed, 7); assert.equal(scene.children.length, 0);
});

test('every mesh carries a normal attribute (three 0.187 compiles it flat-shaded without one, and the shader breaks)', () => {
  const D = createDressing([]); for (const m of D.group.children) assert.equal(m.geometry.attributes.normal?.count, m.geometry.attributes.position.count); D.dispose();
});

test('the contact patch lies on the slope at any size, and small stones have none', () => {
  const D = createDressing([]), lib = THREE.ShaderLib.standard;
  const s = patchDressingShader({ uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }, D.uniforms);
  // the offsets come out of the instance matrix already scaled, so the rise is divided by the scale once, not twice
  assert.ok(s.vertexShader.includes('dot( ldW, aData.zw ) / sqrt( ldScale2 )'));
  assert.equal(D.uniforms.uPatchFrom.value, D.config.patch.from);
  assert.ok(s.vertexShader.includes('ldScale2 < uPatchFrom * uPatchFrom'));
  D.dispose();
});

test('boulders are flatter than they are wide, and tufts keep to their 27 triangles with many thin blades', () => {
  const D = createDressing([]), { data, width } = D.texture.image, V = D.config.variants;
  for (let v = 0; v < V; v++) { // the near boulders are the first shapes
    const lo = [9, 9], hi = [-9, -9];
    for (let k = 0; k < width; k++) {
      if (data[((v * 3 + 2) * width + k) * 4 + 1] !== 0) continue; // the patch
      const x = data[(v * 3 * width + k) * 4], y = data[(v * 3 * width + k) * 4 + 1];
      lo[0] = Math.min(lo[0], x); hi[0] = Math.max(hi[0], x); lo[1] = Math.min(lo[1], y); hi[1] = Math.max(hi[1], y);
    }
    assert.ok(hi[1] - lo[1] < 0.62 * (hi[0] - lo[0]), `${hi[0] - lo[0]} by ${hi[1] - lo[1]}`);
  }
  assert.equal(D.slotTriangles[2], 27);
  D.dispose();
});

test('no boulder sits on a cliff face, and contact patches shrink away on steep ground', () => {
  const grade = (t) => Math.hypot(t.sx, t.sz), boulders = LIST.filter((t) => t.kind === 'boulder'); assert.ok(boulders.length > 20);
  assert.ok(boulders.every((t) => grade(t) <= DRESSING.family.steep + 1e-6)); assert.ok(DRESSING.patch.steep[0] < DRESSING.patch.steep[1]);
});
