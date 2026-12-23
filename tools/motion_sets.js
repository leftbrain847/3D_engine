// What the motion gallery plays: the engine's motion sets on one library, the bodies and outfits to try them on, the
// cameras, and the props a motion needs to make sense (a wall to climb, a table to eat at).
import { withMoves } from '../src/moves.js';
import { withGunMoves } from '../src/gun_moves.js';
import { withStandMoves } from '../src/stand_moves.js';
import { withGaits } from '../src/gaits.js';
import { withGaitStyles } from '../src/gait_styles.js';
import { withActs } from '../src/acts.js';
import { KITCHEN_ACTS } from '../src/acts_kitchen.js';
import { TABLE_ACTS } from '../src/acts_table.js';
import { DUTY_ACTS } from '../src/acts_duty.js';
import { EVERYDAY_ACTS } from '../src/acts_everyday.js';
import { STEP_ACTS } from '../src/acts_step.js';
import { RIDE_ACTS } from '../src/acts_ride.js';
import { CLIMB_ACTS } from '../src/acts_climb.js';
import { PAIR_ACTS } from '../src/acts_pair.js';
import { actStage } from './motion_props.js';
import { casualOutfit } from '../src/casual_outfit.js';
import { underwearOutfit } from '../src/underwear.js';
import { tailoredOutfit } from '../src/tailored.js';
import { uniforms } from '../kits/1924/uniforms.js';
import { staff } from '../kits/1924/staff.js';

export const GALLERY = {
  fov: 26,
  /** The game's own daylight (undercover RENDER.sun, hemi). */
  light: { sky: '#e9c79a', sun: { color: '#fff1d6', intensity: 2.2, pos: [3.5, 7, 4.5] }, hemi: { sky: '#ffe8c4', ground: '#6b4a2e', intensity: 1.1 }, floor: ['#b9976a', '#a88658'] },
  cams: {
    three: { yaw: 0.65, pitch: 0.1, dist: 5.2 }, side: { yaw: Math.PI / 2, pitch: 0.03, dist: 5.2 }, front: { yaw: 0, pitch: 0.03, dist: 5.2 }, back: { yaw: Math.PI, pitch: 0.12, dist: 5.2 },
    game: { yaw: Math.PI, pitch: 0.35, dist: 11 }, shoulders: { yaw: 0.5, pitch: 0.1, dist: 2.2, ty: 1.35 }, back_shoulders: { yaw: 2.6, pitch: 0.15, dist: 2.2, ty: 1.35 }, legs: { yaw: 1.2, pitch: 0.05, dist: 2.6, ty: 0.55 },
    hand_r: { yaw: -1.9, pitch: 0.1, dist: 0.75, ty: 0.86, tx: -0.27 }, palm_r: { yaw: 1.0, pitch: 0.15, dist: 0.75, ty: 0.86, tx: -0.27 }, hand_f: { yaw: -0.1, pitch: 0.1, dist: 0.75, ty: 0.86, tx: -0.27 },
    hands: { yaw: 0.35, pitch: 0.25, dist: 1.8, ty: 1.15 }, feet: { yaw: Math.PI / 2, pitch: 0.05, dist: 1.6, ty: 0.25 },
  },
  bodies: { average: {}, heavy: { weight: 0.85 }, muscular: { muscle: 0.8 }, slim: { weight: -0.6 }, short: { height: -0.7 }, tall: { height: 0.7 }, big: { weight: 0.3, muscle: 1, height: 0.25, shoulders: 0.6, neck_girth: 0.9 } },
  outfits: ['casual', 'underwear', 'fatigues', 'prisoner', 'officer', 'field', 'chef', 'waiter'],
};

/** Every act the engine has, by name (its exit, loop and carried action too). */
const SHOW = { name: 'show_hands', group: 'Hands', seconds: 4, pose: { handR: [-0.3, 1.36, 0.36], palmR: [0.1, 0.9, 0.35, 0.95, 0, 0.3, 1] }, loop: [[0, {}], [2, { chest: [-1, 0, 0] }]] };
export const ALL_ACTS = [SHOW, ...KITCHEN_ACTS, ...TABLE_ACTS, ...DUTY_ACTS, ...CLIMB_ACTS, ...EVERYDAY_ACTS, ...RIDE_ACTS, ...STEP_ACTS, ...PAIR_ACTS];
export const actOf = (action) => ALL_ACTS.find((a) => a.name === action || [`${a.name}_loop`, `${a.name}_out`, `${a.name}_move`].includes(action)) || null;

/** Every motion set the engine has, on one library. -> { lib, props(action) -> Object3D | null } */
export function gallerySets(base, skeleton) {
  const lib = withGaitStyles(withGaits(withStandMoves(withGunMoves(withMoves(base, skeleton), skeleton), skeleton), skeleton), skeleton);
  return { lib: withActs(lib, skeleton, ALL_ACTS), props: (action) => (/_move$/.test(action) ? null : actStage(actOf(action))) };
}

/** An outfit by its gallery name. */
export function galleryOutfit(name) {
  if (name === 'underwear') return underwearOutfit();
  if (uniforms.fatigues[name]) return tailoredOutfit(uniforms.fatigues[name], { colors: uniforms.palettes[name] });
  if (uniforms.cuts[name]) return tailoredOutfit(uniforms.cuts[name], { colors: uniforms.palettes.feldgrau, rank: uniforms.ranks?.captain });
  if (staff.cuts[name]) return tailoredOutfit(staff.cuts[name], { colors: staff.palettes.kitchen ?? Object.values(staff.palettes)[0] });
  return casualOutfit({ shirt: '#3b5b92', jeans: '#2b3550', shoes: '#eeeeee' });
}

/** Actions grouped for the picker (a set may name its own group in the table's `group`). */
export function actionGroups(lib) {
  const out = {}; for (const [n, a] of Object.entries(lib.table.actions)) (out[a.group || 'Moves'] ||= []).push(n);
  return out;
}
