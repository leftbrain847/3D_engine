// How thin the skin's tissue is under each vertex of the head, for light passing through it (face_render.js: the skin's
// translucency, FACE_RENDER.translucency). Ears, the nose's wings and the lids are a few millimetres of tissue: light
// behind them comes through red. Each head vertex casts a ray inward (along its negative normal) on the baked body and
// takes the distance to the first surface facing the other way (the tissue's far side). Stored as attribute `fthin`:
// 1 - thickness / maxT (0 where the tissue is maxT or thicker, or no far side is found), so a mesh without it reads 0
// (no light through).
//
//   thinAttribute(geo)       // geo: the baked body (position, normal, index; frest picks the head) -> geo.attributes.fthin
import * as THREE from 'three';

export const SKIN_THICK = {
  /** Only vertices (and triangles) whose rest height (frest y, m) is above this: the head. */
  fromY: 1.58,
  /** Thickness (m) at and past which no light gets through (fthin 0); the rays go no further. */
  maxT: 0.016,
  /** The ray starts this far (m) inside, past its own triangles. */
  skip: 0.0002,
  /** The grid's cell (m) the triangles are binned into. */
  cell: 0.006,
  /** Smoothing passes over the mesh's neighbours (a single ray is noisy where it grazes a fold). */
  smooth: 2,
  /**
   * The measured thickness × `scale` where the mesh isn't the tissue: the ears are modelled about twice a real ear's
   * thickness; behind the lids sits the eyeball and behind the lips the teeth and gums (not in the body mesh: light
   * stops there). Boxes in rest space: [x (mirrored) min, max], [y min, max], [z min, z max (optional)] (m); the first
   * that holds a vertex wins. The ears' box ends in front of the ear (the baked ears lie at z 0.03-0.065), so the jaw and
   * the cheek by the ear aren't read as ear (a narrow jaw's cheek wall over the mouth glowed as a pink patch); that
   * cheek wall has the teeth, the buccal fat and the mouth behind it, like the cheeks beside the lips.
   */
  regions: [
    { box: [[0, 0.055], [1.612, 1.692], [0.05]], scale: 50 },       // the lips and the cheeks beside them: teeth, gums and the mouth behind
    { box: [[0.022, 0.055], [1.692, 1.706], [0.05]], scale: 50 },   // the cheek beside the nose's wing (over the gums)
    { box: [[0.012, 0.064], [1.746, 1.772], [0.09]], scale: 3.5 },  // the upper lids: the eyeball behind, the hood's fold (two layers and fat)
    { box: [[0.012, 0.058], [1.718, 1.746], [0.09]], scale: 50 },   // the lower lids and the bags under them: the eyeball and the orbital rim stop the light (4 glowed them pink)
    { box: [[0, 0.024], [1.686, 1.708], [0.11]], scale: 2.0 },      // the nostrils: their insides are in shadow, the wings only glow faintly
    { box: [[0.062, 0.12], [1.67, 1.82], [-0.06, 0.068]], scale: 0.5 }, // the ears
    { box: [[0.055, 0.1], [1.612, 1.72], [0.05]], scale: 50 },      // the cheek wall and jaw in front of the ear: the mouth behind
  ],
};

/** The region scale at rest point (x mirrored inside). */
export function regionScale(S, x, y, z) {
  const X = Math.abs(x); for (const { box: [[x0, x1], [y0, y1], [z0, z1 = Infinity]], scale } of S.regions || []) if (X >= x0 && X <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) return scale;
  return 1;
}

