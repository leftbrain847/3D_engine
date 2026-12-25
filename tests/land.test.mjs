// The terrain (src/land.js): grid order, heights that match the drawn mesh, no cracks between levels, edits that touch
// only their chunks, the triangle and draw budget, the shader patch, no allocation per frame, and dispose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLand, LAND } from '../src/land.js';
import { bakeGround } from '../src/land_ground.js';
import { sampleGround } from '../tools/land_lab/ground.js';
import { assertNoAlloc } from './no_alloc.mjs';

const sample = () => { const G = sampleGround(); return { G, land: createLand(G, { sand: G.sand, seed: 3 }) }; };
const flat = (n = 65, cell = 2) => ({ n, cell, size: (n - 1) * cell, h: new Float32Array(n * n) });
const V = LAND.chunk + 1;
const camAt = (p, q, fov = 36) => { const c = new THREE.PerspectiveCamera(fov, 1400 / 900, 0.5, 700); c.position.set(...p); c.lookAt(...q); c.updateMatrixWorld(); return c; };
/** The drawn triangles of a chunk, as vertex numbers. */
const drawn = (ch) => ch.mesh.geometry.index.array.subarray(0, ch.mesh.geometry.drawRange.count);

test('the grid reads row by row from -z to +z, each row from -x to +x, centred on 0,0', () => {
  const G = flat(); G.h[0] = 5; G.h[G.n - 1] = 7; G.h[(G.n - 1) * G.n] = 9;
  const land = createLand(G), half = G.size / 2;
  assert.equal(land.height(-half, -half), 5); assert.equal(land.height(half, -half), 7); assert.equal(land.height(-half, half), 9);
  assert.equal(land.height(-half - 50, -half - 50), 5, 'outside the grid holds the edge');
  assert.ok(Math.abs(land.slope(-half + 0.1, -half + 0.1) - Math.atan(Math.hypot(5, 5) / 2)) < 1e-6);
  assert.equal(land.slope(0, 0), 0); assert.deepEqual(land.normalAt(0, 0, new THREE.Vector3()).toArray(), [0, 1, 0]);
  land.dispose();
});

test('height() lies on the finest mesh: every triangle that was not pushed in or out (walkable ground never is)', () => {
  const { G, land } = sample(), half = G.size / 2;   // before any update every block is at the finest level
  let checked = 0, pushed = 0, worst = 0;
  for (const ch of land.chunks) {
    const p = ch.mesh.geometry.attributes.position.array, tris = drawn(ch);
    for (let t = 0; t < tris.length; t += 3) {
      const v = [tris[t], tris[t + 1], tris[t + 2]].map((k) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]);
      // where each corner sits on the grid, whether or not it was pushed off it
      const at0 = [tris[t], tris[t + 1], tris[t + 2]].map((k) => [Math.min(ch.i0 + (k % V), G.n - 1) * G.cell - half, Math.min(ch.j0 + Math.floor(k / V), G.n - 1) * G.cell - half]);
      const moved = v.some(([x, , z], k) => Math.abs(x - at0[k][0]) > 1e-4 || Math.abs(z - at0[k][1]) > 1e-4);
      if (moved) {
        assert.ok(land.slope((at0[0][0] + at0[1][0] + at0[2][0]) / 3, (at0[0][1] + at0[1][1] + at0[2][1]) / 3) > Math.atan(LAND.pushRise), 'only cliff triangles move'); pushed++; continue;
      }
      for (const [a, b, c] of [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.2, 0.1], [0.1, 0.3, 0.6]]) {
        const at = (k) => v[0][k] * a + v[1][k] * b + v[2][k] * c;
        worst = Math.max(worst, Math.abs(land.height(at(0), at(2)) - at(1))); checked++;
      }
    }
  }
  assert.ok(worst < 1e-4, `off by ${worst}`); assert.ok(checked > 200000); assert.ok(pushed > 100, 'the sample cliffs are broken up');
  land.dispose();
});

/** Every edge inside the map belongs to two triangles that run it in opposite directions: no cracks, no T junctions. */
function watertight(G, land) {
  const edges = new Map(), half = G.size / 2;
  for (const ch of land.chunks) {
    const t = drawn(ch), id = (v) => Math.min(ch.j0 + Math.floor(v / V), G.n - 1) * G.n + Math.min(ch.i0 + (v % V), G.n - 1);
    for (let k = 0; k < t.length; k += 3) for (let e = 0; e < 3; e++) {
      const a = id(t[k + e]), b = id(t[k + (e + 1) % 3]), key = a < b ? a * 1e6 + b : b * 1e6 + a, was = edges.get(key) || { sum: 0, uses: 0, a, b };
      was.sum += a < b ? 1 : -1; was.uses++; edges.set(key, was);
    }
  }
  let open = 0;
  for (const { sum, uses, a, b } of edges.values()) {
    if (uses === 2 && sum === 0) continue;
    const xa = a % G.n, xb = b % G.n, za = Math.floor(a / G.n), zb = Math.floor(b / G.n), rim = (xa === xb && (xa === 0 || xa === G.n - 1)) || (za === zb && (za === 0 || za === G.n - 1));
    assert.ok(rim && uses === 1, `open edge ${xa},${za} to ${xb},${zb} (${uses} uses) at ${half}`); open++;
  }
  assert.ok(open > 0);
}

