// The soldiers' motions, written for the engine's poser (src/motion_author.js channels) and baked by bake.mjs.
// Beside the body's channels each pose says what the gear does:
//   wpn [x, y, z]       the way the weapon points (the right fist turns to hold it so)
//   shd [x, y, z]       the way the shield (or bow) faces;  shdUp: its top
//   draw 0..1           the string follows the right hand;  nocked > 0.5: an arrow is on it
//   drop 0..1           weapon and shield leave the hands and lie on the ground;  lie 0..1: the body rests on it
import { keyedClip } from '../../src/motion_author.js';
import { gait } from '../../src/gaits.js';
import { GAIT_STYLES } from '../../src/gait_styles.js';

export const POSES = {
  /** Seconds of each clip. */
  seconds: { hold: 2.4, attack: 1.04, shoot: 1.35, hit: 0.53, fall: 1.07 },
  /** Ground speed (m/s) of the two ways of getting about. */
  march: 1.45,
  run: 3.8,
  /** Frames over which a fall leaves the standing pose. */
  easeIn: 6,
  /** A loose hand or foot may travel this many times as far in a frame as the body does, and `floor` metres at least. */
  loose: { ratio: 1.05, floor: 0.045 },
  /** Lying limbs: how high each joint rests (m). */
  rest: { ForeArm: 0.075, Hand: 0.075, Leg: 0.1, Foot: 0.115 },
  /** Over the engine's march: longer, rarer steps, a clear bob and the hips turning. */
  marchStyle: { cadence: 1.7, thighLift: 40, kneeSwing: 60, pelvisYaw: 9, chestYaw: 8, pelvisDrop: 4, sway: 0.024, lean: 6, width: 0.085, bob: 1.8 },
  runStyle: { lean: 15, width: 0.11, pelvisYaw: 10 },
};