/** Thickness (m) under every vertex of geo above S.fromY, × its region's scale (Infinity elsewhere or past S.maxT). */
export function tissueThickness(geo, S = SKIN_THICK) {
  const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.frest || P, I = geo.index.array, n = P.count;
  const out = new Float32Array(n).fill(Infinity);
  const head = new Uint8Array(n); for (let i = 0; i < n; i++) head[i] = R.getY(i) > S.fromY ? 1 : 0;
  // the head's triangles in a grid, by bounding box (cells keyed by number: x, y, z each within ±500 cells)
  const A = P.array, C = S.cell, grid = new Map(), key = (a, b, c) => ((a + 512) * 1024 + (b + 512)) * 1024 + (c + 512);
  for (let t = 0; t < I.length; t += 3) {
    if (!(head[I[t]] || head[I[t + 1]] || head[I[t + 2]])) continue;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) { const j = 3 * I[t + k], x = A[j], y = A[j + 1], z = A[j + 2]; x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z); }
    for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(y0 / C); b <= Math.floor(y1 / C); b++) for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) {
      const k = key(a, b, c); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(t);
    }
  }
  const seen = new Int32Array(I.length / 3).fill(-1), step = C / 3, reach = S.maxT / Math.min(1, ...(S.regions || []).map((r) => r.scale)); // rays reach far enough for the thinnest region's scale
  for (let i = 0; i < n; i++) {
    if (!head[i]) continue;
    const ox = A[3 * i], oy = A[3 * i + 1], oz = A[3 * i + 2]; let dx = -N.getX(i), dy = -N.getY(i), dz = -N.getZ(i);
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    let best = Infinity, last = -1;
    // march the ray through the grid a third of a cell a step, testing each new cell's triangles (Moller-Trumbore)
    for (let s = 0; s <= reach + step && s < best; s += step) {
      const k = key(Math.floor((ox + dx * s) / C), Math.floor((oy + dy * s) / C), Math.floor((oz + dz * s) / C)); if (k === last) continue; last = k;
      const l = grid.get(k); if (!l) continue;
      for (const t of l) {
        const f = t / 3; if (seen[f] === i) continue; seen[f] = i;
        const ia = I[t], ib = I[t + 1], ic = I[t + 2]; if (ia === i || ib === i || ic === i) continue;
        const ax = A[3 * ia], ay = A[3 * ia + 1], az = A[3 * ia + 2];
        const e1x = A[3 * ib] - ax, e1y = A[3 * ib + 1] - ay, e1z = A[3 * ib + 2] - az, e2x = A[3 * ic] - ax, e2y = A[3 * ic + 1] - ay, e2z = A[3 * ic + 2] - az;
        // the far side faces along the ray (its outside is beyond it)
        if ((e1y * e2z - e1z * e2y) * dx + (e1z * e2x - e1x * e2z) * dy + (e1x * e2y - e1y * e2x) * dz <= 0) continue;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-14) continue;
        const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
        const h = (e2x * qx + e2y * qy + e2z * qz) / det; if (h > S.skip && h < best && h <= reach) best = h;
      }
    }
    out[i] = best * regionScale(S, R.getX(i), R.getY(i), R.getZ(i));
  }
  return out;
}

/** Set attribute `fthin` (1 - thickness / maxT, clamped 0..1; smoothed over neighbours) on geo; -> the attribute. */
export function thinAttribute(geo, S = SKIN_THICK) {
  if (!geo?.index || !geo.attributes.position || !geo.attributes.normal) return null;
  const P = geo.attributes.position, th = tissueThickness(geo, S), n = th.length;
  let w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = Number.isFinite(th[i]) ? Math.max(0, 1 - th[i] / S.maxT) : 0;
  // copies of a vertex (uv seams) by position, then neighbour smoothing over the welded mesh
  const id = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`; if (!map.has(k)) map.set(k, i); id[i] = map.get(k); }
  const I = geo.index.array;
  for (let pass = 0; pass < S.smooth; pass++) {
    const sum = new Float32Array(n), cnt = new Float32Array(n);
    for (let i = 0; i < n; i++) { sum[id[i]] += w[i]; cnt[id[i]] += 1; }
    const acc = Float32Array.from(sum), ac = Float32Array.from(cnt);
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = id[I[t + k]], b = id[I[t + (k + 1) % 3]]; if (a === b) continue;
      acc[a] += sum[b] / cnt[b] * 0.5; ac[a] += 0.5; acc[b] += sum[a] / cnt[a] * 0.5; ac[b] += 0.5;
    }
    const nw = new Float32Array(n); for (let i = 0; i < n; i++) nw[i] = acc[id[i]] / ac[id[i]]; w = nw;
  }
  const A = new THREE.BufferAttribute(w, 1); geo.setAttribute('fthin', A); return A;
}
