// src/toy_trees.js: planting (deterministic, spaced, kept out), triangle budgets per level, slot reuse, the fade's floor
// and recovery, level hysteresis, no allocation per frame, the shader patch and dispose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { assertNoAlloc } from './no_alloc.mjs';
import { TOY_TREES, TREE_KINDS, createToyTrees, plantForest, patchToyTreeShader, groundUnder } from '../src/toy_trees.js';

const flat = (size = 200, cell = 2) => { const n = size / cell + 1; return { n, cell, size, h: new Float32Array(n * n).fill(1), forest: new Float32Array(n * n).fill(1) }; };
const camAt = (x, y, z, to = [0, 0, 0]) => { const c = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900); c.position.set(x, y, z); c.lookAt(...to); c.updateProjectionMatrix(); return c; };
const rows = (n, gap = 5) => Array.from({ length: n }, (_, i) => ({ x: (i % 40) * gap - 100, y: 0, z: Math.floor(i / 40) * gap - 90, kind: TREE_KINDS[i % 4], s: 1, ry: i }));

test('plantForest is deterministic, keeps its spacing and keepOut, and mixes kinds and sizes', () => {
  const G = flat(), o = { seed: 4, spacing: 4, keepOut: [{ x: 0, z: 0, r: 30 }] };
  const a = plantForest(G, G.forest, o), b = plantForest(G, G.forest, o);
  assert.deepEqual(a, b); assert.ok(a.length > 300);
  assert.notDeepEqual(plantForest(G, G.forest, { ...o, seed: 5 }), a);
  for (let i = 0; i < a.length; i++) {
    assert.ok(Math.hypot(a[i].x, a[i].z) >= 30);
    for (let j = i + 1; j < a.length; j++) assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= 4 - 1e-9);
  }
  assert.equal(new Set(a.map((t) => t.kind)).size, 4);
  const s = a.map((t) => t.s); assert.ok(Math.max(...s) / Math.min(...s) > 1.8);
  assert.equal(plantForest(G, G.forest, { ...o, keepOut: () => true }).length, 0);
  assert.equal(plantForest(G, G.forest, { ...o, minHeight: 2 }).length, 0);
  const steep = flat(); for (let i = 0; i < steep.h.length; i++) steep.h[i] = 1 + (i % steep.n) * 4;
  assert.equal(plantForest(steep, steep.forest, o).length, 0);
  assert.equal(plantForest(G, new Float32Array(G.n * G.n), o).length, 0);
});

test('triangles per level, textures under 512 px, three draws', () => {
  const T = createToyTrees([]), [near, mid, far] = T.levelTriangles;
  assert.ok(near >= 750 && near <= 950, `near ${near}`); assert.ok(mid >= 200 && mid <= 280, `mid ${mid}`); assert.ok(far >= 45 && far <= 75, `far ${far}`);
  assert.equal(T.group.children.length, 3); assert.equal(T.materials.length, 2);
  for (const t of [T.texture, T.uniforms.uLeaf.value]) assert.ok(t.image.width <= 512 && t.image.height <= 512);
  for (const v of T.texture.image.data) assert.ok(Number.isFinite(v));
  T.dispose();
});

test('1,500 trees: culled by cell, under the triangle budget, pulled in when a budget is small', () => {
  const T = createToyTrees(rows(1500));
  T.update(camAt(30, 95, 175, [10, 0, -20]), null, null, 0.016);
  assert.ok(T.stats.visible > 700 && T.stats.triangles < 200000, `${T.stats.triangles}`);
  T.update(camAt(0, 20, 0, [0, 0, 300]), null, null, 0.016);
  assert.ok(T.stats.visible < 1100, 'the trees behind the camera are left out');
  const small = createToyTrees(rows(1500), { config: { triBudget: 120000 } });
  small.update(camAt(0, 30, 40), null, null, 0.016);
  assert.ok(small.stats.triangles <= 120000, `${small.stats.triangles}`);
  T.dispose(); small.dispose();
});

test('add and remove reuse slots; nearest finds a tree', () => {
  const T = createToyTrees([], { cap: 3 }), t = { x: 1, y: 0, z: 1, kind: 'pine', s: 1, ry: 0 };
  const a = T.add(t), b = T.add({ ...t, x: 9 }), c = T.add({ ...t, x: 20 });
  assert.equal(T.add(t), -1); assert.equal(T.nearest(8, 1), b); assert.equal(T.nearest(8, 1, 0.5), -1);
  assert.equal(T.remove(b), true); assert.equal(T.remove(b), false); assert.equal(T.stats.trees, 2); assert.equal(T.nearest(8, 1), a);
  assert.equal(T.add({ ...t, x: 30 }), b); assert.equal(T.stats.trees, 3);
  T.update(camAt(10, 20, 40, [10, 0, 0]), null, null, 0.016); assert.equal(T.stats.visible, 3);
  T.remove(c); T.update(camAt(10, 20, 40, [10, 0, 0]), null, null, 0.016); assert.equal(T.stats.visible, 2);
  T.dispose();
});