test('no cracks: every mix of levels is watertight, inside chunks and across them', () => {
  const { G, land } = sample();
  for (const [p, q] of [[[6, 62, 118], [2, 0, 22]], [[52, 9, -22], [74, 8, -66]], [[-200, 30, 180], [0, 0, 0]], [[0, 900, 1], [0, 0, 0]], [[96, 14, 88], [120, 2, 30]]]) {
    land.update(camAt(p, q)); watertight(G, land);
  }
  assert.ok(land.stats.levels.filter(Boolean).length > 1, 'levels were mixed');
  land.dispose();
});

test('setHeights rewrites only the chunks the rectangle reaches, with new bounds; setKinds only the kind texture', () => {
  const { G, land } = sample(), versions = () => land.chunks.map((c) => c.mesh.geometry.attributes.position.version);
  const geos = land.chunks.map((c) => c.mesh.geometry), before = versions(), shape = land.textures.shape.version, kind = land.textures.kind.version;
  const k = (i, j) => j * G.n + i, i = 48, j = 80;   // the middle of chunk (1, 2)
  G.h[k(i, j)] = 60; const x = i * G.cell - G.size / 2, z = j * G.cell - G.size / 2;
  land.setHeights({ x0: x, z0: z, x1: x, z1: z });
  const changed = versions().map((v, c) => (v > before[c] ? c : -1)).filter((c) => c >= 0);
  assert.deepEqual(changed, [2 * 7 + 1]);
  assert.equal(land.height(x, z), 60); assert.equal(land.chunks[15].mesh.geometry.boundingBox.max.y, 60);
  assert.ok(land.chunks[15].mesh.geometry.boundingSphere.containsPoint(new THREE.Vector3(x, 60, z)));
  assert.ok(land.chunks.every((c, n) => c.mesh.geometry === geos[n]), 'no new geometry');
  land.update(camAt([6, 62, 118], [2, 0, 22])); watertight(G, land);
  assert.ok(land.textures.shape.version > shape);
  const G2 = flat(), path = new Float32Array(G2.n * G2.n), l2 = createLand(G2, { path }), v2 = l2.textures.kind.version, pos = l2.chunks[0].mesh.geometry.attributes.position.version;
  path[G2.n * 10 + 10] = 1; l2.setKinds({ x0: -44, z0: -44, x1: -44, z1: -44 });
  assert.equal(l2.textures.kind.image.data[(G2.n * 10 + 10) * 4 + 1], 255); assert.ok(l2.textures.kind.version > v2);
  assert.equal(l2.chunks[0].mesh.geometry.attributes.position.version, pos);
  assert.ok(kind < land.textures.kind.version, 'steepness follows the heights');
  land.dispose(); l2.dispose();
});

/** Chunks inside the view, and the triangles they draw. */
function seen(land, cam) {
  land.update(cam); land.update(cam);
  const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  let draws = 0, tris = 0;
  for (const c of land.chunks) if (f.intersectsBox(c.mesh.geometry.boundingBox)) { draws++; tris += c.mesh.geometry.drawRange.count / 3; }
  return { draws, tris };
}

test('budget at the game view of the sample: under 40 draws and 30,000 triangles', () => {
  const { land } = sample(), a = seen(land, camAt([6, 62, 118], [2, 0, 22]));
  assert.ok(a.draws < 40, `${a.draws} draws`); assert.ok(a.tris < 30000, `${a.tris} triangles`);
  assert.equal(land.stats.chunks, 49); assert.equal(land.stats.levels.reduce((s, v) => s + v), 28 * 28);
  land.dispose();
});

test('blocks get coarser with distance and hold on until the camera is well past a boundary', () => {
  const land = createLand(flat(9)), cam = new THREE.PerspectiveCamera(), from = (y) => { cam.position.set(1, y, 1); land.update(cam); return land.blockLevels[0]; };
  const edge = LAND.minDist[1];
  assert.equal(from(10), 0); assert.equal(from(edge * 1.05), 0, 'just past: stays'); assert.equal(from(edge * 1.2), 1);
  assert.equal(from(edge * 0.95), 1, 'just back: stays'); assert.equal(from(edge * 0.8), 0); assert.equal(from(2000), 3);
  land.dispose();
});

