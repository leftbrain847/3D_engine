// The eyes in their sockets: where the lids open over each eyeball, measured on the shaped face, so the eyes can sit
// right in the opening and the eye shader can shade them by the lids (eye_render's socket block in face_render.js).
//
//   const fits = eyeFits(body, eyes)   // body and eyes baked with the face (and its sag), same space
//   aimEyes(eyes, fits)                // turn each eyeball so its iris sits where the lids leave it (rotates in place)
//   socketAttributes(eyes, fits)       // eyeC / eyeUp / eyeLo per vertex: the shader's view of the opening
//
// The opening is found by looking at each eyeball from the front: a grid of points over its front, each tested
// against the skin round the eye (a ray toward +z); the lids' edges are where the visible run of each column ends.
// Each lid's edge is then a parabola over x (rest space, metres, relative to the eyeball's centre).
import * as THREE from 'three';
import { muscleFrame, auDisplacement } from './face_muscles.js';

export const EYE_SOCKET = {
  /** The grid over the eyeball's front: columns across (share of its half width each side), steps down a column. */
  cols: 15, span: 0.95, steps: 48,
  /** Skin counted as round the eye: triangles with a vertex within `reach` (m) of the eyeball's centre. */
  reach: 0.03,
  /**
   * Where the iris sits in the opening: its centre `overLower` iris radii above the lower lid's edge (the lower lid
   * meets the iris's foot), but no higher than `maxAboveMid` (m) over the opening's middle. `iris`: the iris's
   * radius (m; a real one is ~5.9 mm). `maxTurn`: the most the eye turns (radians).
   */
  iris: 0.0058, overLower: 0.92, maxAboveMid: 0.0012, maxTurn: 0.3,
  /**
   * The lids' resting opening (openLids): a face whose opening at the iris is under `fissure` (m) has the levator's
   * tone (FACS AU5, face_muscles.js: the upper lid up, the lower a little down) baked in until it reaches it, up to
   * `most` of the full AU. Adults' palpebral fissure height is about 8-11 mm and the upper lid's margin sits about 4-5
   * mm over the pupil's light reflex (MRD1): ophthalmology textbook norms, recalled, not opened here (e.g. the AAO's
   * Basic and Clinical Science Course, oculofacial volume). The head's own opening is about 7.4 mm on men (the
   * eye_open slider moves it under 1 mm), so men read sleepy without this; 9 mm puts the iris's top ~2 mm under
   * the lid (MRD1 ~3.7 mm with overLower; 9.5 mm read wide-eyed in the lab). A guess within the norm, by eye.
   */
  open: { fissure: 0.009, most: 2.6 },
};

/**
 * Open the lids to their resting height (EYE_SOCKET.open): bake that much of AU5 into the shaped body (positions and
 * normals), measured with eyeFits on the eyes as placed. Before aimEyes. -> the AU5 weight baked (0: already open enough).
 */
export function openLids(body, eyes, S = EYE_SOCKET) {
  const O = S.open; if (!O) return 0;
  const height = (fits) => { const h = fits.filter((F) => F.up && F.lo).map((F) => F.up[0] - F.lo[0]); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : null; };
  const h0 = height(eyeFits(body, eyes, S)); if (h0 == null || h0 >= O.fissure) return 0;
  const P = body.attributes.position, N = body.attributes.normal, P0 = Float32Array.from(P.array);
  const d = auDisplacement(muscleFrame(body), 'AU5');
  const put = (k) => { for (let i = 0; i < P0.length; i++) P.array[i] = P0[i] + k * d[i]; P.needsUpdate = true; };
  put(1); const h1 = height(eyeFits(body, eyes, S)); // the AU's gain in opening, measured (the lids' edges are found by rays)
  const k = h1 != null && h1 > h0 ? Math.min(O.most, (O.fissure - h0) / (h1 - h0)) : 0;
  put(k); if (!k) return 0;
  if (N && body.index) { // normals: the moved shape's, less the old shape's
    const geoAt = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); g.setIndex(body.index); g.computeVertexNormals(); return g; };
    const before = geoAt(P0), after = geoAt(Float32Array.from(P.array)), A = after.attributes.normal.array, B = before.attributes.normal.array, a = N.array;
    for (let i = 0; i < a.length; i += 3) { const dx = A[i] - B[i], dy = A[i + 1] - B[i + 1], dz = A[i + 2] - B[i + 2]; if (dx || dy || dz) { a[i] += dx; a[i + 1] += dy; a[i + 2] += dz; const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; } }
    N.needsUpdate = true; before.dispose(); after.dispose();
  }
  return k;
}

