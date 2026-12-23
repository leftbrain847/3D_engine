// Sculpting smooth creatures offline: soft-blended balls and limbs (a distance field) to a mesh, thinned to a triangle budget, with smooth
// normals, joint weights and shade read off the field itself, packed small. Run by tools/beast/build.mjs; games only read what it writes.
//
// A recipe: { name, joints, bodies: [{ tone, cell (m), budget: [near, middle, far] triangles, shapes: [shape, ...], skin }] }
// Also bits: [{ tone, on: body number, levels: [every how many, ...], list: [{ at, up, along, size: [half width, height, half length], drop, joint, lean, keel }] }]: spikes, or (keel, for a whole list) low ridges
// A shape: { f: (x, y, z) => m to its surface, k: how softly it melts into what came before, j: joint name, op: 'cut' (keeps only where f > 0) | undefined }
const { min, max, abs, sqrt, hypot, floor, ceil, sin, cos, PI } = Math;

// ------------------------------------------------ shapes: m to the surface, negative inside
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
/** An ellipsoid at c with half-sizes r, turned by rx, ry, rz (degrees; z, then x, then y). */
export const egg = (c, r, rx = 0, ry = 0, rz = 0) => {
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = turn(rx, ry, rz);
  return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const a = m0 * x + m3 * y + m6 * z, b = m1 * x + m4 * y + m7 * z, d = m2 * x + m5 * y + m8 * z, p = a / r[0], q = b / r[1], s = d / r[2], k0 = sqrt(p * p + q * q + s * s), k1 = sqrt((p / r[0]) ** 2 + (q / r[1]) ** 2 + (s / r[2]) ** 2); return k1 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1; };
};
/** A limb from a to b, thickness ra to rb. flat: squash across this axis ([x, y, z] and by how much). */
export const limb = (a, b, ra, rb = ra) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = max(0, min(1, (x * d[0] + y * d[1] + z * d[2]) / L)); return hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - (ra + (rb - ra) * t); }; };
/** A rounded box. */
export const slab = (c, h, r = 0.02, rx = 0, ry = 0, rz = 0) => { const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = turn(rx, ry, rz); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const a = abs(m0 * x + m3 * y + m6 * z) - h[0] + r, b = abs(m1 * x + m4 * y + m7 * z) - h[1] + r, d = abs(m2 * x + m5 * y + m8 * z) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; }; };
function turn(rx, ry, rz) { const q = PI / 180, a = cos(rx * q), b = sin(rx * q), c = cos(ry * q), d = sin(ry * q), e = cos(rz * q), f = sin(rz * q); return [c * e + d * b * f, -c * f + d * b * e, d * a, a * f, a * e, -b, -d * e + c * b * f, d * f + c * b * e, c * a]; }
/** Both sides: the same shape at x and -x, for joints named with _L and _R. */
export const both = (mk) => [1, -1].flatMap((s) => { const r = mk(s, s > 0 ? '_L' : '_R'); return Array.isArray(r) ? r : [r]; });

export function field(shapes) { return (x, y, z) => { let d = 9; for (let i = 0; i < shapes.length; i++) { const s = shapes[i], v = s.f(x, y, z); d = s.op === 'cut' ? -smin(-d, v, s.k ?? 0.05) : smin(d, v, s.k ?? 0.05); } return d; }; }
const gradient = (f, x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };

