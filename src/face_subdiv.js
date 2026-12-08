// A denser face for the near level: the head mesh's ~4 mm edges can't hold a fold of loose skin (a cheek hanging over
// the nose-to-mouth line is a couple of millimetres across), so before the sag (skin_sag.js) is baked, the face's
// triangles are split, once over the face and again in bands along the folds. Each pass splits a triangle's edges at
// their midpoints (on the curved surface the vertex normals describe: the PN-triangle edge midpoint), four triangles
// for one; neighbours with one split edge are halved so the mesh stays watertight, and those with two are split fully
// (repeated until none is left; beside a kept triangle, cut in three), so no crack and no T-junction. Every attribute the body has is carried: skin weights
// (merged, the strongest four kept), uv, rest position `frest`, the region masks. New vertices go after the old ones,
// so indices into the body (gear pins, lashes, hair roots) still name the same vertices.
//
//   subdivideFace(geo)                  // geo: the body baked with its face, before the sag; -> geo (in place)
//   remapIndex(geo, coarseIndex)        // an index over the coarse triangles (gear's uncovered body) -> the fine ones
import * as THREE from 'three';

export const FACE_SUBDIV = {
  /** Off: the face keeps the head mesh's own triangles. */
  on: true,
  /**
   * Passes, in order: each splits the triangles whose rest centroid (frest) falls in its region. `box`: [x (mirrored)
   * min, max], [y min, max], [z min] (m). `bands`: lines in the front plane (x mirrored, y) a → b with a half width
   * (m), checked alongside the box (a triangle must be in the box and near a band).
   */
  passes: [
    { box: [[0, 0.072], [1.605, 1.785], [0.06]] },  // the face (brow to under the chin, ear to ear in front)
    { box: [[0, 0.07], [1.605, 1.775], [0.08]], bands: [
      { a: [0.014, 1.712], b: [0.036, 1.655], w: 0.010 },   // nose to mouth
      { a: [0.025, 1.672], b: [0.040, 1.612], w: 0.012 },   // the mouth's corner down past the jaw (marionette, jowl)
      { a: [0.016, 1.754], b: [0.056, 1.750], w: 0.008 },   // the upper lid's hood
      { a: [0.016, 1.732], b: [0.050, 1.732], w: 0.008 },   // the bag under the eye
      { a: [0.022, 1.672], b: [0.040, 1.672], w: 0.009 },   // the mouth's corner (the modiolus: expressions pull it hardest, face_muscles.js)
    ] },
  ],
  /**
   * Left as they are (a pass never splits them, nor does keeping the mesh conforming): where the lips meet, whose
   * triangles bridge the jaw's seam (expressions.js: the slit opens there; split, its stretch would hang in the mouth).
   * Short of the corners, which expressions move hardest.
   */
  keep: [{ box: [[0, 0.024], [1.6665, 1.6755], [0.12]] }],
  /** The curved midpoint's push off the flat edge is capped at this share of the edge's length. */
  curveCap: 0.2,
  /** A budget: the near body may not grow past this many triangles (the passes stop early if it would). */
  maxTris: 120000,
};