const solveParabola = (pts) => { // least squares y = a + b x + c x^2 (falls back to a line, then a constant)
  const n = pts.length; if (!n) return null; if (n < 3) return [pts.reduce((s, p) => s + p[1], 0) / n, 0, 0];
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (const [x, y] of pts) { const x2 = x * x; s0++; s1 += x; s2 += x2; s3 += x2 * x; s4 += x2 * x2; t0 += y; t1 += x * y; t2 += x2 * y; }
  const M = new THREE.Matrix3().set(s0, s1, s2, s1, s2, s3, s2, s3, s4); if (Math.abs(M.determinant()) < 1e-30) return [t0 / n, 0, 0];
  const v = new THREE.Vector3(t0, t1, t2).applyMatrix3(M.invert()); return [v.x, v.y, v.z];
};

/** Each eyeball's centre and radii from its vertices (by side: x > 0 first). -> [{ side, c, r, idx }] */
export function eyeBalls(eyes) {
  const P = eyes.attributes.position, out = [];
  for (const side of [1, -1]) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], idx = [];
    for (let i = 0; i < P.count; i++) { if (Math.sign(P.getX(i)) !== side) continue; idx.push(i); for (let k = 0; k < 3; k++) { const v = P.array[i * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } }
    if (idx.length) out.push({ side, c: mn.map((v, k) => (v + mx[k]) / 2), r: mn.map((v, k) => (mx[k] - v) / 2), idx });
  }
  return out;
}

/**
 * The lids' opening over each eyeball, seen from the front. -> [{ side, c, r, up: [a, b, c], lo: [a, b, c], half,
 * idx }] (up/lo: the upper and lower lid edges' y over the centre, as parabolas in x; half: the opening's half widths toward +x and -x;
 * all m, relative to the eyeball's centre), or a ball with up/lo null where the lids hide it.
 */
export function eyeFits(body, eyes, S = EYE_SOCKET) {
  const B = body.attributes.position, I = body.index, balls = eyeBalls(eyes), out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(0, 0, 1), hit = new THREE.Vector3();
  const ray = new THREE.Ray(o, d);
  for (const E of balls) {
    const [cx, cy, cz] = E.c, [rx, ry, rz] = E.r, near = (i) => Math.hypot(B.getX(i) - cx, B.getY(i) - cy, B.getZ(i) - cz) < S.reach;
    const tris = [];
    const nt = I ? I.count / 3 : B.count / 3;
    for (let t = 0; t < nt; t++) { const i0 = I ? I.getX(t * 3) : t * 3, i1 = I ? I.getX(t * 3 + 1) : t * 3 + 1, i2 = I ? I.getX(t * 3 + 2) : t * 3 + 2; if (near(i0) || near(i1) || near(i2)) tris.push(i0, i1, i2); }
    // the rays all point +z: bin the triangles by their x-y box, so a ray tests only the ones under it
    const cell = S.reach / 16, grid = new Map(), keyOf = (gx, gy) => gx * 65536 + gy;
    for (let k = 0; k < tris.length; k += 3) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let m = 0; m < 3; m++) { const x = B.getX(tris[k + m]), y = B.getY(tris[k + m]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
        const key = keyOf(gx, gy); let l = grid.get(key); if (!l) grid.set(key, (l = [])); l.push(k);
      }
    }
    const covered = (x, y, z) => {
      o.set(x, y, z + 1e-5); const l = grid.get(keyOf(Math.floor(x / cell), Math.floor(y / cell))); if (!l) return false;
      for (const k of l) { a.fromBufferAttribute(B, tris[k]); b.fromBufferAttribute(B, tris[k + 1]); c.fromBufferAttribute(B, tris[k + 2]); if (ray.intersectTriangle(a, b, c, false, hit)) return true; }
      return false;
    };
    const ups = [], los = [], half = [0, 0];
    for (let j = 0; j < S.cols; j++) {
      const u = (j / (S.cols - 1) * 2 - 1) * S.span, dx = u * rx; let top = null, bot = null;
      for (let k = 0; k <= S.steps; k++) {
        const v = 1 - (k / S.steps) * 2, q = 1 - u * u - v * v; if (q <= 0) continue;
        const dy = v * ry; if (!covered(cx + dx, cy + dy, cz + rz * Math.sqrt(q))) { if (top == null) top = dy; bot = dy; }
      }
      if (top == null) continue;
      const st = (2 * ry) / S.steps; ups.push([dx, top + st / 2]); los.push([dx, bot - st / 2]); const hk = dx > 0 ? 0 : 1; half[hk] = Math.max(half[hk], Math.abs(dx) + (S.span * rx) / (S.cols - 1) / 2);
    }
    out.push({ side: E.side, c: E.c, r: E.r, idx: E.idx, half, up: solveParabola(ups), lo: solveParabola(los) });
  }
  return out;
}