test('the fade eases to its floor near a unit or the focus, and comes back', () => {
  const T = createToyTrees([{ x: 0, y: 0, z: 0, kind: 'round' }, { x: 60, y: 0, z: 0, kind: 'round' }]), cam = camAt(0, 40, 60);
  const none = new Float32Array(3), unit = new Float32Array([0, 0, 4]); none.count = 0;
  T.update(cam, null, none, 0.016); assert.equal(T.info(0).fade, 0);
  T.update(cam, null, unit, 0.016); const first = T.info(0).fade;
  assert.ok(first > 0 && first < 0.2, 'eases, no blink');
  for (let i = 0; i < 200; i++) T.update(cam, null, unit, 0.016);
  const full = T.info(0).fade;
  assert.ok(Math.abs(full - (1 - TOY_TREES.minKeep)) < 1e-6 && 1 - full >= 0.25); assert.equal(T.info(1).fade, 0);
  const carried = T.group.children.flatMap((m) => Array.from({ length: m.count }, (_, i) => m.geometry.attributes.aTree.array[i * 4 + 1])); // slots run far to near
  assert.deepEqual(carried.filter((v) => v > 0).map((v) => v.toFixed(4)), [full.toFixed(4)], 'the instance attribute carries it');
  for (let i = 0; i < 300; i++) T.update(cam, null, none, 0.016);
  assert.equal(T.info(0).fade, 0);
  for (let i = 0; i < 300; i++) T.update(cam, { x: 60, z: 0, r: 5 }, null, 0.016);
  assert.ok(T.info(1).fade > 0.5 && T.info(0).fade === 0);
  // a unit just behind a tree, seen from the camera, is uncovered too
  for (let i = 0; i < 300; i++) T.update(cam, null, new Float32Array([0, -9, 1]), 0.016);
  assert.ok(T.info(0).fade > 0.5);
  T.dispose();
});

test('a level holds a little past its line', () => {
  const T = createToyTrees([{ x: 0, y: -3, z: 0, kind: 'round' }], { config: { moveStep: 0.1 } }), line = TOY_TREES.dist[0];
  const k = 2.7474774 / camAt(0, 0, 1).projectionMatrix.elements[5];
  const at = (d) => { T.update(camAt(0, 0, d / k), null, null, 0.016); return T.info(0).level; };
  assert.equal(at(line - 8), 0); assert.equal(at(line * 1.05), 0, 'still near just past the line');
  assert.equal(at(line * 1.15), 1); assert.equal(at(line * 0.95), 1, 'still middle just inside it'); assert.equal(at(line * 0.85), 0);
  T.dispose();
});

test('update() allocates nothing, standing still or rebuilding', async () => {
  const T = createToyTrees(rows(80)), a = camAt(-80, 40, -20, [-70, 0, -90]), b = camAt(-60, 40, -20, [-60, 0, -90]), near = new Float32Array([-70, -88, 5, -55, -80, 4]), focus = { x: -90, z: -90, r: 6 };
  a.updateMatrixWorld(); b.updateMatrixWorld();
  await assertNoAlloc((i) => { near[0] = -70 + (i & 127) * 0.1; T.update(a, focus, near, 0.016); }, 'toy_trees update', { floatWrites: 1 });
  await assertNoAlloc((i) => { T.update(i & 1 ? a : b, focus, near, 0.016); }, 'toy_trees rebuild', { floatWrites: 1 });
  T.dispose();
});

test('the shader patch lands in three\'s standard and depth shaders', () => {
  const T = createToyTrees([]), lib = THREE.ShaderLib.standard;
  const s = patchToyTreeShader({ uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }, T.uniforms);
  for (const w of ['texelFetch( uShape', 'aTree', 'uSway', 'vPatch']) assert.ok(s.vertexShader.includes(w), w);
  for (const w of ['uLeaf', 'vTree.rgb', 'gl_FragColor.a = 1.0 - vFade', 'uPatch']) assert.ok(s.fragmentShader.includes(w), w);
  assert.ok(!s.vertexShader.includes('#include <begin_vertex>') && !s.vertexShader.includes('#include <beginnormal_vertex>'));
  const d = THREE.ShaderLib.depth, q = patchToyTreeShader({ uniforms: {}, vertexShader: d.vertexShader, fragmentShader: d.fragmentShader }, T.uniforms, true);
  assert.ok(q.vertexShader.includes('texelFetch( uShape') && q.vertexShader.includes('uSway')); assert.equal(q.fragmentShader, d.fragmentShader, 'the shadow stays whole');
  for (const m of T.group.children) assert.ok(m.castShadow && m.receiveShadow && m.customDepthMaterial === T.materials[1]);
  T.dispose();
});

