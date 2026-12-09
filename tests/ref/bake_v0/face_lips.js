// Frozen copy of src/face_lips.js from before the bake speed-up (v0.46.0, 05dc42a). Reference for tests/face_bake_fast.test.mjs and tools/bench_bake.mjs; do not edit.
// The lips at any age, for the face shader: their outline (the vermilion border with its cupid's bow, the lower lip's
// fuller border), the relief the mesh is too coarse to carry (the white roll, the philtrum's columns and groove, the
// tubercle, the lower lip's round, the mentolabial fold, the corners' tuck), the line where they meet and their colour
// against the skin. Each piece is a plain function here (tests check them) and the same formula as GLSL (lipsGlsl), both
// from FACE_RENDER.lips. Space: rest (frest) metres, X = |x|, dy = y - FACE_RENDER.at.mouth[1].
//
//   lipBorder(X)            -> [upper border dy, lower border dy] (m)
//   lipMask(X, dy)          -> 0..1, the vermilion
//   lipColour(skin, lips, mix, dark) -> the lips' linear rgb over that skin
//   lipVolume(X, dy)        -> m forward: the lips' volume (FACE_RENDER.lips.volume)
//   swellLips(geo, face)    -> bakes that volume into a shaped body with `frest` (face_render.js bakeFace)
//   ageLips(geo, sag)       -> the aged upper lip's lengthening and the corners' droop (lips.aged)

import * as THREE from 'three';
import { FACE_RENDER } from '../../../src/face_config.js';
import { jawWeight, EXPRESSIONS } from './expressions.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const g = (u) => Math.exp(-u * u);

/** The upper and lower vermilion borders at X (dy, m); bow: the cupids_bow slider (-1..1). */
export function lipBorder(X, bow = 0, L = FACE_RENDER.lips) {
  const t = Math.min(1, X / L.corner), e = Math.max(0, 1 - t * t), B = L.bow, bk = 1 + B.k * bow;
  const up = L.cornerY + (L.upper - L.cornerY) * Math.pow(e, L.upperPow) + bk * (B.h * g((X - B.x) / B.w) - B.dip * g(X / B.dw)) * e;
  const lo = L.cornerY - (L.lower + L.cornerY) * Math.pow(e, L.lowerPow);
  return [up, lo];
}

/** The vermilion at (X, dy): 1 inside, soft across the border (sharp above, soft below), 0 past the corner. */
export function lipMask(X, dy, bow = 0, L = FACE_RENDER.lips) {
  if (X >= L.corner) return 0;
  const [u, l] = lipBorder(X, bow, L);
  return sm(-L.edge[0], L.edge[0], u - dy) * sm(-L.edge[1], L.edge[1], dy - l);
}

/**
 * The lips' volume at rest (X, dy): how far forward (m) the bake moves the skin there (FACE_RENDER.lips.volume). A bell
 * across each lip's height, rolled in to where the lips meet, the upper one's peak toward its border (it projects past
 * the skin above), the lower one's mid-height (its lower half turns down); none past the outline's ends.
 */
export function lipVolume(X, dy, bow = 0, L = FACE_RENDER.lips) {
  const V = L.volume; if (!V || X >= L.corner * V.fade[1]) return 0;
  const [u, l] = lipBorder(X, bow, L), across = (V.centre[0] + (1 - V.centre[0]) * sm(0, V.centre[1], X)) * (1 - sm(V.fade[0], V.fade[1], X / L.corner));
  if (dy >= 0) { const t = dy / Math.max(u, 1e-4); return V.upper * across * g((t - V.upPeak) / V.upW) * sm(0, V.inner, t) * (1 - sm(1, 1 + V.above, t)); }
  const s = dy / Math.min(l, -1e-4); return V.lower * across * g((s - V.loPeak) / V.loW) * sm(0, V.inner, s) * (1 - sm(1, 1 + V.below, s));
}

