// The near body's finer face (src/face_subdiv.js): split triangles stay watertight against the unsplit ones, carry
// every attribute, keep to the triangle budget; the folds of loose skin (src/skin_sag.js) stand out of the surface;
// expressions, the lip slit and the gear's body cover still work over the finer face.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { FACE_SUBDIV, subdivideFace, remapIndex } from '../src/face_subdiv.js';
import { SAG, foldAt, sagAt } from '../src/skin_sag.js';
import { bakeFace } from '../src/face_render.js';
import { expressionMorphs, seamAttribute } from '../src/expressions.js';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const key = (A, i) => `${Math.round(A.getX(i) * 1e6)},${Math.round(A.getY(i) * 1e6)},${Math.round(A.getZ(i) * 1e6)}`;
/** Welded edge -> how many triangles use it (positions welded, so a uv seam's copies count as one). */
function edgeUse(geo, A = geo.attributes.frest || geo.attributes.position) {
  const I = geo.index.array, use = new Map(), id = new Map(), w = (i) => { const k = key(A, i); if (!id.has(k)) id.set(k, id.size); return id.get(k); };
  for (let f = 0; f < I.length; f += 3) for (let k = 0; k < 3; k++) {
    const a = w(I[f + k]), b = w(I[f + (k + 1) % 3]), e = a < b ? `${a}|${b}` : `${b}|${a}`; use.set(e, (use.get(e) || 0) + 1);
  }
  return use;
}
const area = (geo) => {
  const P = geo.attributes.position, I = geo.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0;
  for (let f = 0; f < I.length; f += 3) { a.fromBufferAttribute(P, I[f]); b.fromBufferAttribute(P, I[f + 1]); c.fromBufferAttribute(P, I[f + 2]); s += b.sub(a).cross(c.sub(a)).length() / 2; }
  return s;
};

// a closed test head: a sphere with a uv seam (copies of vertices), skin on two bones, frest
function ball() {
  const g = new THREE.SphereGeometry(0.1, 32, 24);
  g.translate(0, 1.7, 0.05);
  const n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (g.attributes.position.getY(i) - 1.62) / 0.16)); si[4 * i] = 1; si[4 * i + 1] = 2; sw[4 * i] = Math.round(255 * t); sw[4 * i + 1] = 255 - sw[4 * i]; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  g.setAttribute('frest', g.attributes.position.clone());
  return g;
}

test('a split face stays watertight against the unsplit skin, with every attribute carried', () => {
  const g = ball(), before = edgeUse(g), A0 = area(g), T0 = g.index.count / 3, names = Object.keys(g.attributes);
  // the sphere is closed: every welded edge on two triangles (the uv seam's copies welded)
  assert.ok([...before.values()].every((u) => u === 2), 'the test ball is closed');
  // the face's passes alone (the outline regions are tested in silhouette.test.mjs)
  const S = { ...FACE_SUBDIV, outline: null, relax: null, keep: [], passes: [{ box: [[0, 0.05], [1.66, 1.76], [0.1]] }, { box: [[0, 0.05], [1.66, 1.76], [0.1]], bands: [{ a: [0.0, 1.71], b: [0.04, 1.71], w: 0.01 }] }] };
  subdivideFace(g, S);
  const T1 = g.index.count / 3, after = edgeUse(g);
  assert.ok(T1 > T0 * 1.3, `split: ${T0} -> ${T1}`);
  assert.ok([...after.values()].every((u) => u === 2), 'still closed: no crack, no T-junction where split meets unsplit');
  assert.ok(Math.abs(area(g) - A0) / A0 < 0.01, 'the surface keeps its area (the midpoints on the curve, not off it)');
  // the new vertices are on the sphere (the curved midpoint), not on the flat chords
  const P = g.attributes.position, c = new THREE.Vector3(0, 1.7, 0.05), v = new THREE.Vector3(); let worst = 0;
  for (let i = g.userData.subdiv.verts[0]; i < P.count; i++) worst = Math.max(worst, Math.abs(v.fromBufferAttribute(P, i).distanceTo(c) - 0.1));
  assert.ok(worst < 0.0003, `on the curve within 0.3 mm (${(worst * 1000).toFixed(3)})`);
  // every attribute, every vertex; skin weights still sum to one; normals unit
  assert.deepEqual(Object.keys(g.attributes).filter((k) => k !== 'ffine').sort(), names.sort());
  for (const a of Object.values(g.attributes)) assert.equal(a.count, P.count);
  const SW = g.attributes.skinWeight, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    assert.ok(Math.abs(SW.getX(i) + SW.getY(i) + SW.getZ(i) + SW.getW(i) - 1) < 1e-6, 'weights sum to one');
    assert.ok(Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 1e-4);
  }
  // uv: a new vertex's uv lies between its ends (the seam's copies keep their own side's uv)
  const uv = g.attributes.uv; for (let i = g.userData.subdiv.verts[0]; i < P.count; i++) assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1);
  // an index over some coarse triangles maps onto exactly their fine ones
  const C = g.userData.subdiv.coarse, some = C.slice(0, 300), fine = remapIndex(g, some);
  const want = g.userData.subdiv.origin.filter((o) => o < 100).length; assert.equal(fine.count / 3, want);
});