// ------------------------------------------------ field to mesh (surface nets, in blocks so empty space is skipped)
export function surface(f, lo, hi, s) {
  const N = [0, 1, 2].map((i) => ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = N, v = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => i + nx * (j + ny * k), B = 8, reach = s * B * 1.05;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = f(lo[0] + (i0 + B / 2) * s, lo[1] + (j0 + B / 2) * s, lo[2] + (k0 + B / 2) * s), skip = abs(c) > reach * 1.4;
    for (let k = k0; k < min(nz, k0 + B); k++) for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) v[id(i, j, k)] = skip ? c : f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], c = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, px = 0, py = 0, pz = 0, neg = 0; for (let q = 0; q < 8; q++) { c[q] = v[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) neg++; } if (!neg || neg === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const u = c[a], w = c[a | b]; if ((u < 0) !== (w < 0)) { const t = u / (u - w); n++; px += (a & 1) + (b === 1 ? t : 0); py += (a >> 1 & 1) + (b === 2 ? t : 0); pz += (a >> 2) + (b === 4 ? t : 0); } }
    cell[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + px / n) * s, lo[1] + (j + py / n) * s, lo[2] + (k + pz / n) * s);
  }
  const quad = (a, b, d, e, o) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (o) I.push(a, b, d, a, d, e); else I.push(a, d, b, a, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = v[id(i, j, k)] < 0; if (o !== (v[id(i + 1, j, k)] < 0)) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], o); if (o !== (v[id(i, j + 1, k)] < 0)) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], o); if (o !== (v[id(i, j, k + 1)] < 0)) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], o); }
  return { P: Float64Array.from(P), I: Int32Array.from(I) };
}

// ------------------------------------------------ thinning: collapse the edge that changes the shape least, over and over
export function thin({ P, I }, target, keep = () => 1) {
  P = Float64Array.from(P); const nv = P.length / 3, nt = I.length / 3, T = Int32Array.from(I), dead = new Uint8Array(nt), Q = new Float64Array(nv * 10), at = Array.from({ length: nv }, () => []), stamp = new Int32Array(nv);
  const normal = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let t = 0; t < nt; t++) { const [a, b, c] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], n = normal(a, b, c), l = hypot(...n) || 1e-12, x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]), w = l; for (const v of [a, b, c]) { at[v].push(t); const q = v * 10, k = w * keep(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d].forEach((e, i) => { Q[q + i] += e * k; }); } }
  const cost = (a, b) => { // the best place for the merged corner, and how far off the old faces it is
    const q = new Float64Array(10); for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i]; const err = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
    const det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]), mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2, L = hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    let best = [err(mx, my, mz), mx, my, mz];
    if (abs(det) > 1e-14) { const x = -(q[3] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[6] * q[7] - q[5] * q[8]) + q[2] * (q[6] * q[5] - q[4] * q[8])) / det, y = -(q[0] * (q[6] * q[7] - q[5] * q[8]) - q[3] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[8] - q[6] * q[2])) / det, z = -(q[0] * (q[4] * q[8] - q[6] * q[5]) - q[1] * (q[1] * q[8] - q[6] * q[2]) + q[3] * (q[1] * q[5] - q[4] * q[2])) / det; if (hypot(x - mx, y - my, z - mz) < L * 1.5) { const e = err(x, y, z); if (e < best[0]) best = [e, x, y, z]; } }
    best[0] = abs(best[0]) + L * L * L * L * 2e-4; return best; // a little for length, so flat places keep well-shaped faces
  };
  const H = []; const up = (i) => { const e = H[i]; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; }, down = (i) => { const e = H[i], n = H.length; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; };
  const add = (a, b) => { const c = cost(a, b); H.push([c[0], a, b, stamp[a], stamp[b], c[1], c[2], c[3]]); up(H.length - 1); };
  for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const a = T[t * 3 + e], b = T[t * 3 + (e + 1) % 3]; if (a < b) add(a, b); }
  let left = nt; const gone = new Uint8Array(nv);
  while (left > target && H.length) {
    const h = H[0], l = H.pop(); if (H.length) { H[0] = l; down(0); } const [, a, b, sa, sb, x, y, z] = h; if (gone[a] || gone[b] || stamp[a] !== sa || stamp[b] !== sb) continue;
    const live = (v) => (at[v] = at[v].filter((t) => !dead[t])), A = live(a), C = live(b), shared = A.filter((t) => T[t * 3] === b || T[t * 3 + 1] === b || T[t * 3 + 2] === b); if (shared.length !== 2) continue;
    const ring = new Set(); for (const t of A) for (let i = 0; i < 3; i++) ring.add(T[t * 3 + i]); let common = 0; const seen = new Set(); for (const t of C) for (let i = 0; i < 3; i++) { const v = T[t * 3 + i]; if (v !== a && v !== b && ring.has(v) && !seen.has(v)) { seen.add(v); common++; } } if (common !== 2) continue; // stays one skin
    let flips = false; for (const [L, me, other] of [[A, a, b], [C, b, a]]) for (const t of L) { if (shared.includes(t)) continue; const n0 = normal(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]), ox = P[me * 3], oy = P[me * 3 + 1], oz = P[me * 3 + 2]; P[me * 3] = x; P[me * 3 + 1] = y; P[me * 3 + 2] = z; const n1 = normal(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); P[me * 3] = ox; P[me * 3 + 1] = oy; P[me * 3 + 2] = oz; void other; if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.25 * hypot(...n0) * hypot(...n1)) { flips = true; break; } } if (flips) continue;
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; gone[b] = 1; for (const t of shared) { dead[t] = 1; left--; } for (const t of C) if (!dead[t]) { for (let i = 0; i < 3; i++) if (T[t * 3 + i] === b) T[t * 3 + i] = a; A.push(t); } at[a] = A.filter((t) => !dead[t]); stamp[a]++;
    const nb = new Set(); for (const t of at[a]) for (let i = 0; i < 3; i++) if (T[t * 3 + i] !== a) nb.add(T[t * 3 + i]); for (const v of nb) add(min(a, v), max(a, v));
  }
  const map = new Int32Array(nv).fill(-1), P2 = [], I2 = []; for (let t = 0; t < nt; t++) if (!dead[t]) for (let i = 0; i < 3; i++) { const v = T[t * 3 + i]; if (map[v] < 0) { map[v] = P2.length / 3; P2.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } I2.push(map[v]); } return { P: Float64Array.from(P2), I: Int32Array.from(I2) };
}