/**
 * Bake the lips' volume (lipVolume) into a shaped body geometry with `frest`: forward-facing skin inside the outline
 * moves forward, less with age (V.aged × the face's sag, 0..1). The normals take the moved shape's change. -> the
 * largest move (m).
 */
export function swellLips(geo, face, sag = 0, L = FACE_RENDER.lips) {
  const V = L.volume, R = geo.attributes.frest, P = geo.attributes.position, N = geo.attributes.normal; if (!V || !R) return 0;
  const y0 = FACE_RENDER.at.mouth[1], bow = face?.values?.cupids_bow || 0, ku = 1 - V.aged[0] * sag, kl = 1 - V.aged[1] * sag;
  const reach = [L.upper * (2 + V.above), -(L.lower * (2 + V.below))], d = new Float32Array(R.count); let most = 0;
  for (let i = 0; i < R.count; i++) {
    const X = Math.abs(R.getX(i)), dy = R.getY(i) - y0; if (X >= L.corner || dy > reach[0] || dy < reach[1] || R.getZ(i) < 0.1) continue;
    const h = lipVolume(X, dy, bow, L) * (dy >= 0 ? ku : kl) * (N ? sm(V.facing[0], V.facing[1], N.getZ(i)) : 1); if (h <= 0) continue;
    d[i] = h; most = Math.max(most, h);
  }
  if (!most) return 0;
  // the same rest point (uv seams' copies) moves the same: the largest of its copies' moves (a copy facing away keeps none)
  const key = (i) => `${Math.round(R.getX(i) * 1e6)},${Math.round(R.getY(i) * 1e6)},${Math.round(R.getZ(i) * 1e6)}`, top = new Map();
  for (let i = 0; i < R.count; i++) if (d[i]) { const k = key(i); top.set(k, Math.max(top.get(k) || 0, d[i])); }
  const before = N && geo.index ? (() => { const b = new THREE.BufferGeometry(); b.setAttribute('position', P.clone()); b.setIndex(geo.index); b.computeVertexNormals(); return b; })() : null;
  for (let i = 0; i < R.count; i++) {
    const X = Math.abs(R.getX(i)); if (X >= L.corner || R.getZ(i) < 0.1) continue;
    const h = top.get(key(i)); if (h) P.setZ(i, P.getZ(i) + h);
  }
  P.needsUpdate = true;
  if (before) { // normals: the moved shape's, less the old shape's
    const after = new THREE.BufferGeometry(); after.setAttribute('position', P); after.setIndex(geo.index); after.computeVertexNormals();
    const A = after.attributes.normal.array, B = before.attributes.normal.array, a = N.array;
    for (let i = 0; i < a.length; i += 3) { const dx = A[i] - B[i], dy = A[i + 1] - B[i + 1], dz = A[i + 2] - B[i + 2]; if (dx || dy || dz) { a[i] += dx; a[i + 1] += dy; a[i + 2] += dz; const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; } }
    N.needsUpdate = true; after.deleteAttribute('position'); after.dispose(); before.dispose();
  }
  return most;
}

/**
 * The aged lips' shape (FACE_RENDER.lips.aged, all × sag 0..1, so a young face is untouched): the upper lip lengthens,
 * its front dropping over the lower lip while the line where they meet stays (the overhang between them steepens into
 * a fold that reads as one line, the red rolls in), both lips sit back, the corners turn down, and the closed lips press on each other
 * (drapeLips). Rest space picks the skin (X = |x|, dy from the lip line), the move is in the shaped body; after sealLips
 * (the slit's own vertices do not move, so the lips' meeting is kept). -> the largest move (m).
 */
