// A townsman's and townswoman's body in the rig's neutral standing pose: the soldiers' way of lofting (body.mjs there),
// with bare forearms under rolled sleeves, a plain tunic or a long dress, an apron, and cap, hood or headscarf.
import { CASTLE_PEOPLE } from '../../kits/castle/soldiers/people/config.js';
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { loft, ring, rod, skin as weights, V3 } from '../castle_soldiers/gear.js';
import { fist } from '../castle_soldiers/body.mjs';

const T = CASTLE_PEOPLE.tone;
const { add, sub, mul } = V3;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const flat = (c, rx, rz, tone, skin, e = 2.3) => ({ c, u: [rx, 0, 0], v: [0, 0, rz], tone, skin, e });

/** J: neutral joints by name; b: bone index by name; level 0 near, 1 middle, 2 far; kind 'worker' | 'woman'. */
export function townBody(m, J, b, level, kind) {
  const woman = kind === 'woman';
  const one = (n) => [[b[n], 1]], mix = (n1, n2, k) => [[b[n1], 1 - k], [b[n2], k]];
  const hy = J.Hips[1], cloth = woman ? T.dress : T.tunic, under = woman ? T.dress : T.skirt;
  const torsoSkin = (p) => {
    const y = p[1];
    if (y < 1.2) return mix('Hips', 'Spine', ease((y - 1.03) / 0.16));
    if (y < 1.47 || Math.abs(p[0]) < 0.11) return mix('Spine', 'Spine1', ease((y - 1.22) / 0.16));
    return mix('Spine1', p[0] > 0 ? 'LeftShoulder' : 'RightShoulder', 0.45 * ease((Math.abs(p[0]) - 0.11) / 0.09));
  };
  // the skirt goes with the thigh on its side, and a long one with the shin below the knee
  const knee = J.LeftLeg[1];
  const skirtSkin = (p) => {
    const S = p[0] >= 0 ? 'Left' : 'Right', side = ease(Math.abs(p[0]) / 0.1);
    if (!woman) return mix('Hips', `${S}UpLeg`, 0.93 * ease((hy + 0.06 - p[1]) / 0.34) * (0.3 + 0.7 * side));
    // a long dress spreads a stride over its whole bell: it hangs from the hips, the legs only drawing its sides, its back
    // (which lies under her when she is down) going more with them than its front
    const rear = ease(-p[2] / 0.15), wideSide = ease(Math.abs(p[0]) / 0.24);
    return mix('Hips', `${S}UpLeg`, ease((hy + 0.06 - p[1]) / 0.5) * (0.16 + 0.36 * wideSide + 0.45 * rear + 0.12 * ease((0.55 - p[1]) / 0.35) * ease(p[2] / 0.15)));
  };
  const tr = (y, rx, rz, z, tone, e = 2.4) => flat([0, y, z], rx, rz, tone, torsoSkin, e);
  // (hers sits a little forward toward the hem, so that she lies on her back rather than in it)
  const sk = (y, rx, rz, tone = under) => flat([0, y, -0.008 + (woman ? 0.035 * ease((1 - y) / 0.6) : 0)], rx, rz, tone, skirtSkin, 2.2);
  const slim = woman ? 0.86 : 1;
  // ---- torso and skirt
  const hem = woman ? 0.1 : 0.66, wide = woman ? 0.33 : 0.232, deep = woman ? 0.25 : 0.174;
  if (level === 2) {
    loft(m, [sk(hem, wide, deep), flat([0, 1.1, 0], 0.15 * slim, 0.11, T.belt, one('Spine')), flat([0, 1.51, -0.01], 0.23 * slim, 0.12, cloth, one('Spine1'))], 4, { cap: [false, true] });
  } else if (level === 1) {
    loft(m, [tr(1.09, 0.165 * slim, 0.122, -0.012, T.belt), tr(1.15, 0.155 * slim, 0.118, -0.015, cloth), tr(1.4, 0.215 * slim, 0.145, -0.02, cloth), tr(1.52, 0.2 * slim, 0.112, -0.012, cloth), tr(1.6, 0.066, 0.062, 0.005, cloth)], 6, { cap: [false, true] });
    loft(m, woman ? [sk(hem, wide, deep), sk(0.55, 0.27, 0.212), sk(1.09, 0.165 * slim, 0.122)] : [sk(hem, wide, deep), sk(0.87, 0.2, 0.15), sk(1.09, 0.165, 0.122)], 6, { cap: [true, false] });
  } else {
    loft(m, [tr(1.05, 0.155 * slim, 0.11, -0.012, cloth), tr(1.28, 0.185 * slim, 0.138, -0.016, cloth), tr(1.41, 0.222 * slim, woman ? 0.158 : 0.148, -0.016, cloth), tr(1.5, 0.214 * slim, 0.122, -0.018, cloth), tr(1.555, 0.15 * slim, 0.092, -0.008, cloth, 2.2), tr(1.6, 0.064, 0.06, 0.008, cloth, 2)], 10, { cap: [false, true] });
    const be = (y, g) => flat([0, y, -0.012], 0.155 * slim + g, 0.114 + g, T.belt, torsoSkin, 2.4);
    loft(m, [be(1.06, 0.01), be(1.118, 0.01)], 10, { cap: [false, false] });
    // the skirt: soft folds, a turned hem, shut underneath
    const fold = (r, k, p) => (k % 2 && r.c[1] < 0.9 ? [p[0] * 0.91, p[1], r.c[2] + (p[2] - r.c[2]) * 0.91] : p);
    const rows = woman
      ? [sk(hem + 0.05, 0.2, 0.15, T.hem), sk(hem, wide - 0.02, deep - 0.015), sk(hem + 0.02, wide, deep), sk(0.34, 0.298, 0.232), sk(0.66, 0.246, 0.19), sk(0.94, 0.19, 0.148), sk(1.07, 0.158 * slim, 0.114)]
      : [sk(hem + 0.05, 0.15, 0.11, T.belt), sk(hem, wide - 0.018, deep - 0.012), sk(hem + 0.015, wide, deep), sk(0.82, 0.21, 0.158), sk(0.95, 0.188, 0.14), sk(1.07, 0.158, 0.114)];
    loft(m, rows, 10, { cap: [true, false], points: fold, tone: (r, k) => (k % 2 && r.tone === under && r.c[1] < 0.9 ? Math.round(r.tone * 0.86) : r.tone) });
  }
  apron(m, b, level, woman, torsoSkin, skirtSkin);
  // ---- legs: hose and boots (a long dress shows only the boots)
  for (const [S, sx] of [['Left', 1], ['Right', -1]]) {
    const up = `${S}UpLeg`, lo = `${S}Leg`, ft = `${S}Foot`, x = J[ft][0], k = J[lo], ank = J[ft];
    const shin = (y, rx, rz, tone) => flat([x, y, -0.006], rx, rz, tone, y > k[1] + 0.06 ? one(up) : y < k[1] - 0.06 ? one(lo) : mix(up, lo, (k[1] + 0.06 - y) / 0.12), 2.2);
    const sole = ank[1] - 0.078;
    if (level === 2) {
      if (!woman) loft(m, [flat([x, 0, 0.03], 0.066, 0.095, T.boot, one(ft)), flat([x, k[1], 0], 0.07, 0.07, T.hose, mix(up, lo, 0.6)), flat([x * 0.95, 0.85, 0], 0.085, 0.085, T.hose, one(up))], 3, { cap: [false, false] });
      else loft(m, [flat([x, 0, 0.04], 0.055, 0.09, T.boot, one(ft)), flat([x, 0.16, 0], 0.05, 0.05, T.boot, one(ft))], 3, { cap: [false, true] });
    } else if (level === 1) {
      if (!woman) loft(m, [shin(0.085, 0.056, 0.062, T.boot), shin(0.36, 0.082, 0.086, T.boot), shin(0.84, 0.095, 0.1, T.hose)], 5, { cap: [false, false] });
      else loft(m, [shin(k[1], 0.056, 0.06, T.hose), shin(0.08, 0.05, 0.056, T.boot)], 3, { cap: [false, false] });
      loft(m, [flat([x, sole, 0.04], 0.064, 0.135, T.boot, one(ft), 3), flat([x, sole + 0.12, 0], 0.056, 0.068, T.boot, one(ft), 2.4)], 5);
    } else {
      if (!woman) {
        loft(m, [shin(0.8, 0.092, 0.096, T.hose), shin(k[1], 0.066, 0.072, T.hose), shin(0.4, 0.075, 0.084, T.hose), shin(0.3, 0.062, 0.07, T.hose)], 6, { cap: [false, false] });
        loft(m, [shin(0.325, 0.064, 0.072, T.boot), shin(0.322, 0.082, 0.09, T.boot), shin(0.28, 0.072, 0.08, T.boot), shin(0.065, 0.06, 0.068, T.boot)], 6, { cap: [false, false] });
      // hose under the dress, so a kicked-up heel is still on a leg
      } else loft(m, [shin(k[1], 0.056, 0.062, T.hose), shin(0.24, 0.052, 0.058, T.boot), shin(0.065, 0.054, 0.062, T.boot)], 6, { cap: [false, false] });
      const f = (z, w, h) => ({ c: [x + sx * 0.012 * ease(z / 0.2), sole + h, z], u: [w, 0, 0], v: [0, h, 0], e: 3, tone: T.boot, skin: one(ft) });
      loft(m, [f(-0.08, 0.04, 0.042), f(-0.04, 0.062, 0.058), f(0.1, 0.064, 0.042), f(0.18, 0.034, 0.022)], 6);
    }
    // ---- arm: a full sleeve rolled above the elbow (the woman's to the forearm), then bare skin and a closed hand
    const arm = `${S}Arm`, fore = `${S}ForeArm`, hand = `${S}Hand`, sh = J[arm], el = J[fore], wr = J[hand];
    const d1 = sub(el, sh), d2 = sub(wr, el);
    const ar = (from, d, q, r, tone, skin) => ring(add(from, mul(d, q)), mul(d, -1), r * slim, r * slim * 0.96, { tone, skin, side: [1, 0, 0] });
    const sleeve = woman ? T.dress : T.sleeve, rolled = woman ? 0.42 : 0.02;
    const root = { c: [sx * 0.1 * slim, 1.45, -0.012], u: [0.02 * sx, -0.055, 0], v: [0, 0, 0.066], tone: sleeve, skin: mix('Spine1', `${S}Shoulder`, 0.5) };
    // inside the fist: the arm runs on into it, so no light shows at the wrist whichever way the hand is turned
    const grip = fist(J, S), into = () => ({ c: add(wr, mul(sub(grip, wr), 0.75)), u: [0.028 * slim, 0, 0], v: [0, 0, -0.028 * slim * sx * sx], tone: T.skin, skin: one(hand) });
    if (level === 2) {
      loft(m, [ar(sh, d1, -0.02, 0.088, sleeve, one(arm)), ar(el, d2, 1.25, 0.052, T.skin, one(fore))], 3, { cap: [false, false] });
      continue;
    }
    if (level === 1) {
      loft(m, [ar(sh, d1, -0.04, 0.084, sleeve, mix(arm, `${S}Shoulder`, 0.35)), ar(el, d2, 0, 0.064, sleeve, mix(arm, fore, 0.5)), ar(el, d2, 0.92, 0.042, T.skin, mix(fore, hand, 0.4)), into()], woman ? 4 : 5, { cap: [true, false] });
    } else {
      loft(m, [root, ar(sh, d1, -0.14, 0.05, sleeve, mix(`${S}Shoulder`, arm, 0.5)), ar(sh, d1, -0.05, 0.075, sleeve, mix(`${S}Shoulder`, arm, 0.6)), ar(sh, d1, 0.08, 0.082, sleeve, mix(`${S}Shoulder`, arm, 0.8)), ar(sh, d1, 0.3, 0.074, sleeve, one(arm)), ar(sh, d1, 0.75, 0.064, sleeve, one(arm)), ...(woman
        ? [ar(el, d2, 0, 0.058, sleeve, mix(arm, fore, 0.5)), ar(el, d2, rolled, 0.054, sleeve, one(fore))]
        : [ar(el, d2, -0.06, 0.062, sleeve, mix(arm, fore, 0.4))])], 6, { cap: [false, true] });
      // the roll itself, a fat band
      const rr = (q, r) => ar(el, d2, rolled + q, r, sleeve, q < 0.05 && !woman ? mix(arm, fore, 0.55) : one(fore));
      loft(m, [rr(-0.08, 0.062), rr(0, 0.074), rr(0.1, 0.054)], 6, { cap: [false, false] });
      loft(m, [ar(el, d2, rolled, 0.049, T.skin, mix(arm, fore, woman ? 1 : 0.6)), ar(el, d2, Math.max(0.35, rolled + 0.15), 0.052, T.skin, one(fore)), ar(el, d2, 0.7, 0.043, T.skin, one(fore)), ar(el, d2, 0.93, 0.036, T.skin, mix(fore, hand, 0.4)), into()], 6, { cap: [false, false] });
    }
    const c = fist(J, S), g = CASTLE_SOLDIERS.big.hand * slim, h1 = one(hand);
    const fr = (dz, rx, ry, dx = 0) => ({ c: [c[0] + dx * sx * g, c[1], c[2] + dz * g], u: [rx * g, 0, 0], v: [0, ry * g, 0], e: 3, tone: T.skin, skin: h1 });
    if (level === 1) { loft(m, [fr(-0.05, 0.032, 0.046), fr(0.05, 0.032, 0.046)], 4); continue; }
    loft(m, [fr(-0.052, 0.022, 0.034), fr(-0.036, 0.038, 0.052, 0.002), fr(0.03, 0.04, 0.052, 0.002), fr(0.05, 0.026, 0.038)], 6);
    const th = (p, r) => ({ c: [c[0] + p[0] * sx * g, c[1] + p[1] * g, c[2] + p[2] * g], u: [r * g, 0, 0], v: [0, r * g * 0.9, 0], e: 2.4, tone: T.skin, skin: h1 });
    loft(m, [th([-0.014, 0.033, -0.005], 0.021), th([-0.036, 0, 0.048], 0.018), th([-0.024, -0.025, 0.062], 0.011)], 3, { cap: [false, true] });
  }
  head(m, J, b, level, woman);
}

