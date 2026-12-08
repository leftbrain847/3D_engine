// Skin blotchiness measured the way the MCD-rPPG analysis measured it (data/face_colour_regions.json: blotch), so the
// face shader's redness mottle can be set to it and checked: a frontal map of the face at 1 mm per pixel, a 2D
// polynomial of order 2 fitted and taken off (shading), difference-of-Gaussian bands (band 'A-B' mm = G(sigma A/2 mm)
// - G(sigma B/2 mm)), then the robust SD (1.4826 x MAD) inside each cheek's rectangle (the analysis's cheek_l and
// cheek_r, in inter-pupil units of 63 mm, about 28 x 26 mm). The map here samples the head's rest space on the
// frontal plane at the cheek's depth (the head's curvature is left out: a guess that matters little on the cheek).
//   node tools/skin_site_shade.mjs > body.json; python3 -I tools/skin_site_shade.py <skin texture> body.json shade.json
//   node tools/skin_blotch.mjs shade.json     prints FACE_RENDER.blotch.var (the noise's band variances per unit
//   weight²) and .texture (the detail texture's shade, band SDs)
import { FACE_RENDER } from '../src/face_config.js';
import { fNe } from '../src/face_shared.js';

/** The map: 180 x 240 mm (the analysis's canvas), its top-left corner in rest space (m), 1 mm a pixel, the eyes 88 mm down. */
export const MAP = { W: 180, H: 240, mm: 0.001, eyeRow: 88 };
/** The analysis's cheek rectangles in inter-pupil units (x from the eyes' middle, y down from the eye line), IPD 63 mm. */
export const CHEEKS = [[-0.84, -0.4, 0.4, 0.82], [0.4, 0.84, 0.4, 0.82]], IPD_MM = 63;
export const BANDS = [[3, 6], [6, 12], [12, 24]];

/** A rest-space point (m) for map pixel (x, y): the eyes' middle at (90, eyeRow), z the cheek's depth. */
export const mapPoint = (x, y, A = FACE_RENDER.at, z = FACE_RENDER.blotch.z) => [(x - MAP.W / 2) * MAP.mm, A.eye[1] - (y - MAP.eyeRow) * MAP.mm, z];

function gauss(img, W, H, s) {
  const r = Math.ceil(3 * s), k = []; let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const t = new Float64Array(W * H), o = new Float64Array(W * H), cl = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let i = -r; i <= r; i++) a += k[i + r] * img[y * W + cl(x + i, W)]; t[y * W + x] = a; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let i = -r; i <= r; i++) a += k[i + r] * t[cl(y + i, H) * W + x]; o[y * W + x] = a; }
  return o;
}
function detrend(f, W, H) {
  const B = (x, y) => { const u = x / W - 0.5, v = y / H - 0.5; return [1, u, v, u * u, u * v, v * v]; };
  const A = Array.from({ length: 6 }, () => new Float64Array(7));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = B(x, y), z = f[y * W + x]; for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) A[i][j] += b[i] * b[j]; A[i][6] += b[i] * z; } }
  for (let i = 0; i < 6; i++) {
    let p = i; for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    for (let k = 0; k < 6; k++) if (k !== i) { const m = A[k][i] / A[i][i]; for (let j = i; j < 7; j++) A[k][j] -= m * A[i][j]; }
  }
  const c = A.map((row, i) => row[6] / row[i]), o = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = B(x, y); o[y * W + x] = f[y * W + x] - b.reduce((s, v, i) => s + v * c[i], 0); }
  return o;
}
const robustSD = (a) => { const s = Float64Array.from(a).sort(), m = s[s.length >> 1], d = Float64Array.from(a, (x) => Math.abs(x - m)).sort(); return 1.4826 * d[d.length >> 1]; };

/** Band SDs of a map (Float64Array W x H, row-major, y down) in each cheek window: { 'A-B': [left, right] }. */
export function measureBands(map, W = MAP.W, H = MAP.H) {
  const f = detrend(map, W, H), out = {};
  for (const [a, b] of BANDS) {
    const g1 = gauss(f, W, H, a / 2), g2 = gauss(f, W, H, b / 2);
    out[`${a}-${b}`] = CHEEKS.map(([x0, x1, y0, y1]) => {
      const d = [];
      for (let y = Math.round(MAP.eyeRow + y0 * IPD_MM); y < Math.round(MAP.eyeRow + y1 * IPD_MM); y++)
        for (let x = Math.round(W / 2 + x0 * IPD_MM); x < Math.round(W / 2 + x1 * IPD_MM); x++) d.push(g1[y * W + x] - g2[y * W + x]);
      return robustSD(d);
    });
  }
  return out;
}
/** A map of fn(rest point) over the face. */
export function sampleMap(fn) {
  const m = new Float64Array(MAP.W * MAP.H);
  for (let y = 0; y < MAP.H; y++) for (let x = 0; x < MAP.W; x++) m[y * MAP.W + x] = fn(mapPoint(x, y));
  return m;
}

/** The band variances (3-6, 6-12, 12-24 mm) per unit weight² of value noise at F cells per metre: both cheeks, `reps` noise offsets. */
export function noiseVariances(F, reps = 24, noise = fNe) {
  const acc = BANDS.map(() => 0);
  for (let r = 0; r < reps; r++) {
    const o = [r * 17.31, r * 5.77, r * 11.13], m = measureBands(sampleMap((q) => noise(q[0] * F + o[0], q[1] * F + o[1], q[2] * F + o[2]) - 0.5));
    BANDS.forEach(([a, b], i) => { acc[i] += (m[`${a}-${b}`][0] ** 2 + m[`${a}-${b}`][1] ** 2) / (2 * reps); });
  }
  return acc.map((x) => +x.toExponential(3));
}

// node tools/skin_blotch.mjs [shade_map.json]: FACE_RENDER.blotch.var, and with tools/skin_site_shade.py's shade map, .texture
if (import.meta.url === `file://${process.argv[1]}`) {
  const B = FACE_RENDER.blotch, out = { var: noiseVariances(B.cell) };
  if (process.argv[2]) {
    const { readFileSync } = await import('node:fs'), m = measureBands(Float64Array.from(JSON.parse(readFileSync(process.argv[2], 'utf8')).k));
    out.texture = BANDS.map(([a, b]) => +Math.sqrt((m[`${a}-${b}`][0] ** 2 + m[`${a}-${b}`][1] ** 2) / 2).toFixed(4));
  }
  console.log(JSON.stringify(out));
}
