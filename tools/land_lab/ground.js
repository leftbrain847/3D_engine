// A made-up map for trying land, water and trees on: plateaus with cliffs, a lake, a pond, dunes and a castle hill with
// a ring moat. Pure data, so tests can use it too. sampleGround() -> { n, cell, size, h, sand, forest, level }.
export const SAMPLE = { size: 440, cell: 2, level: -1.2, moat: { x: 0, z: 0, r0: 32, r1: 42, level: 3.6 } };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const fbm = (x, y, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; };
const plate = (x, z, cx, cz, rx, rz, hh, soft = 0.28) => { const w = 0.35 * (fbm(x * 0.03 + cx, z * 0.03 + cz) - 0.47), d = Math.hypot((x - cx) / rx, (z - cz) / rz) + w; return hh * (1 - ss(1 - soft * 0.5, 1 + soft, d)); };
const duneAt = (x, z) => ss(0, 1, 1 - Math.hypot((x - 118) / 58, (z - 22) / 62));

export function sampleHeight(x, z, castle = true) {
  let h = Math.max(0, 2.4 * (fbm(x * 0.014 + 5, z * 0.014 + 2) - 0.35) + 0.35 * fbm(x * 0.09, z * 0.09, 2));
  const lake = 1 - ss(0.72, 1.22, Math.hypot((x + 92) / 52, (z - 8) / 38) + 0.35 * (fbm(x * 0.03, z * 0.03, 3) - 0.45)); h = h * (1 - lake) - 5 * lake;
  const pond = 1 - ss(0.7, 1.25, Math.hypot((x - 70) / 22, (z - 86) / 14) + 0.3 * (fbm(x * 0.05, z * 0.05, 3) - 0.45)); h = h * (1 - pond) - 3.2 * pond;
  for (const [cx, cz, rx, rz, hh, soft] of [[78, -86, 46, 30, 15], [92, -98, 24, 17, 23, 0.2], [-62, -112, 44, 24, 12], [-20, -172, 70, 22, 20]]) h = Math.max(h, plate(x, z, cx, cz, rx, rz, hh, soft) || h);
  const dn = duneAt(x, z); if (dn > 0) { const q = (x * 0.8 + z * 0.6) * 0.105 + 2.2 * fbm(x * 0.02, z * 0.02, 3), f = q - Math.floor(q); h += dn * 4.6 * (f < 0.72 ? ss(0, 0.72, f) : 1 - ss(0.72, 1, f)); }
  if (castle) {
    const d = Math.hypot(x, z), hill = 1 - ss(47, 84, d + 9 * (fbm(x * 0.03 + 9, z * 0.03, 3) - 0.45)); h = h * (1 - hill) + 6 * hill;
    h -= 5.2 * ss(31, 34, d) * (1 - ss(40, 43.5, d));
  }
  return h;
}
/** The grid: (n x n) heights, row by row from -z to +z, each row from -x to +x, centred on 0,0. sand and forest are 0..1. */
export function sampleGround({ size = SAMPLE.size, cell = SAMPLE.cell, castle = true } = {}) {
  const n = Math.round(size / cell) + 1, h = new Float32Array(n * n), sand = new Float32Array(n * n), forest = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * cell - size / 2, z = j * cell - size / 2, k = j * n + i; h[k] = sampleHeight(x, z, castle); sand[k] = ss(0.12, 0.5, duneAt(x, z));
    forest[k] = ss(0.5, 0.62, fbm(x * 0.022 + 31, z * 0.022 + 11, 3)) * (h[k] > 0.2 ? 1 : 0) * (1 - sand[k]) * (Math.hypot(x, z) > 60 ? 1 : 0);
  }
  return { n, cell, size, h, sand, forest, level: SAMPLE.level };
}
