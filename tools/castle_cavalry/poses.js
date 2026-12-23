// The lancer's motions. The horse plays the engine's own walk and canter; standing, striking, being hit and falling are
// made here as turns laid on its joints (horse axes: +x its left, +z ahead; degrees, [pitch nose down, yaw, roll]).
// The rider is written in the engine poser's channels (src/motion_author.js), in the saddle from the seat up.
import { CASTLE_CAVALRY as C } from '../../kits/castle/soldiers/cavalry/config.js';

export const ACTIONS = { hold: ['hold'], march: ['march'], run: ['run'], attack: ['lance_thrust', 'lance_over'], hit: ['hit'], fall: ['fall_thrown', 'fall_with'] };

const TAU = 2 * Math.PI;
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => mix(x, b[i], k)) : typeof a === 'number' ? a + (b - a) * k : k < 0.5 ? a : b);
/** Keys [[t, value], ...] eased between rows. */
export function keys(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) return mix(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])));
  return list[list.length - 1][1];
}

/**
 * The rider in the saddle, as offsets from his hip joint: hands, the way the lance points (wpn) and the shield faces.
 * lean: pitch of pelvis, back, chest; head keeps level.
 */
const UPRIGHT = { hips: [0, 0, 0], lean: [0, 2, -1], twist: 0, handR: [-0.38, 0.16, 0.2], handL: [0.34, 0.14, 0.2], poleR: [-0.8, -0.6, -0.4], wpn: [-0.07, 1, 0.14], shd: [1, 0, 0.35], shdUp: [0, 1, 0.1], look: [0, 0] };
const COUCHED = { ...UPRIGHT, lean: [6, 8, 2], handR: [-0.32, 0.22, 0.2], poleR: [-0.9, -0.3, -0.8], wpn: [-0.05, 0.03, 1], handL: [0.3, 0.18, 0.26], shd: [0.9, 0, 0.55], look: [-6, 0] };

/** Horse turns by joint for a restless stand: a head toss, a swishing tail, ears. a runs 0..2pi once a loop. */
function idle(a) {
  const s = Math.sin(a), near = (at, sharp) => { const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)); return Math.exp(-d * d * sharp); };
  const toss = near(2.2, 5), dip = near(4.6, 2), swish = near(3.8, 1.2);
  return { neck1: [-20 * toss + 16 * dip, 9 * s, 0], neck3: [-10 * toss + 8 * dip, 6 * s, 0], head: [-18 * toss + 6 * Math.sin(2 * a), 14 * Math.sin(a + 1.3), 9 * toss * Math.sin(8 * a)],
    ear_L: [-26 * near(1.2, 40), 20 * near(4.2, 40), 0], ear_R: [-22 * near(3.4, 40), -22 * near(5.3, 40), 0],
    tail1: [14 * swish, 0, 34 * Math.sin(3 * a) * swish + 6 * s], tail3: [8 * swish, 0, 46 * Math.sin(3 * a - 1) * swish + 8 * Math.sin(a - 1)], back: [0, 0, 1.6 * s], chest: [0, 0, 1.6 * s], pelvis: [0, 2.5 * s, 2.6 * s] };
}

