// Loose skin: with age the face's soft tissue slides down and forward under gravity. Upper lids hood, bags form under
// the eyes, the cheek's fat drops onto the nose-to-mouth line (a fold, not a dent), jowls hang past the jaw beside the
// chin, the mouth's corners turn down and the skin under the chin lets go. A displacement field over the head's rest
// shape (face_render.js rest space: `frest`, metres, +z forward, x mirrored), baked into the shaped body.
//
//   applySag(geo, sagAmount(face))   // geo: the body baked with its face (position, normal, frest)
import * as THREE from 'three';

export const SAG = {
  /** How loose the skin is by age: none until age[0], all of it by age[1] (years), shaped by `curve`. */
  age: [32, 80], curve: 1.3,
  /**
   * Blobs { c: centre [x (mirrored), y, z], r: radii, d: move [x (outward), y, z] (m) at full sag }. `side`: only on one
   * side of a line in the face's front plane (x, y), a → b, crisp over `w` (m): + is the side away from the face's
   * middle (`flip` for the other). That makes the folds: the cheek drops, the lip beside it doesn't.
   */
  blobs: [
    { c: [0.041, 1.757, 0.148], r: [0.016, 0.0065, 0.014], d: [0, -0.0038, 0.0012] },     // the upper lid hoods (outer half most)
    { c: [0.043, 1.748, 0.148], r: [0.014, 0.0055, 0.011], d: [0, -0.0048, 0.0009] },    // the outer upper lid droops under the hood
    { c: [0.047, 1.767, 0.138], r: [0.016, 0.009, 0.016], d: [0, -0.0024, 0] },           // the brow's tail drops
    { c: [0.031, 1.733, 0.150], r: [0.0135, 0.0048, 0.011], d: [0, -0.0006, 0.0024] },    // bags under the eyes
    { c: [0.030, 1.7255, 0.150], r: [0.015, 0.0035, 0.012], d: [0, 0, -0.0009] },         // the lid-cheek groove under them
    { c: [0.036, 1.697, 0.140], r: [0.024, 0.022, 0.026], d: [0.0004, -0.0060, 0.0030],  // the cheek's fat drops onto the fold
      side: { a: [0.017, 1.702], b: [0.033, 1.664], w: 0.0014 } },
    { c: [0.022, 1.684, 0.156], r: [0.010, 0.016, 0.014], d: [0, 0, -0.0018],            // the lip side of the fold stays back
      side: { a: [0.017, 1.702], b: [0.033, 1.664], w: 0.0014, flip: true } },
    { c: [0.044, 1.642, 0.118], r: [0.026, 0.024, 0.036], d: [0.0018, -0.0080, 0.0016],  // jowls, past the jaw beside the chin
      side: { a: [0.027, 1.666], b: [0.031, 1.620], w: 0.008 } },
    { c: [0.026, 1.669, 0.155], r: [0.009, 0.007, 0.012], d: [0, -0.0013, -0.0003] },     // the mouth's corners turn down
    { c: [0.0, 1.612, 0.075], r: [0.05, 0.022, 0.05], d: [0, -0.0055, 0.0022] },          // under the chin, the skin lets go
    { c: [0.0, 1.585, 0.06], r: [0.035, 0.03, 0.03], d: [0, -0.003, 0.003] },             // the neck's front (the wattle)
  ],
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How loose a face's skin is (0..1): its age, or the skin_sag control (0..1) where set. */
export function sagAmount(face, S = SAG) {
  const v = face?.values?.skin_sag; if (v != null) return Math.min(1, Math.max(0, v));
  const a = Math.min(1, Math.max(0, ((face?.age ?? 30) - S.age[0]) / (S.age[1] - S.age[0]))); return Math.pow(a, S.curve);
}

/** The sag's move (m) at rest point (x, y, z), full amount. */
export function sagAt(x, y, z, out = [0, 0, 0], S = SAG) {
  const s = Math.sign(x) || 1, X = Math.abs(x); out[0] = out[1] = out[2] = 0;
  for (const b of S.blobs) {
    const u = (X - b.c[0]) / b.r[0], v = (y - b.c[1]) / b.r[1], w = (z - b.c[2]) / b.r[2], d = Math.sqrt(u * u + v * v + w * w);
    if (d >= 1) continue; let k = 1 - sm(0, 1, d);
    if (b.side) {
      const { a, b: e } = b.side, dx = e[0] - a[0], dy = e[1] - a[1], L = Math.hypot(dx, dy);
      let sd = ((X - a[0]) * -dy + (y - a[1]) * dx) / L; // + toward larger x for a line running down
      if (dy > 0) sd = -sd; if (b.side.flip) sd = -sd;
      k *= sm(-b.side.w, b.side.w, sd);
    }
    out[0] += b.d[0] * k * s; out[1] += b.d[1] * k; out[2] += b.d[2] * k;
  }
  return out;
}

/** Bake the sag into a body geometry (positions, and normals by the change in the shape's own normals). */
export function applySag(geo, amount, S = SAG) {
  if (!(amount > 0)) return geo;
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, N = geo.attributes.normal, t = [0, 0, 0];
  const before = new THREE.BufferGeometry(); before.setAttribute('position', P.clone()); if (geo.index) before.setIndex(geo.index); before.computeVertexNormals();
  let moved = false;
  for (let i = 0; i < P.count; i++) {
    const y = R.getY(i); if (y < 1.54 || R.getZ(i) < 0.0) continue;
    sagAt(R.getX(i), y, R.getZ(i), t, S); if (!t[0] && !t[1] && !t[2]) continue;
    P.setXYZ(i, P.getX(i) + t[0] * amount, P.getY(i) + t[1] * amount, P.getZ(i) + t[2] * amount); moved = true;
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
