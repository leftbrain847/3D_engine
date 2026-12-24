// The soldier's body in the rig's neutral standing pose: lofted through rings placed on the engine skeleton's joints, so
// every part is a clean closed shape with the weights it should have. Moulded plastic: belted tunic over thick legs,
// boots, closed fists round whatever they hold, a plain face with brow, nose and chin.
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { loft, ring, V3 } from './gear.js';
import { HAND, HEADS } from './skin.mjs';

const T = CASTLE_SOLDIERS.tone;
const { add, sub, mul, norm } = V3;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** A ring lying flat: centre, half-width (x), half-depth (z). */
const flat = (c, rx, rz, tone, skin, e = 2.3) => ({ c, u: [rx, 0, 0], v: [0, 0, rz], tone, skin, e });

/** Where a fist's middle (the line its fingers close round) is in the neutral pose: side 'Left' | 'Right', J: neutral joints. */
export function fist(J, side) { return add(J[`${side}Hand`], HAND[side].hold.centre); }

/** A piece cut from the engine's body (skin.mjs) set on its joint and bound to that bone, with its own normals. */
function set(m, piece, joint, bone) {
  const base = m.verts.length;
  for (const v of piece.verts) m.verts.push({ p: add(joint, v.p), b: [bone, bone], w: 1, tone: v.tone, n: v.n, skin: true });
  for (const t of piece.tris) m.tris.push(t.map((i) => i + base));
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
  // the gambeson's quilting: every other line of the cloth is stitched in, and darker
  const quilt = (depth) => ({ points: (r, k, p) => (k % 2 ? [r.c[0] + (p[0] - r.c[0]) * (1 - depth), p[1], r.c[2] + (p[2] - r.c[2]) * (1 - depth)] : p), tone: (r, k) => (r.tone === T.belt ? r.tone : k % 2 ? Math.round(r.tone * T.fold) : r.tone) });
  if (level === 2) {
    loft(m, [flat([0, 0.66, 0], 0.25, 0.18, T.skirt, skirtSkin), flat([0, 1.1, 0], 0.17, 0.12, T.belt, one('Spine')), flat([0, 1.51, -0.01], 0.26, 0.13, chestTone, one('Spine1'))], 4, { cap: [false, true] });
  } else if (level === 1) {
    loft(m, [tr(1.09, 0.17, 0.128, -0.012, T.belt), tr(1.15, 0.163, 0.124, -0.015, chestTone), tr(1.4, 0.235, 0.155, -0.02, chestTone), tr(1.52, 0.22, 0.122, -0.012, chestTone), tr(1.6, 0.08, 0.072, 0.005, chestTone)], 6, { cap: [false, true] });
    loft(m, [sk(0.66, 0.252, 0.186), sk(0.86, 0.222, 0.165), sk(1.09, 0.17, 0.128)], 6, { cap: [true, false] });
  } else {
    loft(m, [tr(1.05, 0.155, 0.112, -0.012, T.tunic), tr(1.28, 0.2, 0.152, -0.016, chestTone), tr(1.42, 0.24, 0.164, -0.018, chestTone), tr(1.5, 0.232, 0.136, -0.018, chestTone), tr(1.56, 0.17, 0.1, -0.008, chestTone, 2.2), tr(1.605, 0.076, 0.07, 0.008, chestTone, 2)], 10, { cap: [false, true], ...quilt(0.1) });
    // the belt: a thick proud band and a square buckle
    const be = (y, g) => flat([0, y, -0.012], 0.162 + g, 0.124 + g, T.belt, torsoSkin, 2.4);
    loft(m, [be(1.055, 0.018), be(1.126, 0.018), be(1.134, 0.002)], 10, { cap: [false, false] });
    const bk = (zz, w) => ({ c: [0, 1.092, zz], u: [w, 0, 0], v: [0, w * 0.85, 0], e: 6, turn: Math.PI / 4, tone: T.boss, skin: torsoSkin });
    loft(m, [bk(0.125, 0.048), bk(0.147, 0.038)], 4, { cap: [false, true] });
    // the skirt, pleated, with a thick hem and a shut underside
    loft(m, [sk(0.69, 0.2, 0.15, T.belt), sk(0.655, 0.256, 0.192), sk(0.71, 0.252, 0.189), sk(1.07, 0.164, 0.124)], 10, { cap: [true, false], ...quilt(0.09) });
    coif(m, b, J, kind);
  }
  for (const [S, sx] of [['Left', 1], ['Right', -1]]) {
    const up = `${S}UpLeg`, lo = `${S}Leg`, ft = `${S}Foot`, x = J[ft][0], knee = J[lo], ank = J[ft];
    const shin = (y, rx, rz, tone, dz = 0) => flat([x, y, -0.006 + dz], rx, rz, tone, y > knee[1] + 0.06 ? one(up) : y < knee[1] - 0.06 ? one(lo) : mix(up, lo, (knee[1] + 0.06 - y) / 0.12), 2.2);
    const sole = ank[1] - 0.078;
    if (level === 2) {
      loft(m, [flat([x, 0, 0.03], 0.085, 0.11, T.boot, one(ft)), flat([x * 0.95, 0.85, 0], 0.1, 0.1, T.hose, one(up))], 3, { cap: [false, false] });
    } else if (level === 1) {
      loft(m, [shin(0.085, 0.064, 0.07, T.boot), shin(0.4, 0.098, 0.102, T.boot), shin(knee[1], 0.078, 0.082, T.hose), shin(0.84, 0.108, 0.112, T.hose)], 5, { cap: [false, false] });
      loft(m, [flat([x, sole, 0.04], 0.07, 0.15, T.boot, one(ft), 3), flat([x, sole + 0.13, 0.0], 0.064, 0.075, T.boot, one(ft), 2.4)], 4);
    } else {
      // thigh and shin in one, the boot's cuff turned over at the calf
      loft(m, [shin(0.78, 0.086, 0.09, T.hose), shin(knee[1], 0.078, 0.083, T.hose), shin(0.43, 0.083, 0.09, T.hose)], 6, { cap: [false, false] });
      loft(m, [shin(0.458, 0.08, 0.086, T.boot), shin(0.455, 0.106, 0.11, T.boot), shin(0.405, 0.1, 0.104, T.boot), shin(0.065, 0.07, 0.078, T.boot)], 6, { cap: [false, false] });
      // the foot: heel to toe along z, flat under
      const f = (z, w, h) => ({ c: [x + sx * 0.012 * ease(z / 0.2), sole + h, z], u: [w, 0, 0], v: [0, h, 0], e: 3.2, tone: T.boot, skin: one(ft) });
      loft(m, [f(-0.085, 0.045, 0.045), f(-0.045, 0.07, 0.066), f(0.11, 0.072, 0.048), f(0.2, 0.038, 0.024)], 5);
    }
    // ---- arm: shoulder to wrist
    const arm = `${S}Arm`, fore = `${S}ForeArm`, hand = `${S}Hand`, sh = J[arm], el = J[fore], wr = J[hand];
    const d1 = sub(el, sh), d2 = sub(wr, el);
    const ar = (from, d, k, r, tone, skin) => ring(add(from, mul(d, k)), mul(d, -1), r, r * 0.96, { tone, skin, side: [1, 0, 0] });
    const top = mix(arm, `${S}Shoulder`, 0.35);
    // the sleeve starts inside the chest and runs over the shoulder, its weights passing from chest to arm
    const root = { c: [sx * 0.11, 1.475, -0.012], u: [0.022 * sx, -0.068 * 1, 0], v: [0, 0, 0.082], tone: chestTone, skin: mix('Spine1', `${S}Shoulder`, 0.5) };
    if (level === 2) {
      loft(m, [ar(sh, d1, -0.02, 0.095, chestTone, one(arm)), ar(el, d2, 1.25, 0.056, T.hand, one(fore))], 3, { cap: [false, false] });
      continue;
    }
    if (level === 1) {
      loft(m, [ar(sh, d1, -0.04, 0.096, chestTone, top), ar(el, d2, 0, 0.07, chestTone, mix(arm, fore, 0.5)), ar(el, d2, 0.95, 0.05, T.tunic, one(fore))], 5, { cap: [true, false] });
    } else {
      loft(m, [root, ar(sh, d1, -0.06, 0.098, chestTone, mix(`${S}Shoulder`, arm, 0.5)), ar(sh, d1, 0.72, 0.073, chestTone, one(arm)), ar(el, d2, 0, 0.069, chestTone, mix(arm, fore, 0.5)), ar(el, d2, 0.25, 0.075, chestTone, one(fore)), ar(el, d2, 0.55, 0.063, T.tunic, one(fore))], 6, { cap: [false, false] });
      // a gauntlet cuff
      loft(m, [ar(el, d2, 0.55, 0.076, T.belt, one(fore)), ar(el, d2, 0.97, 0.054, T.belt, mix(fore, hand, 0.4))], 6, { cap: [true, true] });
    }
    // ---- the hand: real fingers round the grip (an archer's drawing hand rests half open); farther off, a mitten
    if (level === 0) { set(m, HAND[S][kind === 'archer' && S === 'Right' ? 'loose' : 'hold'], wr, b[hand]); continue; }
    const c = fist(J, S), k = CASTLE_SOLDIERS.big.hand, one_ = one(hand);
    const fr = (p, rx, ry) => ({ c: [c[0] + p[0] * sx * k, c[1] + p[1] * k, c[2] + p[2] * k], u: [rx * k, 0, 0], v: [0, ry * k, 0], e: 2.4, tone: T.hand, skin: one_ });
    loft(m, [fr([0.006, 0.006, -0.048], 0.032, 0.044), fr([0.004, 0, 0.048], 0.034, 0.042)], 4);
    loft(m, [fr([-0.018, 0.04, 0.02], 0.017, 0.017), fr([-0.036, -0.012, 0.062], 0.008, 0.008)], 3, { cap: [false, false] });
  }
  head(m, J, b, level);
}