/** An apron: a curved panel just proud of the front, a bib on the man's, a waist band on both. */
function apron(m, b, level, woman, torsoSkin, skirtSkin) {
  if (level === 2) return;
  // [y, half width, z of the middle]
  const rows = woman ? [[1.08, 0.112, 0.115], [0.94, 0.14, 0.153], [0.76, 0.16, 0.186], [0.52, 0.18, 0.218], [0.44, 0.188, 0.246]] : [[1.38, 0.09, 0.14], [1.25, 0.095, 0.132], [1.09, 0.13, 0.118], [0.95, 0.15, 0.148], [0.82, 0.16, 0.168], [0.62, 0.165, 0.196]];
  const use = level ? [rows[0], rows[2], rows[rows.length - 1]] : rows, cols = level ? 2 : 4;
  const ids = use.map(([y, w, z], i) => Array.from({ length: cols + 1 }, (_, c) => {
    const u = (c / cols) * 2 - 1, p = [u * w, y, z - 0.052 * u * u];
    const s = y > 1.1 ? torsoSkin(p) : skirtSkin(p);
    return m.verts.push({ p, ...weights(s), tone: i === use.length - 1 && !level ? Math.round(T.apron * 0.8) : T.apron }) - 1;
  }));
  for (let i = 0; i + 1 < use.length; i++) for (let c = 0; c < cols; c++) m.tris.push([ids[i][c], ids[i + 1][c + 1], ids[i][c + 1]], [ids[i][c], ids[i + 1][c], ids[i + 1][c + 1]]);
}

