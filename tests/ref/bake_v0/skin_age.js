// Frozen copy of src/skin_age.js from before the bake speed-up (v0.46.0, 05dc42a). Reference for tests/face_bake_fast.test.mjs and tools/bench_bake.mjs; do not edit.
// The aging face on its anatomy: the bone under the face shrinks, the fat compartments deflate or swell, and the soft
// tissue, held to the bone by its retaining ligaments, slides down under gravity as it loosens; where it slides into a
// held line it piles up (soft tissue keeps its volume), so the folds (nose-to-mouth, jowl, tear trough, hood) form
// there by themselves instead of being placed.
//
// The model, on the near body's face (rest space `frest`, metres, +z forward, x mirrored; face_render.js):
// 1. Bone: a smooth move field (bone.moves): the orbit's rim, the maxilla by the nose, the jaw recede. The skin over it
//    goes with it.
// 2. Fat: compartments (fat) of a thickness (m) that change with age by a share of it: deep ones deflate (the skin over
//    them sinks along its normal); superficial ones are part of the sliding layer: they load it and, when it slides,
//    their volume goes with it.
// 3. Ligaments: lines and patches (ligaments) where the layer is held to the bone more firmly (by their firmness).
// 4. Gravity (-y, head upright) on the soft tissue (density × thickness), resisted by the layer's own coupling (an
//    effective membrane stiffness, N/m) and its hold on the bone (adhesion, Pa/m), both lower with age. This is a linear
//    Laplacian shell (FEM: the cotangent stiffness and a lumped mass on the baked surface), one sparse SPD system solved
//    by preconditioned conjugate gradients, once at the age and once young; the face's move is the difference (so a
//    young face is untouched). The move splits into a slide along the surface and, where the surface faces down (under
//    the jaw and chin), a hang away from the bone.
// 5. Pile: the layer is incompressible, so its thickness changes by -div(t u) (t: its thickness, u: the slide): it
//    thickens where the slide is stopped (above a ligament: the fold's roll) and thins where it is pulled away (below).
//
//   applyAging(geo, amount)     // geo: the body baked with its face (position, normal, frest, index); amount 0..1 (sagAmount)
//
// Numbers: the anatomy research spec (scratch anatomy/spec.md, A1, 2026-12-08: "A1 §n" below) where it has them; its
// positions on this head are first guesses calibrated by eye. Where the literature has no number (ligament laxity, the
// layer's stiffnesses) the value is tuned and marked TUNED.
import * as THREE from 'three';
import { applySag, sagAmount, SAG } from '../../../src/skin_sag.js';
// the anatomy (its numbers and its fields: bone, fat, hold) is the live model's, so a change to the model moves both
// bakes alike: this copy keeps only the pre-speed-up solve, smoothing and normals (the bake's reference)
import { ANATOMY, boneAt, fatAt, holdAt } from '../../../src/skin_age.js';
export { ANATOMY, boneAt, fatAt, holdAt };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerpC = (v, a) => (Array.isArray(v) ? 1 / ((1 - a) / v[0] + a / v[1]) : v); // young → old: the compliance (1/stiffness) goes linearly
/** Does a rest point move with the face? -> its border hold (1 inside, rising to region.edge at the box's edges), or 0 outside. */
export function regionHold(x, y, z, A = ANATOMY) {
  const G = A.region, X = Math.abs(x); if (X > G.x || y < G.y[0] || y > G.y[1] || z < G.z) return 0;
  const d = Math.min(G.x - X, y - G.y[0], G.y[1] - y, z - G.z);
  return 1 + (G.edge - 1) * (1 - sm(0, G.fade, d));
}

// welded vertices of the moving face: id per vertex (-1: not moving), and the welded list (rest positions to 10 µm)
function weldRegion(R, A) {
  const n = R.count, id = new Int32Array(n).fill(-1), key = new Map(), first = [];
  for (let i = 0; i < n; i++) {
    const x = R.getX(i), y = R.getY(i), z = R.getZ(i); if (!regionHold(x, y, z, A)) continue;
    const k = (Math.round(x * 1e5) + 32768) * 4294967296 + (Math.round(y * 1e5) & 0x3ffff) * 16384 + ((Math.round(z * 1e5) + 8192) & 0x3fff);
    let w = key.get(k); if (w === undefined) { w = first.length; key.set(k, w); first.push(i); } id[i] = w;
  }
  return { id, first };
}

