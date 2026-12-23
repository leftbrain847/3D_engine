// Soldiers and office work, as acts (src/acts.js): withActs(lib, skeleton, DUTY_ACTS). Desk acts start and end in the seat
// of src/acts_table.js. The rifle stands 1.1 m long: `rifle_shoulder` carries it on the left shoulder, `present_arms` holds
// it upright in front. Body space: +x his left, +y up, +z ahead (m).
import { LET_GO, ACT_STAND, foot } from './acts.js';
import { SEAT } from './acts_table.js';
const palm = (f, p, w = 1) => [...f, ...p, w], G = 'Military and office';
const look = (down, side = 0) => ({ neck: [down * 0.5, side * 0.5, 0], head: [down * 0.6 + 1, side * 0.5, 0] });
const HEELS = { footL: foot(0.055, 0.0), footR: foot(-0.055, 0.0), soleL: [0, 22, 1], soleR: [0, -22, 1], hips: [0, 1.004, 0.005] };
/** At attention: heels together, chest up, chin level, thumbs on the trouser seams. */
export const ATTENTION = { ...HEELS, pelvis: [1, 0, 0], back: [-2, 0, 0], chest: [-5, 0, 0], neck: [3, 0, 0], head: [2, 0, 0], clavL: [-1, -6], clavR: [-1, -6], handL: [0.24, 0.93, 0.0], handR: [-0.24, 0.93, 0.0], palmL: palm([0, -1, 0.05], [-1, 0, 0]), palmR: palm([0, -1, 0.05], [1, 0, 0]), poleL: [0.6, 0, -1], poleR: [-0.6, 0, -1] };
const SEAT_BACK = { ...SEAT }; delete SEAT_BACK.legL; delete SEAT_BACK.legR;
const desk = { from: SEAT, group: G, seat: 0.46, table: 0.76, next: 'seated_loop', outfit: 'officer' };
const REST_L = { handL: [0.16, 0.81, 0.38], palmL: palm([-0.5, -0.05, 0.85], [0, -1, 0]) };

