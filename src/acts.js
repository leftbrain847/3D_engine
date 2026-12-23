// Things people do: each an entry from the stand, a loop where it goes on, and an exit back, written as a few key poses.
// This is the builder; the acts themselves are in src/acts_*.js.
//
//   const lib2 = withActs(lib, figure.skeleton, KITCHEN_ACTS)          // sets are arrays: [...KITCHEN_ACTS, ...TABLE_ACTS]
//   setAction(m, 'stir')                                                // the entry, then the loop, for as long as it is asked for
//   setAction(m, 'stir', { target: [0.1, 1.02, 0.5] })                  // the pot is there (body space): the hands work over it
//   setAction(m, 'stir_out')                                            // the exit, then the stand; or ask for anything else and it cross-fades
//
// An act: { name, group, pose (what the loop holds; channels of src/motion_author.js over the stand), loop: [[t, changes], ...]
// and its `seconds`, or once: [[t, changes], ...] for something done once; in, out (seconds), via (a pose passed through on
// the way in and out: over a table's edge), carry: true (also `<name>_move`: the arms over walking legs), grips: { left, right } (src/hands.js), follow: { hands, anchor } }.
import { keyedClip } from './motion_author.js';
import { GRIPS } from './hands.js';
import { bakeInto } from './motion_bake.js';

const ankle = (x, z, lift = 0) => [x, 0.078 + lift, z];
/** The pose every act starts from and ends in: standing easy, feet apart, arms hanging. */
export const ACT_STAND = {
  hips: [0, 0.998, 0], pelvis: [0, 0, 0], back: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], clavL: [0, 0], clavR: [0, 0],
  armL: [-2, 4, 8], armR: [-2, 4, 8], elbowL: [12, 6], elbowR: [12, 6], wristL: [4, 0], wristR: [4, 0], gripL: 0.3, gripR: 0.3,
  legL: [6, 0, 8], legR: [6, 0, 8], kneeL: 10, kneeR: 10, footL: ankle(0.13, 0.02), footR: ankle(-0.13, -0.02), soleL: [0, 11, 1], soleR: [0, -11, 1],
  handL: null, handR: null, poleL: [0.7, -0.6, -0.5], poleR: [-0.7, -0.6, -0.5], palmL: [0, -1, 0.1, -1, 0, 0, 0], palmR: [0, -1, 0.1, 1, 0, 0, 0], girdle: 1, legs: 1, ground: 0,
};
export const ACTS = {
  /** Cross-fade (s) into an act, and its entry's and exit's usual length. */
  fade: 0.18, in: 0.7, out: 0.6,
  /** The legs under something carried (src/gaits.js). */
  legs: ['gait_slow', 'gait_walk', 'gait_brisk'],
};
export const foot = ankle;

/** A palm fading in or out (weight 0) keeps the way it is about to face, or last faced: turning while it fades would flip the wrist. */
function steadyPalms(list) {
  let cur = {}; const keys = list.map((k) => ({ ...k, ...Object.fromEntries(['palmL', 'palmR'].map((n) => [n, (cur[n] = k[n] ?? cur[n])])) })); void (cur = null);
  for (const n of ['palmL', 'palmR']) for (let k = 0; k < keys.length; k++) {
    const v = keys[k][n]; if (!v || (v[6] ?? 1) > 0) continue; let best = null;
    for (let d = 1; d < keys.length && !best; d++) for (const j of [k - d, k + d]) { const w = keys[j]?.[n]; if (w && (w[6] ?? 1) > 0) { best = w; break; } }
    if (best) keys[k] = { ...keys[k], [n]: [...best.slice(0, 6), 0] };
  }
  return keys;
}
const REST = { pelvis: [0, 0, 0], back: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], hips: ACT_STAND.hips, footL: ACT_STAND.footL, footR: ACT_STAND.footR, soleL: ACT_STAND.soleL, soleR: ACT_STAND.soleR };
/** An act's last key: both hands let go and the body back in the stand. */
export const LET_GO = { ...REST, handL: null, handR: null, palmL: ACT_STAND.palmL, palmR: ACT_STAND.palmR };

