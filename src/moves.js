// Street moves for anyone (J's UAT #16, 2026-12-21), built from clips the engine already has: football's hurdle,
// slide, two-point stance, high catch, get-ups, stumbles and falls, the locomotion set's walk (src/locomotion.js) and
// the takedown set's drag (src/takedowns.js), recombined as actions. No new clips: a game gets them by name.
//
//   const lib3 = withMoves(lib, figure.skeleton)       // adds locomotion and takedowns too, if they're missing
//   setAction(m, 'vault')                              // over a low wall, then on with 'move'
//   setAction(m, 'crouch_walk', { speed: 0.7 })        // low and hunched; 'crouch' holds still
//   setAction(m, 'slide_cover')                        // feet first, then rises to a crouch
//   setAction(m, 'drag_back', { speed: 0.7 })          // dragging a body, stepping back at the game's speed
//   setAction(m, hitReaction(angleFrom, { hard }))     // a stumble, or a fall away from the hit
//
//   const c = wallClimb(2.0)                         // { action: 'climb_180'.., duration, forward, up, then }: over a wall
//
// The game moves the root (a vault carries him about a metre; after a climb, c.forward and c.up); the clips are in place.
import { withLocomotion } from './locomotion.js';
import { withTakedowns, FREE_STAND } from './takedowns.js';
import { keyedClip, createPoser, bakeClips } from './motion_author.js';

export const MOVES = {
  /** Cross-fades (s). */
  fade: { quick: 0.1, move: 0.25, settle: 0.3 },
  /** Playback rates: the get-ups are a tired player's; a man scrambling into cover or over a wall is quicker. */
  rate: { rise: 1.5 },
  /**
   * Climbing a wall (keyed, baked at runtime for each of `heights` m): a crouch and jump for the top, hang with the
   * feet on the face, pull the chest over, a knee and a foot onto the top, and stand up on it. The wall's face is
   * `face` m ahead of the root; the root stays at its foot through the clip and the body ends standing `onTop` m in
   * from the face (wallClimb says where to put the root after). A wall within `snap` m of a baked height uses it.
   */
  climb: { heights: [1.4, 1.8, 2.2, 2.6], face: 0.32, onTop: 0.3, duration: 2.2, snap: 0.2 },
  /** The highest wall a vault clears (m, its top): the hurdle lifts both soles about 0.65 m; higher walls need a climb. */
  vaultMax: 0.6,
  /** A hit: from within `front` (radians) of straight ahead he goes back, within `back` of behind forward, else away to the side. */
  hit: { front: Math.PI / 4, back: Math.PI / 4 },
};

/** The moves' actions (src/motion_state.js), over the football clips plus the locomotion and takedown sets. */
export function moveActions(C = MOVES) {
  const F = C.fade;
  return {
    vault: { clip: 'hurdle', once: true, next: 'move', fade: F.quick },
    crouch: { clip: 'stance2', once: true, fade: F.settle, turn: false },
    crouch_walk: { blend: ['drive'], upper: 'crouch_arms', fade: F.settle }, // the low, short-stepping drive gait under a hunched stance
    crouch_arms: { clip: 'stance2', once: true },
    slide_cover: { clip: 'slide', once: true, next: 'cover_rise', fade: F.quick, turn: false },
    cover_rise: { clip: 'getup_back', once: true, next: 'crouch', fade: F.quick, rate: C.rate.rise, turn: false },
    // the drag's own clip, speed-matched: its feet step back under the body (src/takedowns.js), its hands stay on the
    // dragged body (a backpedal's legs stood the body 9 cm taller and lifted the hands 25 cm off him)
    drag_back: { blend: ['drag'], fade: F.settle },
    hit_stumble: { clip: 'stumble', once: true, next: 'move', fade: F.quick, turn: false },
    hit_stumble_l: { clip: 'stumble_l', once: true, next: 'move', fade: F.quick, turn: false },
    hit_fall_back: { clip: 'fall', once: true, next: 'lie_back', fade: F.quick, turn: false },
    hit_fall_forward: { clip: 'fall_forward', once: true, next: 'lie_front', fade: F.quick, turn: false },
    hit_fall_left: { clip: 'fall_left', once: true, next: 'lie_back', fade: F.quick, turn: false },
    hit_fall_right: { clip: 'fall_right', once: true, next: 'lie_back', fade: F.quick, turn: false },
    lie_front: { clip: 'getup', fade: F.move, rate: 0, turn: false },
    lie_back: { clip: 'getup_back', fade: F.move, rate: 0, turn: false },
    rise_front: { clip: 'getup', once: true, next: 'stand', fade: F.quick, rate: C.rate.rise, turn: false },
    rise_back: { clip: 'getup_back', once: true, next: 'stand', fade: F.quick, rate: C.rate.rise, turn: false },
    ...Object.fromEntries(C.climb.heights.map((h) => [climbName(h), { clip: climbName(h), once: true, fade: F.quick, turn: false }])),
  };
}

