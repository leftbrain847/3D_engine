// Head and face measurements in millimetres, on a built figure at rest, against published adult norms. Landmarks come
// from the morph set itself: each feature's targets move exactly that feature's vertices (the ear targets the ear, the
// mouth targets the mouth), so a landmark is the extreme or centre of the vertices a target moves most. Used by the
// close-up lab (measure readout) and tools/head_fit.mjs (fitting sliders to a norm).
import * as THREE from 'three';

/**
 * Norms, mm (mean, sd). Faces: Kenyan-face study, PMC6384287 (Tables 2, 3), its North American White (NAW) and African
 * American (AA) columns and its Kenyan sample, adult males and females (Table 3 for the women's linear measures, Table
 * 5 their angles; the women's zy-zy and go-go from Table 6's Kenyan mean and differences, as for the men). Face widths zy-zy and go-go: the same paper's full table, which gives the Kenyan
 * mean and SD and the Kenyan-minus-NAW and Kenyan-minus-AA differences; NAW and AA means are derived from those, and
 * their SDs borrow the Kenyan SD (the table repeats it). Profile angles (degrees): the paper's angle table, n = 50 per
 * comparison group. Lips ahead of the subnasale-to-chin line (ulp, llp): Legan and Burstone's soft-tissue analysis,
 * 3 ± 1 and 2 ± 1 mm, from white adults, so used for the NAW norms only (as quoted in PMC3606791). Ears: no primary table could be opened; about 60 mm long and 30 mm wide
 * for adult males comes from search excerpts of PMC10775136 (Saudi adults) and is marked unverified; the women's
 * 57 x 29 mm is the same scaled by the face's female/male size and is a guess. East Asian women (hk_f): only the eyes,
 * from a 3D study of Hong Kong Chinese young adults (PMC3730197, Table 2: en-en 38.27 ± 2.61, ex-ex 88.39 ± 3.74, eye
 * width the mean of both eyes); the rest of that face is left to its seed.
 * Nose tip protrusion (snprn, subnasale to pronasale, straight-line), the one front-to-back depth measured here:
 * white adults, Farkas's North American Caucasian norm as quoted in PMC3139855 Table 1 (male 20.6 ± 2.2, female
 * 19.3 ± 1.9, n = 50). African American: Porter and Olson 2003 (Plast Reconstr Surg, 107 women aged 18-30) give
 * tip protrusion / nose height index 33.8; times the norm's own nose height that is 16.5 mm (women) and, applying
 * the women's index to men (a guess), 17.5 mm; their SDs borrow Farkas's (a guess). hk_f: 15.4 ± 1.8, the lowest
 * female mean among PMC3139855 Table 1's non-Caucasian columns (which Asian sample it is could not be confirmed:
 * a stand-in lower bound, not a Hong Kong measurement).
 */
