// The close-up bake's speed-up (src/face_subdiv.js, src/skin_thickness.js, ...) changes no output: three looks baked
// by the current code and by the frozen pre-speed-up copy (tests/ref/bake_v0) have the same triangles, the same
// vertices, and every attribute equal (positions within BAKE_EQ.pos m, everything else within BAKE_EQ.rel relative).
// And the pieces it is built from: the per-step timers, the hashed weld, the normals' change summed only where it can
// change, the flattened region test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets } from '../src/figures.js';
import { bakeFace } from '../src/face_render.js';
import { bakeFace as bakeFaceRef } from './ref/bake_v0/face_render.js';
import { footballKit } from '../kits/football/index.js';
import * as THREE from 'three';
import { weldIds, movedNormals, shiftNormals } from '../src/mesh_ops.js';
import { FACE_SUBDIV, inPass, regionTest } from '../src/face_subdiv.js';

const BAKE_EQ = { looks: ['f_bun_61', 'm_crew_55', 'f_afro_24'], pos: 1e-5, rel: 1e-4, positions: ['position', 'frest'] };
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const lookSpec = async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url))).spec;
const flat = (A) => { if (!A.isInterleavedBufferAttribute) return A.array; const out = []; for (let i = 0; i < A.count; i++) for (let k = 0; k < A.itemSize; k++) out.push(A.getComponent ? A.getComponent(i, k) : A[['getX', 'getY', 'getZ', 'getW'][k]](i)); return out; };

/** -> the worst difference per attribute, failing on the first that is over its tolerance. */
function sameGeometry(a, b, what) {
  assert.equal(a.attributes.position.count, b.attributes.position.count, `${what}: vertex count`);
  assert.deepEqual(Object.keys(a.attributes).sort(), Object.keys(b.attributes).sort(), `${what}: attributes`);
  assert.equal(!!a.index, !!b.index); if (a.index) assert.ok(a.index.count === b.index.count && a.index.array.every((x, i) => x === b.index.array[i]), `${what}: same triangles`);
  const worst = {};
  for (const name of Object.keys(b.attributes)) {
    const x = flat(a.attributes[name]), y = flat(b.attributes[name]), isPos = BAKE_EQ.positions.includes(name); let w = 0;
    assert.equal(x.length, y.length, `${what}.${name}: length`);
    for (let i = 0; i < y.length; i++) {
      const d = Math.abs(x[i] - y[i]), tol = isPos ? BAKE_EQ.pos : BAKE_EQ.rel * Math.max(1, Math.abs(y[i])); if (!(d <= tol)) assert.fail(`${what}.${name}[${i}]: ${x[i]} vs ${y[i]} (reference)`);
      w = Math.max(w, d);
    }
    worst[name] = w;
  }
  return worst;
}