/** The baked clip and action for a wall of height h (m): climb_180 for 1.8 m. */
export const climbName = (h) => `climb_${Math.round(h * 100)}`;

const ankle = (x, z, y = 0) => [x, 0.078 + y, z];
/** The keyed climb over a wall of height H (m), in body space: the face at z = K.face, the root on the ground at its foot. */
export function climbKeys(H, C = MOVES) {
  const K = C.climb, W = K.face, top = W + K.onTop, hand = (x) => [x, H + 0.02, W + 0.04], toe = 0.17; // a foot on the face: the ankle this far back, the ball on the wall
  return {
    name: climbName(H), duration: K.duration,
    keys: [
      { t: 0, ...FREE_STAND, hips: [0, 0.99, 0], kneeL: 10, kneeR: 10 },
      // crouch, arms back, then spring up for the top
      { t: 0.25, hips: [0, 0.8, 0.02], pelvis: [22, 0, 0], back: [8, 0, 0], neck: [-14, 0, 0], head: [-10, 0, 0], armL: [-35, 12, 8], armR: [-35, 12, 8], elbowL: [20, 0], elbowR: [20, 0],
        footL: ankle(0.13, 0.02), footR: ankle(-0.13, -0.02) },
      { t: 0.48, hips: [0, Math.max(0.85, Math.min(H - 0.85, 1.25)), 0.1], pelvis: [0, 0, 0], back: [-4, 0, 0], neck: [-24, 0, 0], head: [-16, 0, 0],
        handL: hand(0.2), handR: hand(-0.2), poleL: [0.7, 0, -0.2], poleR: [-0.7, 0, -0.2], gripL: 0.9, gripR: 0.9,
        footL: ankle(0.13, 0.08, Math.max(0, H - 2.1) * 0.5), footR: ankle(-0.13, 0.0, Math.max(0, H - 2.0) * 0.4) },
      // hang: arms long, the feet find the face
      { t: 0.72, hips: [0, Math.max(0.8, H - 1.0), 0.12], pelvis: [4, 0, 0], back: [0, 0, 0], neck: [-26, 0, 0], head: [-14, 0, 0],
        footL: [0.13, Math.max(0.08, H - 1.35), W - toe], footR: [-0.13, Math.max(0.08, H - 1.55), W - toe], soleL: [-30, 0, 0], soleR: [-30, 0, 0] },
      // pull: elbows down and back, the chest up to the top
      { t: 1.05, hips: [0, Math.max(0.95, H - 0.55), 0.16], pelvis: [12, 0, 0], back: [18, 0, 0], spine: [8, 0, 0], neck: [-30, 0, 0], head: [-10, 0, 0],
        poleL: [0.5, -0.6, -0.6], poleR: [-0.5, -0.6, -0.6], footR: [-0.13, Math.max(0.1, H - 0.95), W - toe] },
      // the right foot comes up the face and over the edge (not through the corner)
      { t: 1.25, footR: [-0.13, H + 0.2, W - toe], soleR: [0, -8, 1] },
      // over: the chest past the edge, a knee and the right foot onto the top, pushing down on the hands
      { t: 1.38, hips: [0, H - 0.08, 0.3], pelvis: [52, 0, 0], back: [24, 0, 0], spine: [10, 0, 0], neck: [-34, 0, 0], head: [-16, 0, 0],
        footR: [-0.13, H + 0.12, W + 0.14], soleR: [0, -8, 1], footL: [0.13, Math.max(0.1, H - 0.55), W - toe] },
      { t: 1.6, footL: [0.13, H + 0.22, W - toe], soleL: [0, 8, 1] },
      // crouched on top, hands off
      { t: 1.78, hips: [0, H + 0.62, top - 0.08], pelvis: [32, 0, 0], back: [12, 0, 0], spine: [4, 0, 0], neck: [-18, 0, 0], head: [-10, 0, 0],
        handL: null, handR: null, armL: [24, 10, 8], armR: [24, 10, 8], elbowL: [40, 0], elbowR: [40, 0], gripL: 0.3, gripR: 0.3,
        footR: ankle(-0.13, top - 0.1, H), soleR: [0, -8, 1], footL: ankle(0.13, top + 0.05, H), soleL: [0, 8, 1] },
      // standing on top (the stand, lifted by H and moved in to `top`: the game moves the root there afterwards)
      { t: K.duration, ...FREE_STAND, hips: [0, H + 0.99, top], kneeL: 10, kneeR: 10, footL: ankle(0.13, top + 0.02, H), footR: ankle(-0.13, top - 0.02, H) },
    ],
  };
}