/** Every clip: { duration, loop, gait (the horse's clip), strike?, horse(t) -> turns, shift(t) -> [x,y,z] of the trunk, rider(t) }. */
export function clips(horse) {
  const S = C.seconds, D = {};
  D.hold = { duration: S.hold, loop: true, gait: 'stand', shift: (t) => { const a = (TAU * t) / S.hold; return [0.045 * Math.sin(a), 0, 0.025 * Math.sin(2 * a)]; }, horse: (t) => idle((TAU * t) / S.hold), rider: (t) => {
    const a = (TAU * t) / S.hold, up = 0.5 - 0.5 * Math.cos(2 * a), s = Math.sin(a);
    return { ...UPRIGHT, hips: [0.012 * s, 0.004 * up, 0], lean: [0, 2 - 2 * up, -1 - 2 * up], twist: 9 * s, look: [1.5 * up, 30 * Math.sin(a + 2)], handR: [-0.38, 0.16 + 0.025 * up, 0.2], handL: [0.34, 0.14 + 0.02 * up, 0.2] };
  } };
  const walk = horse.clips.walk.seconds;
  D.march = { duration: walk, loop: true, gait: 'walk', speed: 1.6, horse: (t) => { const a = (2 * TAU * t) / walk, n = Math.sin(a), h = Math.sin(a - 0.7); return { neck1: [9 * n, 0, 0], neck3: [3 * n, 0, 0], head: [8 * h, 0, 0] }; }, rider: (t) => {
    const p = t / walk, s = Math.sin(TAU * p), f = Math.sin(2 * TAU * p), g = Math.cos(2 * TAU * p);
    return { ...UPRIGHT, hips: [0.012 * s, 0.022 * g, 0.014 * f], lean: [-4 * f, 2 + 4 * f, -1], twist: 4 * s, handR: [-0.38, 0.17 + 0.008 * g, 0.2 + 0.012 * f], handL: [0.34, 0.14 + 0.006 * g, 0.2 + 0.02 * f], look: [1 + 4 * f, 0] };
  } };
  // the made gallop (gallop.mjs): the man crouches forward off his seat, lance level and still, against the horse's pitch
  const g = C.gallop;
  D.run = { duration: g.seconds, loop: true, gait: 'gallop', speed: g.speed, horse: () => ({}), rider: (t) => {
    const p = t / g.seconds, drive = Math.cos(TAU * (p - g.drive)), float = Math.cos(TAU * (p - g.float));
    return { ...COUCHED, hips: [0, 0.022, 0.01 * float], lean: [24 + 5 * drive, 14 + 3 * drive, 4], handR: [-0.34, 0.25 - 0.012 * float, 0.22], wpn: [-0.05, 0.035, 1], handL: [0.3, 0.18 - 0.02 * float, 0.34 + 0.04 * float], look: [-20, 0] };
  } };
  // ---- couched thrust: gather back, then horse and man drive forward together
  const A = S.attack;
  const lunge = (t) => keys([[0, 0], [0.3, -0.5], [0.52, 1], [0.68, 0.9], [A, 0]], t);
  D.lance_thrust = { duration: A, loop: false, gait: 'stand', strike: 0.52,
    shift: (t) => [0, -0.025 * Math.abs(lunge(t)), 0.13 * lunge(t)],
    horse: (t) => { const k = lunge(t); return { neck1: [12 * k, 0, 0], neck3: [6 * k, 0, 0], head: [-8 * k, 0, 0], ear_L: [-25 * Math.abs(k), 0, 0], ear_R: [-25 * Math.abs(k), 0, 0], tail1: [-14 * Math.abs(k), 0, 0] }; },
    rider: (t) => keys([[0, UPRIGHT], [0.3, { ...COUCHED, lean: [-4, -4, -4], twist: -16, handR: [-0.36, 0.27, -0.06], wpn: [-0.05, 0.05, 1] }], [0.52, { ...COUCHED, lean: [14, 14, 8], twist: 10, handR: [-0.32, 0.22, 0.44], wpn: [-0.04, -0.05, 1] }], [0.7, { ...COUCHED, lean: [13, 13, 7], twist: 9, handR: [-0.32, 0.22, 0.42], wpn: [-0.04, -0.08, 1] }], [A, UPRIGHT]], t) };
  // ---- overarm: lance drawn back at the shoulder, elbow high, then driven down past the horse's neck;
  // the shaft stays below the helm even seen side on
  D.lance_over = { duration: A, loop: false, gait: 'stand', strike: 0.56,
    shift: (t) => [0, 0, keys([[0, 0], [0.36, -0.05], [0.56, 0.07], [A, 0]], t)],
    horse: (t) => { const k = keys([[0, 0], [0.36, -1], [0.56, 0.6], [0.75, 0.4], [A, 0]], t); return { neck1: [6 * k, 14 * Math.abs(k), 0], head: [4 * k, 10 * Math.abs(k), 0], ear_L: [-22 * Math.abs(k), 0, 0], ear_R: [-22 * Math.abs(k), 0, 0] }; },
    rider: (t) => keys([[0, UPRIGHT], [0.18, { ...UPRIGHT, handR: [-0.5, 0.46, 0.12], poleR: [-1, 0, -0.3], wpn: [-0.1, 0.55, 0.85] }], [0.38, { ...UPRIGHT, lean: [-4, -6, -8], twist: -22, handR: [-0.56, 0.42, -0.1], poleR: [-1, 0.1, -0.3], wpn: [-0.12, -0.04, 1], look: [6, -8] }], [0.56, { ...UPRIGHT, lean: [8, 16, 10], twist: 8, handR: [-0.54, 0.24, 0.42], poleR: [-1, 0.2, -0.3], wpn: [-0.12, -0.26, 0.96], look: [8, -16] }], [0.74, { ...UPRIGHT, lean: [8, 17, 10], twist: 8, handR: [-0.54, 0.22, 0.44], poleR: [-1, 0.2, -0.3], wpn: [-0.13, -0.3, 0.94], look: [10, -16] }], [A, UPRIGHT]], t) };
  // ---- hit: the horse throws its head and half rears, forelegs folding, and the man is slammed back
  const H = S.hit, jolt = (t) => keys([[0, 0], [0.12, 1], [0.3, -0.25], [H, 0]], t);
  D.hit = { duration: H, loop: false, gait: 'stand',
    shift: (t) => [0, -0.04 * Math.abs(jolt(t)), -0.1 * jolt(t)],
    horse: (t) => { const k = jolt(t), up = Math.max(0, k); return { back: [-11 * up, 0, 3 * k], chest: [-11 * up, 4 * k, 3 * k], pelvis: [-5 * up, 0, 0], neck1: [-26 * k, 14 * k, 0], neck3: [-14 * k, 8 * k, 0], head: [-24 * k, 16 * k, 14 * k], ear_L: [-40 * up, 0, 0], ear_R: [-40 * up, 0, 0], tail1: [34 * k, 0, 30 * k], tail3: [20 * k, 0, 30 * k], humerus_L: [-30 * up, 0, 0], radius_L: [75 * up, 0, 0], humerus_R: [-14 * up, 0, 0], radius_R: [40 * up, 0, 0] }; },
    rider: (t) => { const k = jolt(t); return mix(UPRIGHT, { ...UPRIGHT, hips: [0, 0.012, -0.022], lean: [-20, -18, -18], twist: -24, handR: [-0.56, 0.36, 0.02], wpn: [-0.35, 0.85, -0.45], handL: [0.46, 0.42, 0.12], look: [-22, 14] }, k); } };
  return D;
}