export function ageLips(geo, sag = 0, L = FACE_RENDER.lips) {
  const A = L.aged, R = geo.attributes.frest, P = geo.attributes.position, N = geo.attributes.normal; if (!A || !R || !(sag > 0)) return 0;
  const y0 = FACE_RENDER.mouth[5], nb = Math.ceil(L.corner / A.bin) + 1, curve = (X) => y0 + A.curve * X * X;
  // per strip of X, the upper lip's front (its most forward rest point within the vermilion) and where it meets the lower lip (its rest z at the line)
  const zF = new Float32Array(nb).fill(-Infinity), yF = new Float32Array(nb), zS = new Float32Array(nb).fill(-Infinity);
  for (let i = 0; i < R.count; i++) {
    const X = Math.abs(R.getX(i)), dy = R.getY(i) - curve(X), z = R.getZ(i); if (X >= L.corner || z < A.minZ || dy < 0 || dy > L.upper) continue;
    const b = Math.floor(X / A.bin); if (z > zF[b]) { zF[b] = z; yF[b] = dy; }
    if (dy < A.seam && z > zS[b]) zS[b] = z;
  }
  const at = (h, X) => { const f = Math.min(nb - 1, X / A.bin), b = Math.floor(f), c = Math.min(nb - 1, b + 1), t = f - b; return Number.isFinite(h[b]) && Number.isFinite(h[c]) ? h[b] * (1 - t) + h[c] * t : Number.isFinite(h[b]) ? h[b] : h[c]; };
  const d = new Float32Array(R.count), back = new Float32Array(R.count); let most = 0;
  for (let i = 0; i < R.count; i++) {
    const X = Math.abs(R.getX(i)), dy = R.getY(i) - curve(X), z = R.getZ(i); if (z < A.minZ || X > L.corner + A.droop[2] * 3) continue;
    let m = 0;
    if (dy >= 0 && dy < A.reach[1] && X < L.corner) { // the upper lip's lengthening: full up to reach[0] over the line, none by reach[1]
      const zf = at(zF, X), zs = at(zS, X), yf = at(yF, X);
      const depth = dy < yf ? (Number.isFinite(zs) && zf > zs ? sm(zs, zf, z) : 1) : 1; // below its front: less toward the line where the lips meet (none there)
      m += A.lengthen * (1 - sm(A.reach[0], A.reach[1], dy)) * depth * (1 - sm(A.fade[0] * L.corner, A.fade[1] * L.corner, X));
    }
    // the corners turn down: both lips round each corner (a gaussian of droop[2] m about it), the skin beside it with them
    const dc = Math.hypot(Math.max(0, L.corner - X) * A.droop[1], dy) / A.droop[2]; m += A.droop[0] * Math.exp(-dc * dc) * sm(L.corner * 0.5, L.corner * 0.9, X);
    if (m > 0) { d[i] = m * sag; most = Math.max(most, d[i]); }
    // both lips sit back (they lose projection): a bell over each lip's height, less toward the corners; their meeting moves with them
    const T = A.retrude, u = Math.abs(dy) / (dy >= 0 ? T.up : T.down), rb = Math.exp(-u * u) * (1 - sm(1.5, 2, u)) * (1 - sm(T.fade[0] * L.corner, T.fade[1] * L.corner, X)); // cut by 2 spreads (the nose and chin stay)
    if (rb > 1e-3) { back[i] = T.depth * rb * sag; most = Math.max(most, back[i]); }
  }
  const before = N && geo.index ? (() => { const b = new THREE.BufferGeometry(); b.setAttribute('position', P.clone()); b.setIndex(geo.index); b.computeVertexNormals(); return b; })() : null;
  for (let i = 0; i < R.count; i++) { if (d[i]) P.setY(i, P.getY(i) - d[i]); if (back[i]) P.setZ(i, P.getZ(i) - back[i]); }
  most = Math.max(most, drapeLips(geo, Math.min(1, A.drape.k * sag), A));
  if (!most) { before?.dispose(); return 0; }
  P.needsUpdate = true;
  if (before) { // normals: the moved shape's, less the old shape's
    const after = new THREE.BufferGeometry(); after.setAttribute('position', P); after.setIndex(geo.index); after.computeVertexNormals();
    const An = after.attributes.normal.array, B = before.attributes.normal.array, a = N.array;
    for (let i = 0; i < a.length; i += 3) { const dx = An[i] - B[i], dy = An[i + 1] - B[i + 1], dz = An[i + 2] - B[i + 2]; if (dx || dy || dz) { a[i] += dx; a[i + 1] += dy; a[i + 2] += dz; const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; } }
    N.needsUpdate = true; after.deleteAttribute('position'); after.dispose(); before.dispose();
  }
  return most;
}

