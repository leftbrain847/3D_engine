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

import * as THREE from 'three';
import { FACE_RENDER } from './face_config.js';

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