/** Sparse SPD solve A x = b (CSR + diagonal) by Jacobi-preconditioned conjugate gradients; x is the start and the answer. */
function cg(rowPtr, col, val, diag, b, x, tol, steps) {
  const n = b.length, r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n);
  const mul = (v, out) => { for (let i = 0; i < n; i++) { let s = diag[i] * v[i]; for (let k = rowPtr[i], e = rowPtr[i + 1]; k < e; k++) s += val[k] * v[col[k]]; out[i] = s; } };
  mul(x, q); let bn = 0; for (let i = 0; i < n; i++) { r[i] = b[i] - q[i]; bn += b[i] * b[i]; } bn = Math.sqrt(bn) || 1;
  let rz = 0; for (let i = 0; i < n; i++) { z[i] = r[i] / diag[i]; p[i] = z[i]; rz += r[i] * z[i]; }
  let it = 0;
  for (; it < steps; it++) {
    mul(p, q); let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * q[i]; const al = rz / pq; let rn = 0;
    for (let i = 0; i < n; i++) { x[i] += al * p[i]; r[i] -= al * q[i]; rn += r[i] * r[i]; }
    if (Math.sqrt(rn) / bn < tol) { it++; break; }
    let rz2 = 0; for (let i = 0; i < n; i++) { z[i] = r[i] / diag[i]; rz2 += r[i] * z[i]; } const be = rz2 / rz; rz = rz2;
    for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i];
  }
  return it;
}

// welded triangles -> CSR neighbours (rowPtr, col) and, per triangle, the slots of each corner pair (a→b, b→a)
function adjacency(m, tris) {
  const T = tris.length / 3, cap = new Int32Array(m + 1);
  for (let k = 0; k < tris.length; k++) cap[tris[k] + 1] += 2;
  for (let w = 0; w < m; w++) cap[w + 1] += cap[w];
  const raw = new Int32Array(cap[m]).fill(-1), cnt = new Int32Array(m), slot = new Int32Array(6 * T);
  const put = (a, b) => { const s = cap[a]; for (let k = s; k < s + cnt[a]; k++) if (raw[k] === b) return k; const k = s + cnt[a]++; raw[k] = b; return k; };
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = tris[3 * t + (k + 1) % 3], b = tris[3 * t + (k + 2) % 3]; slot[6 * t + 2 * k] = put(a, b); slot[6 * t + 2 * k + 1] = put(b, a); }
  const rowPtr = new Int32Array(m + 1); for (let w = 0; w < m; w++) rowPtr[w + 1] = rowPtr[w] + cnt[w];
  const col = new Int32Array(rowPtr[m]), map = new Int32Array(cap[m]);
  for (let w = 0; w < m; w++) for (let k = 0; k < cnt[w]; k++) { col[rowPtr[w] + k] = raw[cap[w] + k]; map[cap[w] + k] = rowPtr[w] + k; }
  for (let k = 0; k < slot.length; k++) slot[k] = map[slot[k]];
  return { rowPtr, col, slot };
}

// one pass of neighbour averaging (half its own, half its neighbours' mean weighted by wt) of a field of `dim` values per vertex
function smoothPass(a, out, dim, rowPtr, col, wt) {
  const m = rowPtr.length - 1;
  for (let w = 0; w < m; w++) {
    const s0 = rowPtr[w], s1 = rowPtr[w + 1], c = s1 - s0;
    for (let d = 0; d < dim; d++) { if (!c) { out[dim * w + d] = a[dim * w + d]; continue; } let s = 0, ws = 0; for (let k = s0; k < s1; k++) { const v = col[k], q = wt ? wt[v] : 1; s += q * a[dim * v + d]; ws += q; } out[dim * w + d] = 0.5 * a[dim * w + d] + 0.5 * s / ws; }
  }
}
function smooth(arr, dim, passes, rowPtr, col, wt) {
  let a = arr, b = new Float64Array(arr.length); for (let p = 0; p < passes; p++) { smoothPass(a, b, dim, rowPtr, col, wt); [a, b] = [b, a]; } return a;
}