/**
 * Closed lips press on each other: near the line (rest dy under `drape.reach`), the upper lip's underside comes down
 * onto the lower lip's top (shaped space, per strip of X and of depth z), or, in front of the lower lip, to its front
 * edge's height (it hangs over it), × k. Only down, never up; nothing past the corners. -> the largest move (m).
 */
function drapeLips(geo, k, A, J = EXPRESSIONS.jaw) {
  const D = A.drape, R = geo.attributes.frest, P = geo.attributes.position, L = FACE_RENDER.lips; if (!(k > 0)) return 0;
  const nx = Math.ceil(L.corner / A.bin) + 1, nz = D.bins, z0 = D.z[0], dz = (D.z[1] - D.z[0]) / nz;
  const lo = new Float32Array(nx * nz).fill(-Infinity), fz = new Float32Array(nx).fill(-Infinity), fy = new Float32Array(nx).fill(-Infinity);
  const line = (X) => J.lip[0] + J.lip[1] * X * X;
  for (let i = 0; i < R.count; i++) { // the lower lip's top: its highest point per depth, and its front
    const x = R.getX(i), X = Math.abs(x), y = R.getY(i), z = R.getZ(i); if (X >= L.corner || z < A.minZ || line(X) - y > D.reach || y > line(X) + D.reach) continue;
    if (jawWeight(x, y, z, J) <= 0.5) continue;
    const b = Math.floor(X / A.bin), pz = P.getZ(i), py = P.getY(i), c = Math.floor((pz - z0) / dz);
    if (c >= 0 && c < nz) lo[b * nz + c] = Math.max(lo[b * nz + c], py);
    if (pz > fz[b]) { fz[b] = pz; fy[b] = py; }
  }
  // each upper-lip vertex's drop (0 where it already rests on the lower lip), welded across the uv seams' copies
  const key = (i) => `${Math.round(R.getX(i) * 1e6)},${Math.round(R.getY(i) * 1e6)},${Math.round(R.getZ(i) * 1e6)}`, id = new Map(), of = new Int32Array(R.count).fill(-1), drop = [];
  for (let i = 0; i < R.count; i++) {
    const x = R.getX(i), X = Math.abs(x), y = R.getY(i), z = R.getZ(i), dy = y - line(X); if (z < A.minZ) continue;
    if (dy < 0 || dy > D.reach || X >= L.corner || jawWeight(x, y, z, J) > 0.5) continue; // the upper lip by the line only
    const kk = key(i); let v = id.get(kk); if (v === undefined) { v = drop.length; id.set(kk, v); drop.push(0); } of[i] = v;
    const b = Math.floor(X / A.bin); if (!Number.isFinite(fz[b])) continue;
    const pz = P.getZ(i), py = P.getY(i), c = Math.floor((pz - z0) / dz);
    const target = pz > fz[b] ? fy[b] - D.over : c >= 0 && c < nz && Number.isFinite(lo[b * nz + c]) ? lo[b * nz + c] + D.gap : null; if (target == null || py <= target) continue;
    const w = k * (1 - sm(D.reach * D.full, D.reach, dy)) * (1 - sm(D.fade[0] * L.corner, D.fade[1] * L.corner, X));
    drop[v] = Math.max(drop[v], Math.min(D.most, (py - target) * w));
  }
  // smoothed over that skin (`smooth` passes: half its own, half its neighbours' mean), so the edge drops as one, not tooth by tooth
  const nv = drop.length, nb = Array.from({ length: nv }, () => new Set()), I = geo.index.array;
  for (let t = 0; t < I.length; t += 3) { const a = of[I[t]], b = of[I[t + 1]], c = of[I[t + 2]]; if (a < 0 || b < 0 || c < 0) continue; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const lst = nb.map((S) => Int32Array.from(S)); let h = Float32Array.from(drop);
  for (let p = 0; p < D.smooth; p++) { const h2 = new Float32Array(nv); for (let v = 0; v < nv; v++) { const l = lst[v]; let s2 = 0; for (let j = 0; j < l.length; j++) s2 += h[l[j]]; h2[v] = l.length ? 0.5 * h[v] + 0.5 * s2 / l.length : h[v]; } h = h2; }
  let most = 0;
  for (let i = 0; i < R.count; i++) {
    const v = of[i]; if (v < 0 || !(h[v] > 0)) continue;
    P.setY(i, P.getY(i) - h[v]); most = Math.max(most, h[v]);
  }
  return most;
}

/**
 * The lips' colour (linear rgb) over skin `skin` (linear rgb): the skin × the light-skin or dark-skin multipliers (by
 * `dark`, 0 fair .. 1 deep), raised by lips_mix's gain, with the face's own lip colour `lips` as `designed` of it.
 */
export function lipColour(skin, lips, mix = 0.5, dark = 0, L = FACE_RENDER.lips) {
  const C = L.colour, gain = C.mix[0] + (C.mix[1] - C.mix[0]) * mix;
  return skin.map((s, i) => {
    const k = C.light[i] + (C.dark[i] - C.light[i]) * dark;
    return s * Math.pow(k, gain) * (1 - C.designed) + lips[i] * C.designed;
  });
}

const f = (x) => x.toFixed(5), v2 = (a) => `vec2(${f(a[0])}, ${f(a[1])})`;

/**
 * The GLSL: float fLipU(float X, float bk), fLipL(float X) (the borders' dy), fLipMask(float X, float dy, float bk, float
 * upK, float loK, float blur) (the vermilion, its heights × upK / loK and its edge widened by blur, for aged lips),
 * vec3 fLipCol(vec3 skin, vec3 lips, float mx, float dark), and vec4 fLipRelief(float X, float dy, float bk) ->
 * (height m, shade, lightening, seam weight along the line). Needs fN (NOISE).
 */
export function lipsGlsl(L = FACE_RENDER.lips) {
  const B = L.bow, P = L.philtrum, T = L.tubercle, F = L.lowerFull, S = L.sulcus, K = L.corners, R = L.roll, C = L.colour, SM = L.seam;
  return `
// the lips (FACE_RENDER.lips, src/face_lips.js): borders, mask, colour and relief; X = |x|, dy from the mouth's y (rest m)
float fLipE(float X) { float t = min(1.0, X / ${f(L.corner)}); return max(0.0, 1.0 - t * t); }
float fLipU(float X, float bk) { float e = fLipE(X);
  return ${f(L.cornerY)} + ${f(L.upper - L.cornerY)} * pow(e, ${L.upperPow.toFixed(3)}) + bk * (${f(B.h)} * exp(-pow((X - ${f(B.x)}) / ${f(B.w)}, 2.0)) - ${f(B.dip)} * exp(-pow(X / ${f(B.dw)}, 2.0))) * e; }
float fLipL(float X) { return ${f(L.cornerY)} - ${f(L.lower + L.cornerY)} * pow(fLipE(X), ${L.lowerPow.toFixed(3)}); }
float fLipMask(float X, float dy, float bk, float upK, float loK, float blur) {
  float u = fLipU(X, bk) * upK, l = fLipL(X) * loK, e0 = ${f(L.edge[0])} + blur, e1 = ${f(L.edge[1])} + blur;
  return smoothstep(-e0, e0, u - dy) * smoothstep(-e1, e1, dy - l) * (1.0 - step(${f(L.corner)}, X)); }
vec3 fLipCol(vec3 skin, vec3 lips, float mx, float dark) {
  vec3 k = mix(vec3(${C.light.map((x) => x.toFixed(3)).join(', ')}), vec3(${C.dark.map((x) => x.toFixed(3)).join(', ')}), dark);
  return skin * pow(k, vec3(${C.mix[0].toFixed(3)} + ${(C.mix[1] - C.mix[0]).toFixed(3)} * mx)) * ${(1 - C.designed).toFixed(3)} + lips * ${C.designed.toFixed(3)}; }
vec4 fLipRelief(float X, float dy, float bk) {
  float u = fLipU(X, bk), l = fLipL(X), h = 0.0, sh = 0.0, lt = 0.0, inX = 1.0 - smoothstep(${f(L.corner * 0.8)}, ${f(L.corner)}, X);
  // the white roll: a pale ridge just above the upper border
  float roll = exp(-pow((dy - u - ${f(R.at)}) / ${f(R.w)}, 2.0)) * inX; h += ${R.height.toExponential(3)} * roll; lt += ${R.light.toFixed(3)} * roll;
  // the philtrum: two columns from the bow's peaks up to the nose, a groove between
  vec2 p0 = vec2(${f(B.x)}, fLipU(${f(B.x)}, bk)), p1 = ${v2(P.top)}, pa = vec2(X, dy) - p0, ba = p1 - p0; float tc = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float above = smoothstep(u, u + ${f(R.at + R.w)}, dy) * (1.0 - smoothstep(${f(P.top[1] - 0.002)}, ${f(P.top[1] + 0.001)}, dy));
  float col = exp(-pow(length(pa - ba * tc) / ${f(P.rw)}, 2.0)) * above, grv = exp(-pow(X / ${f(P.gw)}, 2.0)) * above;
  h += ${P.ridge.toExponential(3)} * col - ${P.groove.toExponential(3)} * grv; sh += ${P.shade.toFixed(3)} * grv;
  // the tubercle and the lower lip's round (inside the vermilion)
  h += ${T.h.toExponential(3)} * exp(-pow(X / ${f(T.r[0])}, 2.0) - pow((dy - ${f(T.c[1])}) / ${f(T.r[1])}, 2.0));
  h += ${F.h.toExponential(3)} * exp(-pow(X / ${f(F.r[0])}, 2.0) - pow((dy - ${f(F.c[1])}) / ${f(F.r[1])}, 2.0));
  // the mentolabial fold under the lower lip
  float sul = exp(-pow((dy - (l - ${f(S.gap)})) / ${f(S.w)}, 2.0)) * (1.0 - smoothstep(${f(S.x * 0.6)}, ${f(S.x)}, X));
  h -= ${S.depth.toExponential(3)} * sul; sh += ${S.shade.toFixed(3)} * sul;
  // the corners tuck in and shade
  float cn = exp(-(pow(X - ${f(L.corner)}, 2.0) + pow(dy - ${f(L.cornerY)}, 2.0)) / ${(K.r * K.r).toExponential(3)});
  h -= ${K.depth.toExponential(3)} * cn; sh += ${K.shade.toFixed(3)} * cn;
  // where the lips meet: a dark line, wavering along its length, darker at the middle and the corners
  float ly = ${f(FACE_RENDER.mouth[5] - FACE_RENDER.at.mouth[1])} + 0.9 * X * X, vr = 1.0 - ${SM.vary.toFixed(3)} + ${(2 * SM.vary).toFixed(3)} * fN(vec3(X * ${SM.cells.toFixed(1)}, 3.7, 5.1));
  float sw = ${f(SM.w)} * (0.6 + 0.8 * fN(vec3(X * ${(SM.cells * 0.7).toFixed(1)}, 1.3, 2.9)));
  float seam = exp(-pow((dy - ly) / sw, 2.0)) * vr * (0.55 + 0.45 * max(exp(-pow(X / 0.006, 2.0)), smoothstep(${f(L.corner * 0.65)}, ${f(L.corner * 0.9)}, X))) * (1.0 - smoothstep(${f(L.corner * 0.95)}, ${f(L.corner * 1.1)}, X));
  return vec4(h, sh, lt, seam); }
`;
}