/** The clips and actions of one act. */
export function actClips(a, C = ACTS) {
  const S = { ...ACT_STAND, ...a.from }, P = { ...S, ...a.pose }, tin = a.in ?? C.in, tout = a.out ?? C.out, defs = [], actions = {}, common = { fade: C.fade, turn: false, group: a.group, ...(a.grips ? { grips: a.grips } : {}), ...(a.follow ? { follow: a.follow } : {}) };
  const keys = (base, list) => list.map(([t, o]) => ({ t, ...base, ...o })), clip = (name, duration, list, loop) => defs.push(keyedClip({ name, duration, loop, keys: steadyPalms(list), flow: a.flow }));
  if (a.once) {
    const D = a.seconds ?? a.once[a.once.length - 1][0]; clip(a.name, D, a.once.map(([t, o], k) => ({ t, ...(k ? {} : P), ...o })), false);
    actions[a.name] = { clip: a.name, once: true, next: a.next ?? 'stand', ...(a.events ? { events: a.events } : {}), ...common }; return { defs, actions };
  }
  const first = { ...P, ...(a.loop[0][0] === 0 ? a.loop[0][1] : {}) }, via = a.via ? { ...P, ...a.via } : null;
  clip(`${a.name}_loop`, a.seconds, keys(P, a.loop[a.loop.length - 1][0] < a.seconds ? [...a.loop, [a.seconds, a.loop[0][1]]] : a.loop), true);
  clip(`${a.name}_in`, tin, [{ t: 0, ...S }, ...(via ? [{ t: tin * 0.55, ...via }] : []), { t: tin, ...first }], false);
  clip(`${a.name}_out`, tout, [{ t: 0, ...first }, ...(via ? [{ t: tout * 0.45, ...via }] : []), { t: tout, ...S, ...a.to }], false);
  // carried while walking: the same arms over walking legs
  if (a.carry) actions[`${a.name}_move`] = { blend: C.legs, upper: `${a.name}_loop`, ...common, turn: undefined, fade: 0.3 };
  actions[a.name] = { clip: `${a.name}_in`, once: true, next: `${a.name}_loop`, ...common }; actions[`${a.name}_loop`] = { clip: `${a.name}_loop`, ...common, fade: 0.08 }; actions[`${a.name}_out`] = { clip: `${a.name}_out`, once: true, next: a.next ?? 'stand', ...common, grips: undefined };
  return { defs, actions };
}

/** A motion library with these acts added (needs its `stand`: src/gaits.js or src/locomotion.js). */
export function withActs(lib, skeleton, acts, C = ACTS) {
  const defs = [], actions = {}; for (const a of acts) { if (lib.table.actions[a.name]?.group === a.group && lib.clips[`${a.name}_loop`]) continue; const x = actClips(a, C); defs.push(...x.defs); Object.assign(actions, x.actions); }
  return defs.length ? bakeInto(lib, skeleton, defs, actions) : lib;
}

/**
 * The hand that puts a held thing somewhere: grip (src/hands.js), the point of the thing that must be at `at` (body space,
 * m) as `reach` m along it from the hand (+ past the thumb), the way it points `along`, and roughly where the palm faces.
 * -> { handL, palmL } or { handR, palmR } to spread into a key.
 */
export function tool(side, grip, { at, along, palm: face, reach = 0 }) {
  const h = GRIPS[grip].hold, m = side === 'left' ? -1 : 1, V = (a) => [a[0] * m, a[1], a[2]]; // the left hand is solved as the right one's mirror
  const n = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], off = (a, u) => n(a.map((x, i) => x - u[i] * dot(a, u)));
  // the grip's own axes in the hand (x thumb side, y fingers, z palm) and the same three in the body
  const a1 = n(h.along), a2 = off([0, 0, 1], a1), a3 = X(a1, a2), b1 = n(V(along)), b2 = off(V(face), b1), b3 = X(b1, b2);
  const to = (c) => { const p = [dot(c, a1), dot(c, a2), dot(c, a3)]; return [0, 1, 2].map((i) => b1[i] * p[0] + b2[i] * p[1] + b3[i] * p[2]); };
  const grab = V(at).map((x, i) => x - b1[i] * reach), o = to(h.at), hand = V(grab.map((x, i) => x - o[i])), k = side === 'left' ? 'L' : 'R';
  return { [`hand${k}`]: hand, [`palm${k}`]: [...V(to([0, 1, 0])), ...V(to([0, 0, 1])), 1] };
}

/** An open hand laid on something: the middle of the palm at `at`, fingers and palm the ways given. */
export function touch(side, { at, fingers, palm: face, w = 1 }) {
  const n = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, p = n(face), d = fingers.reduce((s, x, i) => s + x * p[i], 0), f = n(fingers.map((x, i) => x - p[i] * d)), k = side === 'left' ? 'L' : 'R';
  return { [`hand${k}`]: at.map((x, i) => x - f[i] * 0.075 - p[i] * 0.032), [`palm${k}`]: [...f, ...p, w] };
}