/** A triangle's area kept after a move: the moved area vector's dot with the rest one, over the rest one's square (<0: turned over). */
export function areaKept(pos, mv, a, b, c) {
  const ax = pos[3 * b] - pos[3 * a], ay = pos[3 * b + 1] - pos[3 * a + 1], az = pos[3 * b + 2] - pos[3 * a + 2];
  const bx = pos[3 * c] - pos[3 * a], by = pos[3 * c + 1] - pos[3 * a + 1], bz = pos[3 * c + 2] - pos[3 * a + 2];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  const Ax = ax + mv[3 * b] - mv[3 * a], Ay = ay + mv[3 * b + 1] - mv[3 * a + 1], Az = az + mv[3 * b + 2] - mv[3 * a + 2];
  const Bx = bx + mv[3 * c] - mv[3 * a], By = by + mv[3 * c + 1] - mv[3 * a + 1], Bz = bz + mv[3 * c + 2] - mv[3 * a + 2];
  const dx = Ay * Bz - Az * By, dy = Az * Bx - Ax * Bz, dz = Ax * By - Ay * Bx, c2 = cx * cx + cy * cy + cz * cz;
  return c2 > 0 ? (cx * dx + cy * dy + cz * dz) / c2 : 1;
}

/**
 * The aging move of every vertex (m), not applied: -> { move: Float32Array (3 per vertex), stats }. geo: the baked body
 * (position for the shape, frest for the anatomy's places, index).
 */
