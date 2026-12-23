// The soldier's body in the rig's neutral standing pose: lofted through rings placed on the engine skeleton's joints, so
// every part is a clean closed shape with the weights it should have. Moulded plastic: belted tunic over thick legs,
// boots, closed fists round whatever they hold, a plain face with brow, nose and chin.
import { ARMY } from '../config.js';
import { loft, ring, V3 } from '../gear.js';

const T = ARMY.tone;
const { add, sub, mul, norm } = V3;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** A ring lying flat: centre, half-width (x), half-depth (z). */
const flat = (c, rx, rz, tone, skin, e = 2.3) => ({ c, u: [rx, 0, 0], v: [0, 0, rz], tone, skin, e });

/** Where a fist's middle is in the neutral pose, and the hand's own direction: side 'Left' | 'Right', J: neutral joints. */
export function fist(J, side) {
  const w = J[`${side}Hand`], d = norm([0, -1, 0.14]);
  return add(w, mul(d, 0.062));
}

/** J: neutral joints by name; b: bone index by name; level 0 near, 1 middle, 2 far; kind 'spear' | 'sword' | 'archer'. */
export function body(m, J, b, level, kind) {
  const one = (n) => [[b[n], 1]], mix = (n1, n2, k) => [[b[n1], 1 - k], [b[n2], k]];
  const mailed = kind !== 'archer', chestTone = mailed ? T.mail : T.tunic;
  const hy = J.Hips[1];
  // ---- torso: hips to neck
  const torsoSkin = (p) => {
    const y = p[1];
    if (y < 1.2) return mix('Hips', 'Spine', ease((y - 1.03) / 0.16));
    if (y < 1.47 || Math.abs(p[0]) < 0.11) return mix('Spine', 'Spine1', ease((y - 1.22) / 0.16));
    return mix('Spine1', p[0] > 0 ? 'LeftShoulder' : 'RightShoulder', 0.45 * ease((Math.abs(p[0]) - 0.11) / 0.09));
  };
  const tr = (y, rx, rz, z, tone, e = 2.5) => flat([0, y, z], rx, rz, tone, torsoSkin, e);
  // ---- skirt: belt to above the knee, the lower part going with the thigh on its side
  const skirtSkin = (p) => {
    const down = ease((hy + 0.06 - p[1]) / 0.34), side = ease((Math.abs(p[0]) - 0.0) / 0.1);
    return mix('Hips', p[0] >= 0 ? 'LeftUpLeg' : 'RightUpLeg', 0.93 * down * (0.35 + 0.65 * side));
  };
  const sk = (y, rx, rz, tone = T.skirt) => flat([0, y, -0.008], rx, rz, tone, skirtSkin, 2.3);
  if (level === 2) {
    loft(m, [flat([0, 0.66, 0], 0.23, 0.17, T.skirt, skirtSkin), flat([0, 1.1, 0], 0.15, 0.11, T.belt, one('Spine')), flat([0, 1.5, -0.01], 0.23, 0.12, chestTone, one('Spine1'))], 5, { cap: [false, true] });
  } else if (level === 1) {
    loft(m, [tr(1.09, 0.158, 0.118, -0.012, T.belt), tr(1.15, 0.15, 0.112, -0.015, chestTone), tr(1.38, 0.2, 0.135, -0.02, chestTone), tr(1.52, 0.2, 0.11, -0.012, chestTone), tr(1.6, 0.07, 0.065, 0.005, chestTone)], 8, { cap: [false, true] });
    loft(m, [sk(0.66, 0.232, 0.172), sk(0.86, 0.208, 0.155), sk(1.09, 0.158, 0.118)], 8, { cap: [false, false] });
    loft(m, [sk(0.67, 0.2, 0.14, T.belt), sk(0.66, 0.232, 0.172, T.belt)], 8, { cap: [true, false] });
  } else {
    loft(m, [tr(1.05, 0.14, 0.1, -0.012, T.tunic), tr(1.13, 0.147, 0.11, -0.015, chestTone), tr(1.25, 0.166, 0.128, -0.016, chestTone), tr(1.37, 0.196, 0.14, -0.018, chestTone), tr(1.45, 0.212, 0.132, -0.018, chestTone), tr(1.52, 0.196, 0.11, -0.012, chestTone), tr(1.565, 0.12, 0.084, 0.0, chestTone, 2.2), tr(1.605, 0.066, 0.064, 0.008, chestTone, 2)], 12, { cap: [false, true] });
    // the belt: a proud band with its own edges, and a buckle
    const be = (y, g) => flat([0, y, -0.012], 0.152 + g, 0.114 + g, T.belt, torsoSkin, 2.4);
    loft(m, [be(1.062, -0.004), be(1.066, 0.012), be(1.122, 0.012), be(1.126, -0.004)], 12, { cap: [false, false] });
    loft(m, [{ c: [0, 1.094, 0.112], u: [0.035, 0, 0], v: [0, 0.03, 0], e: 4, tone: T.boss, skin: torsoSkin }, { c: [0, 1.094, 0.128], u: [0.028, 0, 0], v: [0, 0.023, 0], e: 4, tone: T.boss, skin: torsoSkin }], 6, { cap: [false, true] });
    // the skirt, flaring, with a thick hem and a shut underside
    loft(m, [sk(0.71, 0.14, 0.1, T.belt), sk(0.655, 0.218, 0.162), sk(0.655, 0.236, 0.176), sk(0.71, 0.232, 0.173), sk(0.83, 0.214, 0.16), sk(0.95, 0.19, 0.142), sk(1.075, 0.15, 0.112)], 14, { cap: [true, false] });
    // a collar
    loft(m, [tr(1.55, 0.098, 0.084, 0.004, T.belt, 2), tr(1.6, 0.072, 0.072, 0.008, T.belt, 2)], 10, { cap: [false, false] });
  }
  for (const [S, sx] of [['Left', 1], ['Right', -1]]) {
    const up = `${S}UpLeg`, lo = `${S}Leg`, ft = `${S}Foot`, x = J[ft][0], knee = J[lo], ank = J[ft];
    const shin = (y, rx, rz, tone, dz = 0) => flat([x, y, -0.006 + dz], rx, rz, tone, y > knee[1] + 0.06 ? one(up) : y < knee[1] - 0.06 ? one(lo) : mix(up, lo, (knee[1] + 0.06 - y) / 0.12), 2.2);
    const sole = ank[1] - 0.078;
    if (level === 2) {
      loft(m, [flat([x, 0, 0.03], 0.075, 0.1, T.boot, one(ft)), flat([x, knee[1], 0], 0.07, 0.07, T.hose, mix(up, lo, 0.5)), flat([x * 0.95, 0.85, 0], 0.09, 0.09, T.hose, one(up))], 4, { cap: [false, false] });
    } else if (level === 1) {
      loft(m, [shin(0.085, 0.064, 0.07, T.boot), shin(0.4, 0.088, 0.092, T.boot), shin(knee[1], 0.07, 0.074, T.hose), shin(0.84, 0.098, 0.102, T.hose)], 6, { cap: [false, false] });
      loft(m, [flat([x, sole, 0.04], 0.07, 0.15, T.boot, one(ft), 3), flat([x, sole + 0.13, 0.0], 0.064, 0.075, T.boot, one(ft), 2.4)], 6);
    } else {
      // thigh and shin in one, the boot's cuff turned over at the calf
      loft(m, [shin(0.84, 0.096, 0.1, T.hose), shin(0.66, 0.086, 0.09, T.hose), shin(knee[1] + 0.06, 0.07, 0.074, T.hose), shin(knee[1] - 0.04, 0.069, 0.074, T.hose), shin(0.43, 0.074, 0.08, T.hose)], 8, { cap: [false, false] });
      loft(m, [shin(0.405, 0.074, 0.078, T.boot), shin(0.41, 0.092, 0.097, T.boot), shin(0.455, 0.096, 0.1, T.boot), shin(0.458, 0.07, 0.076, T.boot)], 8, { cap: [false, false] });
      loft(m, [shin(0.43, 0.082, 0.087, T.boot), shin(0.33, 0.082, 0.09, T.boot, -0.008), shin(0.19, 0.063, 0.068, T.boot, -0.004), shin(0.065, 0.062, 0.07, T.boot)], 8, { cap: [false, false] });
      // the foot: heel to toe along z, flat under
      const f = (z, w, h) => ({ c: [x + sx * 0.012 * ease(z / 0.2), sole + h, z], u: [w, 0, 0], v: [0, h, 0], e: 3.2, tone: T.boot, skin: one(ft) });
      loft(m, [f(-0.085, 0.045, 0.045), f(-0.06, 0.066, 0.062), f(0.02, 0.066, 0.068), f(0.1, 0.07, 0.048), f(0.17, 0.064, 0.038), f(0.2, 0.038, 0.024)], 8);
    }
    // ---- arm: shoulder to wrist
    const arm = `${S}Arm`, fore = `${S}ForeArm`, hand = `${S}Hand`, sh = J[arm], el = J[fore], wr = J[hand];
    const d1 = sub(el, sh), d2 = sub(wr, el);
    const ar = (from, d, k, r, tone, skin) => ring(add(from, mul(d, k)), mul(d, -1), r, r * 0.96, { tone, skin, side: [1, 0, 0] });
    const top = mix(arm, `${S}Shoulder`, 0.35);
    if (level === 2) {
      loft(m, [ar(sh, d1, 0, 0.075, chestTone, one(arm)), ar(el, d2, 0, 0.055, chestTone, mix(arm, fore, 0.5)), ar(el, d2, 1.25, 0.05, T.hand, one(fore))], 3, { cap: [false, false] });
      continue;
    }
    if (level === 1) {
      loft(m, [ar(sh, d1, -0.12, 0.05, chestTone, top), ar(sh, d1, 0.12, 0.084, chestTone, one(arm)), ar(el, d2, 0, 0.058, chestTone, mix(arm, fore, 0.5)), ar(el, d2, 0.95, 0.042, T.tunic, one(fore))], 6, { cap: [true, false] });
    } else {
      loft(m, [ar(sh, d1, -0.17, 0.032, chestTone, top), ar(sh, d1, -0.09, 0.07, chestTone, top), ar(sh, d1, 0.1, 0.086, chestTone, one(arm)), ar(sh, d1, 0.4, 0.069, chestTone, one(arm)), ar(sh, d1, 0.8, 0.059, chestTone, one(arm)), ar(el, d2, 0, 0.057, chestTone, mix(arm, fore, 0.5)), ar(el, d2, 0.2, 0.063, chestTone, one(fore)), ar(el, d2, 0.55, 0.055, T.tunic, one(fore))], 8, { cap: [true, false] });
      // a gauntlet cuff
      loft(m, [ar(el, d2, 0.52, 0.048, T.belt, one(fore)), ar(el, d2, 0.55, 0.066, T.belt, one(fore)), ar(el, d2, 0.97, 0.047, T.belt, mix(fore, hand, 0.4))], 8, { cap: [false, false] });
    }
    // ---- fist: a closed hand whose grip runs along +z (the thumb's side), knuckles outward
    const c = fist(J, S), k = ARMY.big.hand, one_ = one(hand);
    const fr = (dz, rx, ry, dx = 0) => ({ c: [c[0] + dx * sx * k, c[1], c[2] + dz * k], u: [rx * k, 0, 0], v: [0, ry * k, 0], e: 3, tone: T.hand, skin: one_ });
    if (level === 1) { loft(m, [fr(-0.052, 0.035, 0.048), fr(0.052, 0.035, 0.048)], 6); continue; }
    loft(m, [fr(-0.055, 0.026, 0.036), fr(-0.04, 0.042, 0.054, 0.002), fr(0.03, 0.044, 0.056, 0.002), fr(0.052, 0.03, 0.042)], 8);
    // the thumb, laid over the top of the grip
    const th = (p, r) => ({ c: [c[0] + p[0] * sx * k, c[1] + p[1] * k, c[2] + p[2] * k], u: [r * k, 0, 0], v: [0, r * k * 0.9, 0], e: 2.4, tone: T.hand, skin: one_ });
    loft(m, [th([-0.015, 0.035, -0.005], 0.022), th([-0.038, 0.0, 0.05], 0.019), th([-0.026, -0.026, 0.066], 0.012)], 5);
  }
  head(m, J, b, level);
}