test('dispose frees the geometries, materials and textures and leaves the scene', () => {
  const T = createToyTrees(rows(4)), scene = new THREE.Scene(); scene.add(T.group);
  let freed = 0; for (const x of [...T.group.children.map((m) => m.geometry), ...T.materials, T.texture, T.uniforms.uLeaf.value]) x.addEventListener('dispose', () => freed++);
  T.dispose(); assert.equal(freed, 7); assert.equal(scene.children.length, 0);
});

test('groundUnder: how the ground tilts and bulges under a tree, so its contact shadow lies on it', () => {
  const n = 21, cell = 2, grid = { n, cell, size: 40, h: new Float32Array(n * n) }, fill = (f) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) grid.h[j * n + i] = f(i * cell - 20, j * cell - 20); };
  fill((x, z) => 0.3 * x - 0.1 * z); let g = groundUnder(grid, 1, 3); assert.ok(Math.abs(g.sx - 0.3) < 1e-3 && Math.abs(g.sz + 0.1) < 1e-3 && Math.abs(g.bump) < 1e-3, JSON.stringify(g));
  fill((x, z) => 0.05 * (x * x + z * z)); g = groundUnder(grid, 0, 0); assert.ok(Math.abs(g.sx) < 1e-3 && Math.abs(g.sz) < 1e-3); assert.ok(Math.abs(g.bump) > 0.05, 'ground rising round the trunk is noticed');
});

test('plantForest refuses a forest that is not one value per grid point (it used to plant trees everywhere)', () => {
  const G = flat(); for (const bad of [undefined, { density: G.forest }, new Float32Array(9)]) assert.throws(() => plantForest(G, bad), /one 0\.\.1 value per grid point/);
});

test('a tree close to the camera fades almost wholly, one a little further off does not', () => {
  const T = createToyTrees([{ x: 0, y: 0, z: 0, kind: 'round' }, { x: 0, y: 0, z: -30, kind: 'round' }]);
  for (let i = 0; i < 300; i++) T.update(camAt(0, 6, 10), null, null, 0.016);
  assert.ok(Math.abs(T.info(0).fade - TOY_TREES.eye.fade) < 0.005, `${T.info(0).fade}`); assert.ok(1 - T.info(0).fade < 0.07);
  assert.equal(T.info(1).fade, 0);
  for (let i = 0; i < 300; i++) T.update(camAt(0, 20, 40), null, null, 0.016);
  assert.equal(T.info(0).fade, 0);
  T.dispose();
});

test('middle and far crowns are broader than tall, and every trunk and limb corner knows where its crown starts', () => {
  const T = createToyTrees([]), { data, width } = T.texture.image, shapes = TREE_KINDS.length * T.config.variants;
  for (const l of [1, 2]) for (let i = 0; i < T.config.variants; i++) { // the round trees are the first shapes
    const row = (l * shapes + i) * 4, lo = [9, 9], hi = [-9, -9];
    let wood = 0;
    for (let k = 0; k < width; k++) {
      const at = (r) => (r * width + k) * 4, part = data[at(row + 2) + 3];
      if (part === 1) { lo[0] = Math.min(lo[0], data[at(row)]); hi[0] = Math.max(hi[0], data[at(row)]); lo[1] = Math.min(lo[1], data[at(row) + 1]); hi[1] = Math.max(hi[1], data[at(row) + 1]); }
      else if (part === 0 && data[at(row + 1) + 3] > 0.5) wood++;
    }
    assert.ok(hi[0] - lo[0] > 1.2 * (hi[1] - lo[1]), `level ${l}: ${hi[0] - lo[0]} wide, ${hi[1] - lo[1]} tall`);
    assert.ok(wood >= 6, `${wood}`);
  }
  T.dispose();
});

test('contact patches shrink to nothing where the ground is too rough or steep for a flat one', () => {
  const T = createToyTrees([]), l = THREE.ShaderLib.standard, s = patchToyTreeShader({ uniforms: {}, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }, T.uniforms);
  assert.match(s.vertexShader, /transformed \*= 1\.0 - ttRough/); const e = s.uniforms.uPatchEnd.value; assert.ok(e.x < e.y && e.z < e.w); assert.ok(s.uniforms.uPatchFade.value > 0); T.dispose();
});

test('a crown is drawn from the top band down, so a see-through one shows a single layer', () => {
  const T = createToyTrees([]);
  for (const [l, m] of T.group.children.entries()) {
    const { seg, band } = TOY_TREES.levels[l], ix = m.geometry.index, crown = seg * (band - 1) * 6, from = ix.count - crown, ringOf = (v) => (v === 0 ? 0 : Math.ceil(v / seg)); // vertex 0 is the top pole, then ring after ring
    let was = -1; for (let t = from; t < ix.count; t += 3) { const r = Math.min(ringOf(ix.getX(t)), ringOf(ix.getX(t + 1)), ringOf(ix.getX(t + 2))); assert.ok(r >= was, `level ${l}: band ${r} after ${was}`); was = r; }
    assert.ok(was >= band - 2);
  }
  T.dispose();
});
