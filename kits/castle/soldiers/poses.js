// The soldiers' motions, written for the engine's poser (src/motion_author.js channels) and baked by bake/bake.mjs.
// Beside the body's channels each pose says what the gear does:
//   wpn [x, y, z]       the way the weapon points (the right fist turns to hold it so)
//   shd [x, y, z]       the way the shield (or bow) faces;  shdUp: its top
//   draw 0..1           the string follows the right hand;  nocked > 0.5: an arrow is on it
//   drop 0..1           weapon and shield leave the hands and lie on the ground;  lie 0..1: the body rests on it
import { keyedClip } from '../../../src/motion_author.js';
import { gait } from '../../../src/gaits.js';
import { GAIT_STYLES } from '../../../src/gait_styles.js';

export const POSES = {
  /** Seconds of each clip. */
  seconds: { hold: 2, attack: 1.04, shoot: 1.35, hit: 0.4, fall: 1.07 },
  /** Ground speed (m/s) of the two ways of getting about. */
  march: 1.45,
  run: 3.8,
};

const foot = (x, z, lift = 0) => [x, 0.078 + lift, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Standing ready: left foot and shield forward, weight low, eyes on the enemy. */
const READY = {
  hips: [0, 0.955, 0], pelvis: [2, -18, 0], back: [3, -4, 0], spine: [3, -3, 0], chest: [2, -5, 0], neck: [0, 12, 0], head: [2, 17, 0],
  clavL: [0, 4], clavR: [0, 0], footL: foot(0.17, 0.2), footR: foot(-0.18, -0.17), soleL: [0, 8, 1], soleR: [0, -42, 1], kneeL: 20, kneeR: 16, legs: 1,
  handL: [0.17, 1.14, 0.31], poleL: [0.9, -0.5, -0.3], handR: [-0.31, 1.05, 0.1], poleR: [-0.7, -0.4, -0.7], gripL: 1, gripR: 1,
  wpn: [0, 1, 0.04], shd: [0.2, 0, 1], shdUp: [0, 1, 0], draw: 0, nocked: 0, drop: 0, lie: 0,
};
const SPEAR = { ...READY, handR: [-0.32, 1.06, 0.14] };
const SWORD = { ...READY, handR: [-0.32, 1.02, 0.2], wpn: [0.06, 0.72, 0.7] };
const BOWMAN = {
  ...READY, pelvis: [0, -10, 0], chest: [0, -3, 0], head: [2, 8, 0], neck: [0, 6, 0], handL: [0.3, 1.02, 0.22], handR: [-0.29, 0.96, 0.08],
  shd: [0.25, 0, 1], shdUp: [0.1, 1, 0.22], wpn: [0, -0.3, 1],
};

/** A keyed clip from a base pose and [[t, changes], ...]. */
function keyed(name, base, duration, list, o = {}) {
  const keys = list.map(([t, c]) => ({ t, ...base, ...c }));
  return { ...keyedClip({ name, duration, loop: false, keys, flow: o.flow }), ...o };
}

/** Breathing and a slow shift of weight: exactly periodic. */
function hold(name, base) {
  const D = POSES.seconds.hold;
  return { name, loop: true, duration: D, speed: 0, sample: (t) => {
    const a = (2 * Math.PI * t) / D, up = 0.5 - 0.5 * Math.cos(a), s = Math.sin(a);
    return { ...base, hips: add(base.hips, [0.022 * s, -0.012 * up, 0.008 * Math.sin(a + 1.2)]), chest: add(base.chest, [-2.6 * up, 1.5 * s, 0]), back: add(base.back, [0, 0, -1.5 * s]),
      clavL: add(base.clavL.concat(0), [2.5 * up, 0, 0]), clavR: add(base.clavR.concat(0), [2.5 * up, 0, 0]), head: add(base.head, [1.5 * up, 4 * Math.sin(a + 2), 0]),
      handL: add(base.handL, [0.012 * s, 0.014 * up, 0]), handR: add(base.handR, [0.008 * s, 0.012 * up, 0]) };
  } };
}

/** Walking or running: the engine's gait for the legs and trunk, the arms taken up with the gear. */
function travel(name, M, v, style, arms) {
  const G = gait(M, v, style), D = G.T;
  return { name, loop: true, duration: D, speed: v, sample: (t) => {
    const { _stance, ...ch } = G.pose((((t / D) % 1) + 1) % 1); void _stance;
    const p = (2 * Math.PI * t) / D, h = ch.hips;
    const a = arms(Math.cos(p), Math.cos(2 * p));
    return { ...ch, legs: 1, gripL: 1, gripR: 1, draw: 0, nocked: 0, drop: 0, lie: 0, ...a, handL: add(a.handL, [h[0], h[1] - 1, h[2]]), handR: add(a.handR, [h[0], h[1] - 1, h[2]]) };
  } };
}

/** Falls end lying: legs let go of their targets and follow the hips. */
const FREE = { footL: null, footR: null, handL: null, handR: null, soleL: [0, 8, 0], soleR: [0, -42, 0] };

export function clips(M) {
  const S = POSES.seconds, march = { ...GAIT_STYLES.march.style }, running = { lean: 12 };
  const list = [
    hold('hold_spear', SPEAR), hold('hold_sword', SWORD), hold('hold_bow', BOWMAN),
    travel('march', M, POSES.march, march, (c, c2) => ({ handR: [-0.31, 1.08 + 0.012 * c2, 0.12 + 0.02 * c], handL: [0.22, 1.14 + 0.012 * c2, 0.27], poleR: [-0.7, -0.4, -0.7], poleL: [0.9, -0.5, -0.3], wpn: [0, 1, 0.03 + 0.02 * c], shd: [0.35, 0, 1], shdUp: [0, 1, 0] })),
    travel('march_bow', M, POSES.march, march, (c, c2) => ({ handR: [-0.29, 0.98 + 0.01 * c2, 0.06 - 0.22 * c], handL: [0.31, 1.02 + 0.012 * c2, 0.16 + 0.05 * c], poleR: [-0.7, -0.4, -0.7], poleL: [0.9, -0.5, -0.3], wpn: [0, -0.3, 1], shd: [0.25, 0, 1], shdUp: [0.1, 1, 0.3] })),
    travel('run', M, POSES.run, running, (c, c2) => ({ handR: [-0.29, 1.09 + 0.03 * c2, 0.06 - 0.09 * c], handL: [0.2, 1.24 + 0.025 * c2, 0.36 + 0.03 * c], poleR: [-0.7, -0.3, -0.7], poleL: [0.9, -0.6, -0.2], wpn: [0.03, 0.2 + 0.04 * c, 1], shd: [0.2, 0, 1], shdUp: [0, 1, 0.1] })),
    travel('run_bow', M, POSES.run, running, (c, c2) => ({ handR: [-0.27, 1.14 + 0.06 * c2, 0.1 - 0.27 * c], handL: [0.3, 1.1 + 0.03 * c2, 0.2 + 0.1 * c], poleR: [-0.6, -0.3, -0.8], poleL: [0.8, -0.4, -0.5], wpn: [0, -0.3, 1], shd: [0.3, 0, 1], shdUp: [0, 0.6, 0.8] })),
  ];
  // ---- attacks: gather, strike fast, follow through, come back. The hips lead and a foot steps.
  const step = { footL: foot(0.17, 0.46), footR: foot(-0.19, -0.2), soleR: [-18, -48, 1] };
  const lift = { footL: foot(0.17, 0.33, 0.08) };
  const atk = (name, base, strike, ks) => keyed(name, base, S.attack, [[0, {}], ...ks, [S.attack, {}]], { strike });
  list.push(
    atk('spear_thrust', SPEAR, 0.5, [
      [0.3, { hips: [-0.03, 0.93, -0.09], pelvis: [0, -32, 0], chest: [-3, -16, 0], neck: [0, 22, 0], head: [2, 26, 0], handR: [-0.36, 1.13, -0.22], wpn: [0.04, 0.02, 1], handL: [0.2, 1.2, 0.34] }],
      [0.5, { ...step, hips: [0, 0.885, 0.16], pelvis: [8, 2, 0], back: [8, 4, 0], chest: [8, 14, 0], neck: [-6, -4, 0], head: [-4, -6, 0], handR: [-0.16, 1.24, 0.6], wpn: [0.02, -0.03, 1], handL: [0.36, 1.1, 0.22], shd: [0.6, 0, 0.8] }],
      [0.66, { ...step, hips: [0, 0.88, 0.18], pelvis: [9, 4, 0], back: [9, 4, 0], chest: [9, 16, 0], handR: [-0.15, 1.2, 0.61], wpn: [0.03, -0.07, 1], handL: [0.37, 1.08, 0.2], shd: [0.6, 0, 0.8] }],
      [0.84, { ...lift, hips: [0, 0.94, 0.05] }],
    ]),
    atk('spear_over', { ...SPEAR }, 0.52, [
      [0.16, { handR: [-0.45, 1.42, -0.02], wpn: [0, 0.45, 0.9] }],
      [0.34, { hips: [-0.02, 0.95, -0.07], back: [-6, -8, 0], chest: [-10, -18, 0], handR: [-0.36, 1.78, -0.12], poleR: [-1, 0.1, -0.4], wpn: [0, -0.12, 1], handL: [0.2, 1.28, 0.35] }],
      [0.52, { ...step, hips: [0, 0.9, 0.14], pelvis: [8, 0, 0], back: [12, 4, 0], chest: [10, 12, 0], head: [-6, -4, 0], handR: [-0.2, 1.52, 0.52], poleR: [-1, 0.1, -0.4], wpn: [0.04, -0.42, 1], handL: [0.36, 1.08, 0.2], shd: [0.65, 0, 0.75] }],
      [0.68, { ...step, hips: [0, 0.885, 0.16], pelvis: [10, 2, 0], back: [14, 4, 0], chest: [12, 14, 0], handR: [-0.18, 1.42, 0.55], wpn: [0.05, -0.5, 1], handL: [0.37, 1.05, 0.18], shd: [0.65, 0, 0.75] }],
      [0.86, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.38, 1.3, 0.22], wpn: [0, 0.5, 0.85] }],
    ]),
    atk('spear_low', SPEAR, 0.46, [
      [0.28, { hips: [-0.04, 0.84, -0.08], pelvis: [6, -34, 0], back: [10, -6, 0], handR: [-0.35, 0.9, -0.18], wpn: [0.06, 0.16, 1], handL: [0.18, 1.08, 0.36] }],
      [0.46, { ...step, hips: [0, 0.83, 0.17], pelvis: [6, 0, 0], back: [10, 4, 0], chest: [2, 14, 0], neck: [-8, 0, 0], handR: [-0.17, 0.98, 0.58], wpn: [0.03, 0.2, 1], handL: [0.36, 1.06, 0.2], shd: [0.6, 0.1, 0.8] }],
      [0.62, { ...step, hips: [0, 0.84, 0.17], back: [8, 4, 0], chest: [0, 14, 0], handR: [-0.17, 1.05, 0.57], wpn: [0.03, 0.3, 1], handL: [0.36, 1.06, 0.2], shd: [0.6, 0.1, 0.8] }],
      [0.82, { ...lift, hips: [0, 0.93, 0.04] }],
    ]),
    atk('sword_chop', SWORD, 0.5, [
      [0.2, { handR: [-0.42, 1.52, 0.1], wpn: [-0.1, 1, 0.05] }],
      [0.34, { hips: [-0.02, 0.96, -0.07], back: [-7, -8, 0], chest: [-12, -20, 0], handR: [-0.33, 1.83, -0.06], poleR: [-1, 0.2, -0.2], wpn: [-0.1, 0.45, -0.9], handL: [0.2, 1.22, 0.38] }],
      [0.43, { ...lift, handR: [-0.29, 1.8, 0.22], poleR: [-1, 0, -0.3], wpn: [0, 1, 0.1] }],
      [0.5, { ...step, hips: [0, 0.9, 0.13], pelvis: [8, 2, 0], back: [12, 6, 0], chest: [12, 18, 0], head: [-8, -8, 0], handR: [-0.13, 1.3, 0.56], wpn: [0.12, 0.08, 1], handL: [0.37, 1.08, 0.18], shd: [0.65, 0, 0.75] }],
      [0.66, { ...step, hips: [0, 0.87, 0.15], pelvis: [10, 4, 0], back: [18, 8, 0], chest: [14, 22, 0], handR: [0.02, 0.98, 0.46], wpn: [0.3, -0.62, 0.72], handL: [0.38, 1.04, 0.14], shd: [0.7, 0, 0.7] }],
      [0.85, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.3, 1.05, 0.3], wpn: [0.06, 0.35, 0.93] }],
    ]),
    atk('sword_slash', SWORD, 0.49, [
      [0.32, { hips: [-0.05, 0.93, -0.06], pelvis: [2, -36, 0], chest: [-4, -26, 0], neck: [0, 24, 0], head: [0, 30, 0], handR: [-0.6, 1.4, -0.06], poleR: [-0.4, -0.7, -0.6], wpn: [-0.9, 0.25, -0.35], handL: [0.18, 1.18, 0.4] }],
      [0.49, { ...step, hips: [0, 0.9, 0.11], pelvis: [6, -2, 0], chest: [6, 4, 0], handR: [-0.28, 1.34, 0.55], wpn: [-0.3, 0.05, 1], handL: [0.36, 1.12, 0.22], shd: [0.6, 0, 0.8] }],
      [0.63, { ...step, hips: [0.03, 0.89, 0.13], pelvis: [6, 20, 0], back: [8, 12, 0], chest: [8, 26, 0], neck: [0, -18, 0], head: [0, -16, 0], handR: [0.18, 1.16, 0.43], wpn: [0.95, -0.15, 0.25], handL: [0.4, 1.06, 0.06], shd: [0.85, 0, 0.5] }],
      [0.84, { ...lift, hips: [0, 0.94, 0.04], handR: [-0.22, 1.05, 0.4], wpn: [0.1, 0.45, 0.88] }],
    ]),
    atk('sword_stab', SWORD, 0.47, [
      [0.3, { hips: [-0.03, 0.91, -0.09], pelvis: [2, -34, 0], chest: [0, -18, 0], neck: [0, 22, 0], head: [2, 28, 0], handR: [-0.38, 1.18, -0.16], wpn: [0.06, 0.06, 1], handL: [0.16, 1.24, 0.42] }],
      [0.47, { ...step, hips: [0, 0.87, 0.18], pelvis: [8, 6, 0], back: [10, 4, 0], chest: [8, 18, 0], neck: [-6, -6, 0], head: [-4, -8, 0], handR: [-0.14, 1.28, 0.64], wpn: [0.08, 0, 1], handL: [0.38, 1.1, 0.2], shd: [0.7, 0, 0.7] }],
      [0.62, { ...step, hips: [0, 0.87, 0.18], pelvis: [8, 7, 0], chest: [9, 19, 0], handR: [-0.14, 1.27, 0.65], wpn: [0.08, -0.02, 1], handL: [0.38, 1.09, 0.2], shd: [0.7, 0, 0.7] }],
      [0.83, { ...lift, hips: [0, 0.94, 0.04] }],
    ]),
  );
  // ---- shooting: side on, nock, draw to the jaw, hold, loose, lower
  for (const [name, up] of [['shoot', 0], ['shoot_high', 1]]) {
    const side = { pelvis: [0, -52, 0], back: [-4 * up, -10, 0], spine: [-4 * up, -10, 0], chest: [-9 * up, -12, 0], neck: [0, 40, 0], head: [-9 * up, 40, 0], footL: foot(0.07, 0.25), footR: foot(-0.13, -0.27), soleL: [0, -28, 1], soleR: [0, -72, 1], hips: [0, 0.965, -0.01] };
    const aim = { handL: [0.06, 1.47 + 0.17 * up, 0.6 - 0.07 * up], poleL: [0.9, -0.5, 0], shd: [0, 0.5 * up, 1], shdUp: [0.05, 1, -0.5 * up] };
    const drawn = { ...side, ...aim, handR: [-0.14, 1.58 - 0.05 * up, 0.04], poleR: [-0.8, 0.25, -0.6], draw: 1, nocked: 1, wpn: [0, 1, 0] };
    list.push(keyed(name, BOWMAN, S.shoot, [
      [0, {}],
      [0.2, { ...side, handL: [0.14, 1.2, 0.45], handR: [0.02, 1.14, 0.3], poleR: [-0.9, -0.3, -0.3], shd: [0, 0, 1], shdUp: [0.4, 1, 0], nocked: 1, wpn: [0, 1, 0] }],
      [0.36, { ...side, ...aim, handR: [-0.02, 1.48 + 0.1 * up, 0.42], poleR: [-0.9, 0, -0.3], nocked: 1, draw: 0.6, wpn: [0, 1, 0] }],
      [0.62, drawn], [0.92, { ...drawn, handR: [-0.15, 1.585 - 0.05 * up, 0.01] }],
      [0.93, { ...drawn, draw: 0, nocked: 0 }],
      [1.02, { ...side, ...aim, handR: [-0.3, 1.6, -0.14], poleR: [-0.8, 0.2, -0.6], draw: 0, nocked: 0, shdUp: [0.05, 0.85, 0.35 - 0.5 * up] }],
      [S.shoot, {}],
    ], { strike: 0.93, steps: ['draw', 'nocked'] }));
  }
  // ---- hit: knocked back a little and straight back up
  list.push(keyed('hit', READY, S.hit, [
    [0, {}],
    [0.1, { hips: [-0.02, 0.93, -0.09], back: [-9, -8, 4], chest: [-12, -10, 3], neck: [-12, 10, 0], head: [-16, 12, -6], handL: [0.3, 1.2, 0.16], handR: [-0.38, 1.12, -0.02], wpn: [-0.2, 0.95, -0.2] }],
    [0.22, { hips: [-0.01, 0.92, -0.05], back: [4, -5, 1], chest: [3, -6, 0], head: [8, 15, 0] }],
    [S.hit, {}],
  ]));
  // ---- three ways down, each ending flat with the weapon beside him
  const F = S.fall, fall = (name, ks) => keyed(name, READY, F, [[0, {}], ...ks], {});
  const back = { ...FREE, pelvis: [-90, -6, 0], back: [0, 0, 0], spine: [0, 0, 0], chest: [-2, 0, 0], neck: [6, 0, 0], head: [2, 22, 0], legL: [10, 12, 16], legR: [0, 14, 22], kneeL: 20, kneeR: 6, ankleL: [-20, 0], ankleR: [-28, 0], armL: [-6, 58, 40], armR: [-6, 76, 20], elbowL: [10, 0], elbowR: [6, 0], hips: [0, 0.14, -0.66], drop: 1, lie: 1 };
  const front = { ...FREE, pelvis: [90, 8, 0], back: [0, 0, 0], spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [-20, 26, 0], head: [-14, 46, 0], legL: [0, 10, 10], legR: [-4, 8, 8], kneeL: 6, kneeR: 16, ankleL: [-40, 0], ankleR: [-40, 0], armL: [172, 36, 0], armR: [-8, 30, 0], elbowL: [14, 0], elbowR: [6, 0], hips: [0, 0.16, 0.56], drop: 1, lie: 1 };
  const side = { ...FREE, pelvis: [-8, -14, 88], back: [8, 0, 4], spine: [6, 0, 2], chest: [6, -8, 0], neck: [8, 0, 8], head: [10, -10, 10], legL: [48, 2, 0], legR: [16, 4, 0], kneeL: 78, kneeR: 30, ankleL: [-16, 0], ankleR: [-24, 0], armL: [60, 16, 0], armR: [106, 14, 0], elbowL: [62, 0], elbowR: [24, 0], hips: [-0.56, 0.2, 0], drop: 1, lie: 1 };
  list.push(
    // shot: flung over backwards
    fall('fall_back', [
      [0.12, { hips: [0, 0.94, -0.1], back: [-12, -4, 0], chest: [-16, 0, 0], head: [-22, 10, 0], handL: [0.4, 1.36, 0.1], handR: [-0.5, 1.42, -0.06], wpn: [-0.4, 0.9, -0.2] }],
      [0.34, { ...FREE, pelvis: [-34, -10, 0], chest: [-10, 0, 0], head: [-12, 10, 0], hips: [0, 0.76, -0.3], legL: [50, 8, 10], legR: [16, 10, 16], kneeL: 60, kneeR: 40, armL: [96, 50, 0], armR: [112, 56, 0], elbowL: [40, 0], elbowR: [30, 0], drop: 0.25 }],
      [0.6, { ...back, hips: [0, 0.17, -0.6], legL: [64, 10, 12], legR: [40, 12, 18], kneeL: 56, head: [20, 16, 0], drop: 0.9 }],
      [0.78, { ...back, hips: [0, 0.16, -0.65], legL: [8, 12, 16], head: [-8, 22, 0] }],
      [F, back],
    ]),
    // cut down: knees first, then on his face
    fall('fall_front', [
      [0.16, { hips: [0, 0.93, 0.03], back: [14, -4, 0], chest: [14, 0, 0], head: [20, 10, 0], handL: [0.1, 1.1, 0.34], handR: [-0.2, 1.05, 0.3], wpn: [0, 0.6, 0.8] }],
      [0.46, { ...FREE, pelvis: [16, -6, 0], back: [10, 0, 0], chest: [10, 0, 0], head: [18, 0, 0], hips: [0, 0.54, 0.02], legL: [18, 6, 6], legR: [-2, 8, 8], kneeL: 108, kneeR: 98, ankleL: [-30, 0], ankleR: [-30, 0], armL: [10, 16, 0], armR: [6, 20, 0], elbowL: [30, 0], elbowR: [34, 0], drop: 0.3 }],
      [0.64, { ...front, pelvis: [52, 2, 0], hips: [0, 0.42, 0.24], legL: [30, 8, 8], kneeL: 74, kneeR: 90, armL: [70, 30, 0], armR: [46, 26, 0], head: [-20, 20, 0], drop: 0.75, lie: 0.5 }],
      [0.88, front],
      [F, { ...front, kneeR: 8 }],
    ]),
    // the knees go and he rolls over on his side
    fall('fall_side', [
      [0.2, { hips: [-0.07, 0.9, -0.02], pelvis: [4, -18, 14], chest: [6, -4, 12], head: [14, 17, 16], handL: [0.26, 1.06, 0.16], handR: [-0.44, 1.06, 0.02], wpn: [-0.3, 0.9, 0.2] }],
      [0.52, { ...FREE, pelvis: [6, -16, 34], back: [8, 0, 8], chest: [8, -6, 4], head: [12, 0, 14], hips: [-0.24, 0.58, 0], legL: [56, 6, 0], legR: [28, 6, 0], kneeL: 94, kneeR: 80, armL: [30, 26, 0], armR: [56, 36, 0], elbowL: [50, 0], elbowR: [40, 0], drop: 0.4, lie: 0.2 }],
      [0.82, { ...side, hips: [-0.54, 0.2, 0], head: [2, -10, -6], armR: [90, 18, 0] }],
      [F, side],
    ]),
  );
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