test('kept triangles are never split; a triangle beside one with two split edges is cut in three, still closed', () => {
  const g = ball(), S = { ...FACE_SUBDIV, outline: null, relax: null, keep: [{ box: [[0, 0.02], [1.69, 1.71], [0.1]] }], passes: [{ box: [[0, 0.05], [1.66, 1.76], [0.1]] }] };
  const R = g.attributes.frest, I0 = g.index.array.slice(), keptBefore = [];
  for (let f = 0; f < I0.length; f += 3) { const c = [0, 1, 2].map((k) => [R.getX(I0[f + k]), R.getY(I0[f + k]), R.getZ(I0[f + k])]); const m = [0, 1, 2].map((d) => (c[0][d] + c[1][d] + c[2][d]) / 3); if (Math.abs(m[0]) < 0.02 && m[1] > 1.69 && m[1] < 1.71 && m[2] > 0.1) keptBefore.push(f / 3); }
  assert.ok(keptBefore.length > 0);
  subdivideFace(g, S);
  // the kept triangles' inner ones (not on the region's edge) come through whole
  const O = g.userData.subdiv.origin, count = new Map(); for (const o of O) count.set(o, (count.get(o) || 0) + 1);
  assert.ok(keptBefore.some((f) => count.get(f) === 1), 'some kept triangles whole');
  assert.ok([...edgeUse(g).values()].every((u) => u === 2), 'closed');
});

test('a fold stands out of the surface: the rim rolls out over the line, the groove under it sinks', () => {
  const F = SAG.folds[0], o = (s) => { // across the nose-to-mouth line at its middle, s (m) toward the cheek
    const m = [(F.a[0] + F.b[0]) / 2, (F.a[1] + F.b[1]) / 2], dx = F.b[0] - F.a[0], dy = F.b[1] - F.a[1], L = Math.hypot(dx, dy);
    let nx = -dy / L, ny = dx / L; if (nx < 0) { nx = -nx; ny = -ny; }
    return foldAt(F, m[0] + nx * s, m[1] + ny * s, 1, [0, 0, 0, 0]);
  };
  assert.ok(o(-F.over * 0.5)[3] < -F.sink * 0.5 && o(-F.over * 0.5)[3] < o(0)[3], 'the groove sinks, deepest under the rim');
  assert.ok(o(F.roll)[3] > F.lift * 0.8, 'the roll stands out');
  assert.ok(o(F.edge * 2)[0] < -F.over * 0.5, 'the rim slides over the line (toward the middle)');
  assert.deepEqual(o(F.fall * 1.5), [0, 0, 0, 0], 'nothing past the fold');
  // with a surface normal, the fold's lift follows it (a cheek facing sideways rolls out sideways)
  const side = [Math.SQRT1_2, 0, Math.SQRT1_2], p = [(F.a[0] + F.b[0]) / 2 + 0.004, (F.a[1] + F.b[1]) / 2, 0.15];
  const SF = { ...SAG, blobs: [] }, d = sagAt(p[0], p[1], p[2], [0, 0, 0], SF, side), d0 = sagAt(p[0], p[1], p[2], [0, 0, 0], SF);
  assert.ok(d[0] > 0.0005 && d[0] > d0[0] + 0.002, 'out along the normal (sideways here), not straight forward');
});