export function agingField(geo, amount, A = ANATOMY) {
  const t0 = performance.now(), R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, I = geo.index.array;
  const n = R.count, move = new Float32Array(3 * n), stats = { amount, verts: 0, steps: [0, 0], squashed: 0, ms: 0 };
  if (!(amount > 0)) return { move, crease: new Float32Array(n), stats };
  const { id, first } = weldRegion(R, A), m = first.length; stats.verts = m;
  // the welded triangles inside the region (all three corners moving), on the baked shape
  const pos = new Float64Array(3 * m); for (let w = 0; w < m; w++) { const i = first[w]; pos[3 * w] = P.getX(i); pos[3 * w + 1] = P.getY(i); pos[3 * w + 2] = P.getZ(i); }
  const tl = new Int32Array(I.length); let nt = 0;
  for (let f = 0; f < I.length; f += 3) { const a = id[I[f]], b = id[I[f + 1]], c = id[I[f + 2]]; if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c) { tl[nt++] = a; tl[nt++] = b; tl[nt++] = c; } }
  const tris = tl.subarray(0, nt), T = nt / 3, { rowPtr, col, slot } = adjacency(m, tris);
  const mass = new Float64Array(m), nrm = new Float64Array(3 * m), grad = new Float64Array(9 * T), area = new Float64Array(T), kv = new Float64Array(col.length), ksum = new Float64Array(m);
  for (let t = 0; t < T; t++) {
    const i0 = 3 * tris[3 * t], i1 = 3 * tris[3 * t + 1], i2 = 3 * tris[3 * t + 2];
    const ax = pos[i1] - pos[i0], ay = pos[i1 + 1] - pos[i0 + 1], az = pos[i1 + 2] - pos[i0 + 2], bx = pos[i2] - pos[i0], by = pos[i2 + 1] - pos[i0 + 1], bz = pos[i2 + 2] - pos[i0 + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, c2 = cx * cx + cy * cy + cz * cz, ar = Math.sqrt(c2) / 2;
    if (!(ar > 1e-14)) continue; area[t] = ar;
    for (let k = 0; k < 3; k++) { const w = tris[3 * t + k]; mass[w] += ar / 3; nrm[3 * w] += cx; nrm[3 * w + 1] += cy; nrm[3 * w + 2] += cz; }
    // hat gradients: ∇φ_k = (N × e_k) / (2A), e_k the edge opposite corner k (counter-clockwise); stiffness K_ab = A ∇φ_a·∇φ_b
    const g = 9 * t;
    for (let k = 0; k < 3; k++) {
      const a = 3 * tris[3 * t + (k + 1) % 3], b = 3 * tris[3 * t + (k + 2) % 3], ex = pos[b] - pos[a], ey = pos[b + 1] - pos[a + 1], ez = pos[b + 2] - pos[a + 2];
      grad[g + 3 * k] = (cy * ez - cz * ey) / c2; grad[g + 3 * k + 1] = (cz * ex - cx * ez) / c2; grad[g + 3 * k + 2] = (cx * ey - cy * ex) / c2;
    }
    for (let k = 0; k < 3; k++) {
      const a = (k + 1) % 3, b = (k + 2) % 3, kab = ar * (grad[g + 3 * a] * grad[g + 3 * b] + grad[g + 3 * a + 1] * grad[g + 3 * b + 1] + grad[g + 3 * a + 2] * grad[g + 3 * b + 2]);
      kv[slot[6 * t + 2 * k]] += kab; kv[slot[6 * t + 2 * k + 1]] += kab; ksum[tris[3 * t + a]] -= kab; ksum[tris[3 * t + b]] -= kab;
    }
  }
  for (let w = 0; w < m; w++) { const l = Math.hypot(nrm[3 * w], nrm[3 * w + 1], nrm[3 * w + 2]) || 1; nrm[3 * w] /= l; nrm[3 * w + 1] /= l; nrm[3 * w + 2] /= l; }
  // the anatomy at each welded vertex: thickness, fat change, hold (aged and young), what's kept still, bone
  const st = [0], hy = [0], fo = [0, 0, 0], free = new Float64Array(m), thick = new Float64Array(m), dfat = new Float64Array(m), dsup = new Float64Array(m), hold = new Float64Array(m), holdY = new Float64Array(m), bone = new Float64Array(3 * m), bo = [0, 0, 0];
  for (let w = 0; w < m; w++) {
    const i = first[w], x = R.getX(i), y = R.getY(i), z = R.getZ(i), e = regionHold(x, y, z, A); fatAt(x, y, amount, A, fo);
    thick[w] = fo[0]; dfat[w] = fo[1]; dsup[w] = fo[2]; hold[w] = holdAt(x, y, amount, A, st, hy) * e; free[w] = 1 - st[0]; holdY[w] = hy[0] * e;
    boneAt(x, y, amount, A, bo); bone[3 * w] = bo[0]; bone[3 * w + 1] = bo[1]; bone[3 * w + 2] = bo[2];
  }
  const t1 = performance.now();
  // gravity: the layer's slide down (scalar, along -y), aged and young; the move is the difference
  const rhs = new Float64Array(m); for (let w = 0; w < m; w++) rhs[w] = -A.density * A.gravity * thick[w] * mass[w];
  const solve = (a, H, x) => {
    const ad = lerpC(A.adhesion, a), cp = lerpC(A.coupling, a), diag = new Float64Array(m), val = new Float64Array(kv.length);
    for (let k = 0; k < kv.length; k++) val[k] = cp * kv[k];
    for (let w = 0; w < m; w++) diag[w] = cp * ksum[w] + ad * H[w] * mass[w] || 1; // (a vertex on no moving triangle: fixed)
    return cg(rowPtr, col, val, diag, rhs, x, A.solver.tol, A.solver.steps);
  };
  const uy = new Float64Array(m), uo = new Float64Array(m);
  stats.steps[1] = solve(0, holdY, uy);
  const ry = lerpC(A.adhesion, 0) / lerpC(A.adhesion, amount); for (let w = 0; w < m; w++) uo[w] = uy[w] * ry; // start near the answer
  stats.steps[0] = solve(amount, hold, uo);
  const t2 = performance.now();
  // the slide along the surface, the hang off it, and the pile (-div of the thickness-weighted slide, weak form)
  const slide = new Float64Array(3 * m), hang = new Float64Array(m), pile = new Float64Array(m);
  for (let w = 0; w < m; w++) {
    const du = uo[w] - uy[w], nx = nrm[3 * w], ny = nrm[3 * w + 1], nz = nrm[3 * w + 2];
    slide[3 * w] = -du * ny * nx; slide[3 * w + 1] = du * (1 - ny * ny); slide[3 * w + 2] = -du * ny * nz;
    hang[w] = Math.max(0, du * ny) * A.hang;
  }
  for (let t = 0; t < T; t++) {
    if (!area[t]) continue; let qx = 0, qy = 0, qz = 0;
    for (let k = 0; k < 3; k++) { const w = tris[3 * t + k]; qx += thick[w] * slide[3 * w]; qy += thick[w] * slide[3 * w + 1]; qz += thick[w] * slide[3 * w + 2]; }
    const s = area[t] / 3;
    for (let k = 0; k < 3; k++) { const g = 9 * t + 3 * k; pile[tris[3 * t + k]] += s * (grad[g] * qx + grad[g + 1] * qy + grad[g + 2] * qz); }
  }
  const PL = A.pile, hr = new Float64Array(2 * m); // the swelling and the roll, smoothed together
  for (let w = 0; w < m; w++) {
    let h = (pile[w] / (mass[w] || 1)) * PL.share; h = h > 0 ? PL.max * Math.tanh(h / PL.max) : PL.min * Math.tanh(h / PL.min); pile[w] = h;
    hr[2 * w] = (h + dfat[w] + hang[w]) * free[w]; hr[2 * w + 1] = PL.roll * (Math.max(0, h) + dsup[w]) * free[w];
  }
  // together: bone, slide, the pile's roll down the surface, and the swelling along the normal (normals and swelling
  // smoothed over the mesh first: on the lids' sub-millimetre triangles a vertex's own normal is noise)
  const sn = smooth(nrm, 3, A.smooth.normal, rowPtr, col, mass); for (let w = 0; w < m; w++) { const l = Math.hypot(sn[3 * w], sn[3 * w + 1], sn[3 * w + 2]) || 1; sn[3 * w] /= l; sn[3 * w + 1] /= l; sn[3 * w + 2] /= l; }
  const hrs = smooth(hr, 2, A.smooth.swell, rowPtr, col, mass), mv = new Float64Array(3 * m);
  for (let w = 0; w < m; w++) {
    const ny = sn[3 * w + 1], q = Math.sqrt(Math.max(1e-6, 1 - ny * ny)); // down the surface: (ny n - y) / q
    for (let d = 0; d < 3; d++) mv[3 * w + d] = bone[3 * w + d] * free[w] + slide[3 * w + d] + hrs[2 * w] * sn[3 * w + d] + hrs[2 * w + 1] * (ny * sn[3 * w + d] - (d === 1 ? 1 : 0)) / q;
  }
  // the guard: where a triangle would turn over or keep under `least` of its area, its corners' moves are blended
  // with their neighbours' and eased, until none is left
  // (each pass checks only the triangles at a corner it touched: the first pass checks them all)
  const G = A.guard, hit = new Uint8Array(m).fill(1), near = new Uint8Array(m), nbr = [0, 0, 0];
  const bad = (t) => area[t] && areaKept(pos, mv, tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]) < G.least;
  for (let pass = 0; pass < G.passes; pass++) {
    near.set(hit); hit.fill(0); let n0 = 0;
    for (let t = 0; t < T; t++) { const a = tris[3 * t], b = tris[3 * t + 1], c = tris[3 * t + 2]; if ((near[a] || near[b] || near[c]) && bad(t)) { n0++; hit[a] = hit[b] = hit[c] = 1; } }
    stats.squashed = n0; if (!n0) break;
    for (let w = 0; w < m; w++) if (hit[w]) {
      const s0 = rowPtr[w], s1 = rowPtr[w + 1]; nbr[0] = nbr[1] = nbr[2] = 0;
      for (let k = s0; k < s1; k++) { const v = col[k]; nbr[0] += mv[3 * v]; nbr[1] += mv[3 * v + 1]; nbr[2] += mv[3 * v + 2]; }
      for (let d = 0; d < 3; d++) mv[3 * w + d] = G.ease * (0.5 * mv[3 * w + d] + 0.5 * (s1 > s0 ? nbr[d] / (s1 - s0) : mv[3 * w + d]));
    }
  }
  // the last resort (slivers deep in a fold): a triangle still turning moves as one piece, its corners by their mean
  for (let pass = 0; pass < G.passes && stats.squashed; pass++) {
    stats.squashed = 0;
    for (let t = 0; t < T; t++) {
      if (!bad(t)) continue; const a = tris[3 * t], b = tris[3 * t + 1], c = tris[3 * t + 2];
      stats.squashed++; for (let d = 0; d < 3; d++) { const s = (mv[3 * a + d] + mv[3 * b + d] + mv[3 * c + d]) / 3; mv[3 * a + d] = mv[3 * b + d] = mv[3 * c + d] = s; }
    }
  }
  // the creases the shape now has: how much more concave each point is than young (the mean curvature along the normal,
  // from the same cotangent stiffness: (K p)·n / area), for the shader's shade in the folds (face_render.js, `ffold`)
  const cav = (add) => { const c = new Float64Array(m); for (let w = 0; w < m; w++) { let sx = 0, sy = 0, sz = 0; const kw = ksum[w];
    const px = pos[3 * w] + add * mv[3 * w], py = pos[3 * w + 1] + add * mv[3 * w + 1], pz = pos[3 * w + 2] + add * mv[3 * w + 2]; sx = kw * px; sy = kw * py; sz = kw * pz;
    for (let k = rowPtr[w]; k < rowPtr[w + 1]; k++) { const v = col[k], q = kv[k]; sx += q * (pos[3 * v] + add * mv[3 * v]); sy += q * (pos[3 * v + 1] + add * mv[3 * v + 1]); sz += q * (pos[3 * v + 2] + add * mv[3 * v + 2]); }
    c[w] = mass[w] > 0 ? -(sx * sn[3 * w] + sy * sn[3 * w + 1] + sz * sn[3 * w + 2]) / mass[w] : 0; } return c; };
  const c1 = cav(1), c0 = cav(0); for (let w = 0; w < m; w++) c1[w] = Math.max(0, c1[w] - c0[w]) * free[w];
  const cs = smooth(c1, 1, A.crease.smooth, rowPtr, col, mass), crease = new Float32Array(n);
  for (let i = 0; i < n; i++) { const w = id[i]; if (w >= 0) { move[3 * i] = mv[3 * w]; move[3 * i + 1] = mv[3 * w + 1]; move[3 * i + 2] = mv[3 * w + 2]; crease[i] = 1 - Math.exp(-Math.max(0, cs[w] - (A.crease.floor || 0)) / A.crease.curv); } } // the crease's floor as in src (taken on purpose)
  stats.ms = performance.now() - t0; stats.setupMs = t1 - t0; stats.solveMs = t2 - t1;
  return { move, crease, stats, debug: { id, first, slide, pile, hang, dfat, nrm, hold } };
}

