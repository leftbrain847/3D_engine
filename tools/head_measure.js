// Head and face measurements in millimetres, on a built figure at rest, against published adult norms. Landmarks come
// from the morph set itself: each feature's targets move exactly that feature's vertices (the ear targets the ear, the
// mouth targets the mouth), so a landmark is the extreme or centre of the vertices a target moves most. Used by the
// close-up lab (measure readout) and tools/head_fit.mjs (fitting sliders to a norm).
import * as THREE from 'three';

/**
 * Norms, mm (mean, sd). Faces: Kenyan-face study, PMC6384287 (Tables 2, 3), its North American White (NAW) and African
 * American (AA) columns and its Kenyan sample, adult males and females (the figure can't draw a female head yet: the
 * masculine-to-feminine control isn't drawn). Face widths zy-zy and go-go: the same paper's full table, which gives the Kenyan
 * mean and SD and the Kenyan-minus-NAW and Kenyan-minus-AA differences; NAW and AA means are derived from those, and
 * their SDs borrow the Kenyan SD (the table repeats it). Ears: no primary table could be opened; about 60 mm long and 30 mm wide
 * for adult males comes from search excerpts of PMC10775136 (Saudi adults) and is marked unverified.
 */
export const HEAD_NORMS = {
  naw_m: { label: 'North American White, male', ns: [54.8, 3.3], sme: [72.6, 4.5], ssto: [22.3, 2.1], enen: [33.3, 2.7], exen: [31.3, 1.3], exex: [91.2, 3.0], alal: [34.9, 2.1], chch: [54.5, 3.0], zyzy: [139.1, 4.6], gogo: [105.6, 5.9], ear: [60.5, 5], earW: [30.5, 5] },
  aa_m: { label: 'African American, male', ns: [51.9, 3.0], sme: [78.9, 6.7], ssto: [26.1, 2.5], enen: [35.8, 2.8], exen: [32.9, 1.7], exex: [96.8, 4.5], alal: [44.1, 3.4], chch: [54.6, 4.1], zyzy: [138.7, 4.6], gogo: [104.2, 5.9], ear: [60.5, 5], earW: [30.5, 5] },
  ke_m: { label: 'Kenyan, male', ns: [51.0, 1.9], sme: [76.4, 3.6], ssto: [25.5, 1.3], enen: [32.2, 1.9], exen: [34.0, 3.4], exex: [98.2, 3.5], alal: [43.2, 3.8], chch: [55.9, 3.3], zyzy: [133.8, 4.6], gogo: [106.6, 5.9], ear: [60.5, 5], earW: [30.5, 5] },
  naw_f: { label: 'North American White, female', ns: [50.6, 3.1], sme: [64.3, 4.0], ssto: [20.1, 2.0], enen: [31.8, 2.3], exen: [30.7, 1.2], exex: [87.8, 3.2], alal: [31.4, 2.0], chch: [50.2, 3.5], zyzy: [130.0, 3.5], gogo: [94.5, 2.9], ear: [57, 5], earW: [29, 5] },
};
export const MEASURES = {
  ns: 'Nose height (nasion to subnasale)', sme: 'Lower face (subnasale to chin)', ssto: 'Upper lip (subnasale to mouth)',
  enen: 'Inner eye corners apart', exen: 'Eye width', exex: 'Outer eye corners apart', alal: 'Nose width', chch: 'Mouth width',
  zyzy: 'Cheekbone width (zygion to zygion)', gogo: 'Jaw-angle width (gonion to gonion)', ear: 'Ear length', earW: 'Ear width',
};

/** The vertex positions of a skinned mesh at its current pose, metres, in the space of `root` (the figure; default world). */
export function posedPositions(mesh, root = null) {
  mesh.updateWorldMatrix(true, false); mesh.skeleton?.update();
  const M = mesh.matrixWorld.clone(); if (root) M.premultiply(root.matrixWorld.clone().invert());
  const n = mesh.geometry.attributes.position.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v); v.applyMatrix4(M); out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z; }
  return out;
}

/**
 * A feature's own vertices: those its move target (ears/…-trans-up and the like) shifts at full strength. A move
 * target shifts the whole feature by one amount and only feathers into the skin round it, so the full-strength core
 * is the feature itself (size targets are no use for this: they move far vertices most).
 */
export const HEAD_FEATURES = { ear: 'ears/r-ear-trans-up', nose: 'nose/nose-trans-up', mouth: 'mouth/mouth-trans-up', eyeL: 'eyes/l-eye-trans-up', eyeR: 'eyes/r-eye-trans-up', chin: 'chin/chin-height-incr' };
export function featureVerts(set, name, frac = 0.98) {
  const t = set.meshes.body.targets.get(name); if (!t) return [];
  let mx = 0; const len = [];
  for (let k = 0; k < t.idx.length; k++) { const l = Math.hypot(t.d[3 * k], t.d[3 * k + 1], t.d[3 * k + 2]); len.push(l); mx = Math.max(mx, l); }
  return [...t.idx].filter((_, k) => len[k] >= frac * mx);
}