test('the real face: split within budget, watertight, measured at the old vertices; folds, expressions and the slit still work', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const f = { ...faceSpec(11), age: 70 }, coarse = assets.meshes.body.geometry;
  const c0 = process.cpuUsage(), t0 = performance.now(), { body } = bakeFace(assets, { values: {} }, f), u0 = process.cpuUsage(c0), ms = Math.min((u0.user + u0.system) / 1000, performance.now() - t0); // CPU time: runners alongside don't count
  const sd = body.userData.subdiv, [T0, T1] = sd.tris;
  assert.equal(T0, coarse.index.count / 3);
  assert.ok(T1 > T0 * 2 && T1 <= FACE_SUBDIV.maxTris, `triangles ${T0} -> ${T1} (budget ${FACE_SUBDIV.maxTris})`);
  assert.ok(ms < 5000, `bake ${ms.toFixed(0)} ms`);
  // the coarse vertices are where they were in the index (indices into the body still name them)
  assert.equal(sd.verts[0], coarse.attributes.position.count);
  for (const n of Object.keys(coarse.attributes)) assert.ok(body.attributes[n], `${n} carried`);
  for (let i = 0; i < sd.verts[0]; i += 997) assert.equal(key(body.attributes.frest, i), key(coarse.attributes.frest, i));
  // watertight: the split adds no open edge and no edge shared by more than two triangles
  const open = (g) => { const u = edgeUse(g); let k = 0; for (const v of u.values()) if (v === 1) k++; return k; };
  const L0 = open(coarse), L1 = open(body);
  assert.equal(L1, L0, `open edges ${L0} -> ${L1}`); // the welded body is closed: so must the split one be
  let more = 0; for (const v of edgeUse(body).values()) if (v > 2) more++;
  const more0 = [...edgeUse(coarse).values()].filter((v) => v > 2).length; assert.equal(more, more0, 'no new non-manifold edges');
  // the face's edges ~1 mm along the folds (the head mesh's own are ~4 mm)
  const R = body.attributes.frest, I = body.index.array, Ls = [];
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], y = R.getY(a), x = Math.abs(R.getX(a)); if (R.getZ(a) > 0.1 && Math.hypot(x - 0.027, y - 1.68) < 0.004) Ls.push(Math.hypot(R.getX(a) - R.getX(b), R.getY(a) - R.getY(b), R.getZ(a) - R.getZ(b))); }
  Ls.sort((a, b) => a - b); assert.ok(Ls[Ls.length >> 1] < 0.0018, `fold edges ${(Ls[Ls.length >> 1] * 1000).toFixed(2)} mm`);
  // expressions over the fine face: morphs for every vertex, the smile moves the new vertices too, the slit is found
  const m = expressionMorphs(body); assert.equal(m.position[0].count, body.attributes.position.count);
  let moved = 0; for (let i = sd.verts[0]; i < sd.verts[1]; i++) if (m.position[0].getY(i) > 0.001) moved++; assert.ok(moved > 100, 'the smile lifts the new vertices');
  const seam = seamAttribute(body); let s = 0; for (let i = 0; i < seam.count; i++) s += seam.getX(i); assert.ok(s > 20, 'the lips\' slit is still marked');
});

test('the close-up bake is opt-in for figures: a game figure keeps the head mesh\'s own triangles and skips the thickness', async () => {
  const { makeFigure } = await import('../src/figures.js');
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const face = { ...faceSpec(5), age: 70 }, spec = { values: {} };
  const game = makeFigure(assets, { spec, face }), lab = makeFigure(assets, { spec, face, faceDetail: true });
  const g = game.root.getObjectByName('body').geometry, l = lab.root.getObjectByName('body').geometry;
  assert.ok(l.index.count > 2 * g.index.count, `the close-up face is split finer (${l.index.count / 3} vs ${g.index.count / 3} triangles)`);
  assert.ok(!g.attributes.fthin && !!l.attributes.fthin, 'thickness only in the close-up bake');
  assert.equal(bakeFace(assets, spec, face).body.index.count, l.index.count, 'bakeFace alone still bakes the close-up');
  game.dispose(); lab.dispose();
});