/** The clips the moves need from the football library. */
export const MOVE_CLIPS = ['hurdle', 'drive', 'stance2', 'slide', 'getup', 'getup_back', 'stumble', 'stumble_l', 'fall', 'fall_forward', 'fall_left', 'fall_right'];

/**
 * A motion library (the football one, src/motion.js) with the moves added, plus the locomotion and takedown sets when
 * it doesn't have them yet (baked on this skeleton). The library's other actions are kept; the move names win.
 */
export function withMoves(lib, skeleton, C = MOVES) {
  for (const n of MOVE_CLIPS) if (!lib.clips[n]) throw new Error(`withMoves: the library has no "${n}" clip`);
  let out = lib;
  if (!out.clips.loco_walk) out = withLocomotion(out, skeleton);
  if (!out.clips.drag) out = withTakedowns(out, skeleton);
  const clips = { ...out.clips }, tableClips = { ...out.table.clips }, need = C.climb.heights.filter((h) => !clips[climbName(h)]);
  if (need.length) {
    const poser = createPoser(skeleton), baked = bakeClips(need.map((h) => keyedClip(climbKeys(h, C))), poser);
    for (const [n, c] of Object.entries(baked.clips)) { clips[n] = c; const m = baked.meta.clips[n]; tableClips[n] = { duration: m.frames / m.fps, speed: 0, loop: false }; }
  }
  return { ...out, clips, table: { ...out.table, clips: tableClips, actions: { ...out.table.actions, ...moveActions(C) } } };
}

const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

/**
 * The reaction to a hit (from: { x, z } where it came from; on: { x, z, heading } the one hit). o: { hard (a fall,
 * else a stumble), cfg }. -> an action name: hard from the front falls back, from behind forward, from his left away
 * to the right; a light hit stumbles away from it.
 */
export function hitReaction(from, on, o = {}) {
  const C = o.cfg || MOVES, dx = from.x - on.x, dz = from.z - on.z, c = Math.cos(on.heading ?? 0), s = Math.sin(on.heading ?? 0);
  const a = wrap(Math.atan2(c * dx - s * dz, s * dx + c * dz)); // 0 ahead, + his left
  if (!o.hard) return a > 0 ? 'hit_stumble' : 'hit_stumble_l'; // the stumble goes off to his right; its mirror to his left
  if (Math.abs(a) < C.hit.front) return 'hit_fall_back';
  if (Math.abs(a) > Math.PI - C.hit.back) return 'hit_fall_forward';
  return a > 0 ? 'hit_fall_right' : 'hit_fall_left';
}

/**
 * Over a wall of this height (m): 'vault' up to MOVES.vaultMax, a climb within `snap` of a baked height, else null.
 * -> { kind: 'vault' | 'climb', action, height (the baked one) } | null
 */
export function wallMove(height, C = MOVES) {
  if (height <= C.vaultMax) return { kind: 'vault', action: 'vault', height };
  let best = null; for (const h of C.climb.heights) if (Math.abs(h - height) <= C.climb.snap && (!best || Math.abs(h - height) < Math.abs(best - height))) best = h;
  return best == null ? null : { kind: 'climb', action: climbName(best), height: best };
}

/**
 * A wall climb, for the game: play `action` with the root at the wall's foot (facing it, `face` m back from it), and
 * when it ends (`duration` s) move the root `forward` m ahead and `up` m up, then play 'stand'. -> null if no climb fits.
 */
export function wallClimb(height, C = MOVES) {
  const w = wallMove(height, C); if (!w || w.kind !== 'climb') return null;
  return { action: w.action, duration: C.climb.duration, forward: C.climb.face + C.climb.onTop, up: w.height, then: 'stand' };
}