export const DUTY_ACTS = [
  { name: 'attention', group: G, seconds: 4, in: 0.45, out: 0.6, pose: ATTENTION, grips: { left: 'fist', right: 'fist' }, loop: [[0, {}], [2, { chest: [-6, 0, 0] }]] },
  { name: 'salute_hold', group: G, seconds: 3, in: 0.4, out: 0.45, grips: { left: 'fist', right: 'salute' }, to: ATTENTION, next: 'attention_loop',
    pose: { ...ATTENTION, handR: [-0.205, 1.655, 0.155], palmR: palm([0.8, 0.42, -0.1], [0.15, -0.55, 0.8]), poleR: [-1, -0.12, 0.15] }, from: ATTENTION, loop: [[0, {}], [1.5, { chest: [-5.6, 0, 0] }]] },
  { name: 'at_ease', group: G, seconds: 7, in: 0.6, out: 0.6, grips: { left: 'relaxed', right: 'relaxed' },
    pose: { footL: foot(0.19, 0), footR: foot(-0.19, 0), hips: [0, 0.985, 0], chest: [-5, 0, 0], neck: [3, 0, 0], clavL: [0, -9], clavR: [0, -9], handL: [0.045, 0.955, -0.175], handR: [-0.045, 0.975, -0.2], palmL: palm([-0.95, -0.2, 0.05], [0, 0.05, -1]), palmR: palm([0.95, -0.15, 0.05], [0, 0.05, -1]), poleL: [0.95, -0.1, -0.5], poleR: [-0.95, -0.1, -0.5] },
    loop: [[0, {}], [2, { ...look(1, 24) }], [3.3, { ...look(1, 24), chest: [-6, 0, 0] }], [5.2, { ...look(1, -22) }]] },
  { name: 'rifle_shoulder', group: G, seconds: 4, carry: true, outfit: 'field', held: { left: 'rifle_up' }, grips: { left: 'cup', right: 'fist' },
    pose: { ...ATTENTION, handL: [0.16, 1.11, 0.2], palmL: palm([-0.35, 0.25, 0.9], [-0.1, 0.95, -0.25]), poleL: [0.5, -0.9, -0.5] }, loop: [[0, {}], [2, { chest: [-6, 0, 0], handL: [0.16, 1.116, 0.2] }]] },
  { name: 'present_arms', group: G, seconds: 4, in: 0.8, out: 0.8, outfit: 'field', held: { both: 'rifle' }, grips: { left: 'fore', right: 'rifle' }, from: ATTENTION, to: ATTENTION, next: 'attention_loop',
    pose: { ...ATTENTION, handL: [0.095, 1.29, 0.3], palmL: palm([-0.75, 0.3, 0.35], [-0.35, 0.1, -0.9]), poleL: [0.7, -0.8, 0], handR: [-0.085, 0.98, 0.29], palmR: palm([0.55, -0.55, 0.6], [0.75, 0.2, -0.6]), poleR: [-0.8, -0.4, -0.5] }, loop: [[0, {}], [2, { chest: [-6, 0, 0] }]] },
  { name: 'inspect', group: G, seconds: 5.5, outfit: 'officer', grips: { left: 'relaxed', right: 'pinch' }, follow: { hands: ['right'], anchor: [-0.03, 1.3, 0.55] },
    pose: { footL: foot(0.13, 0.08), footR: foot(-0.14, -0.06), handL: [0.05, 1.0, -0.18], palmL: palm([-0.9, -0.3, 0], [0, 0, -1]), poleL: [0.9, -0.1, -0.6] },
    loop: [[0, { pelvis: [3, 0, 0], ...look(2), handR: [-0.2, 1.1, 0.24], palmR: palm([0.4, 0.3, 0.8], [0.6, -0.5, -0.4]) }], [1.1, { pelvis: [7, 0, 0], back: [4, 0, 0], ...look(10), handR: [-0.1, 1.29, 0.47], palmR: palm([0.35, 0.15, 0.95], [0.7, -0.65, -0.2]) }], [1.5, { pelvis: [7, 0, 0], back: [4, 0, 0], ...look(11), handR: [-0.13, 1.27, 0.45] }], [1.9, { pelvis: [7, 0, 0], back: [4, 0, 0], ...look(10), handR: [-0.1, 1.29, 0.47] }], [3, { pelvis: [2, 0, 0], ...look(22), handR: [-0.2, 1.1, 0.24], palmR: palm([0.4, 0.3, 0.8], [0.6, -0.5, -0.4]) }], [4.2, { pelvis: [-1, 0, 0], ...look(-4), handR: [-0.2, 1.09, 0.24] }]] },
  { name: 'about_turn', group: G, seconds: 1.5, outfit: 'field', grips: { left: 'fist', right: 'fist' }, turns: 180, from: ATTENTION, next: 'attention_loop', events: { turned: 0.75 },
    // on the right heel and left toe; the body turns to his right through half a circle, then the left foot closes. The game
    // turns the root by 180 degrees at the clip's end (it ends facing -z)
    once: [[0, {}], [0.35, { footR: foot(-0.06, -0.24), soleR: [0, -22, 1], hips: [0, 0.985, -0.07] }], [0.95, { pelvis: [1, -180, 0], hips: [0, 0.995, -0.12], footR: foot(0.0, -0.24), soleR: [0, -158, 1], footL: foot(0.055, 0.03, 0.03), soleL: [-14, -128, 1], ...pivot(0.95) }], [1.2, { footL: foot(-0.1, -0.12, 0.05), soleL: [0, -158, 1], ...pivot(1) }], [1.5, { pelvis: [1, -180, 0], hips: [0, 1.004, -0.245], footL: foot(-0.055, -0.24), soleL: [0, -158, 1], footR: foot(0.055, -0.24), soleR: [0, -202, 1], ...pivot(1, -0.24) }]] },
  { name: 'write', ...desk, seconds: 2.6, grips: { left: 'flat', right: 'pen' }, held: { right: 'pen' }, follow: { hands: ['right'], anchor: [-0.02, 0.77, 0.42] },
    pose: { ...REST_L, pelvis: [3, 0, 0], back: [11, 0, 0], ...look(26, 4) },
    loop: [[0, { handR: [-0.1, 0.825, 0.35], palmR: palm([0.55, -0.3, 0.75], [0.45, -0.8, -0.35]) }], [0.3, { handR: [-0.085, 0.83, 0.356] }], [0.6, { handR: [-0.075, 0.824, 0.35] }], [0.9, { handR: [-0.06, 0.83, 0.356] }], [1.2, { handR: [-0.05, 0.824, 0.35] }], [1.5, { handR: [-0.035, 0.83, 0.355] }], [1.8, { handR: [-0.025, 0.825, 0.35] }], [2.1, { handR: [-0.06, 0.845, 0.35] }]] },
  { name: 'stamp_papers', ...desk, seconds: 1.5, grips: { left: 'flat', right: 'fist' }, held: { right: 'stamp' }, follow: { hands: ['right'], anchor: [-0.08, 0.77, 0.44] },
    pose: { ...REST_L, back: [8, 0, 0], ...look(18, -4) },
    loop: [[0, { handR: [-0.24, 0.93, 0.38], palmR: palm([0.6, -0.2, 0.75], [0.8, 0.05, -0.55]) }], [0.4, { handR: [-0.2, 1.04, 0.38], chest: [-1, -3, 0] }], [0.58, { handR: [-0.13, 0.885, 0.4], chest: [5, 0, 0] }], [0.74, { handR: [-0.13, 0.885, 0.4], chest: [5, 0, 0] }], [1.0, { handR: [-0.17, 0.97, 0.39] }], [1.25, { handR: [-0.24, 0.925, 0.38], handL: [0.13, 0.815, 0.42] }]] },
  { name: 'telegraph_key', ...desk, seconds: 1.8, grips: { left: 'relaxed', right: 'pinch' }, follow: { hands: ['right'], anchor: [-0.1, 0.8, 0.45] },
    pose: { ...REST_L, back: [8, 0, 0], ...look(16, -6) },
    loop: (() => { const down = { handR: [-0.13, 0.836, 0.37], palmR: palm([0.25, -0.3, 0.92], [0.15, -0.95, -0.3]) }, up = { handR: [-0.13, 0.85, 0.368], palmR: palm([0.25, -0.16, 0.95], [0.12, -0.98, -0.18]) }, o = []; // dot dash dot dot, dash dot
      let t = 0; for (const [d, gap] of [[0.09, 0.1], [0.26, 0.1], [0.09, 0.1], [0.09, 0.26], [0.26, 0.1], [0.09, 0.26]]) { o.push([t, up], [t + 0.04, down], [t + 0.04 + d, down]); t += 0.04 + d + gap; } return o; })() },
  { name: 'telephone', group: G, seconds: 6, in: 0.8, outfit: 'officer', grips: { left: 'handle', right: 'handle' }, held: { left: 'phone', right: 'receiver' },
    pose: { footL: foot(0.14, 0.05), footR: foot(-0.12, -0.03), handL: [0.09, 1.36, 0.27], palmL: palm([-0.75, 0.1, 0.5], [-0.55, 0, -0.85]), poleL: [0.6, -1, -0.1], handR: [-0.2, 1.545, 0.09], palmR: palm([0.35, 0.8, -0.35], [0.85, -0.3, 0.2]), poleR: [-0.8, -0.8, 0.2], neck: [3, 0, 3], head: [3, 0, 4] },
    loop: [[0, {}], [1.2, { head: [8, 0, 4] }], [1.7, { head: [2, 0, 4] }], [2.9, { neck: [3, 8, 3], head: [3, 6, 4], hips: [0.03, 0.992, 0], pelvis: [0, 0, 3] }], [4.4, { neck: [3, 8, 3], head: [6, 6, 4], hips: [0.03, 0.992, 0], pelvis: [0, 0, 3] }]] },
  { name: 'bang_gavel', ...desk, seconds: 1.9, table: 0.76, grips: { left: 'fist', right: 'handle' }, held: { right: 'gavel' },
    once: [[0, {}], [0.45, { ...REST_L, back: [4, 0, 0], ...look(0), handR: [-0.24, 1.12, 0.3], palmR: palm([0.5, 0.35, 0.75], [0.85, 0, -0.5]) }], [0.6, { handR: [-0.22, 0.88, 0.36], palmR: palm([0.6, -0.5, 0.6], [0.8, 0.3, -0.5]), chest: [4, 0, 0] }], [0.82, { handR: [-0.23, 1.06, 0.33], palmR: palm([0.5, 0.2, 0.8], [0.85, 0, -0.5]), chest: [1, 0, 0] }], [0.96, { handR: [-0.22, 0.88, 0.36], palmR: palm([0.6, -0.5, 0.6], [0.8, 0.3, -0.5]), chest: [4, 0, 0] }], [1.3, { handR: [-0.22, 0.9, 0.35] }], [1.9, SEAT_BACK]], events: { bang: 0.316, bang2: 0.505 } },
  { name: 'search_man', group: G, seconds: 3.4, in: 0.6, outfit: 'field', grips: { left: 'flat', right: 'flat' }, follow: { hands: ['left', 'right'], anchor: [0, 1.2, 0.5] },
    pose: { footL: foot(0.17, 0.12), footR: foot(-0.17, -0.12), poleL: [0.9, -0.5, -0.4], poleR: [-0.9, -0.5, -0.4] },
    loop: [[0, { hips: [0, 0.96, 0.02], pelvis: [8, 0, 0], ...look(4), handL: [0.23, 1.3, 0.42], handR: [-0.23, 1.3, 0.42], palmL: palm([-0.2, 0.2, 0.95], [-1, 0, -0.2]), palmR: palm([0.2, 0.2, 0.95], [1, 0, -0.2]) }], [0.45, { handL: [0.215, 1.2, 0.43], handR: [-0.215, 1.2, 0.43] }], [0.9, { hips: [0, 0.93, 0], pelvis: [14, 0, 0], ...look(10), handL: [0.22, 1.03, 0.42], handR: [-0.22, 1.03, 0.42] }], [1.7, { hips: [0, 0.68, -0.1], pelvis: [24, 0, 0], back: [6, 0, 0], ...look(2), handL: [0.2, 0.62, 0.42], handR: [-0.2, 0.62, 0.42], palmL: palm([-0.2, -0.3, 0.9], [-1, 0, -0.2]), palmR: palm([0.2, -0.3, 0.9], [1, 0, -0.2]) }], [2.2, { hips: [0, 0.6, -0.12], pelvis: [26, 0, 0], back: [8, 0, 0], ...look(4), handL: [0.18, 0.4, 0.42], handR: [-0.18, 0.4, 0.42] }], [2.9, { hips: [0, 0.86, -0.03], pelvis: [14, 0, 0], ...look(2), handL: [0.22, 1.05, 0.4], handR: [-0.22, 1.05, 0.4] }]] },
  { name: 'unlock_cell', group: G, seconds: 3.2, outfit: 'field', grips: { left: 'rail', right: 'pinch' }, held: { right: 'key' }, blocks: [[0.02, 2, 0.02, 0.2, 1, 0.56, 'iron'], [0.02, 2, 0.02, 0.05, 1, 0.56, 'iron'], [0.02, 2, 0.02, -0.25, 1, 0.56, 'iron'], [0.14, 0.2, 0.05, -0.1, 1.04, 0.56, 'iron']], events: { click: 0.6 },
    once: [[0, {}], [0.6, { pelvis: [7, 0, 0], back: [5, 0, 0], ...look(16, -6), handL: [0.24, 1.3, 0.46], palmL: palm([-0.75, 0.2, 0.6], [-0.4, 0, 0.9]), handR: [-0.13, 1.06, 0.37], palmR: palm([0.3, 0.05, 0.95], [0.9, 0, -0.3]) }], [0.95, { handR: [-0.13, 1.06, 0.405] }], [1.3, { handR: [-0.125, 1.065, 0.405], palmR: palm([0.3, 0.05, 0.95], [0.65, -0.75, -0.15]) }], [1.9, { handR: [-0.12, 1.07, 0.405], palmR: palm([0.25, 0.05, 0.95], [0, -1, 0.05]) }], [2.2, { handR: [-0.14, 1.06, 0.34], ...look(8) }], [2.55, { handL: [0.25, 1.28, 0.38], hips: [0, 0.99, -0.03], ...look(0) }], [3.2, LET_GO]] },
];
/** The arms kept to the sides of a body turned by k half circles to his right, standing at z. */
function pivot(k, z = -0.12) { const a = -Math.PI * k, c = Math.cos(a), s = Math.sin(a), at = (x) => [c * x, 0.93, z - s * x]; return { handL: at(0.24), handR: at(-0.24), palmL: palm([0, -1, 0], [-c, 0, s]), palmR: palm([0, -1, 0], [c, 0, -s]), poleL: [0.6 * c - s * 1 * -1 * 0, 0, -c], poleR: [-0.6 * c, 0, -c] }; }
void ACT_STAND;