/** How the horse goes over: roll 0..1 onto its side (+1 its left), drop of the body, leg fold, neck laid out. */
export function fallHorse(kind, t) {
  const F = C.seconds.fall;
  // thrown: the forehand gives way first; with: it rears a touch and topples
  const w = kind === 'fall_thrown'
    ? { side: -1, roll: keys([[0, 0], [0.3, 0.03], [0.62, 0.4], [1.0, 1], [F, 1]], t), pitch: keys([[0, 0], [0.34, 13], [0.62, 10], [1.0, 0], [F, 0]], t), fore: keys([[0, 0], [0.36, 1], [1.0, 0.45], [1.3, 0.3], [F, 0.3]], t), hind: keys([[0, 0], [0.4, 0.15], [0.9, 0.55], [1.3, 0.25], [F, 0.25]], t) }
    // with: the knees buckle, the shoulder strikes, then the quarters roll over after it
    : { side: 1, roll: keys([[0, 0], [0.4, 0.02], [0.72, 0.5], [0.86, 0.46], [1.12, 1], [F, 1]], t), pitch: keys([[0, 0], [0.36, 22], [0.72, 17], [1.12, 0], [F, 0]], t), fore: keys([[0, 0], [0.36, 1], [0.72, 1], [1.2, 0.72], [F, 0.72]], t), hind: keys([[0, 0], [0.36, 0.12], [0.72, 0.4], [1.14, 0.9], [F, 0.8]], t) };
  const laid = keys([[0, 0], [0.8, 0.2], [1.2, 1], [1.34, 0.86], [F, 1]], t), toss = keys([[0, 0], [0.18, 1], [0.6, 0.2], [1.0, 0]], t);
  const s = w.side;
  const turns = {
    neck1: [-16 * toss + 14 * laid, 0, 16 * laid * s], neck3: [-12 * toss + 6 * laid, 0, 8 * laid * s], head: [-14 * toss - 8 * laid, 0, 0],
    ear_L: [-30 * laid, 0, 0], ear_R: [-30 * laid, 0, 0], tail1: [-30 * laid, 0, 0], tail3: [-14 * laid, 0, 0],
    humerus_L: [-38 * w.fore, 0, 0], radius_L: [105 * w.fore * (s > 0 ? 1 : 0.75), 0, 0], fcannon_L: [-20 * w.fore, 0, 0],
    humerus_R: [-30 * w.fore, 0, 0], radius_R: [105 * w.fore * (s < 0 ? 1 : 0.75), 0, 0], fcannon_R: [-20 * w.fore, 0, 0],
    femur_L: [-30 * w.hind, 0, 0], tibia_L: [55 * w.hind, 0, 0], hcannon_L: [-55 * w.hind, 0, 0],
    femur_R: [-18 * w.hind, 0, 0], tibia_R: [40 * w.hind, 0, 0], hcannon_R: [-40 * w.hind, 0, 0],
  };
  // the legs on top drop toward the ground instead of sticking out like a table's
  const over = s > 0 ? 'L' : 'R';
  turns[`humerus_${over}`] = [turns[`humerus_${over}`][0], 0, -s * 20 * laid]; turns[`femur_${over}`] = [turns[`femur_${over}`][0], 0, -s * 20 * laid];
  return { turns, roll: w.roll * 90 * s, pitch: w.pitch, side: s };
}