const GET = ['getX', 'getY', 'getZ', 'getW'], comp = (A, i, k) => A[GET[k]](i); // interleaved attributes have no getComponent
const near = (x, y, B) => {
  const dx = B.b[0] - B.a[0], dy = B.b[1] - B.a[1], t = Math.min(1, Math.max(0, ((x - B.a[0]) * dx + (y - B.a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - B.a[0] - t * dx, y - B.a[1] - t * dy) < B.w;
};

/** Does a rest point (x, y, z) fall in a pass's region? */
export function inPass(pass, x, y, z) {
  const X = Math.abs(x), [bx, by, bz] = pass.box;
  if (X < bx[0] || X > bx[1] || y < by[0] || y > by[1] || z < bz[0]) return false;
  return !pass.bands || pass.bands.some((B) => near(X, y, B));
}

// welded vertices: the same rest position (UV seams split a vertex into copies)
function weldOf(R) {
  const n = R.count, weld = new Int32Array(n), key = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(R.getX(i) * 1e6)},${Math.round(R.getY(i) * 1e6)},${Math.round(R.getZ(i) * 1e6)}`;
    let w = key.get(k); if (w === undefined) { w = i; key.set(k, i); } weld[i] = w;
  }
  return weld;
}

/** One pass: split the triangles `pick(f)` chooses (and what keeping the mesh conforming needs). -> the new geometry's parts. */
function refine(geo, pick, origin, S, kept) {
  const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.frest || P, I = geo.index.array, T = I.length / 3, n = P.count;
  const weld = weldOf(R), ek = (a, b) => { const x = weld[a], y = weld[b]; return x < y ? x * n + y : y * n + x; };
  const red = new Uint8Array(T), split = new Set();
  for (let f = 0; f < T; f++) if (pick(f)) { red[f] = 1; split.add(ek(I[3 * f], I[3 * f + 1])); split.add(ek(I[3 * f + 1], I[3 * f + 2])); split.add(ek(I[3 * f + 2], I[3 * f])); }
  if (!split.size) return null;
  // closure: a triangle with two split edges is split fully (its third edge too), until none is left
  const byEdge = new Map(); // welded edge -> triangles on it
  for (let f = 0; f < T; f++) for (let k = 0; k < 3; k++) { const e = ek(I[3 * f + k], I[3 * f + (k + 1) % 3]); let l = byEdge.get(e); if (!l) byEdge.set(e, l = []); l.push(f); }
  const count = (f) => (split.has(ek(I[3 * f], I[3 * f + 1])) ? 1 : 0) + (split.has(ek(I[3 * f + 1], I[3 * f + 2])) ? 1 : 0) + (split.has(ek(I[3 * f + 2], I[3 * f])) ? 1 : 0);
  let todo = new Set(); for (const e of split) for (const f of byEdge.get(e) || []) if (!red[f]) todo.add(f);
  while (todo.size) {
    const next = new Set();
    for (const f of todo) {
      if (red[f] || kept(f) || count(f) < 2) continue; red[f] = 1;
      for (let k = 0; k < 3; k++) { const e = ek(I[3 * f + k], I[3 * f + (k + 1) % 3]); if (!split.has(e)) { split.add(e); for (const g of byEdge.get(e)) if (!red[g]) next.add(g); } }
    }
    todo = next;
  }
  // welded normals (the curved midpoint is the same for every copy of an edge)
  const wn = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const w = weld[i] * 3; wn[w] += N.getX(i); wn[w + 1] += N.getY(i); wn[w + 2] += N.getZ(i); }
  for (let i = 0; i < n; i++) if (weld[i] === i) { const l = Math.hypot(wn[3 * i], wn[3 * i + 1], wn[3 * i + 2]) || 1; wn[3 * i] /= l; wn[3 * i + 1] /= l; wn[3 * i + 2] /= l; }
  // new vertices: one per split edge per pair of copies (uv may differ across a seam; the position doesn't)
  const mids = new Map(), pairs = [];
  const mid = (a, b) => { const k = a < b ? a * n + b : b * n + a; let m = mids.get(k); if (m === undefined) { m = n + pairs.length / 2; mids.set(k, m); pairs.push(a < b ? a : b, a < b ? b : a); } return m; };
  const idx = [], org = [];
  const tri = (a, b, c, o) => { idx.push(a, b, c); org.push(o); };
  for (let f = 0; f < T; f++) {
    const v = [I[3 * f], I[3 * f + 1], I[3 * f + 2]], s = [0, 1, 2].map((k) => split.has(ek(v[k], v[(k + 1) % 3]))), c = s.filter(Boolean).length, o = origin[f];
    if (c === 0) tri(v[0], v[1], v[2], o);
    else if (c === 3) {
      const m0 = mid(v[0], v[1]), m1 = mid(v[1], v[2]), m2 = mid(v[2], v[0]);
      tri(v[0], m0, m2, o); tri(m0, v[1], m1, o); tri(m2, m1, v[2], o); tri(m0, m1, m2, o);
    } else if (c === 1) { // one split edge: halved through the opposite corner
      const k = s.indexOf(true), a = v[k], b = v[(k + 1) % 3], d = v[(k + 2) % 3], m = mid(a, b);
      tri(a, m, d, o); tri(m, b, d, o);
    } else { // two (beside a kept triangle): the corner they share cut off, the rest in two
      const u = s.indexOf(false), a = v[u], b = v[(u + 1) % 3], d = v[(u + 2) % 3], m1 = mid(b, d), m2 = mid(d, a);
      tri(m1, d, m2, o); tri(a, b, m1, o); tri(a, m1, m2, o);
    }
  }
  // the new vertices' attributes
  const M = pairs.length / 2, total = n + M, attrs = {};
  for (const [name, A] of Object.entries(geo.attributes)) {
    const sz = A.itemSize, Arr = (A.isInterleavedBufferAttribute ? A.data.array : A.array).constructor, arr = new Arr(total * sz);
    const B = new THREE.BufferAttribute(arr, sz, A.normalized); attrs[name] = B;
    if (A.isInterleavedBufferAttribute) { for (let i = 0; i < n; i++) for (let k = 0; k < sz; k++) arr[i * sz + k] = A.data.array[i * A.data.stride + A.offset + k]; } else arr.set(A.array.subarray(0, n * sz));
    if (name === 'skinIndex' || name === 'skinWeight') continue; // below, together
    for (let j = 0; j < M; j++) {
      const a = pairs[2 * j], b = pairs[2 * j + 1], t = n + j;
      for (let k = 0; k < sz; k++) B.setComponent(t, k, (comp(A, a, k) + comp(A, b, k)) / 2);
    }
  }
  // positions (baked and rest) on the curved surface: the PN triangle's edge midpoint, from the welded normals
  for (const name of ['position', 'frest']) {
    const A = geo.attributes[name], B = attrs[name]; if (!A) continue;
    for (let j = 0; j < M; j++) {
      const a = weld[pairs[2 * j]], b = weld[pairs[2 * j + 1]], t = n + j;
      const ex = A.getX(b) - A.getX(a), ey = A.getY(b) - A.getY(a), ez = A.getZ(b) - A.getZ(a), L = Math.hypot(ex, ey, ez);
      const wa = ex * wn[3 * a] + ey * wn[3 * a + 1] + ez * wn[3 * a + 2], wb = -(ex * wn[3 * b] + ey * wn[3 * b + 1] + ez * wn[3 * b + 2]);
      let ox = -(wa * wn[3 * a] + wb * wn[3 * b]) / 8, oy = -(wa * wn[3 * a + 1] + wb * wn[3 * b + 1]) / 8, oz = -(wa * wn[3 * a + 2] + wb * wn[3 * b + 2]) / 8;
      const ol = Math.hypot(ox, oy, oz), cap = S.curveCap * L; if (ol > cap) { ox *= cap / ol; oy *= cap / ol; oz *= cap / ol; }
      B.setXYZ(t, (A.getX(a) + A.getX(b)) / 2 + ox, (A.getY(a) + A.getY(b)) / 2 + oy, (A.getZ(a) + A.getZ(b)) / 2 + oz);
    }
  }
  if (attrs.normal) for (let j = n; j < total; j++) { const B = attrs.normal, l = Math.hypot(B.getX(j), B.getY(j), B.getZ(j)) || 1; B.setXYZ(j, B.getX(j) / l, B.getY(j) / l, B.getZ(j) / l); }
  // skin: both ends' bones merged, the strongest four kept, weights summing to one
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  if (SI && SW) {
    const BI = attrs.skinIndex, BW = attrs.skinWeight, acc = new Map();
    for (let j = 0; j < M; j++) {
      acc.clear();
      for (const v of [pairs[2 * j], pairs[2 * j + 1]]) for (let k = 0; k < 4; k++) { const w = comp(SW, v, k); if (w > 0) { const b = comp(SI, v, k); acc.set(b, (acc.get(b) || 0) + w / 2); } }
      const top = [...acc].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((s, p) => s + p[1], 0) || 1;
      for (let k = 0; k < 4; k++) { BI.setComponent(n + j, k, top[k] ? top[k][0] : 0); BW.setComponent(n + j, k, top[k] ? top[k][1] / sum : 0); }
      if (BW.normalized) { // quantised weights: make them sum to exactly one, the rounding on the largest
        const arr = BW.array, o = (n + j) * 4, max = arr.constructor === Uint8Array ? 255 : 65535; let s = 0; for (let k = 0; k < 4; k++) s += arr[o + k]; arr[o] += max - s;
      }
    }
  }
  return { attrs, index: idx, origin: Int32Array.from(org) };
}

/**
 * Split the face's triangles (FACE_SUBDIV.passes), in place. Keeps userData.subdiv = { coarse: the old index, origin:
 * each fine triangle's coarse one, tris: [before, after], verts: [before, after] } (the old vertices come first). Morph attributes are not carried: run it on a baked body.
 */
export function subdivideFace(geo, S = FACE_SUBDIV) {
  if (!S.on || !geo.index || !geo.attributes.position) return geo;
  const coarse = geo.index.array.slice(), T0 = coarse.length / 3, V0 = geo.attributes.position.count;
  let origin = new Int32Array(T0); for (let f = 0; f < T0; f++) origin[f] = f;
  for (const pass of S.passes) {
    const R = geo.attributes.frest || geo.attributes.position, I = geo.index.array;
    const at = (f, test) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const i = I[3 * f + k]; x += R.getX(i); y += R.getY(i); z += R.getZ(i); } return test(x / 3, y / 3, z / 3); };
    const kept = (f) => at(f, (x, y, z) => (S.keep || []).some((K) => inPass(K, x, y, z)));
    const r = refine(geo, (f) => !kept(f) && at(f, (x, y, z) => inPass(pass, x, y, z)), origin, S, kept); if (!r) continue;
    if (r.index.length / 3 > S.maxTris) break; // over budget: stop at the last pass that fit
    for (const [name, A] of Object.entries(r.attrs)) geo.setAttribute(name, A);
    geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(r.index), 1)); origin = r.origin;
  }
  geo.userData.subdiv = { coarse, origin, tris: [T0, geo.index.count / 3], verts: [V0, geo.attributes.position.count] };
  // the face shader's mark for a body whose folds are in the shape (the far levels have none: it reads 0 there)
  geo.setAttribute('ffine', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1));
  geo.boundingSphere = null; geo.boundingBox = null;
  return geo;
}

/** An index over some of the coarse body's triangles (as they were, any corner order) -> the same surface, fine. */
export function remapIndex(geo, index) {
  const sd = geo.userData.subdiv; if (!sd) return index;
  const src = index.array || index, C = sd.coarse, key = (a, b, c) => [a, b, c].sort((p, q) => p - q).join(',');
  const byKey = new Map(); for (let f = 0; f < C.length / 3; f++) byKey.set(key(C[3 * f], C[3 * f + 1], C[3 * f + 2]), f);
  const keep = new Uint8Array(C.length / 3); for (let f = 0; f < src.length / 3; f++) { const o = byKey.get(key(src[3 * f], src[3 * f + 1], src[3 * f + 2])); if (o !== undefined) keep[o] = 1; }
  const I = geo.index.array, out = [];
  for (let f = 0; f < sd.origin.length; f++) if (keep[sd.origin[f]]) out.push(I[3 * f], I[3 * f + 1], I[3 * f + 2]);
  return new THREE.BufferAttribute(Uint32Array.from(out), 1);
}