export const HEAD_NORMS = {
  naw_m: { label: 'North American White, male', snprn: [20.6, 2.2], ns: [54.8, 3.3], sme: [72.6, 4.5], ssto: [22.3, 2.1], stosl: [19.7, 2.1], enen: [33.3, 2.7], exen: [31.3, 1.3], exex: [91.2, 3.0], alal: [34.9, 2.1], chch: [54.5, 3.0], zyzy: [139.1, 4.6], gogo: [105.6, 5.9], nla: [99.8, 11.8], lma: [113.5, 20.7], ulp: [3, 1], llp: [2, 1], ear: [60.5, 5], earW: [30.5, 5] },
  aa_m: { label: 'African American, male', snprn: [17.5, 2.2], ns: [51.9, 3.0], sme: [78.9, 6.7], ssto: [26.1, 2.5], stosl: [22.5, 1.9], enen: [35.8, 2.8], exen: [32.9, 1.7], exex: [96.8, 4.5], alal: [44.1, 3.4], chch: [54.6, 4.1], zyzy: [138.7, 4.6], gogo: [104.2, 5.9], nla: [71.4, 14.5], lma: [101.5, 17.7], ear: [60.5, 5], earW: [30.5, 5] },
  ke_m: { label: 'Kenyan, male', ns: [51.0, 1.9], sme: [76.4, 3.6], ssto: [25.5, 1.3], stosl: [22.5, 1.9], enen: [32.2, 1.9], exen: [34.0, 3.4], exex: [98.2, 3.5], alal: [43.2, 3.8], chch: [55.9, 3.3], zyzy: [133.8, 4.6], gogo: [106.6, 5.9], nla: [85.5, 10.1], lma: [128.2, 10.8], ear: [60.5, 5], earW: [30.5, 5] },
  aa_f: { label: 'African American, female', snprn: [16.5, 1.9], ns: [48.8, 3.7], sme: [71.5, 5.2], ssto: [24.5, 3.0], stosl: [20.2, 2.4], enen: [34.4, 0.5], exen: [32.2, 2.0], exex: [92.9, 5.3], alal: [40.1, 3.2], chch: [53.6, 4.0], zyzy: [130.5, 3.5], gogo: [96.7, 2.9], nla: [73.9, 14.5], lma: [101.6, 18.0], ear: [57, 5], earW: [29, 5] },
  ke_f: { label: 'Kenyan, female', ns: [47.6, 3.1], sme: [69.5, 4.8], ssto: [24.0, 2.5], stosl: [20.7, 1.1], enen: [32.1, 1.4], exen: [33.7, 1.5], exex: [94.4, 4.9], alal: [40.7, 3.7], chch: [52.0, 4.0], zyzy: [130.1, 3.5], gogo: [96.8, 2.9], nla: [85.2, 13.8], lma: [116.9, 21.1], ear: [57, 5], earW: [29, 5] },
  hk_f: { label: 'Hong Kong Chinese, female (eyes, nose tip)', snprn: [15.4, 1.8], enen: [38.3, 2.6], exex: [88.4, 3.7], exen: [25.7, 1.8] },
  naw_f: { label: 'North American White, female', snprn: [19.3, 1.9], ns: [50.6, 3.1], sme: [64.3, 4.0], ssto: [20.1, 2.0], stosl: [17.8, 4.7], enen: [31.8, 2.3], exen: [30.7, 1.2], exex: [87.8, 3.2], alal: [31.4, 2.0], chch: [50.2, 3.5], zyzy: [130.0, 3.5], gogo: [94.5, 2.9], nla: [104.2, 9.8], lma: [121.4, 14.4], ulp: [3, 1], llp: [2, 1], ear: [57, 5], earW: [29, 5] },
};
export const MEASURES = {
  ns: 'Nose height (nasion to subnasale)', sme: 'Lower face (subnasale to chin)', ssto: 'Upper lip (subnasale to mouth)', stosl: 'Lower lip (mouth to labiomental fold)',
  enen: 'Inner eye corners apart', exen: 'Eye width', exex: 'Outer eye corners apart', alal: 'Nose width', chch: 'Mouth width', snprn: 'Nose tip protrusion (subnasale to nose tip)',
  zyzy: 'Cheekbone width (zygion to zygion)', gogo: 'Jaw-angle width (gonion to gonion)',
  nla: 'Nose-to-lip angle (nasolabial, °)', ulp: 'Upper lip ahead of the nose-chin line', llp: 'Lower lip ahead of the nose-chin line', lma: 'Lip-to-chin angle (labiomental, °)', ear: 'Ear length', earW: 'Ear width',
};

/**
 * The vertex positions of a skinned mesh at its current pose, metres, in the space of `root` (the figure; default world).
 * Only the head mesh's own vertices: a face split finer (src/face_subdiv.js) adds its new ones after them, and the
 * norms are measured on the head mesh's own.
 */