/** Head, neck, face, and the cap and hung hood (worker) or headscarf (woman). */
function head(m, J, b, level, woman) {
  const k = CASTLE_SOLDIERS.big.head * (woman ? 0.96 : 1), hj = J.Head[1], one = [[b.Head, 1]], z = 0.035;
  const r = (y, rx, front, back, e = 2.2, tone = T.skin, s = one) => flat([0, hj + y * k, z + ((front - back) / 2) * k], rx * k, ((front + back) / 2) * k, tone, s, e);
  const top = woman ? T.scarf : T.cap;
  if (level === 2) {
    loft(m, [r(-0.1, 0.05, 0.06, 0.06), r(0.02, 0.11, 0.11, 0.11, 2, T.skin), r(0.17, 0.02, 0.02, 0.03, 2, top)], 4, { cap: [false, false] });
    return;
  }
  const neck = (y, rad, zz, s) => flat([0, y, zz], rad, rad, T.skin, s, 2);
  if (level === 1) {
    loft(m, [neck(1.55, 0.06, 0, [[b.Spine1, 1]]), r(-0.075, 0.056, 0.082, 0.04), r(0, 0.078, 0.092, 0.084), r(0.08, 0.082, 0.09, 0.092), r(0.145, 0.02, 0.02, 0.03)], 5, { cap: [false, true] });
  } else {
    loft(m, [neck(1.565, 0.062, 0.002, [[b.Spine1, 1]]), neck(1.62, 0.052, 0.01, [[b.Neck, 1]]), neck(hj - 0.03, 0.055, 0.016, [[b.Head, 0.6], [b.Neck, 0.4]])], 5, { cap: [false, false] });
    loft(m, [r(-0.09, 0.03, 0.072, -0.008), r(-0.066, 0.056, 0.09, 0.022, 2.7), r(-0.04, 0.061, 0.084, 0.052, 2.6), r(-0.012, 0.078, 0.092, 0.074, 3), r(0.012, 0.074, 0.068, 0.084), r(0.027, 0.078, 0.07, 0.088), r(0.035, 0.086, 0.102, 0.092, 3), r(0.08, 0.082, 0.088, 0.093), r(0.135, 0.05, 0.05, 0.062), r(0.155, 0.006, 0.006, 0.01)], 10, { cap: [true, false] });
    const n = (y, w, d, zz) => ({ c: [0, hj + y * k, z + zz * k], u: [w * k, 0, 0], v: [0, 0, d * k], e: 2, turn: Math.PI / 2, tone: T.skin, skin: one });
    loft(m, [n(0.028, 0.012, 0.013, 0.086), n(-0.022, woman ? 0.02 : 0.025, 0.028, 0.09), n(-0.036, 0.015, 0.015, 0.084)], 4);
    for (const x of [-0.032, 0.032]) {
      const e = (zz, w, h) => ({ c: [x * k, hj + 0.012 * k, z + zz * k], u: [w * k, 0, 0], v: [0, h * k, 0], e: 2, tone: T.belt, skin: one });
      loft(m, [e(0.068, 0.015, 0.008), e(0.08, 0.008, 0.005)], 4, { cap: [false, false] });
    }
  }
  if (woman) {
    // the scarf: close over the crown, open round the face, knotted at the nape with a tail down the back
    const c = (y, rx, front, back) => r(y, rx, front, back, 2.3, T.scarf);
    const face = (ring_, j, p) => { const low = ring_.c[1] < hj + 0.07 * k, ahead = p[2] > z + 0.015; return low && ahead ? [p[0], p[1], z + 0.015] : p; };
    loft(m, [c(-0.085, 0.084, 0.04, 0.09), c(-0.02, 0.106, 0.064, 0.126), c(0.066, 0.108, 0.106, 0.128), c(0.092, 0.106, 0.116, 0.124), c(0.155, 0.076, 0.08, 0.09), c(0.183, 0.001, 0.001, 0.001)], level ? 6 : 12, { cap: [false, false], points: face });
    // its drape: out over the shoulders from the nape, open at the throat, and a point down the back
    const d = (y, rx, rz, zz, s) => flat([0, y, zz], rx, rz, T.scarf, s, 2.1);
    const open = (ring_, j, p) => (p[2] > 0.02 && Math.abs(p[0]) < 0.07 ? [p[0], p[1], 0.02] : p);
    loft(m, [d(hj - 0.02, 0.088, 0.078, -0.03, one), d(1.62, 0.115, 0.096, -0.028, [[b.Neck, 1]]), d(1.545, 0.205, 0.132, -0.02, [[b.Spine1, 1]]), d(1.47, 0.215, 0.142, -0.022, [[b.Spine1, 1]])], level ? 5 : 12, { cap: [false, false], points: open });
    const t = (y, zz, w) => ({ c: [0, y, zz], u: [w, 0, 0], v: [0, 0.012, 0.016], e: 2.4, tone: T.scarf, skin: [[b.Spine1, 1]] });
    loft(m, [t(1.5, -0.175, 0.14), t(1.3, -0.185, 0.008)], level ? 3 : 6, { cap: [false, true] });
    return;
  }
  // hair at the back and sides, a soft cap with a short peak
  loft(m, [r(-0.06, 0.07, 0.0, 0.09, 2.4, T.hair), r(0.02, 0.09, 0.005, 0.104, 2.4, T.hair), r(0.085, 0.093, 0.02, 0.105, 2.4, T.hair)], level ? 5 : 7, { cap: [false, false] });
  const c = (y, rx, front, back, tone = T.cap) => r(y, rx, front, back, 2.2, tone);
  loft(m, [c(0.064, 0.097, 0.106, 0.106, T.hood), c(0.082, 0.107, 0.118, 0.12, T.hood), c(0.098, 0.099, 0.104, 0.112), c(0.155, 0.098, 0.082, 0.13), c(0.19, 0.068, 0.02, 0.135), c(0.176, 0.001, -0.119, 0.121)], level ? 5 : 10, { cap: [true, false] });
  if (level) return;
  // the hood pushed back: a roll round the neck and its point down the back
  const h = (y, rx, rz, zz, s = [[b.Spine1, 1]]) => flat([0, y, zz], rx, rz, T.hood, s, 2.2);
  loft(m, [h(1.53, 0.15, 0.115, -0.014), h(1.572, 0.165, 0.128, -0.016), h(1.612, 0.098, 0.092, -0.006), h(1.598, 0.068, 0.064, 0.006)], 8, { cap: [false, false] });
  loft(m, [h(1.59, 0.1, 0.04, -0.11), h(1.5, 0.115, 0.04, -0.17), h(1.36, 0.012, 0.012, -0.185)], 6, { cap: [false, true] });
}

export { rod };