/** Bake the aging into a body geometry: positions moved, normals turned by the change in the shape's own normals. */
export function applyAging(geo, amount, A = ANATOMY) {
  if (!(amount > 0)) return geo;
  const P = geo.attributes.position, N = geo.attributes.normal, { move, crease, stats } = agingField(geo, amount, A);
  geo.setAttribute('ffold', new THREE.BufferAttribute(crease, 1));
  const before = new THREE.BufferGeometry(); before.setAttribute('position', P.clone()); before.setIndex(geo.index); before.computeVertexNormals();
  const p = P.array; for (let k = 0; k < move.length; k++) p[k] += move[k]; P.needsUpdate = true;
  if (N) {
    const after = new THREE.BufferGeometry(); after.setAttribute('position', P); after.setIndex(geo.index); after.computeVertexNormals();
    const a = after.attributes.normal.array, b = before.attributes.normal.array, nn = N.array;
    for (let i = 0; i < nn.length; i += 3) { const dx = a[i] - b[i], dy = a[i + 1] - b[i + 1], dz = a[i + 2] - b[i + 2]; if (dx || dy || dz) { nn[i] += dx; nn[i + 1] += dy; nn[i + 2] += dz; const l = Math.hypot(nn[i], nn[i + 1], nn[i + 2]) || 1; nn[i] /= l; nn[i + 1] /= l; nn[i + 2] /= l; } }
    N.needsUpdate = true; after.deleteAttribute('position'); after.dispose();
  }
  before.dispose(); geo.userData.aging = stats;
  return geo;
}

/**
 * Age a baked face by the chosen model: the anatomy here or skin_sag.js's hand-placed field (ANATOMY.model for the
 * close-up bake, ANATOMY.far for a game figure's head mesh, o.detail false).
 */
export function ageFace(geo, face, o = {}, A = ANATOMY) {
  const a = sagAmount(face, SAG), model = (o.detail ?? true) ? A.model : A.far; return model === 'sag' ? applySag(geo, a) : applyAging(geo, a, A);
}