export function posedPositions(mesh, root = null) {
  mesh.updateWorldMatrix(true, false); mesh.skeleton?.update();
  const M = mesh.matrixWorld.clone(); if (root) M.premultiply(root.matrixWorld.clone().invert());
  const n = mesh.geometry.userData.subdiv?.verts[0] ?? mesh.geometry.attributes.position.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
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
 * +z, x to its left. -> { ns, sme, ssto, stosl, enen, exen, exex, alal, chch, zyzy, gogo, ear, earW } in mm, nla and lma in degrees, plus `at` (landmarks, metres).
 */
/** A midline outline (points sorted by height) without the stray vertices inside the head that a sparse millimetre
 * slice can pick up (the mouth's inside, under the chin): drop any point well behind both of its neighbours. */
function outline(points, gap = 0.006) {
  let a = [...points].sort((p, q) => p[1] - q[1]), changed = true;
  while (changed) { changed = false; a = a.filter((q, i) => { const bad = i > 0 && i < a.length - 1 && q[2] < Math.min(a[i - 1][2], a[i + 1][2]) - gap; changed ||= bad; return !bad; }); }
  return a;
}

export function measureHead(P, set, F = HEAD_FEATURES) {
  const pts = (ids) => ids.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
  const by = (a, k, dir) => a.reduce((m, q) => (dir * q[k] > dir * m[k] ? q : m));
  const ext = (a, k) => by(a, k, 1)[k] - by(a, k, -1)[k];
  // nose: nasion the top of its midline, subnasale the bottom of its midline (under the tip, at the lip), width at the alae
  const nose = pts(featureVerts(set, F.nose)), mid = nose.filter((q) => Math.abs(q[0]) < 0.003);
  const nasion = by(mid, 1, 1), subn = by(mid.filter((q) => q[2] < by(mid, 2, 1)[2] - 0.004), 1, -1);
  // mouth: the corners are its widest points; stomion between them
  const mouth = pts(featureVerts(set, F.mouth)), chL = by(mouth, 0, 1), chR = by(mouth, 0, -1), sto = [0, (chL[1] + chR[1]) / 2, (chL[2] + chR[2]) / 2]; // refined below
  // chin: menton is the bottom of the chin in profile. Walk the face's midline outline (the frontmost vertex at each
  // height, from 10 to 100 mm below the mouth and no more than 60 mm behind the subnasale, so the neck and the mouth's inside are out)
  // and take the point furthest down-and-forward, weighting down 2:1, where the chin turns under toward the neck.
  const prof = new Map(), n0 = P.length / 3;
  for (let i = 0; i < n0; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
    if (Math.abs(x) > 0.003 || y > sto[1] - 0.01 || y < sto[1] - 0.1 || z < subn[2] - 0.06) continue;
    const k = Math.round(y * 1000); if (!prof.has(k) || prof.get(k)[2] < z) prof.set(k, [x, y, z]);
  }
  const me = outline(prof.values()).reduce((m, q) => (-2 * q[1] + q[2] > -2 * m[1] + m[2] ? q : m));
  // eyes: each eye's lids at full strength; the corners are their inner and outer extremes
  const eL = pts(featureVerts(set, F.eyeL)), eR = pts(featureVerts(set, F.eyeR));
  const exL = by(eL, 0, 1), enL = by(eL, 0, -1), exR = by(eR, 0, -1), enR = by(eR, 0, 1);
  const ear = pts(featureVerts(set, F.ear));
  // face widths, soft tissue: the widest the face gets in front of the ears (5 mm clear of the ear's front, so not the ear itself), at the cheekbones (between the eye corners'
  // height and the subnasale) and at the jaw angles (between
  // 12 mm below the mouth and 12 mm above the chin, behind the ear's middle: approximate, it can miss the angle itself)
  const earFront = by(ear, 2, 1)[2], earMid = (earFront + by(ear, 2, -1)[2]) / 2, eyeY = (exL[1] + exR[1]) / 2;
  const n = P.length / 3, band = (y0, y1, z0) => { let lo = [0, 0, 0], hi = [0, 0, 0]; for (let i = 0; i < n; i++) { const y = P[3 * i + 1]; if (y < y0 || y > y1 || P[3 * i + 2] < z0) continue; const q = [P[3 * i], y, P[3 * i + 2]]; if (q[0] > hi[0]) hi = q; if (q[0] < lo[0]) lo = q; } return [hi, lo]; };
  const [zyL, zyR] = band(subn[1], eyeY, earFront + 0.005), [goL, goR] = band(me[1] + 0.012, sto[1] - 0.012, earMid);
  const alL = by(nose, 0, 1), alR = by(nose, 0, -1);
  // profile angles on the midline outline (the frontmost vertex each millimetre, from the chin to the nasion)
  const out = new Map(), under = new Map();
  for (let i = 0; i < n0; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
    if (Math.abs(x) > 0.003 || z < subn[2] - 0.06) continue;
    if (y >= me[1] - 0.002 && y <= nasion[1]) { const k = Math.round(y * 1000); if (!out.has(k) || out.get(k)[2] < z) out.set(k, [x, y, z]); }
  }
  const line = outline(out.values()), top = (y0, y1, dir = 1) => line.filter((q) => q[1] > y0 && q[1] < y1).reduce((m, q) => (m == null || dir * q[2] > dir * m[2] ? q : m), null);
  // stomion: where the lips meet on the midline (the deepest point of the outline between the lips), not the corners'
  // height, which a smile or a frown moves
  let ls = top(sto[1], subn[1]), li = top(sto[1] - 0.025, sto[1]);
  const gap = top(li[1] - 1e-4, ls[1] + 1e-4, -1); if (gap) { sto[1] = gap[1]; sto[2] = gap[2]; ls = top(sto[1], subn[1]); li = top(sto[1] - 0.025, sto[1]); }
  const prn = top(subn[1], nasion[1]);
  // soft pogonion: the chin's most forward point (at least 15 mm under the lower lip); the labiomental fold: the
  // deepest point between them
  const pog = top(me[1] - 1e-4, li[1] - 0.015) || me, sm = top(pog[1], li[1], -1) || pog;
  // the columella: the underside of the nose from the subnasale toward the tip (lowest vertex each millimetre forward)
  for (let i = 0; i < n0; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
    if (Math.abs(x) > 0.003 || y < subn[1] - 0.002 || y > prn[1] || z < subn[2] + 0.002 || z > prn[2] - 0.003) continue;
    const k = Math.round(z * 1000); if (!under.has(k) || under.get(k)[1] > y) under.set(k, [x, y, z]);
  }
  const U = [...under.values()]; let sz = 0, sy = 0, szz = 0, szy = 0;
  for (const q of U) { sz += q[2]; sy += q[1]; szz += q[2] * q[2]; szy += q[2] * q[1]; }
  const slope = U.length > 1 ? (U.length * szy - sz * sy) / (U.length * szz - sz * sz || 1) : 0;
  const ang = (o, a, b) => { const u = [a[1] - o[1], a[2] - o[2]], v = [b[1] - o[1], b[2] - o[2]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) * 180 / Math.PI; };
  const cm = [0, subn[1] + slope * 0.01, subn[2] + 0.01];
  const nla = ang(subn, cm, ls), lma = ang(sm, li, pog);
  // lip protrusion: how far each lip stands ahead of the subnasale-to-soft-pogonion line (profile plane, + forward)
  const ahead = (q) => { const dy = pog[1] - subn[1], dz = pog[2] - subn[2], L = Math.hypot(dy, dz); return ((q[2] - subn[2]) * dy - (q[1] - subn[1]) * dz) / L * -Math.sign(-dy); };
  const mm = (x) => +(x * 1000).toFixed(1), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return {
    ns: mm(nasion[1] - subn[1]), sme: mm(subn[1] - me[1]), ssto: mm(subn[1] - sto[1]),
    enen: mm(enL[0] - enR[0]), exen: mm((d(exL, enL) + d(exR, enR)) / 2), exex: mm(exL[0] - exR[0]),
    alal: mm(alL[0] - alR[0]), chch: mm(chL[0] - chR[0]), zyzy: mm(zyL[0] - zyR[0]), gogo: mm(goL[0] - goR[0]), stosl: mm(sto[1] - sm[1]), snprn: mm(d(subn, prn)), nla: +nla.toFixed(1), lma: +lma.toFixed(1), ulp: mm(ahead(ls)), llp: mm(ahead(li)), ear: mm(ext(ear, 1)), earW: mm(ext(ear, 2)),
    at: { nasion, subn, sto, me, prn, ls, li, sm, pog, exL, enL, exR, enR, chL, chR, alL, alR, zyL, zyR, goL, goR, earTop: by(ear, 1, 1), earBottom: by(ear, 1, -1), earFront: by(ear, 2, 1), earBack: by(ear, 2, -1) },
  };
}

/** How far a measurement set is from a norm, in standard deviations (per measure and the root mean square). */
export function normScore(m, norm) {
  const z = {}; let s = 0, n = 0;
  for (const k of Object.keys(MEASURES)) if (norm[k] && m[k] != null) { z[k] = +((m[k] - norm[k][0]) / norm[k][1]).toFixed(2); s += z[k] ** 2; n++; }
  return { z, rms: +Math.sqrt(s / Math.max(1, n)).toFixed(2) };
}

/**
 * How far the brow stands ahead of the nose's root in profile (mm): the soft glabella (the midline's most forward point
 * up to 25 mm above the soft nasion) minus the soft nasion (the midline's deepest point from 10 mm over the nose tip to
 * 20 mm over the nose's top). P: posedPositions; m: measureHead(P, ...). Midline = within 4 mm of x 0, at most 25 mm
 * behind the nose's top (so not the eyes or the inside of the head).
 */
export function browDepth(P, m) {
  const n = P.length / 3, prof = new Map();
  for (let i = 0; i < n; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
    if (Math.abs(x) > 0.004 || y < m.at.prn[1] || y > m.at.nasion[1] + 0.05 || z < m.at.nasion[2] - 0.025) continue;
    const k = Math.round(y * 1000); if (!prof.has(k) || prof.get(k)[2] < z) prof.set(k, [x, y, z]);
  }
  const line = [...prof.values()];
  const nas = line.filter((q) => q[1] > m.at.prn[1] + 0.01 && q[1] < m.at.nasion[1] + 0.02).reduce((a, q) => (q[2] < a[2] ? q : a));
  const gl = line.filter((q) => q[1] > nas[1] && q[1] < nas[1] + 0.025).reduce((a, q) => (q[2] > a[2] ? q : a));
  return +((gl[2] - nas[2]) * 1000).toFixed(1);
}