/** The head's crown height and middle (for the hat). */
export function crown(J) { return { top: J.Head[1] + 0.154 * CASTLE_SOLDIERS.big.head, z: 0.055 }; }

function head(m, J, b, level) {
  const k = CASTLE_SOLDIERS.big.head, hj = J.Head[1], one = [[b.Head, 1]];
  if (level === 2) {
    // head and hat in one
    const r = (y, rx, tone) => flat([0, hj + y * k, 0.05], rx * k, rx * k, tone, one, 2);
    loft(m, [r(-0.09, 0.07, T.face), r(0.06, 0.128, T.helm), r(0.22, 0.012, T.helm)], 5, { cap: [false, false] });
    return;
  }
  // the mail round the neck of a middle figure (a near one has the coif)
  if (level === 1) loft(m, [flat([0, 1.53, -0.004], 0.15, 0.11, T.mail, [[b.Spine1, 1]]), flat([0, hj + 0.075, -0.01], 0.085, 0.07, T.mail, one, 2)], 4, { cap: [false, false] });
  set(m, HEADS[level], J.Head, b.Head);
}

/** The collar that shuts the neck: a mail coif (a padded one on an archer) from under the helm down over the shoulders,
 *  open at the face. */
function coif(m, b, J, kind) {
  const hj = J.Head[1], mailed = kind !== 'archer', tone = mailed ? T.mail : T.tunic, dark = mailed ? T.link : Math.round(T.tunic * T.fold);
  const r = (y, rx, rz, z, skin) => ({ c: [0, y, z], u: [rx, 0, 0], v: [0, 0, rz], e: 2.2, tone, skin });
  loft(m, [
    r(1.522, 0.216, 0.158, -0.008, [[b.Spine1, 1]]), r(1.572, 0.168, 0.124, -0.002, [[b.Spine1, 1]]),
    r(1.625, 0.102, 0.097, 0.01, [[b.Neck, 0.6], [b.Spine1, 0.4]]), r(hj - 0.045, 0.108, 0.105, 0.012, [[b.Head, 0.65], [b.Neck, 0.35]]),
  ], 10, {
    cap: [false, false],
    tone: (ring_, k) => (k % 2 ? dark : ring_.tone),
  });
  // the hood: up from the collar round the sides and back of the head, over the ears and under the helm
  const bearings = [66, 108, 145, 180, 215, 252, 294], n = bearings.length, from = m.verts.length;
  for (const [y, rx, rz, z, b2, w] of [[hj - 0.05, 0.11, 0.106, 0.014, b.Neck, 0.65], [hj + 0.085, 0.113, 0.11, 0.045, b.Head, 1]]) {
    for (const [i, a] of bearings.entries()) m.verts.push({ p: [rx * Math.sin((a * Math.PI) / 180), y, z + rz * Math.cos((a * Math.PI) / 180)], b: [b.Head, b2], w, tone: i % 2 ? dark : tone });
  }
  for (let i = from; i < from + n - 1; i++) m.tris.push([i, i + 1, i + n + 1], [i, i + n + 1, i + n]);
  // its lining, seen past the cheek on the far side
  const lining = m.verts.length, shift = lining - from;
  for (const v of m.verts.slice(from)) m.verts.push({ ...v, tone: dark });
  for (let i = from + shift; i < from + shift + n - 1; i++) m.tris.push([i, i + n + 1, i + 1], [i, i + n, i + n + 1]);
}
