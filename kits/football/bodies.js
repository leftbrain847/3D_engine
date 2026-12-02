// Football body types as character specs: values for the engine's own character controls (src/character_controls.js).
// The player body ships a morph set for these controls (weight, muscle, height, belly, shoulders, neck, upper arms,
// thighs, waist); bone controls (b_*) work on any body. Pure data: no three.js.
//
//   bodySpec('lineman')                     -> { values: {...} }   (applyCharacter takes it as a character spec)
//   bodySpec('skill', { height: 0.4 })     -> the same with a player's own changes on top
//
// Heights are approximate (the base body is about 1.86 m; one unit of `height` is about 0.25 m): lineman ~1.95 m
// and wide, receiver ~1.86 m and lean, back ~1.77 m and compact.

/** Controls the shipped morph set carries (players.py PAIRS); other morph controls do nothing on this body. */
export const BODY_MORPH_CONTROLS = ['weight', 'muscle', 'height', 'belly', 'shoulders', 'neck_girth', 'upperarm_girth', 'thighs', 'waist'];

export const BODY_TYPES = {
  // offensive and defensive linemen: tall, heavy, a big belly and a thick neck
  lineman: { label: 'Lineman', values: { weight: 1.25, muscle: 0.45, height: 0.35, belly: 1.1, waist: 0.9, shoulders: 0.6, neck_girth: 1.2, upperarm_girth: 0.6, thighs: 0.9, b_torso_girth: 1.08, b_leg_girth: 1.06, b_arm_girth: 1.05 } },
  // tight ends, linebackers, edge rushers: big and muscular
  big: { label: 'Big skill', values: { weight: 0.55, muscle: 0.9, height: 0.2, belly: 0.2, shoulders: 0.6, neck_girth: 0.8, upperarm_girth: 0.6, thighs: 0.6, b_torso_girth: 1.03 } },
  // running backs and fullbacks: compact, thick legs
  back: { label: 'Back', values: { weight: 0.3, muscle: 1.0, height: -0.35, shoulders: 0.3, neck_girth: 0.6, upperarm_girth: 0.4, thighs: 0.9 } },
  // receivers and defensive backs: long and lean
  skill: { label: 'Receiver', values: { weight: -0.45, muscle: 0.7, height: 0.0, waist: -0.4, shoulders: 0.1, thighs: 0.1, b_shin: 1.03 } },
  // quarterbacks: tall, average build
  qb: { label: 'Quarterback', values: { weight: -0.1, muscle: 0.3, height: 0.15, shoulders: 0.1 } },
  kicker: { label: 'Kicker', values: { weight: -0.3, muscle: 0.1, height: -0.15 } },
  official: { label: 'Official', values: { weight: 0.35, muscle: -0.4, height: -0.3, belly: 0.5, waist: 0.3 } },
};

/** Which body type a position plays at (the team editor can override per player). */
export const POSITION_BODY = {
  C: 'lineman', G: 'lineman', T: 'lineman', OL: 'lineman', DT: 'lineman', NT: 'lineman', DE: 'big', DL: 'lineman',
  TE: 'big', LB: 'big', OLB: 'big', MLB: 'big', ILB: 'big', EDGE: 'big', FB: 'back', RB: 'back', HB: 'back',
  WR: 'skill', CB: 'skill', S: 'skill', FS: 'skill', SS: 'skill', DB: 'skill', QB: 'qb', K: 'kicker', P: 'kicker', LS: 'big',
  REF: 'official', UMP: 'official', OFF: 'official',
};

/** Skin tones the kit ships (assets/players/skin_<tone>.webp). */
export const SKIN_TONES = ['light', 'medium', 'dark'];

/** A character spec for a body type, with a player's own value changes on top. Unknown types fall back to 'big'. */
export function bodySpec(type, values = {}) {
  const t = BODY_TYPES[type] || BODY_TYPES.big;
  return { kind: 'character', values: { ...t.values, ...values } };
}