test('the close-up bake matches the pre-speed-up bake on three looks (vertices, triangles, every attribute)', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  for (const id of BAKE_EQ.looks) {
    const spec = await lookSpec(id), now = bakeFace(assets, spec, spec), ref = bakeFaceRef(assets, spec, spec);
    const worst = { ...sameGeometry(now.body, ref.body, `${id} body`), ...Object.fromEntries(Object.entries(sameGeometry(now.eyes, ref.eyes, `${id} eyes`)).map(([k, v]) => [`eyes.${k}`, v])) };
    for (const k of ['fthin', 'fcurv', 'frest']) assert.ok(k in worst, `${id}: ${k} baked`);
    console.log(id, Object.entries(worst).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toExponential(1)}`).join(', ') || 'identical');
  }
});

test('bakeFace o.timings: ms per step of the close-up bake', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false }), spec = await lookSpec('f_bun_61'), t = {};
  bakeFace(assets, spec, spec, { timings: t });
  for (const k of ['morphs', 'relax', 'split', 'outline', 'subdivide', 'thin', 'ageFace', 'swellLips', 'sealLips', 'ageLips', 'openLids', 'eyes', 'curv']) assert.ok(t[k] >= 0, `${k} timed`);
  assert.ok(t.subdivide >= t.split + t.outline - 1e-6, 'the passes are inside the subdivision');
});

test('weldIds: the same groups and representatives (the lowest index) as sorting the rounded coordinates', () => {
  const pts = [[0, 0, 0], [-0, 0, 0], [1e-7, 0, 0], [0.1, 0.2, 0.3], [0.1000004, 0.2, 0.3], [0.1000006, 0.2, 0.3], [-0.5, 1.7, -0.2], [0, 0, 0], [-0.5, 1.7, -0.2], [0.1, 0.2, 0.3]];
  for (let i = 0; i < 500; i++) pts.push(pts[(i * 7) % 10].map((v, k) => v + ((i * 13 + k * 5) % 3) * 1e-3));
  const A = Float32Array.from(pts.flat()), n = pts.length;
  for (const scale of [1e5, 1e6]) {
    // the sort it replaces (face_subdiv.js weldOf before the speed-up)
    const q = new Int32Array(3 * n), ord = new Uint32Array(n).map((_, i) => i), ref = new Int32Array(n);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[3 * i + k] = Math.round(A[3 * i + k] * scale);
    ord.sort((a, b) => q[3 * a] - q[3 * b] || q[3 * a + 1] - q[3 * b + 1] || q[3 * a + 2] - q[3 * b + 2] || a - b);
    for (let k = 0; k < n;) { let e = k + 1; const a = ord[k]; while (e < n && q[3 * ord[e]] === q[3 * a] && q[3 * ord[e] + 1] === q[3 * a + 1] && q[3 * ord[e] + 2] === q[3 * a + 2]) e++; for (let j = k; j < e; j++) ref[ord[j]] = a; k = e; }
    assert.deepEqual(weldIds(A, scale), ref, `scale ${scale}`);
    assert.deepEqual(weldIds(new THREE.BufferAttribute(A, 3), scale), ref, 'from an attribute');
    assert.ok(new Set(ref).size < n, 'some vertices welded');
  }
});

test('shiftNormals: the same normals, to the bit, as differencing two full computeVertexNormals', () => {
  const g = new THREE.SphereGeometry(0.1, 24, 16), P = g.attributes.position, n = P.count;
  for (let i = 0; i < n; i++) P.setXYZ(i, P.getX(i) * 1.1, P.getY(i), P.getZ(i) * 0.9); // not a sphere's own normals
  const N0 = g.attributes.normal.array.slice(), before = Float32Array.from(P.array), moved = Float32Array.from(P.array);
  for (let i = 0; i < n; i++) if (P.getY(i) > 0.05) { moved[3 * i + 1] += 0.01 * Math.sin(i); moved[3 * i + 2] += 0.004; } // a cap moves
  const full = (arr) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(arr.slice(), 3)); h.setIndex(g.index); h.computeVertexNormals(); return h.attributes.normal.array; };
  const A = full(moved), B = full(before), want = N0.slice();
  for (let i = 0; i < want.length; i += 3) { const dx = A[i] - B[i], dy = A[i + 1] - B[i + 1], dz = A[i + 2] - B[i + 2]; if (dx || dy || dz) { want[i] += dx; want[i + 1] += dy; want[i + 2] += dz; const l = Math.hypot(want[i], want[i + 1], want[i + 2]) || 1; want[i] /= l; want[i + 1] /= l; want[i + 2] /= l; } }
  const N = new THREE.BufferAttribute(N0.slice(), 3); shiftNormals(N, before, moved, g.index.array);
  assert.deepEqual(N.array, want);
  assert.notDeepEqual(N.array, N0, 'the normals did change');
  const { near } = movedNormals(before, moved, g.index.array); let k = 0; for (const x of near) k += x;
  assert.ok(k > 0 && k < n, 'only the moved cap and its ring are summed');
});

test('regionTest answers as inPass for every region the subdivision uses', () => {
  const regions = [...FACE_SUBDIV.passes, ...FACE_SUBDIV.keep, { boxes: Object.values(FACE_SUBDIV.outline.regions) }, ...Object.values(FACE_SUBDIV.relax.regions)];
  let s = 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const r of regions) {
    const inside = regionTest([r]); let hits = 0;
    for (let i = 0; i < 20000; i++) { const x = (rnd() - 0.5) * 0.4, y = 1.35 + rnd() * 0.65, z = (rnd() - 0.5) * 0.4, want = inPass(r, x, y, z); hits += want; assert.equal(inside(x, y, z), want, JSON.stringify([x, y, z])); }
    assert.ok(hits > 0, 'some points inside');
  }
  assert.equal(regionTest([])(0, 1.7, 0.1), false, 'no regions: nothing inside');
});
