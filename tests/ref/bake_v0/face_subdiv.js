// Frozen copy of src/face_subdiv.js from before the bake speed-up (v0.46.0, 05dc42a). Reference for tests/face_bake_fast.test.mjs and tools/bench_bake.mjs; do not edit. Per-step timers (o.timings) added, as in src.
// A denser face for the near level: the head mesh's ~4 mm edges can't hold a fold of loose skin (a cheek hanging over
// the nose-to-mouth line is a couple of millimetres across), so before the sag (skin_sag.js) is baked, the face's
// triangles are split, once over the face and again in bands along the folds. Each pass splits a triangle's edges at
// their midpoints (on the curved surface the vertex normals describe: the PN-triangle edge midpoint), four triangles
// for one; neighbours with one split edge are halved so the mesh stays watertight, and those with two are split fully
// (repeated until none is left; beside a kept triangle, cut in three), so no crack and no T-junction. Every attribute the body has is carried: skin weights
// (merged, the strongest four kept), uv, rest position `frest`, the region masks. New vertices go after the old ones,
// so indices into the body (gear pins, lashes, hair roots) still name the same vertices. The same passes then split where
// the coarse mesh shows as polygons in a close-up's outline (the ears, a bald skull, the shoulders' tops: FACE_SUBDIV.outline).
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
  /**
   * Outline regions, split after the face's passes: where the coarse mesh's polygons show in a close-up's outline. The
   * skull's triangles are 2-3 cm (a bald head's outline turned 15-27 degrees at a corner), the shoulders' 3-4 cm, the
   * ear's ~5 mm round a rim that rolls through a few millimetres. `passes` times, every region at once (each pass halves
   * the edges; the PN midpoints sit on the curved surface, so the outline rounds instead of only gaining corners).
   * Regions as `passes`' (`box`, with an optional z max: [z min, z max]; `boxes`: any of several). Close-up only, like
   * the face's passes (bakeFace's detail): the game's far bodies keep their triangles.
   */
  outline: {
    passes: 2,
    regions: {
      ear: { box: [[0.06, 0.125], [1.635, 1.825], [-0.065, 0.07]] }, // down past the lobe (the skin under it was a fan of coarse triangles)
      // the cranium: above the face (any z) and the back and sides of the head, behind the ears' front, to the nape
      skull: { boxes: [{ box: [[0, 0.13], [1.785, 1.95], [-0.2]] }, { box: [[0, 0.13], [1.655, 1.785], [-0.2, 0.03]] }] },
      // the shoulders' tops: the trapezius from the neck's base out over the deltoid and down its outer side
      shoulder: { boxes: [{ box: [[0.04, 0.15], [1.5, 1.62], [-0.12, 0.08]] }, { box: [[0.13, 0.27], [1.38, 1.6], [-0.12, 0.1]] }] },
    },
  },
  /**
   * Splitting rounds an outline between the coarse vertices, but not a kink AT one (where the shape turns at a single
   * vertex, as the shoulder's top does on an older body: the curved midpoints keep it, rounded over half an edge). So
   * before the passes, the coarse vertices in an outline region are relaxed: Taubin's lambda|mu smoothing (G. Taubin,
   * "A signal processing approach to fair surface design", SIGGRAPH 1995), which evens the turn out over the neighbours
   * without shrinking the surface; the region's border stays put and the normals are recomputed from the new shape.
   * `iterations` per outline region, `lambda`, `mu`; `maxMove` (m): no vertex moves further (the gear is fitted to the
   * unrelaxed body; the ear's folds are its shape, so it is only split).
   */
  relax: {
    iterations: { shoulder: 6, skull: 3, ear: 0 }, lambda: 0.5, mu: -0.53, maxMove: 0.002,
    // where a region relaxes over less than it splits: the skull from above the neck's blend (FACE_RENDER.headMacro.to,
    // 1.63), so the head's shape still follows the head's own (capped) macros and not the body's build below
    regions: { skull: { boxes: [{ box: [[0, 0.13], [1.785, 1.95], [-0.2]] }, { box: [[0, 0.13], [1.66, 1.785], [-0.2, 0.03]] }] } },
  },
  /** The curved midpoint's push off the flat edge is capped at this share of the edge's length. */
  curveCap: 0.2,
  /** A budget: the near body may not grow past this many triangles (the passes stop early if it would; the face and the
   * outline regions come to about 138k from the body's 43k). */
  maxTris: 200000,
};