const foot = (x, z, lift = 0) => [x, 0.078 + lift, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Standing ready: left foot and shield forward, weight low, eyes on the enemy. */
const READY = {
  hips: [0, 0.895, 0.015], pelvis: [4, -18, 0], back: [8, -4, 0], spine: [5, -3, 0], chest: [3, -5, 0], neck: [-8, 12, 0], head: [-17, 17, 0],
  clavL: [0, 4], clavR: [0, 0], footL: foot(0.24, 0.31), footR: foot(-0.26, -0.26), soleL: [0, 8, 1], soleR: [0, -42, 1], kneeL: 20, kneeR: 16, legs: 1,
  handL: [0.24, 1.01, 0.34], poleL: [0.9, -0.5, -0.3], handR: [-0.34, 1.0, 0.11], poleR: [-0.7, -0.4, -0.7], gripL: 1, gripR: 1,
  wpn: [0, 1, 0.04], shd: [0.52, 0, 1], shdUp: [0, 1, 0], draw: 0, nocked: 0, inhand: 0, drop: 0, lie: 0,
};
const SPEAR = { ...READY, handR: [-0.45, 1.02, 0.19], wpn: [0.04, 1, 0.07] };
const SWORD = { ...READY, handR: [-0.37, 0.99, 0.23], wpn: [0.06, 0.72, 0.7] };
const BOWMAN = {
  ...READY, pelvis: [0, -10, 0], chest: [0, -3, 0], head: [-16, 8, 0], neck: [-8, 6, 0], handL: [0.34, 0.97, 0.25], handR: [-0.34, 0.92, 0.08],
  shd: [0.25, 0, 1], shdUp: [0.1, 1, 0.22], wpn: [0.05, -0.55, 0.83], inhand: 0,
};

/** A keyed clip from a base pose and [[t, changes], ...]. */
function keyed(name, base, duration, list, o = {}) {
  const keys = list.map(([t, c]) => ({ t, ...base, ...c }));
  return { ...keyedClip({ name, duration, loop: false, keys, flow: o.flow }), ...o };
}

/** On guard, not a statue: breathing, the weight going over from foot to foot, a look to each side, the weapon's point
 *  drifting. The feet stay put, and it is exactly periodic. */
function hold(name, base) {
  const D = POSES.seconds.hold;
  return { name, loop: true, duration: D, speed: 0, sample: (t) => {
    const a = (2 * Math.PI * t) / D, up = 0.5 - 0.5 * Math.cos(2 * a), s = Math.sin(a);
    // a look dwells at each side and crosses quickly
    const look = Math.tanh(2.6 * Math.sin(a + 0.5)) / Math.tanh(2.6);
    return { ...base, hips: add(base.hips, [0.045 * s, -0.016 * up, 0.022 * Math.sin(a + 1.2)]), pelvis: add(base.pelvis, [0, 4 * s, -2 * s]), chest: add(base.chest, [-2.8 * up, 7 * Math.sin(a + 0.9), 0]), back: add(base.back, [0, 0, -2 * s]),
      clavL: add(base.clavL.concat(0), [3 * up, 0, 0]), clavR: add(base.clavR.concat(0), [3 * up, 0, 0]), neck: add(base.neck, [0, 17 * look, 0]), head: add(base.head, [1.5 * up, 20 * look, 3 * look]),
      handL: add(base.handL, [0.02 * s, 0.028 * up, 0.015 * Math.sin(a + 2)]), handR: add(base.handR, [0.015 * s, 0.022 * up, 0.02 * Math.sin(a + 1)]),
      wpn: add(base.wpn, [0.09 * Math.sin(a + 1.6), 0, 0.07 * Math.sin(2 * a)]) };
  } };
}

/** Walking or running: the engine's gait for the legs and trunk, the arms taken up with the gear. */
function travel(name, M, v, style, arms) {
  const G = gait(M, v, style), D = G.T;
  return { name, loop: true, duration: D, speed: v, sample: (t) => {
    const { _stance, ...ch } = G.pose((((t / D) % 1) + 1) % 1); void _stance;
    const p = (2 * Math.PI * t) / D, h = ch.hips;
    const a = arms(Math.cos(p), Math.cos(2 * p));
    return { ...ch, legs: 1, gripL: 1, gripR: 1, draw: 0, nocked: 0, inhand: 0, drop: 0, lie: 0, ...a, handL: add(a.handL, [h[0], h[1] - 1, h[2]]), handR: add(a.handR, [h[0], h[1] - 1, h[2]]) };
  } };
}

/** A fall's loose body: every limb by its joint angles, nothing held by a target. */
const LOOSE = {
  ...READY, footL: null, footR: null, handL: null, handR: null, legs: 0, soleL: [0, 8, 0], soleR: [0, -42, 0],
  hips: [0, 0.9, 0], pelvis: [2, -10, 0], back: [4, 0, 0], spine: [2, 0, 0], chest: [0, 0, 0], neck: [0, 6, 0], head: [-6, 8, 0],
  legL: [24, 8, 8], legR: [-4, 10, 14], kneeL: 30, kneeR: 22, ankleL: [0, 0], ankleR: [0, 0],
  armL: [30, 18, 0], armR: [-4, 20, 0], elbowL: [60, 0], elbowR: [40, 0], slack: 0, lie: 1,
};
/** Where the weapon and shield end up: [x, z, yaw degrees] from where the hips come to rest (anchor [x, z]). */
const lies = (anchor, lay, layL) => ({ anchor, lay, layL });

/** Keys [t, changes]: each adds to the pose before it. */
const FALLS = {
  // shot: the arms fly out, the knees give, the seat lands, then the back, then the head; one small settle
  fall_back: [
    [0, lies([0, -0.55], [-0.95, -0.25, -50], [0.85, 0.3, 40])],
    [0.14, { hips: [0, 0.88, -0.07], back: [-10, -4, 0], chest: [-16, 0, 0], head: [-26, 10, 0], neck: [-10, 6, 0], armL: [52, 84, 0], armR: [44, 90, 0], elbowL: [30, 0], elbowR: [24, 0], legL: [34, 8, 8], legR: [18, 10, 14], kneeL: 52, kneeR: 46, wpn: [-0.5, 0.85, -0.1] }],
    [0.34, { hips: [0, 0.55, -0.24], pelvis: [-12, -8, 0], back: [4, 0, 0], chest: [2, 0, 0], head: [6, 8, 0], armL: [50, 104, 0], armR: [44, 108, 0], legL: [70, 10, 10], legR: [52, 12, 16], kneeL: 100, kneeR: 92, drop: 0.3 }],
    [0.5, { hips: [0, 0.17, -0.36], pelvis: [-34, -6, 0], back: [10, 0, 0], chest: [6, 0, 0], head: [16, 10, 0], armL: [52, 108, 0], armR: [46, 112, 0], elbowL: [22, 0], elbowR: [18, 0], legL: [78, 10, 12], legR: [62, 14, 20], kneeL: 82, kneeR: 72, drop: 0.7, slack: 0.2 }],
    [0.68, { hips: [0, 0.14, -0.52], pelvis: [-88, -5, 0], back: [0, 0, 0], chest: [4, 0, 0], head: [24, 14, 0], neck: [10, 8, 0], armL: [32, 108, 0], armR: [34, 110, 0], elbowL: [16, 0], elbowR: [14, 0], legL: [44, 12, 14], legR: [50, 18, 30], kneeL: 40, kneeR: 70, drop: 1, slack: 0.75 }],
    [0.8, { hips: [0, 0.13, -0.55], pelvis: [-91, -5, 0], chest: [-4, 0, 0], head: [-8, 30, 0], neck: [-4, 14, 0], armL: [14, 112, 0], armR: [30, 104, 0], legL: [10, 12, 16], legR: [20, 24, 50], kneeL: 12, kneeR: 68, slack: 1 }],
    [0.9, { pelvis: [-87, -5, 0], chest: [3, 0, 0], head: [-2, 34, 0], legL: [14, 12, 16], kneeL: 18 }],
    [1.07, { pelvis: [-90, -5, 0], chest: [-2, 0, 0], head: [-5, 36, 0], legL: [8, 12, 16], kneeL: 8 }],
  ],
  // cut down: knees, then over onto the chest, then the face; arms ahead, one knee out to the side
  fall_front: [
    [0, lies([0, 0.45], [-0.6, 0.85, 75], [0.9, -0.05, -30])],
    [0.16, { hips: [0, 0.86, 0.04], back: [14, -4, 0], chest: [14, 0, 0], head: [20, 10, 0], armL: [30, 14, 0], armR: [20, 16, 0], legL: [30, 8, 8], legR: [6, 8, 8], kneeL: 58, kneeR: 40, wpn: [0, 0.6, 0.8] }],
    [0.38, { hips: [0, 0.5, 0.06], pelvis: [14, -6, 0], back: [8, 0, 0], head: [16, 10, 0], armL: [30, 14, 0], armR: [26, 18, 0], elbowL: [36, 0], elbowR: [40, 0], legL: [20, 8, 8], legR: [6, 8, 8], kneeL: 108, kneeR: 100, ankleL: [-35, 0], ankleR: [-35, 0], drop: 0.35 }],
    [0.56, { hips: [0, 0.36, 0.22], pelvis: [46, -2, 0], back: [0, 0, 0], chest: [0, 0, 0], head: [-14, 16, 0], armL: [88, 18, 0], armR: [76, 22, 0], legL: [0, 10, 14], legR: [-8, 8, 10], kneeL: 74, kneeR: 68, drop: 0.7, slack: 0.15 }],
    [0.74, { hips: [0, 0.14, 0.44], pelvis: [90, 4, 0], chest: [-6, 0, 0], head: [-28, 34, 0], neck: [-14, 16, 0], armL: [150, 24, 0], armR: [132, 34, 0], elbowL: [30, 0], elbowR: [56, 0], legL: [2, 30, 60], legR: [0, 8, 8], kneeL: 40, kneeR: 8, drop: 1, slack: 0.8 }],
    [0.84, { hips: [0, 0.13, 0.46], pelvis: [92, 6, 0], chest: [-2, 0, 0], head: [-6, 62, 0], neck: [-6, 24, 0], armL: [164, 22, 0], legL: [2, 44, 82], kneeL: 74, kneeR: 3, slack: 1 }],
    [0.94, { pelvis: [89, 6, 0], head: [-10, 60, 0] }],
    [1.07, { pelvis: [90, 6, 0], head: [-6, 64, 0] }],
  ],
  // the knees go and he topples over his right hip onto his side; the top arm falls across, the legs scissor
  fall_side: [
    [0, lies([-0.42, 0], [-0.2, 0.75, 100], [0.45, 0.6, 75])],
    [0.16, { hips: [-0.06, 0.86, 0], pelvis: [2, -12, 12], chest: [6, -4, 10], head: [10, 10, 14], armL: [40, 40, 0], armR: [6, 36, 0], legL: [30, 8, 8], legR: [4, 10, 14], kneeL: 50, kneeR: 44, wpn: [-0.5, 0.85, 0.2] }],
    [0.36, { hips: [-0.14, 0.58, 0], pelvis: [4, -10, 24], back: [4, 0, 6], head: [8, 8, 6], armL: [50, 36, 0], armR: [24, 50, 0], elbowL: [44, 0], elbowR: [30, 0], legL: [56, 4, 0], legR: [30, 6, 0], kneeL: 90, kneeR: 84, drop: 0.35 }],
    [0.55, { hips: [-0.3, 0.2, 0], pelvis: [2, -6, 48], chest: [2, -4, -4], head: [4, 4, -18], armL: [62, 20, 0], armR: [70, 56, 0], legL: [62, 2, 0], legR: [12, 4, 0], kneeL: 72, kneeR: 58, drop: 0.7, slack: 0.15 }],
    [0.74, { hips: [-0.4, 0.17, 0], pelvis: [0, -2, 86], back: [0, 0, 2], chest: [6, -8, 0], head: [2, 0, -26], neck: [0, 0, -10], armL: [74, -6, 0], armR: [132, 24, 0], elbowL: [30, 0], elbowR: [24, 0], legL: [58, 0, 0], legR: [-16, 0, 0], kneeL: 52, kneeR: 28, drop: 1, slack: 0.8 }],
    [0.85, { pelvis: [0, 0, 91], chest: [10, -10, 0], head: [6, -6, 12], neck: [0, 0, 6], armL: [66, -16, 0], slack: 1 }],
    [0.95, { pelvis: [0, 0, 87], head: [6, -6, 6] }],
    [1.07, { pelvis: [0, 0, 89], head: [6, -8, 10] }],
  ],
};

/** A fall from its keys. Between keys the body runs straight on: eased in at first, as anything that drops. */
function tumble(name, duration, keys) {
  let prev = LOOSE;
  const poses = keys.map(([t, c]) => [t, (prev = { ...prev, ...c })]);
  const mix = (a, b, k) => (Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => x + ((b[i] ?? x) - x) * k) : typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k : k < 1 ? a : b);
  return { name, loop: false, duration, easeIn: POSES.easeIn, sample: (t) => {
    let i = 0; while (i + 2 < poses.length && t > poses[i + 1][0]) i++;
    const [t0, a] = poses[i], [t1, b] = poses[i + 1], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), k = i === 0 ? u * u : u;
    return Object.fromEntries(Object.keys(b).map((n) => [n, mix(a[n], b[n], k)]));
  } };
}