/** How far (m) to raise the iris's centre over the eyeball's front for a fit (negative: lower it). */
export function irisLift(F, S = EYE_SOCKET) {
  if (!F.up || !F.lo) return 0;
  const mid = (F.up[0] + F.lo[0]) / 2, want = Math.min(F.lo[0] + S.overLower * S.iris, mid + S.maxAboveMid);
  return want;
}

/** Turn each eyeball about its centre (pitch) so its front points at where the iris should sit. Positions and normals. */
export function aimEyes(eyes, fits, S = EYE_SOCKET) {
  const P = eyes.attributes.position, N = eyes.attributes.normal, m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const F of fits) {
    const lift = irisLift(F, S); if (!lift) continue;
    const ang = Math.max(-S.maxTurn, Math.min(S.maxTurn, Math.asin(Math.max(-1, Math.min(1, lift / F.r[1])))));
    m.makeRotationX(-ang); F.turn = ang; // + x rotation turns +z toward -y, so -ang raises the front
    for (const i of F.idx) {
      v.set(P.getX(i) - F.c[0], P.getY(i) - F.c[1], P.getZ(i) - F.c[2]).applyMatrix4(m); P.setXYZ(i, v.x + F.c[0], v.y + F.c[1], v.z + F.c[2]);
      if (N) { v.fromBufferAttribute(N, i).transformDirection(m); N.setXYZ(i, v.x, v.y, v.z); }
    }
    // the lids' edges, seen from the front, stay where they are; only the ball turned
  }
  P.needsUpdate = true; if (N) N.needsUpdate = true;
  return eyes;
}

/** The socket as vertex attributes for the eye shader: eyeC (centre, w = 2: on), eyeUp (upper lid a, b, c, half width toward +x), eyeLo (lower lid a, b, c, half width toward -x). */
export function socketAttributes(eyes, fits) {
  const n = eyes.attributes.position.count, C = new Float32Array(n * 4), U = new Float32Array(n * 4), L = new Float32Array(n * 4);
  for (const F of fits) {
    if (!F.up || !F.lo) continue;
    for (const i of F.idx) { C.set([...F.c, 2], i * 4); U.set([...F.up, F.half[0]], i * 4); L.set([...F.lo, F.half[1]], i * 4); }
  }
  eyes.setAttribute('eyeC', new THREE.BufferAttribute(C, 4)); eyes.setAttribute('eyeUp', new THREE.BufferAttribute(U, 4)); eyes.setAttribute('eyeLo', new THREE.BufferAttribute(L, 4));
  return eyes;
}