const FREE = { footL: null, footR: null, handL: null, handR: null, soleL: [0, 8, 0], soleR: [0, -8, 0], legs: 1 };
/** The rider lying: on his back, or on his side. */
const BACK = { pelvis: [-90, -8, 0], back: [0, 0, 0], spine: [0, 0, 0], chest: [-2, 0, 0], neck: [6, 0, 0], head: [2, 26, 0], legL: [12, 18, 16], legR: [4, 20, 22], kneeL: 26, kneeR: 8, ankleL: [-22, 0], ankleR: [-30, 0], armL: [-6, 62, 40], armR: [20, 80, 20], elbowL: [14, 0], elbowR: [8, 0] };
const PRONE = { pelvis: [90, 12, 0], back: [0, 0, 0], spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [-20, 26, 0], head: [-14, 46, 0], legL: [0, 14, 10], legR: [16, 16, 8], kneeL: 8, kneeR: 40, ankleL: [-40, 0], ankleR: [-40, 0], armL: [165, 38, 0], armR: [-8, 34, 0], elbowL: [18, 0], elbowR: [10, 0] };
const FLAIL = { pelvis: [30, -20, 20], back: [8, 0, 0], spine: [4, 0, 0], chest: [4, 0, 0], neck: [-10, 0, 0], head: [-14, 10, 0], legL: [40, 20, 20], legR: [-10, 24, 20], kneeL: 60, kneeR: 34, ankleL: [-20, 0], ankleR: [-20, 0], armL: [120, 50, 0], armR: [100, 70, 0], elbowL: [30, 0], elbowR: [40, 0] };

/** The rider's channels once he is off, hips in the world. from: the hip joint where he sat. */
export function fallRider(kind, t, from) {
  const F = C.seconds.fall;
  if (kind === 'fall_thrown') { // over the horse's right shoulder, turning, onto his face clear of it
    const end = [-1.05, 0.16, 0.75];
    const hips = keys([[0, from], [0.18, [from[0], from[1] + 0.08, from[2] + 0.04]], [0.55, [-0.62, 1.75, 0.45]], [0.98, end], [F, end]], t);
    const pose = keys([[0.16, FLAIL], [0.55, { ...FLAIL, pelvis: [70, -10, 6] }], [0.98, PRONE], [F, PRONE]], t);
    return { ...FREE, ...pose, hips };
  }
  // with the horse: carried over, then rolls out of the saddle onto his back
  const end = [-1.85, 0.14, -0.25];
  const hips = keys([[0, from], [0.3, [from[0], from[1] + 0.05, from[2] - 0.08]], [0.66, [-0.95, 1.35, -0.2]], [1.04, end], [F, end]], t);
  const pose = keys([[0.2, { ...FLAIL, pelvis: [-20, 0, -8] }], [0.66, { ...FLAIL, pelvis: [-45, -10, -30] }], [1.06, BACK], [F, BACK]], t);
  return { ...FREE, ...pose, hips };
}