/** The head's crown height and middle (for the hat). */
export function crown(J) { return { top: J.Head[1] + 0.145 * ARMY.big.head, z: 0.035 }; }

function head(m, J, b, level) {
  const k = ARMY.big.head, hj = J.Head[1], one = [[b.Head, 1]], neck = [[b.Neck, 0.55], [b.Head, 0.45]];
  if (level === 2) {
    // head and hat in one
    const r = (y, rx, tone) => flat([0, hj + y * k, 0.03], rx * k, rx * k, tone, one, 2);
    loft(m, [r(-0.1, 0.06, T.face), r(0.04, 0.13, T.helm), r(0.23, 0.01, T.helm)], 4, { cap: [false, false] });
    return;
  }
  const z = 0.035;
  const r = (y, rx, front, back, e = 2.2, tone = T.face, skin = one) => flat([0, hj + y * k, z + ((front - back) / 2) * k], rx * k, ((front + back) / 2) * k, tone, skin, e);
  if (level === 1) {
    loft(m, [flat([0, 1.57, 0.005], 0.055, 0.055, T.face, [[b.Spine1, 0.5], [b.Neck, 0.5]]), r(-0.07, 0.055, 0.085, 0.03), r(-0.02, 0.078, 0.092, 0.08), r(0.075, 0.084, 0.09, 0.092), r(0.135, 0.04, 0.045, 0.05)], 6, { cap: [false, true] });
    return;
  }
  // neck
  loft(m, [flat([0, 1.57, 0.004], 0.058, 0.058, T.face, [[b.Spine1, 0.5], [b.Neck, 0.5]], 2), flat([0, hj - 0.06, 0.018], 0.052, 0.053, T.face, neck, 2), flat([0, hj, 0.025], 0.052, 0.053, T.face, one, 2)], 8, { cap: [false, false] });
  // skull and face: chin, jaw, mouth, cheek, eyes set back under the brow
  loft(m, [r(-0.088, 0.03, 0.074, -0.015), r(-0.074, 0.052, 0.092, 0.012, 2.6), r(-0.045, 0.064, 0.088, 0.05, 2.5), r(-0.012, 0.075, 0.093, 0.072), r(0.012, 0.079, 0.074, 0.084), r(0.033, 0.084, 0.098, 0.09, 2.3), r(0.075, 0.083, 0.09, 0.093), r(0.12, 0.064, 0.064, 0.075), r(0.145, 0.02, 0.02, 0.03)], 12, { cap: [true, true] });
  // nose
  const n = (y, w, d, zz) => ({ c: [0, hj + y * k, z + zz * k], u: [w * k, 0, 0], v: [0, 0, d * k], e: 2, turn: Math.PI / 2, tone: T.face, skin: one });
  loft(m, [n(0.028, 0.012, 0.014, 0.085), n(-0.022, 0.022, 0.028, 0.092), n(-0.034, 0.014, 0.014, 0.088)], 4);
  // eyes: two dark flecks in the sockets, so a face reads as a face
  for (const x of [-0.033, 0.033]) {
    const e = (zz, w, h) => ({ c: [x * k, hj + 0.012 * k, z + zz * k], u: [w * k, 0, 0], v: [0, h * k, 0], e: 2, tone: T.belt, skin: one });
    loft(m, [e(0.07, 0.016, 0.008), e(0.082, 0.009, 0.005)], 4, { cap: [false, true] });
  }
}