export function clips(M) {
  const S = POSES.seconds, march = { ...GAIT_STYLES.march.style, ...POSES.marchStyle }, running = POSES.runStyle;
  const list = [
    hold('hold_spear', SPEAR), hold('hold_sword', SWORD), hold('hold_bow', BOWMAN),
    travel('march', M, POSES.march, march, (c, c2) => ({ handR: [-0.36, 1.05 + 0.03 * c2, 0.13 + 0.06 * c], handL: [0.26, 1.04 + 0.02 * c2, 0.3], poleR: [-0.7, -0.4, -0.7], poleL: [0.9, -0.5, -0.3], wpn: [0.07 * c, 1, 0.05 + 0.11 * c], shd: [0.52, 0, 1], shdUp: [0, 1, 0] })),
    travel('march_bow', M, POSES.march, march, (c, c2) => ({ handR: [-0.29, 0.98 + 0.01 * c2, 0.06 - 0.22 * c], handL: [0.34, 1.0 + 0.02 * c2, 0.18 + 0.08 * c], poleR: [-0.7, -0.4, -0.7], poleL: [0.9, -0.5, -0.3], wpn: [0.05, -0.55, 0.83], inhand: 0, shd: [0.25, 0, 1], shdUp: [0.1, 1, 0.3] })),
    travel('run', M, POSES.run, running, (c, c2) => ({ handR: [-0.29, 1.09 + 0.03 * c2, 0.06 - 0.09 * c], handL: [0.25, 1.12 + 0.025 * c2, 0.36 + 0.03 * c], poleR: [-0.7, -0.3, -0.7], poleL: [0.9, -0.6, -0.2], wpn: [0.03, 0.2 + 0.04 * c, 1], shd: [0.45, 0, 1], shdUp: [0, 1, 0.1] })),
    travel('run_bow', M, POSES.run, running, (c, c2) => ({ handR: [-0.27, 1.14 + 0.06 * c2, 0.1 - 0.27 * c], handL: [0.3, 1.1 + 0.03 * c2, 0.2 + 0.1 * c], poleR: [-0.6, -0.3, -0.8], poleL: [0.8, -0.4, -0.5], wpn: [0.05, -0.2, 0.98], inhand: 0, shd: [0.3, 0, 1], shdUp: [0, 0.6, 0.8] })),
  ];
  // ---- attacks: gather, strike fast, follow through, come back. The hips lead and a foot steps.
  const step = { footL: foot(0.23, 0.62), footR: foot(-0.27, -0.27), soleR: [-18, -48, 1] };
  const lift = { footL: foot(0.23, 0.46, 0.09) };
  const atk = (name, base, strike, ks) => keyed(name, base, S.attack, [[0, {}], ...ks, [S.attack, {}]], { strike });
  list.push(
    atk('spear_thrust', SPEAR, 0.5, [
      [0.3, { hips: [-0.03, 0.93, -0.09], pelvis: [0, -32, 0], chest: [-3, -16, 0], neck: [0, 22, 0], head: [2, 26, 0], handR: [-0.5, 1.13, -0.22], wpn: [0.1, 0.02, 1], handL: [0.2, 1.2, 0.34] }],
      [0.5, { ...step, hips: [0, 0.83, 0.21], pelvis: [10, 16, 0], back: [10, 8, 0], chest: [8, 24, 0], neck: [-14, -16, 0], head: [-14, -18, 0], handR: [-0.14, 1.2, 1.15], wpn: [0.1, -0.03, 1], handL: [0.36, 1.1, 0.22], shd: [0.6, 0, 0.8] }],
      [0.66, { ...step, hips: [0, 0.825, 0.23], pelvis: [11, 18, 0], back: [11, 9, 0], chest: [9, 26, 0], handR: [-0.13, 1.16, 1.15], wpn: [0.1, -0.07, 1], handL: [0.37, 1.08, 0.2], shd: [0.6, 0, 0.8] }],
      [0.84, { ...lift, hips: [0, 0.94, 0.05] }],
    ]),
    atk('spear_over', { ...SPEAR }, 0.52, [
      [0.16, { handR: [-0.62, 1.44, -0.02], wpn: [-0.04, 0.45, 0.9] }],
      [0.34, { hips: [-0.02, 0.95, -0.07], back: [-6, -8, 0], chest: [-10, -18, 0], handR: [-0.6, 1.8, -0.14], poleR: [-1, 0.1, -0.4], wpn: [-0.05, -0.1, 1], handL: [0.2, 1.28, 0.35] }],
      [0.52, { ...step, hips: [0, 0.85, 0.2], pelvis: [10, 14, 0], back: [9, 4, 0], chest: [8, 24, 0], neck: [-22, -12, 0], head: [-18, -4, 0], handR: [-0.36, 1.66, 1.1], poleR: [-1, 0.1, -0.4], wpn: [0, -0.4, 1], handL: [0.36, 1.08, 0.2], shd: [0.65, 0, 0.75] }],
      [0.68, { ...step, hips: [0, 0.83, 0.22], pelvis: [12, 16, 0], back: [10, 4, 0], chest: [9, 14, 0], neck: [-20, 2, 0], head: [-18, -6, 0], handR: [-0.32, 1.45, 1.1], wpn: [0.02, -0.48, 1], handL: [0.37, 1.05, 0.18], shd: [0.65, 0, 0.75] }],
      [0.86, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.54, 1.34, 0.26], wpn: [-0.05, 0.5, 0.85] }],
    ]),
    atk('spear_low', SPEAR, 0.46, [
      [0.28, { hips: [-0.04, 0.84, -0.08], pelvis: [6, -34, 0], back: [10, -6, 0], handR: [-0.45, 0.92, -0.18], wpn: [0.14, 0.16, 1], handL: [0.18, 1.08, 0.36] }],
      [0.46, { ...step, hips: [0, 0.79, 0.21], pelvis: [8, 14, 0], back: [12, 8, 0], chest: [4, 24, 0], neck: [-8, 0, 0], handR: [-0.24, 0.8, 1.15], wpn: [0.12, 0.2, 1], handL: [0.36, 1.06, 0.2], shd: [0.6, 0.1, 0.8] }],
      [0.62, { ...step, hips: [0, 0.8, 0.21], back: [10, 8, 0], chest: [2, 24, 0], handR: [-0.24, 0.9, 1.15], wpn: [0.12, 0.3, 1], handL: [0.36, 1.06, 0.2], shd: [0.6, 0.1, 0.8] }],
      [0.82, { ...lift, hips: [0, 0.93, 0.04] }],
    ]),
    atk('sword_chop', SWORD, 0.5, [
      [0.2, { handR: [-0.6, 1.5, 0.1], wpn: [-0.3, 1, 0.05] }],
      [0.34, { hips: [-0.02, 0.96, -0.07], back: [-7, -8, 0], chest: [-12, -20, 0], handR: [-0.56, 1.85, -0.06], poleR: [-1, 0.2, -0.2], wpn: [-0.45, 0.45, -0.78], handL: [0.2, 1.22, 0.38] }],
      [0.43, { ...lift, handR: [-0.46, 1.86, 0.34], poleR: [-1, 0, -0.3], wpn: [-0.15, 1, 0.1] }],
      [0.5, { ...step, hips: [0, 0.84, 0.2], pelvis: [10, 14, 0], back: [10, 10, 0], chest: [8, 26, 0], neck: [-20, 0, 0], head: [-20, -8, 0], handR: [-0.2, 1.32, 1.15], wpn: [0.08, 0.12, 1], handL: [0.37, 1.08, 0.18], shd: [0.65, 0, 0.75] }],
      [0.66, { ...step, hips: [0, 0.82, 0.21], pelvis: [12, 16, 0], back: [11, 8, 0], chest: [9, 22, 0], neck: [-24, -6, 0], head: [-22, -10, 0], handR: [-0.06, 0.86, 0.95], wpn: [0.16, -0.5, 0.85], handL: [0.38, 1.04, 0.14], shd: [0.7, 0, 0.7] }],
      [0.85, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.3, 1.05, 0.3], wpn: [0.06, 0.35, 0.93] }],
    ]),
    atk('sword_slash', SWORD, 0.49, [
      [0.32, { hips: [-0.05, 0.93, -0.06], pelvis: [2, -36, 0], chest: [-4, -26, 0], neck: [0, 24, 0], head: [0, 30, 0], handR: [-0.6, 1.4, -0.06], poleR: [-0.4, -0.7, -0.6], wpn: [-0.9, 0.25, -0.35], handL: [0.18, 1.18, 0.4] }],
      [0.49, { ...step, hips: [0, 0.85, 0.18], pelvis: [8, 6, 0], chest: [6, 14, 0], handR: [-0.45, 1.34, 1.1], wpn: [-0.3, 0.05, 1], handL: [0.36, 1.12, 0.22], shd: [0.6, 0, 0.8] }],
      [0.63, { ...step, hips: [0.03, 0.89, 0.13], pelvis: [6, 20, 0], back: [8, 12, 0], chest: [8, 26, 0], neck: [0, -18, 0], head: [0, -16, 0], handR: [0.24, 1.2, 0.72], wpn: [0.9, -0.05, 0.45], handL: [0.4, 1.06, 0.06], shd: [0.85, 0, 0.5] }],
      [0.84, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.34, 1.08, 0.44], wpn: [0.02, 0.5, 0.86] }],
    ]),
    atk('sword_stab', SWORD, 0.47, [
      [0.3, { hips: [-0.03, 0.91, -0.09], pelvis: [2, -34, 0], chest: [0, -18, 0], neck: [0, 22, 0], head: [2, 28, 0], handR: [-0.38, 1.18, -0.16], wpn: [0.06, 0.06, 1], handL: [0.16, 1.24, 0.42] }],
      [0.47, { ...step, hips: [0, 0.82, 0.22], pelvis: [10, 18, 0], back: [10, 4, 0], chest: [8, 18, 0], neck: [-6, -6, 0], head: [-4, -8, 0], handR: [-0.14, 1.24, 1.15], wpn: [0.08, 0, 1], handL: [0.38, 1.1, 0.2], shd: [0.7, 0, 0.7] }],
      [0.62, { ...step, hips: [0, 0.87, 0.18], pelvis: [8, 7, 0], chest: [9, 19, 0], handR: [-0.14, 1.23, 1.15], wpn: [0.08, -0.02, 1], handL: [0.38, 1.09, 0.2], shd: [0.7, 0, 0.7] }],
      [0.83, { ...lift, hips: [0, 0.94, 0.04] }],
    ]),
  );
  // ---- shooting: side on, nock, draw to the jaw, hold, loose, lower
  for (const [name, up] of [['shoot', 0], ['shoot_high', 1]]) {
    const side = { pelvis: [-5 * up, -52, 0], back: [-13 * up, -10, 0], spine: [-10 * up, -10, 0], chest: [-12 * up, -12, 0], neck: [-12 * up, 40, 0], head: [-18 * up, 40, 0], footL: foot(0.07, 0.25), footR: foot(-0.13, -0.27), soleL: [0, -28, 1], soleR: [0, -72, 1], hips: [0, 0.965, -0.01 + 0.04 * up], inhand: 0 };
    const aim = { handL: [0.06, 1.47 + 0.36 * up, 0.6 - 0.15 * up], poleL: [0.9, -0.5, 0], shd: [0, 0.66 * up, 1 - 0.23 * up], shdUp: [0.05, 1 - 0.23 * up, -0.66 * up] };
    const drawn = { ...side, ...aim, handR: [-0.14, 1.58 - 0.1 * up, 0.04], poleR: [-0.8, 0.25, -0.6], draw: 1, nocked: 1, wpn: [0, 1, 0] };
    list.push(keyed(name, BOWMAN, S.shoot, [
      [0, {}],
      [0.2, { ...side, handL: [0.14, 1.2, 0.45], handR: [0.02, 1.14, 0.3], poleR: [-0.9, -0.3, -0.3], shd: [0, 0, 1], shdUp: [0.4, 1, 0], nocked: 0, inhand: 0, wpn: [0, 1, 0] }],
      [0.36, { ...side, ...aim, handR: [-0.02, 1.48 + 0.08 * up, 0.42], poleR: [-0.9, 0, -0.3], nocked: 1, draw: 0.6, wpn: [0, 1, 0] }],
      [0.62, drawn], [0.92, { ...drawn, handR: [-0.15, 1.585 - 0.1 * up, 0.01] }],
      [0.93, { ...drawn, draw: 0, nocked: 0 }],
      [1.02, { ...side, ...aim, handR: [-0.3, 1.6, -0.14], poleR: [-0.8, 0.2, -0.6], draw: 0, nocked: 0, shdUp: [0.05, 0.85 - 0.2 * up, 0.35 - 0.95 * up] }],
      [S.shoot, {}],
    ], { strike: 0.93, steps: ['draw', 'nocked'] }));
  }
  // ---- hit: knocked back half a step, the shield thrown wide and the head snapped, then back up
  list.push(keyed('hit', { ...READY, handR: [-0.43, 1.06, 0.18], wpn: [0.16, 0.88, 0.45] }, S.hit, [
    [0, {}],
    [0.1, { hips: [-0.08, 0.9, -0.2], pelvis: [-8, -34, 8], back: [-18, -14, 9], chest: [-22, -22, 9], neck: [-18, 10, -8], head: [-28, 16, -14], handL: [0.52, 1.36, -0.1], shd: [0.85, 0.3, 0.4], shdUp: [0.55, 1, 0], handR: [-0.66, 1.3, -0.12], wpn: [-0.45, 0.85, -0.2], footR: foot(-0.24, -0.42, 0.14) }],
    [0.22, { hips: [-0.08, 0.81, -0.3], pelvis: [6, -34, 4], back: [8, -10, 4], chest: [6, -12, 2], head: [14, 16, -4], handL: [0.4, 1.12, -0.04], handR: [-0.6, 1.0, -0.14], footR: foot(-0.26, -0.64), footL: foot(0.22, 0.1, 0.16) }],
    [0.34, { hips: [-0.05, 0.84, -0.22], footL: foot(0.22, 0.02), footR: foot(-0.26, -0.64), chest: [8, -8, 0] }],
    [0.43, { hips: [-0.02, 0.89, -0.08], footR: foot(-0.24, -0.42, 0.09), footL: foot(0.23, 0.18, 0.07) }],
    [S.hit, {}],
  ]));
  // ---- three ways down. No reaching for targets: the trunk is keyed as weight would take it (knees, seat, back, head),
  // the limbs trail it loosely, and the bake lets them sag to the ground (slack) and never through it
  const F = S.fall;
  for (const [name, keys] of Object.entries(FALLS)) list.push(tumble(name, F, keys));
  // an archer falls the same ways, but rests on his quiver and drops a bow that lies flat
  for (const c of list.filter((x) => x.name.startsWith('fall_'))) list.push({ ...c, name: `${c.name}_bow`, sample: (t) => ({ ...c.sample(t), bow: 1 }) });
  return Object.fromEntries(list.map((c) => [c.name, c]));
}

/** Which clips each kind of soldier plays for each action. */
export const ACTIONS = {
  spear: { hold: ['hold_spear'], march: ['march'], run: ['run'], attack: ['spear_thrust', 'spear_over', 'spear_low'], hit: ['hit'], fall: ['fall_back', 'fall_front', 'fall_side'] },
  sword: { hold: ['hold_sword'], march: ['march'], run: ['run'], attack: ['sword_chop', 'sword_slash', 'sword_stab'], hit: ['hit'], fall: ['fall_back', 'fall_front', 'fall_side'] },
  archer: { hold: ['hold_bow'], march: ['march_bow'], run: ['run_bow'], attack: ['shoot', 'shoot_high'], shoot: ['shoot', 'shoot_high'], hit: ['hit'], fall: ['fall_back_bow', 'fall_front_bow', 'fall_side_bow'] },
};