test('the shader patch lands in three\'s standard shader', () => {
  const land = createLand(flat()), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  land.material.onBeforeCompile(sh);
  assert.match(sh.vertexShader, /vLand = \(modelMatrix/);
  for (const bit of ['uniform sampler2D uShape', 'landNormal = normalize(N', 'normal = normalize((viewMatrix * vec4(landNormal', 'textureGrad(uDetail']) assert.ok(sh.fragmentShader.includes(bit), bit);
  assert.ok(!sh.fragmentShader.includes('#include <map_fragment>') && !sh.fragmentShader.includes('#include <normal_fragment_maps>'));
  assert.equal(sh.uniforms.uShape.value, land.textures.shape); assert.equal(land.material.customProgramCacheKey(), 'land_ground');
  assert.ok(land.chunks.every((c) => c.mesh.material === land.material && c.mesh.receiveShadow));
  land.dispose();
});

test('update allocates nothing, standing still or changing levels', async () => {
  // a small map: the check calls update hundreds of thousands of times, and every call here rewrites levels
  const n = 33, G = { n, cell: 2, size: 64, h: Float32Array.from({ length: n * n }, (_, k) => Math.sin(k * 0.7) * 0.1) }, land = createLand(G), cams = [camAt([0, 6, 20], [0, 0, 0]), camAt([0, 160, 1], [0, 0, 0]), camAt([200, 40, 0], [0, 0, 0])];
  land.update(cams[0]); const a = Array.from(land.blockLevels); land.update(cams[1]); assert.notDeepEqual(Array.from(land.blockLevels), a, 'the levels really change');
  await assertNoAlloc((i) => land.update(cams[i % 3]), 'land.update');
  land.dispose();
});

test('dispose frees every geometry, the material and the four textures', () => {
  const { land } = sample(), scene = new THREE.Scene(); scene.add(land.group);
  const things = [...land.chunks.map((c) => c.mesh.geometry), land.material, land.textures.shape, land.textures.kind, land.textures.shore, land.textures.detail];
  let freed = 0; for (const t of things) t.addEventListener('dispose', () => freed++);
  land.dispose();
  assert.equal(freed, things.length); assert.equal(land.group.parent, null); assert.equal(land.group.children.length, 0);
});

test('sand painted cell by cell fades out over a few cells, and a small repaint matches a full one', () => {
  const G = flat(), sand = new Float32Array(G.n * G.n), land = createLand(G, { sand }), at = (i, j) => land.textures.kind.image.data[(j * G.n + i) * 4];
  for (let j = 20; j < 44; j++) for (let i = 20; i < 44; i++) sand[j * G.n + i] = 1;
  const edge = (k) => (k - (G.n - 1) / 2) * G.cell; land.setKinds({ x0: edge(20), z0: edge(20), x1: edge(43), z1: edge(43) });
  assert.equal(at(32, 32), 255); assert.equal(at(32, 20 - LAND.sandSoft - 1), 0); let was = -1; for (let j = 20 - LAND.sandSoft - 1; j <= 20 + LAND.sandSoft; j++) { assert.ok(at(32, j) >= was); assert.ok(at(32, j) - Math.max(was, 0) < 90, 'no step'); was = at(32, j); }
  const small = land.textures.kind.image.data.slice(); land.setKinds(); assert.deepEqual(land.textures.kind.image.data, small);
  const L = land.material.userData.uniforms.uLight.value; assert.deepEqual(L.toArray(), [LAND.relief, LAND.lip, LAND.foot, LAND.wetEdge]); land.dispose();
});

test('hills: the crest stands out, the foot sinks, flat ground is neither, and a one-channel picture still bakes', () => {
  const G = flat(), mid = (G.n - 1) / 2; for (let j = 0; j < G.n; j++) for (let i = 0; i < G.n; i++) G.h[j * G.n + i] = 4 * Math.exp(-((i - mid) ** 2 + (j - mid) ** 2) / 60);
  const land = createLand(G), at = (i, j) => land.textures.shore.image.data[(j * G.n + i) * 2 + 1];
  assert.ok(at(mid, mid) > 190, 'crest'); assert.ok(at(mid + 11, mid) < 120, 'foot'); assert.ok(Math.abs(at(2, 2) - 127) <= 2, 'flat ground'); assert.ok(land.textures.shore.image.data.every((v, k) => k % 2 === 0 || v > 0), '0 means not known');
  const one = { ...land.textures, shore: { image: { data: new Uint8Array(G.n * G.n) } } }; bakeGround(one, G, LAND, 0, 0, G.n - 1, G.n - 1);
  for (let k = 0; k < G.n * G.n; k++) assert.equal(one.shore.image.data[k], land.textures.shore.image.data[k * 2]); land.dispose();
});
