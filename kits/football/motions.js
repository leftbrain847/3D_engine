// The football motion set: actions a game asks for (setAction(player, action, params)) over the clips in
// assets/players/motions.gltf (CMU motion capture, tools/football/players.py CLIPS). Plain data: src/motion_state.js
// reads it, src/motion.js applies it. Body space: +z forward, +y up, +x the body's left; metres; feet at y = 0.
//
// params every action takes: speed (m/s, locomotion), heading (radians, the way to face), target ([x, y, z] in body
// space: where a hand should reach: the ball for a catch, the runner for a handoff), rate (playback multiplier).

/** Hand targets the actions use when the game gives none (body space, metres). */
export const MOTION_POINTS = {
  tuck: [0.09, 1.08, 0.17],          // the ball tucked: left hand at the belly, forearm across
  handoff: [-0.05, 1.05, 0.42],      // the QB's right hand meets the runner's belly
  catchHigh: [0, 2.15, 0.35], catchChest: [0, 1.4, 0.45], catchLow: [0, 0.75, 0.5],
  ground3: [-0.24, 0.09, 0.5],       // three-point stance: the right wrist just over the turf (knuckles down)
  punch: [0, 1.28, 0.42],            // pass block: both hands up at the chest, punching out
  drive: [0, 1.15, 0.5],             // run block: hands on the defender's chest, lower
  cocked: [-0.22, 1.62, -0.14],       // the throw's cock: the ball (right hand) up by the ear, behind the helmet
};

export const FOOTBALL_ACTIONS = {
  idle: { clip: 'idle', fade: 0.3 },
  stance2: { clip: 'stance2', once: true, fade: 0.35, turn: false },
  stance3: { clip: 'stance3', once: true, fade: 0.4, turn: false, ik: { hand: 'right', at: MOTION_POINTS.ground3, from: 0.3, to: 1 } },
  // locomotion: one action per style; the clip mix follows params.speed (walk 1.3, jog 2.9, sprint 4.4 m/s at rate 1)
  run: { blend: ['walk', 'jog', 'sprint'], fade: 0.25 },
  jog: { blend: ['walk', 'jog'], fade: 0.25 },
  sprint: { blend: ['jog', 'sprint'], fade: 0.2 },
  backpedal: { blend: ['backpedal'], fade: 0.25 },
  qb_drop: { blend: ['backpedal'], fade: 0.2 },
  shuffle_left: { blend: ['shuffle_left'], fade: 0.15 },
  shuffle_right: { blend: ['shuffle_right'], fade: 0.15 },
  carry: { blend: ['walk', 'jog', 'sprint'], fade: 0.25, ik: { hand: 'left', at: MOTION_POINTS.tuck, from: 0, to: 0.05, pole: 'out' } },
  cut: { clip: 'cut', once: true, next: 'run', fade: 0.12 },
  juke: { clip: 'juke', once: true, next: 'run', fade: 0.12 },
  spin: { clip: 'spin', once: true, next: 'run', fade: 0.12, turn: false },
  throw: { clip: 'throw', once: true, next: 'idle', fade: 0.15, events: { release: 0.57 }, ik: { hand: 'right', at: MOTION_POINTS.cocked, from: 0.22, to: 0.38, until: 0.47, out: 0.06 } },
  handoff: { clip: 'idle', fade: 0.2, ik: { hand: 'right', at: 'target', from: 0, to: 0.08 } },
  catch: { clip: 'catch', once: true, next: 'idle', fade: 0.12, ik: { hand: 'both', at: 'target', from: 0.15, to: 0.42, until: 0.62 }, events: { secure: 0.5 } },
  catch_high: { clip: 'catch', once: true, next: 'idle', fade: 0.12, ik: { hand: 'both', at: MOTION_POINTS.catchHigh, from: 0.1, to: 0.42, until: 0.62 } },
  catch_low: { clip: 'catch_low', once: true, next: 'idle', fade: 0.12, ik: { hand: 'both', at: MOTION_POINTS.catchLow, from: 0.1, to: 0.42, until: 0.62 } },
  block: { blend: ['block'], fade: 0.2, idleRate: 0.6, ik: { hand: 'both', at: MOTION_POINTS.punch, width: 0.13 } },
  block_engage: { clip: 'block', fade: 0.12, rate: 1.4, ik: { hand: 'both', at: MOTION_POINTS.punch, width: 0.13 } },
  block_drive: { blend: ['drive', 'block'], fade: 0.2, ik: { hand: 'both', at: MOTION_POINTS.drive, width: 0.14 } },
  pass_rush: { blend: ['jog', 'sprint'], upper: 'block_engage', fade: 0.2 },
  tackle_wrap: { blend: ['jog', 'sprint'], upper: 'catch_low', fade: 0.12 },
  tackle_dive: { clip: 'dive', once: true, next: 'down', fade: 0.1, turn: false },
  fall: { clip: 'fall', once: true, next: 'down', fade: 0.1, turn: false },
  down: { clip: 'getup', fade: 0.2, rate: 0, turn: false },               // lying face down (the get-up's first frame)
  get_up: { clip: 'getup', once: true, next: 'idle', fade: 0.15, turn: false },
  get_up_back: { clip: 'getup_back', once: true, next: 'idle', fade: 0.15, turn: false },
  celebrate: { clip: 'celebrate', once: true, next: 'idle', fade: 0.2 },
};

/** The action list a game or an editor can offer, with plain labels. */
export const FOOTBALL_ACTION_LABELS = {
  idle: 'Idle', stance2: 'Two-point stance', stance3: 'Three-point stance', run: 'Run (walk to sprint by speed)', jog: 'Jog', sprint: 'Sprint',
  backpedal: 'Backpedal', qb_drop: 'QB drop', shuffle_left: 'Shuffle left', shuffle_right: 'Shuffle right', carry: 'Carry (ball tucked)',
  cut: 'Cut', juke: 'Juke', spin: 'Spin move', throw: 'Throw', handoff: 'Handoff', catch: 'Catch (at the ball)', catch_high: 'Catch high',
  catch_low: 'Catch low', block: 'Block (hold)', block_engage: 'Block: engage', block_drive: 'Block: drive', pass_rush: 'Pass rush',
  tackle_wrap: 'Tackle: wrap', tackle_dive: 'Tackle: dive', fall: 'Fall', down: 'On the ground', get_up: 'Get up', get_up_back: 'Get up (from the back)',
  celebrate: 'Celebrate',
};

/** The motion table for src/motion_state.js, given the clip facts from motions.json ({ clips: { name: { frames, fps, speed, loop } } }). */
export function footballMotionTable(meta) {
  const clips = {};
  for (const [n, c] of Object.entries(meta.clips)) clips[n] = { duration: c.frames / c.fps, speed: c.speed, loop: c.loop !== false };
  return { clips, actions: FOOTBALL_ACTIONS };
}