/**
 * Measure a figure's head (rest pose). P: posedPositions(body mesh); set: the morph set (assets.morphs). The figure faces
 * +z, x to its left. -> { ns, sme, ssto, enen, exen, exex, alal, chch, zyzy, gogo, ear, earW } in mm, plus `at` (landmarks, metres).
 */
export function measureHead(P, set, F = HEAD_FEATURES) {
  const pts = (ids) => ids.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
  const by = (a, k, dir) => a.reduce((m, q) => (dir * q[k] > dir * m[k] ? q : m));
  const ext = (a, k) => by(a, k, 1)[k] - by(a, k, -1)[k];
  // nose: nasion the top of its midline, subnasale the bottom of its midline (under the tip, at the lip), width at the alae
  const nose = pts(featureVerts(set, F.nose)), mid = nose.filter((q) => Math.abs(q[0]) < 0.003);
  const nasion = by(mid, 1, 1), subn = by(mid.filter((q) => q[2] < by(mid, 2, 1)[2] - 0.004), 1, -1);
  // mouth: the corners are its widest points; stomion between them
  const mouth = pts(featureVerts(set, F.mouth)), chL = by(mouth, 0, 1), chR = by(mouth, 0, -1), sto = [0, (chL[1] + chR[1]) / 2, (chL[2] + chR[2]) / 2];
  // chin: the most-moved vertex of the chin-height target on the midline (menton)
  const chinT = set.meshes.body.targets.get(F.chin); let me = null, best = -1;
  for (let k = 0; k < chinT.idx.length; k++) { const i = chinT.idx[k]; if (Math.abs(P[3 * i]) > 0.003) continue; const l = Math.hypot(chinT.d[3 * k], chinT.d[3 * k + 1], chinT.d[3 * k + 2]); if (l > best) { best = l; me = [P[3 * i], P[3 * i + 1], P[3 * i + 2]]; } }
  // eyes: each eye's lids at full strength; the corners are their inner and outer extremes
  const eL = pts(featureVerts(set, F.eyeL)), eR = pts(featureVerts(set, F.eyeR));
  const exL = by(eL, 0, 1), enL = by(eL, 0, -1), exR = by(eR, 0, -1), enR = by(eR, 0, 1);
  const ear = pts(featureVerts(set, F.ear));
  // face widths, soft tissue: the widest the face gets in front of the ears, at the cheekbones (between the eye corners'
  // height and the subnasale) and at the jaw angles (between
  // 12 mm below the mouth and 12 mm above the chin, behind the ear's middle: approximate, it can miss the angle itself)
  const earFront = by(ear, 2, 1)[2], earMid = (earFront + by(ear, 2, -1)[2]) / 2, eyeY = (exL[1] + exR[1]) / 2;
  const n = P.length / 3, band = (y0, y1, z0) => { let lo = 0, hi = 0; for (let i = 0; i < n; i++) { const y = P[3 * i + 1]; if (y < y0 || y > y1 || P[3 * i + 2] < z0) continue; const x = P[3 * i]; if (x > hi) hi = x; if (x < lo) lo = x; } return hi - lo; };
  const zy = band(subn[1], eyeY, earFront), go = band(me[1] + 0.012, sto[1] - 0.012, earMid);
  const mm = (x) => +(x * 1000).toFixed(1), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return {
    ns: mm(nasion[1] - subn[1]), sme: mm(subn[1] - me[1]), ssto: mm(subn[1] - sto[1]),
    enen: mm(enL[0] - enR[0]), exen: mm((d(exL, enL) + d(exR, enR)) / 2), exex: mm(exL[0] - exR[0]),
    alal: mm(ext(nose, 0)), chch: mm(chL[0] - chR[0]), zyzy: mm(zy), gogo: mm(go), ear: mm(ext(ear, 1)), earW: mm(ext(ear, 2)),
    at: { nasion, subn, sto, me, exL, enL, exR, enR, chL, chR, earTop: by(ear, 1, 1), earBottom: by(ear, 1, -1) },
  };
}

/** How far a measurement set is from a norm, in standard deviations (per measure and the root mean square). */
export function normScore(m, norm) {
  const z = {}; let s = 0, n = 0;
  for (const k of Object.keys(MEASURES)) if (norm[k] && m[k] != null) { z[k] = +((m[k] - norm[k][0]) / norm[k][1]).toFixed(2); s += z[k] ** 2; n++; }
  return { z, rms: +Math.sqrt(s / Math.max(1, n)).toFixed(2) };
}