// ------------------------------------------------ shade: how much of the sky a point sees
const DIRS = Array.from({ length: 64 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 64, r = sqrt(1 - y * y), a = i * 2.399963; return [r * cos(a), y, r * sin(a)]; });
function openness(f, x, y, z, n) {
  let s = 0, w = 0; for (const [a, b, c] of DIRS) { const d = a * n[0] + b * n[1] + c * n[2]; if (d < 0.08) continue; const k = d * (0.55 + 0.45 * b); let t = 0.03, open = 1; for (let i = 0; i < 22 && t < 1.6; i++) { const h = f(x + a * t, y + b * t, z + c * t); if (h < 0.004) { open = t / 1.6 * 0.5; break; } t += max(h, 0.02); } w += k; s += k * open; } return s / w;
}

// ------------------------------------------------ the whole recipe
export function sculpt(recipe, tones, log = () => {}) {
  const id = Object.fromEntries(recipe.joints.map((j, i) => [j.name, i])), all = recipe.bodies.map((b) => field(b.shapes)), world = (x, y, z) => { let d = y; for (const f of all) d = min(d, f(x, y, z)); return d; }, levels = [[], [], []];
  recipe.bodies.forEach((b, n) => {
    const f = all[n], full = surface(f, b.lo, b.hi, b.cell); let M = full; log(`${recipe.name}/${b.tone}: ${full.I.length / 3} triangles`);
    b.budget.forEach((want, l) => {
      if (!want) return; M = thin(M, want, b.keep); const c = M.P.length / 3, S = { P: M.P, N: new Float64Array(c * 3), I: M.I, bone: new Uint8Array(c * 4), weight: new Uint8Array(c * 4), tone: new Uint8Array(c).fill(tones.indexOf(b.tone)), shade: new Uint8Array(c) };
      for (let v = 0; v < c; v++) {
        const x = M.P[v * 3], y = M.P[v * 3 + 1], z = M.P[v * 3 + 2], g = gradient(f, x, y, z, b.soft ?? b.cell * 0.8), d = f(x, y, z); if (l === 0) { M.P[v * 3] -= g[0] * d; M.P[v * 3 + 1] -= g[1] * d; M.P[v * 3 + 2] -= g[2] * d; }
        S.N.set(g, v * 3); S.shade[v] = Math.round(255 * min(1, 0.12 + 1.02 * openness(world, x + g[0] * 0.01, y + g[1] * 0.01, z + g[2] * 0.01, g)));
        const W = new Map(); if (b.joint) W.set(id[b.joint], 1); else { let lo = 9; const D = b.shapes.map((s) => (s.op === 'cut' || !s.j ? 9 : s.f(x, y, z))); for (const e of D) lo = min(lo, e); D.forEach((e, i) => { if (e > 8) return; const s = b.shapes[i], w = Math.exp(-(e - lo) / (s.melt ?? b.melt ?? 0.09)), j = id[s.j]; if (j === undefined) throw new Error(`no joint ${s.j}`); W.set(j, max(W.get(j) ?? 0, w)); }); }
        const top = [...W].sort((p, q) => q[1] - p[1]).slice(0, 4), t = top.reduce((p, q) => p + q[1], 0); let sum = 0; top.forEach(([j, w], i) => { const q = Math.round(w / t * 255); S.bone[v * 4 + i] = j; S.weight[v * 4 + i] = q; sum += q; }); S.weight[v * 4] += 255 - sum;
      }
      levels[l].push(S); log(`  level ${l}: ${M.I.length / 3} triangles, ${c} corners`);
    });
  });
  // small hard bits set on the skin (scales, teeth): a four-sided spike each, moving with whatever they sit on
  for (const g of recipe.bits ?? []) { const f = g.on === undefined ? null : recipe.bodies[g.on], F = f && all[g.on]; g.levels.forEach((on, l) => { if (!on) return; const list = g.list.filter((_, i) => i % on === 0), n = list.length * (g.keel ? 18 : 12), S = { P: new Float64Array(n * 3), N: new Float64Array(n * 3), I: [], bone: new Uint8Array(n * 4), weight: new Uint8Array(n * 4), tone: new Uint8Array(n).fill(tones.indexOf(g.tone)), shade: new Uint8Array(n).fill(g.shade ?? 235) }; let v = 0;
    for (const b of list) {
      let [x, y, z] = b.at; const up = b.up ?? [0, 1, 0], along = b.along ?? [0, 0, 1], side = [up[1] * along[2] - up[2] * along[1], up[2] * along[0] - up[0] * along[2], up[0] * along[1] - up[1] * along[0]], [w, h, d] = b.size, W = new Uint8Array(8);
      if (F && b.drop) for (let i = 0; ; i++) { const e = F(x, y, z); if (e < 0.002) break; if (i > 60 || y < -1) throw new Error(`${recipe.name}: a spike at ${b.at} misses the skin`); x -= up[0] * e * 0.8; y -= up[1] * e * 0.8; z -= up[2] * e * 0.8; }
      if (b.joint) { W[0] = id[b.joint]; W[4] = 255; } else { const M = new Map(), D = f.shapes.map((s) => (s.op === 'cut' || !s.j ? 9 : s.f(x, y, z))), lo = min(...D); D.forEach((e, i) => { const j = id[f.shapes[i].j], k = Math.exp(-(e - lo) / (f.shapes[i].melt ?? f.melt ?? 0.09)); if (j !== undefined && e < 8) M.set(j, max(M.get(j) ?? 0, k)); }); const top = [...M].sort((p, q) => q[1] - p[1]).slice(0, 4), t = top.reduce((p, q) => p + q[1], 0); let sum = 0; top.forEach(([j, k], i) => { W[i] = j; W[4 + i] = Math.round(k / t * 255); sum += W[4 + i]; }); W[4] += 255 - sum; }
      const at = (s, u, a) => [0, 1, 2].map((c) => [x, y, z][c] + side[c] * s * w + up[c] * u + along[c] * a * d), sink = -(b.sink ?? h * 0.35), C = [at(1, sink, 0), at(0, sink, 1), at(-1, sink, 0), at(0, sink, -1)], tip = at(0, h, b.lean ?? -0.35), top = b.keel ? at(0, h * 0.55, b.keel) : null, faces = top ? [[C[0], tip, C[3]], [C[3], tip, C[2]], [C[0], top, tip], [C[1], top, C[0]], [C[2], top, C[1]], [C[2], tip, top]] : [0, 1, 2, 3].map((q) => [C[q], tip, C[(q + 1) % 4]]);
      for (const T of faces) { const u = T[1].map((e, c) => e - T[0][c]), r = T[2].map((e, c) => e - T[0][c]); let n = [u[1] * r[2] - u[2] * r[1], u[2] * r[0] - u[0] * r[2], u[0] * r[1] - u[1] * r[0]]; const m = hypot(...n) || 1; n = n.map((e) => e / m); const mid = T[0].map((e, c) => (e + T[2][c]) / 2 - [x, y, z][c]), out = n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] > 0 ? 1 : -1; for (let c = 0; c < 3; c++) { S.P.set(T[c], v * 3); S.N.set(n.map((e, a) => e * out * 0.75 + up[a] * 0.25).map((e, _, A) => e / hypot(...A)), v * 3); S.bone.set(W.subarray(0, 4), v * 4); S.weight.set(W.subarray(4), v * 4); v++; } if (out > 0) S.I.push(v - 3, v - 2, v - 1); else S.I.push(v - 3, v - 1, v - 2); }
    } levels[l].push(S); }); }
  return levels.map(join);
}
function join(L) {
  const n = L.reduce((a, s) => a + s.P.length / 3, 0), o = { P: new Float64Array(n * 3), N: new Float64Array(n * 3), I: [], bone: new Uint8Array(n * 4), weight: new Uint8Array(n * 4), tone: new Uint8Array(n), shade: new Uint8Array(n) }; let v = 0;
  for (const s of L) { o.P.set(s.P, v * 3); o.N.set(s.N, v * 3); o.bone.set(s.bone, v * 4); o.weight.set(s.weight, v * 4); o.tone.set(s.tone, v); o.shade.set(s.shade, v); for (const i of s.I) o.I.push(i + v); v += s.P.length / 3; } return o;
}

/** One level as text: positions in 16 bits, normals in 8, joints, weights, tones, shade, triangles. src/beast_pack.js reads it. */
export function pack(S) {
  const n = S.P.length / 3, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = min(lo[i % 3], S.P[i]); hi[i % 3] = max(hi[i % 3], S.P[i]); }
  const m = S.I.length, buf = new Uint8Array(n * 6 + m * 2 + n * 3 + n * 4 + n * 4 + n * 2), u = new Uint16Array(buf.buffer, 0, n * 3), idx = new Uint16Array(buf.buffer, n * 6, m); let o = n * 6 + m * 2;
  for (let i = 0; i < n * 3; i++) u[i] = Math.round((S.P[i] - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535); idx.set(S.I); for (let i = 0; i < n * 3; i++) buf[o + i] = Math.round(S.N[i] * 127) & 255; o += n * 3; buf.set(S.bone, o); o += n * 4; buf.set(S.weight, o); o += n * 4; buf.set(S.tone, o); o += n; buf.set(S.shade, o);
  return { n, m, lo: lo.map((v) => +v.toFixed(5)), hi: hi.map((v) => +v.toFixed(5)), data: Buffer.from(buf).toString('base64') };
}
void floor;