const GET = ['getX', 'getY', 'getZ', 'getW'], comp = (A, i, k) => A[GET[k]](i); // interleaved attributes have no getComponent
const near = (x, y, B) => {
  const dx = B.b[0] - B.a[0], dy = B.b[1] - B.a[1], t = Math.min(1, Math.max(0, ((x - B.a[0]) * dx + (y - B.a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - B.a[0] - t * dx, y - B.a[1] - t * dy) < B.w;
};

/** Does a rest point (x, y, z) fall in a pass's region? */
export function inPass(pass, x, y, z) {
  if (pass.boxes) return pass.boxes.some((b) => inPass(b, x, y, z));
  const X = Math.abs(x), [bx, by, bz] = pass.box;
  if (X < bx[0] || X > bx[1] || y < by[0] || y > by[1] || z < bz[0] || z > (bz[1] ?? Infinity)) return false;
  return !pass.bands || pass.bands.some((B) => near(X, y, B));
}

// welded vertices: the same rest position (UV seams split a vertex into copies); each names its group's first copy.
// Sorted on the rounded coordinates, not keyed by strings (a string per vertex per pass was most of the bake's GC).
function weldOf(R) {
  const n = R.count, weld = new Int32Array(n), q = new Int32Array(3 * n), ord = new Uint32Array(n);
  for (let i = 0; i < n; i++) { q[3 * i] = Math.round(R.getX(i) * 1e6); q[3 * i + 1] = Math.round(R.getY(i) * 1e6); q[3 * i + 2] = Math.round(R.getZ(i) * 1e6); ord[i] = i; }
  ord.sort((a, b) => q[3 * a] - q[3 * b] || q[3 * a + 1] - q[3 * b + 1] || q[3 * a + 2] - q[3 * b + 2] || a - b);
  for (let k = 0; k < n;) {
    let e = k + 1; const a = ord[k];
    while (e < n && q[3 * ord[e]] === q[3 * a] && q[3 * ord[e] + 1] === q[3 * a + 1] && q[3 * ord[e] + 2] === q[3 * a + 2]) e++;
    for (let j = k; j < e; j++) weld[ord[j]] = a; k = e;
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
 * Taubin-relax the vertices (by welded position) whose rest point is in `region`, `n` times, the region's border and
 * everything outside fixed; normals of the moved vertices (and their neighbours) recomputed. -> the most a vertex moved (m).
 */
export function relaxRegion(geo, region, n, R = FACE_SUBDIV.relax) {
  const P = geo.attributes.position, F = geo.attributes.frest || P, N = geo.attributes.normal, I = geo.index.array, nv = P.count;
  if (!(n > 0)) return 0;
  const weld = weldOf(P), inR = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) if (inPass(region, F.getX(i), F.getY(i), F.getZ(i))) inR[weld[i]] = 1;
  // welded neighbours; a welded vertex any of whose copies sits outside, or with a neighbour outside, is the border
  const nb = new Map(), free = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) if (weld[i] === i && inR[i]) free[i] = 1;
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = weld[I[t + k]], b = weld[I[t + (k + 1) % 3]]; if (a === b) continue;
    if (inR[a] || inR[b]) { if (!inR[a]) free[b] = 0; if (!inR[b]) free[a] = 0; }
    for (const [u, v] of [[a, b], [b, a]]) if (inR[u]) { let l = nb.get(u); if (!l) nb.set(u, l = new Set()); l.add(v); }
  }
  const ids = [...nb.keys()].filter((i) => free[i]); if (!ids.length) return 0;
  const X = new Float64Array(nv * 3); for (const i of nb.keys()) for (const j of [i, ...nb.get(i)]) { X[3 * j] = P.getX(j); X[3 * j + 1] = P.getY(j); X[3 * j + 2] = P.getZ(j); }
  const X0 = Float64Array.from(X), D = new Float64Array(ids.length * 3);
  for (let it = 0; it < 2 * n; it++) {
    const f = it % 2 ? R.mu : R.lambda;
    ids.forEach((i, q) => { const l = nb.get(i); let x = 0, y = 0, z = 0; for (const j of l) { x += X[3 * j]; y += X[3 * j + 1]; z += X[3 * j + 2]; } D[3 * q] = x / l.size - X[3 * i]; D[3 * q + 1] = y / l.size - X[3 * i + 1]; D[3 * q + 2] = z / l.size - X[3 * i + 2]; });
    ids.forEach((i, q) => { for (let k = 0; k < 3; k++) X[3 * i + k] += f * D[3 * q + k]; });
  }
  let most = 0;
  for (const i of ids) {
    let dx = X[3 * i] - X0[3 * i], dy = X[3 * i + 1] - X0[3 * i + 1], dz = X[3 * i + 2] - X0[3 * i + 2]; const d = Math.hypot(dx, dy, dz);
    if (d > R.maxMove) { dx *= R.maxMove / d; dy *= R.maxMove / d; dz *= R.maxMove / d; }
    X[3 * i] = X0[3 * i] + dx; X[3 * i + 1] = X0[3 * i + 1] + dy; X[3 * i + 2] = X0[3 * i + 2] + dz; most = Math.max(most, Math.min(d, R.maxMove));
  }
  for (let i = 0; i < nv; i++) { const w = weld[i]; if (free[w]) P.setXYZ(i, X[3 * w], X[3 * w + 1], X[3 * w + 2]); }
  // normals: area-weighted over the welded triangles, for the moved vertices and their neighbours
  if (N) {
    const touch = new Uint8Array(nv); for (const i of ids) { touch[i] = 1; for (const j of nb.get(i)) touch[j] = 1; }
    const acc = new Float64Array(nv * 3);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2]; if (!(touch[weld[a]] || touch[weld[b]] || touch[weld[c]])) continue;
      const ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const v of [a, b, c]) { const w = weld[v]; acc[3 * w] += nx; acc[3 * w + 1] += ny; acc[3 * w + 2] += nz; }
    }
    for (let i = 0; i < nv; i++) { const w = weld[i]; if (!touch[w]) continue; const l = Math.hypot(acc[3 * w], acc[3 * w + 1], acc[3 * w + 2]); if (l > 0) N.setXYZ(i, acc[3 * w] / l, acc[3 * w + 1] / l, acc[3 * w + 2] / l); }
    N.needsUpdate = true;
  }
  P.needsUpdate = true; return most;
}

