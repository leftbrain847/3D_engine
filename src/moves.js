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
// The game moves the root (a vault carries him about a metre); the clips are in place. A wall climb is not here yet.
import { withLocomotion } from './locomotion.js';
import { withTakedowns } from './takedowns.js';

export const MOVES = {
  /** Cross-fades (s). */
  fade: { quick: 0.1, move: 0.25, settle: 0.3 },
  /** Playback rates: the get-ups are a tired player's; a man scrambling into cover or over a wall is quicker. */
  rate: { rise: 1.5 },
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
  return { ...out, table: { ...out.table, actions: { ...out.table.actions, ...moveActions(C) } } };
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
