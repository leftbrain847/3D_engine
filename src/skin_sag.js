// Loose skin: with age the face's soft tissue slides down and forward under gravity, and its fat moves. The deep pads
// (deep medial cheek, under the cheekbone, the temples, under the eye's rim) deflate into hollows; the superficial pads
// (malar, under-eye, jowl) hold their volume and slide down until they hang over the ligaments that stay put: the cheek
// rolls over the nose-to-mouth line, bags sit on the tear trough, jowls hang past the jaw beside the chin (a hollow in
// front of them). Upper lids hood, the mouth's corners turn down and the skin under the chin lets go.
// A displacement field over the head's rest shape (face_render.js rest space: `frest`, metres, +z forward, x mirrored),
// baked into the shaped body. Everything scales with the sag amount (age): a young face is not touched.
//
//   applySag(geo, sagAmount(face))   // geo: the body baked with its face (position, normal, frest)
import * as THREE from 'three';

export const SAG = {
  /** How loose the skin is by age: none until age[0], all of it by age[1] (years), shaped by `curve`. */
  age: [32, 80], curve: 1.3,
  /**
   * Moves: blobs { c: centre [x (mirrored), y, z], r: radii, d: move [x (outward), y, z] (m) at full sag }, falling
   * smoothly to nothing at the radii.
   */
  blobs: [
    { c: [0.041, 1.757, 0.148], r: [0.016, 0.0065, 0.014], d: [0, -0.0038, 0.0012] },     // the upper lid hoods (outer half most)
    { c: [0.043, 1.748, 0.148], r: [0.014, 0.0055, 0.011], d: [0, -0.0048, 0.0009] },    // the outer upper lid droops under the hood
    { c: [0.047, 1.767, 0.138], r: [0.016, 0.009, 0.016], d: [0, -0.0024, 0] },           // the brow's tail drops
    { c: [0.031, 1.733, 0.150], r: [0.0135, 0.0048, 0.011], d: [0, -0.0006, 0.0010] },    // bags under the eyes slide
    { c: [0.038, 1.696, 0.140], r: [0.030, 0.026, 0.030], d: [0.0004, -0.0045, 0.0010] },  // the cheek's mass drops
    { c: [0.044, 1.640, 0.118], r: [0.028, 0.026, 0.040], d: [0.0010, -0.0055, 0.0006] },  // the jowl's mass drops past the jaw
    { c: [0.026, 1.669, 0.155], r: [0.009, 0.007, 0.012], d: [0, -0.0013, -0.0003] },     // the mouth's corners turn down
    { c: [0.0, 1.612, 0.075], r: [0.05, 0.022, 0.05], d: [0, -0.0050, 0.0022] },          // under the chin, the skin lets go
    { c: [0.0, 1.585, 0.06], r: [0.035, 0.03, 0.03], d: [0, -0.003, 0.003] },             // the neck's front (the wattle)
  ],
  /**
   * Volume: fat compartments that swell (lift > 0) or deflate into hollows (lift < 0), along the skin's normal (m at full
   * sag), a gaussian of spread `s` [x, y, z] (m) round `c` (rest space, x mirrored), cut off past 3 spreads.
   */
  pads: [
    { c: [0.037, 1.700, 0.140], s: [0.010, 0.009, 0.020], lift: 0.0050 },   // malar fat: full and low on the cheek
    { c: [0.032, 1.7315, 0.146], s: [0.0085, 0.0028, 0.012], lift: 0.0020 }, // under-eye fat: the bags
    { c: [0.022, 1.7255, 0.148], s: [0.0055, 0.0024, 0.014], lift: -0.0014 }, // the tear trough: thin skin over a lost pad
    { c: [0.042, 1.634, 0.120], s: [0.011, 0.009, 0.025], lift: 0.0070 },   // jowl fat, past the jaw's edge (blurs it)
    { c: [0.026, 1.634, 0.140], s: [0.0045, 0.008, 0.020], lift: -0.0016 }, // the pre-jowl hollow beside the chin
    { c: [0.061, 1.772, 0.095], s: [0.009, 0.012, 0.030], lift: -0.0030 },  // temples hollow
    { c: [0.055, 1.690, 0.110], s: [0.009, 0.010, 0.030], lift: -0.0030 },  // under the cheekbone hollows
    { c: [0.042, 1.7565, 0.146], s: [0.011, 0.0032, 0.014], lift: 0.0026 }, // the hood's fullness over the lid's crease
  ],
  /**
   * Folds as a profile across a line a → b (front plane, x mirrored; + is away from the face's middle): a rolling bulge
   * of `bulge` (m) peaking `at` (m) out on the hanging side, falling slowly outward (`out` spread) and steeply toward
   * the line (`in` spread), and a shallow `recess` (m, spread `rs`) on the other side; along the skin's normal.
   * Ends fade over `ends` (share of the line's length). The crisp groove itself is the shader's (FACE_RENDER.folds).
   */
  folds: [
    { a: [0.017, 1.702], b: [0.035, 1.661], bulge: 0.0060, at: 0.0055, in: 0.0046, out: 0.009, recess: 0.0012, rs: 0.004, ends: 0.2 },  // nose to mouth
    { a: [0.027, 1.666], b: [0.031, 1.622], bulge: 0.0026, at: 0.0040, in: 0.0025, out: 0.008, recess: 0.0004, rs: 0.004, ends: 0.25 }, // marionette
  ],
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How loose a face's skin is (0..1): its age, or the skin_sag control (0..1) where set. */
export function sagAmount(face, S = SAG) {
  const v = face?.values?.skin_sag; if (v != null) return Math.min(1, Math.max(0, v));
  const a = Math.min(1, Math.max(0, ((face?.age ?? 30) - S.age[0]) / (S.age[1] - S.age[0]))); return Math.pow(a, S.curve);
}

/** Signed distance from a fold's line (+ away from the face's middle) and how far along it (0..1), front plane. */
export function foldCoord(X, y, F) {
  const dx = F.b[0] - F.a[0], dy = F.b[1] - F.a[1], L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
  let nx = -dy / L, ny = dx / L; if (nx < 0) { nx = -nx; ny = -ny; }
  const px = X - F.a[0], py = y - F.a[1];
  return [px * nx + py * ny, (px * dx + py * dy) / L2];
}

/** A fold's height across it (m, full sag) at signed distance d and t along it. */
export function foldProfile(d, t, F) {
  const e = sm(-F.ends, F.ends, t) * (1 - sm(1 - F.ends, 1 + F.ends, t)); if (!e) return 0;
  const s = d < F.at ? F.in : F.out, u = (d - F.at) / s;
  return e * (F.bulge * Math.exp(-0.5 * u * u) - F.recess * Math.exp(-0.5 * ((d + 0.5 * F.rs) / F.rs) ** 2));
}

/** The volume's lift along the normal (m, full sag) at rest point (x, y, z). */
export function liftAt(x, y, z, S = SAG) {
  const X = Math.abs(x); let h = 0;
  for (const p of S.pads) {
    const u = (X - p.c[0]) / p.s[0], v = (y - p.c[1]) / p.s[1], w = (z - p.c[2]) / p.s[2], q = u * u + v * v + w * w;
    if (q < 9) h += p.lift * Math.exp(-0.5 * q) * (1 - sm(4, 9, q));
  }
  if (z > 0.1) for (const F of S.folds) { const [d, t] = foldCoord(X, y, F); h += foldProfile(d, t, F) * sm(0.1, 0.12, z); }
  return h;
}

/** The sag's move (m) at rest point (x, y, z), full amount. */
export function sagAt(x, y, z, out = [0, 0, 0], S = SAG) {
  const s = Math.sign(x) || 1, X = Math.abs(x); out[0] = out[1] = out[2] = 0;
  for (const b of S.blobs) {
    const u = (X - b.c[0]) / b.r[0], v = (y - b.c[1]) / b.r[1], w = (z - b.c[2]) / b.r[2], d = Math.sqrt(u * u + v * v + w * w);
    if (d >= 1) continue; const k = 1 - sm(0, 1, d);
    out[0] += b.d[0] * k * s; out[1] += b.d[1] * k; out[2] += b.d[2] * k;
  }
  return out;
}

/** Bake the sag into a body geometry: moves and volume (positions), and normals by the change in the shape's own normals. */
export function applySag(geo, amount, S = SAG) {
  if (!(amount > 0)) return geo;
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, N = geo.attributes.normal, t = [0, 0, 0];
  const before = new THREE.BufferGeometry(); before.setAttribute('position', P.clone()); if (geo.index) before.setIndex(geo.index); before.computeVertexNormals();
  const BN = before.attributes.normal;
  let moved = false;
  for (let i = 0; i < P.count; i++) {
    const x = R.getX(i), y = R.getY(i), z = R.getZ(i); if (y < 1.54 || z < 0.0) continue;
    sagAt(x, y, z, t, S); const h = liftAt(x, y, z, S); if (!t[0] && !t[1] && !t[2] && !h) continue;
    const nx = (N || BN).getX(i), ny = (N || BN).getY(i), nz = (N || BN).getZ(i);
    P.setXYZ(i, P.getX(i) + (t[0] + h * nx) * amount, P.getY(i) + (t[1] + h * ny) * amount, P.getZ(i) + (t[2] + h * nz) * amount); moved = true;
  }
  if (!moved) { before.dispose(); return geo; }
  P.needsUpdate = true;
  const after = new THREE.BufferGeometry(); after.setAttribute('position', P); if (geo.index) after.setIndex(geo.index); after.computeVertexNormals();
  if (N) {
    const A = after.attributes.normal.array, B = before.attributes.normal.array, n = N.array;
    for (let i = 0; i < n.length; i += 3) { const dx = A[i] - B[i], dy = A[i + 1] - B[i + 1], dz = A[i + 2] - B[i + 2]; if (dx || dy || dz) { n[i] += dx; n[i + 1] += dy; n[i + 2] += dz; const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } }
    N.needsUpdate = true;
  }
  before.dispose(); after.deleteAttribute('position'); after.dispose();
  return geo;
}