/**
 * Split the face's triangles (FACE_SUBDIV.passes), in place. Keeps userData.subdiv = { coarse: the old index, origin:
 * each fine triangle's coarse one, tris: [before, after], verts: [before, after] } (the old vertices come first). Morph attributes are not carried: run it on a baked body.
 */
export function subdivideFace(geo, S = FACE_SUBDIV, timings = null) {
  const t0 = performance.now();
  if (!S.on || !geo.index || !geo.attributes.position) return geo;
  const coarse = geo.index.array.slice(), T0 = coarse.length / 3, V0 = geo.attributes.position.count;
  let origin = new Int32Array(T0); for (let f = 0; f < T0; f++) origin[f] = f;
  // the outline regions' coarse kinks evened out first (FACE_SUBDIV.relax)
  const relaxed = {};
  const regions = S.outline?.regions || {};
  for (const [name, n] of Object.entries(S.relax?.iterations || {})) if (regions[name] && n > 0) relaxed[name] = relaxRegion(geo, S.relax.regions?.[name] || regions[name], n, S.relax);
  const outline = { boxes: Object.values(regions) };
  if (timings) timings.relax = performance.now() - t0;
  const all = [...S.passes, ...Array(S.outline?.passes || 0).fill(outline)];
  for (let p = 0; p < all.length; p++) {
    const pass = all[p], tp = performance.now(), R = geo.attributes.frest || geo.attributes.position, I = geo.index.array;
    const at = (f, test) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const i = I[3 * f + k]; x += R.getX(i); y += R.getY(i); z += R.getZ(i); } return test(x / 3, y / 3, z / 3); };
    const kept = (f) => at(f, (x, y, z) => (S.keep || []).some((K) => inPass(K, x, y, z)));
    const r = refine(geo, (f) => !kept(f) && at(f, (x, y, z) => inPass(pass, x, y, z)), origin, S, kept); if (!r) continue;
    if (r.index.length / 3 > S.maxTris) break; // over budget: stop at the last pass that fit
    for (const [name, A] of Object.entries(r.attrs)) geo.setAttribute(name, A);
    geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(r.index), 1)); origin = r.origin;
    if (timings) timings[p < S.passes.length ? 'split' : 'outline'] = (timings[p < S.passes.length ? 'split' : 'outline'] || 0) + performance.now() - tp;
  }
  geo.userData.subdiv = { coarse, origin, tris: [T0, geo.index.count / 3], verts: [V0, geo.attributes.position.count], relaxed };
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
