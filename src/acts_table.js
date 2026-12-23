// At the table and at leisure, as acts (src/acts.js): withActs(lib, skeleton, TABLE_ACTS). `seated` sits down, stays, and
// gets up (seated_out); the eating, drinking and card acts start and end in that seat (0.46 m high, its front edge under
// the root), at a table 0.76 m high. Body space: +x his left, +y up, +z ahead (m).
import { LET_GO, foot } from './acts.js';
const palm = (f, p, w = 1) => [...f, ...p, w], G = 'Table and leisure';
const look = (down, side = 0) => ({ neck: [down * 0.5, side * 0.5, 0], head: [down * 0.6 + 1, side * 0.5, 0] });

/** Sitting: weight on the seat, back near upright, feet flat, hands on the thighs. */
export const SEAT = {
  hips: [0, 0.565, -0.09], pelvis: [-5, 0, 0], back: [5, 0, 0], spine: [3, 0, 0], chest: [1, 0, 0], neck: [0, 0, 0], head: [2, 0, 0],
  footL: foot(0.13, 0.36), footR: foot(-0.13, 0.33), soleL: [0, 10, 1], soleR: [0, -10, 1], legL: [80, 4, 8], legR: [80, 4, 8],
  handL: [0.15, 0.71, 0.24], handR: [-0.15, 0.71, 0.23], palmL: palm([-0.25, -0.15, 1], [0, -1, -0.15]), palmR: palm([0.25, -0.15, 1], [0, -1, -0.15]), poleL: [0.7, -0.5, -0.7], poleR: [-0.7, -0.5, -0.7],
};
const BACK = { pelvis: SEAT.pelvis, back: SEAT.back, spine: SEAT.spine, chest: SEAT.chest, neck: SEAT.neck, head: SEAT.head, hips: SEAT.hips, handL: SEAT.handL, handR: SEAT.handR, palmL: SEAT.palmL, palmR: SEAT.palmR, poleL: SEAT.poleL, poleR: SEAT.poleR };
const seated = { from: SEAT, group: G, seat: 0.46, table: 0.76, next: 'seated_loop' };
// the left hand resting at the table's edge; the right with something upright, and at the mouth with it tipped
const REST_L = { handL: [0.2, 0.82, 0.36], palmL: palm([-0.45, -0.05, 0.9], [0, -1, 0]) }, UP = palm([0.6, 0, 0.8], [0.8, 0, -0.6]), LIP = palm([0.95, 0.05, 0.1], [0.1, -0.2, -1]), TIP = palm([0.95, 0.05, 0.1], [0.1, -0.62, -0.78]);
const DRINK = { at: [-0.2, 0.86, 0.4], lift: [-0.17, 1.02, 0.35], lips: [-0.1, 1.17, 0.215] };

export const TABLE_ACTS = [
  { name: 'seated', group: G, seconds: 6, in: 1.35, out: 1.25, seat: 0.46, pose: SEAT, grips: { left: 'relaxed', right: 'relaxed' },
    via: { hips: [0, 0.74, -0.07], pelvis: [30, 0, 0], back: [12, 0, 0], neck: [-12, 0, 0], head: [-4, 0, 0], handL: [0.17, 0.78, 0.2], handR: [-0.17, 0.78, 0.2] },
    loop: [[0, {}], [1.6, { chest: [-0.8, 0, 0], clavL: [1.5, 0], clavR: [1.5, 0] }], [3, { ...look(2, 14) }], [4.4, { ...look(4, 8), chest: [-0.5, 2, 0] }]] },
  { name: 'eat_spoon', ...seated, seconds: 3.4, prop: 'plate', grips: { left: 'relaxed', right: 'spoon' }, held: { right: 'spoon' }, follow: { hands: ['right'], anchor: [0, 0.78, 0.43] },
    pose: { ...REST_L, pelvis: [2, 0, 0], back: [9, 0, 0], ...look(16) },
    loop: [[0, { handR: [-0.13, 0.9, 0.37], palmR: palm([0.65, -0.3, 0.65], [0.45, -0.45, -0.75]) }], [0.45, { handR: [-0.09, 0.885, 0.4] }], [1.15, { handR: [-0.14, 1.12, 0.26], palmR: palm([0.85, 0.05, 0.25], [0.15, -0.3, -0.95]), ...look(8), back: [12, 0, 0] }], [1.45, { handR: [-0.13, 1.135, 0.235], palmR: palm([0.85, 0.08, 0.2], [0.12, -0.25, -0.95]), ...look(6), back: [12, 0, 0] }], [1.8, { handR: [-0.15, 1.1, 0.28], palmR: palm([0.85, 0, 0.3], [0.2, -0.35, -0.9]), ...look(10) }], [2.6, { handR: [-0.14, 0.95, 0.36], palmR: palm([0.65, -0.25, 0.65], [0.45, -0.45, -0.75]) }]] },
  { name: 'cut_food', ...seated, seconds: 1.1, prop: 'plate', grips: { left: 'knife', right: 'knife' }, held: { left: 'fork', right: 'knife' }, follow: { hands: ['left', 'right'], anchor: [0, 0.78, 0.43] },
    pose: { pelvis: [2, 0, 0], back: [10, 0, 0], ...look(22), handL: [0.115, 0.905, 0.33], palmL: palm([-0.45, -0.85, 0.25], [-0.85, 0.4, -0.2]), poleL: [0.9, -0.25, -0.4], poleR: [-0.9, -0.25, -0.4] },
    loop: [[0, { handR: [-0.12, 0.905, 0.31], palmR: palm([0.45, -0.8, 0.3], [0.85, 0.45, 0.05]) }], [0.5, { handR: [-0.105, 0.895, 0.36], chest: [2, 1, 0] }]] },
  { name: 'drink', ...seated, seconds: 3.4, grips: { left: 'relaxed', right: 'cup' }, held: { right: 'cup' },
    once: [[0, {}], [0.6, { ...REST_L, handR: DRINK.at, palmR: UP, back: [8, 0, 0], ...look(8) }], [0.95, { handR: DRINK.lift, back: [5, 0, 0] }], [1.45, { handR: DRINK.lips, palmR: LIP, ...look(-2) }], [1.85, { handR: [-0.095, 1.2, 0.2], palmR: TIP, ...look(-14), chest: [-2, 0, 0] }], [2.2, { handR: DRINK.lips, palmR: LIP, ...look(-4) }], [2.75, { handR: DRINK.at, palmR: UP, ...look(8), chest: [1, 0, 0] }], [3.4, BACK]] },
  { name: 'toast', ...seated, seconds: 4, grips: { left: 'relaxed', right: 'glass' }, held: { right: 'glass' },
    once: [[0, {}], [0.6, { ...REST_L, handR: DRINK.at, palmR: UP, ...look(6) }], [1.25, { handR: [-0.13, 1.24, 0.47], palmR: UP, back: [2, 0, 0], chest: [-3, 4, 0], ...look(-4) }], [1.9, { handR: [-0.12, 1.26, 0.49], ...look(-5, 10) }], [2.4, { handR: DRINK.lips, palmR: LIP, ...look(-2) }], [2.8, { handR: [-0.095, 1.19, 0.205], palmR: TIP, ...look(-12) }], [3.4, { handR: DRINK.at, palmR: UP, ...look(6), chest: [1, 0, 0] }], [4, BACK]] },
  { name: 'deal_cards', ...seated, seconds: 1.05, via: { handL: [0.17, 0.88, 0.32], palmL: palm([-0.4, 0, 0.9], [-0.95, 0, -0.35]) }, grips: { left: 'cards', right: 'pinch' }, held: { left: 'card', right: 'card' },
    pose: { back: [9, 0, 0], ...look(12), handL: [0.13, 0.92, 0.31], palmL: palm([-0.5, 0.05, 0.85], [-0.3, 0.9, -0.2]) },
    loop: [[0, { handR: [0.03, 0.96, 0.33], palmR: palm([0.75, -0.2, 0.6], [0.2, -0.9, -0.3]) }], [0.3, { handR: [-0.2, 0.92, 0.5], palmR: palm([0.15, -0.15, 1], [0.1, -1, -0.1]), chest: [2, -5, 0] }], [0.42, { handR: [-0.23, 0.9, 0.52], palmR: palm([0, -0.1, 1], [0, -1, -0.1]), chest: [2, -6, 0] }]] },
  { name: 'hold_cards', ...seated, seconds: 5, grips: { left: 'cards', right: 'relaxed' }, held: { left: 'cards' },
    pose: { back: [7, 0, 0], ...look(14, 8), handL: [0.12, 0.96, 0.3], palmL: palm([-0.55, 0.65, 0.4], [-0.35, 0.2, -0.95]), poleL: [0.7, -0.8, -0.2], handR: [-0.18, 0.82, 0.36], palmR: palm([0.45, -0.05, 0.9], [0, -1, 0]) },
    loop: [[0, {}], [1.6, { ...look(2, -14) }], [2.4, { ...look(3, -14) }], [3.2, { ...look(15, 8), handL: [0.12, 0.975, 0.285] }]] },
  { name: 'play_card', ...seated, seconds: 2.4, grips: { left: 'cards', right: 'pinch' }, held: { left: 'cards', right: 'card' },
    once: [[0, {}], [0.5, { back: [7, 0, 0], ...look(16, 8), handL: [0.12, 0.96, 0.3], palmL: palm([-0.55, 0.65, 0.4], [-0.35, 0.2, -0.95]), handR: [-0.03, 1.02, 0.31], palmR: palm([0.75, 0.1, 0.4], [0.3, -0.3, -0.9]) }], [0.85, { handR: [-0.05, 1.06, 0.33], ...look(12, 4) }], [1.25, { handR: [-0.08, 0.875, 0.52], palmR: palm([0.25, -0.2, 0.95], [0.1, -1, -0.15]), back: [14, 0, 0], ...look(14, -4) }], [1.6, { handR: [-0.1, 0.9, 0.48], back: [9, 0, 0] }], [2.4, BACK]] },
  { name: 'read_paper', ...seated, table: undefined, seconds: 6, grips: { left: 'page', right: 'page' }, held: { both: 'paper' },
    pose: { back: [4, 0, 0], ...look(14), handL: [0.23, 0.98, 0.31], palmL: palm([-0.15, 0.55, 0.8], [-0.95, 0.1, -0.2]), handR: [-0.23, 0.98, 0.31], palmR: palm([0.15, 0.55, 0.8], [0.95, 0.1, -0.2]), poleL: [0.6, -0.9, -0.3], poleR: [-0.6, -0.9, -0.3] },
    loop: [[0, { ...look(9, 8) }], [1.4, { ...look(13, -7) }], [2.8, { ...look(16, 7) }], [4.2, { ...look(20, -6), handL: [0.23, 0.99, 0.31], handR: [-0.23, 0.99, 0.31] }]] },
  { name: 'light_cigar', group: G, seconds: 4.2, grips: { left: 'cigar', right: 'pinch' }, held: { left: 'cigar', right: 'match' }, outfit: 'officer',
    once: [[0, {}], [0.6, { handL: [0.15, 1.2, 0.24], palmL: palm([-0.7, 0.4, 0.3], [-0.3, 0.1, -0.95]), handR: [-0.14, 1.16, 0.26], palmR: palm([0.7, 0.2, 0.5], [0.4, -0.3, -0.85]), ...look(14) }], [0.85, { handR: [-0.05, 1.22, 0.3], ...look(16) }], [1.3, { handL: [0.115, 1.56, 0.235], palmL: palm([-0.85, 0.35, -0.1], [-0.1, 0.1, -1]), poleL: [0.6, -0.9, 0.1], ...look(4) }], [1.75, { handR: [-0.09, 1.545, 0.3], palmR: palm([0.7, 0.35, 0.1], [0.3, -0.1, -0.95]), poleR: [-0.7, -0.8, 0.1], ...look(8) }], [2.6, { handR: [-0.085, 1.55, 0.3], chest: [-2, 0, 0] }], [2.9, { handR: [-0.24, 1.32, 0.34], ...look(0) }], [3.05, { handR: [-0.27, 1.3, 0.32] }], [3.4, { handL: [0.17, 1.32, 0.32], palmL: palm([-0.5, 0.3, 0.6], [-0.5, 0, -0.85]), ...look(-8), chest: [-3, 0, 0] }], [4.2, LET_GO]] },
  { name: 'smoke_cigar', group: G, seconds: 6.5, grips: { left: 'relaxed', right: 'cigar' }, held: { right: 'cigar' }, outfit: 'officer',
    pose: { hips: [-0.055, 0.99, 0], pelvis: [0, 4, -5], back: [0, -1, 4], chest: [-2, -1, 1], footL: foot(0.15, 0.08), footR: foot(-0.11, -0.03), handL: [0.07, 1.05, -0.17], palmL: palm([-0.8, -0.3, -0.2], [0, 0, -1]), poleL: [0.9, -0.1, -0.6], poleR: [-0.7, -0.9, 0] },
    loop: [[0, { handR: [-0.19, 1.2, 0.26], palmR: palm([0.5, 0.45, 0.6], [0.6, 0, -0.8]) }], [1.7, { handR: [-0.19, 1.21, 0.26], palmR: palm([0.5, 0.45, 0.6], [0.6, 0, -0.8]), ...look(2, 16) }], [2.5, { handR: [-0.115, 1.555, 0.235], palmR: palm([0.85, 0.35, -0.1], [0.1, 0.1, -1]), ...look(2) }], [3.3, { handR: [-0.115, 1.558, 0.235], palmR: palm([0.85, 0.35, -0.1], [0.1, 0.1, -1]), chest: [-4, -1, 1], clavL: [2, 0], clavR: [2, 0] }], [4.1, { handR: [-0.2, 1.25, 0.28], palmR: palm([0.5, 0.45, 0.6], [0.6, 0, -0.8]), ...look(-12, 6) }], [5, { handR: [-0.19, 1.2, 0.26], palmR: palm([0.5, 0.45, 0.6], [0.6, 0, -0.8]), ...look(-8, 8) }]] },
  { name: 'lean_rail', group: G, seconds: 7, in: 1, out: 0.9, grips: { left: 'rail', right: 'rail' }, outfit: 'officer', blocks: [[1.6, 0.06, 0.1, 0, 0.99, 0.46, 'white'], [1.6, 0.9, 0.05, 0, 0.45, 0.46, 'white']], follow: { hands: ['left', 'right'], anchor: [0, 1.02, 0.46] },
    pose: { hips: [0.03, 0.985, 0.02], pelvis: [14, 0, 3], back: [8, 0, -2], chest: [2, 0, -1], neck: [-8, 0, 0], head: [-6, 0, 0], footL: foot(0.14, -0.02), footR: foot(-0.12, -0.17, 0.048), soleR: [-18, -10, 1], handL: [0.27, 1.085, 0.42], handR: [-0.27, 1.085, 0.42], palmL: palm([-0.1, -0.3, 1], [0, -1, -0.3]), palmR: palm([0.1, -0.3, 1], [0, -1, -0.3]), poleL: [0.8, 0.1, -0.7], poleR: [-0.8, 0.1, -0.7] },
    loop: [[0, {}], [1.8, { neck: [-7, 14, 0], head: [-5, 12, 0] }], [3.4, { neck: [-7, 14, 0], head: [-3, 12, 0], chest: [0, 0, -1] }], [5.2, { neck: [-7, -12, 0], head: [-5, -10, 0], hips: [0.015, 0.985, 0.02] }]] },
  { name: 'laugh', group: G, seconds: 1.5, in: 0.45, grips: { left: 'relaxed', right: 'relaxed' },
    pose: { chest: [-6, 0, 0], neck: [-9, 0, 2], head: [-10, 0, 3], handR: [-0.07, 1.16, 0.19], palmR: palm([0.9, -0.15, 0.1], [0.1, 0, -1]), poleR: [-0.9, -0.3, -0.1] },
    loop: [[0, {}], [0.16, { chest: [-3, 0, 0], clavL: [4, 0], clavR: [4, 0], hips: [0, 0.99, 0] }], [0.32, { chest: [-6.5, 0, 0] }], [0.48, { chest: [-3, 0, 0], clavL: [4.5, 0], clavR: [4.5, 0], hips: [0, 0.988, 0] }], [0.66, { chest: [-6, 0, 0], neck: [-6, 0, 0] }], [0.85, { chest: [-2, 0, 0], clavL: [3, 0], clavR: [3, 0], back: [5, 0, 0], neck: [2, 0, 0], head: [2, 0, 0] }], [1.15, { chest: [-4, 0, 0], back: [3, 0, 0], neck: [-3, 0, 0], head: [-4, 0, 0] }]] },
  { name: 'applaud', group: G, seconds: 0.42, in: 0.5, grips: { left: 'flat', right: 'flat' },
    pose: { chest: [-2, 0, 0], handL: [0.115, 1.2, 0.31], palmL: palm([-0.35, 0.55, 0.75], [-0.85, 0.2, -0.45]), poleL: [0.7, -0.8, -0.3], poleR: [-0.7, -0.8, -0.3] },
    loop: [[0, { handR: [-0.13, 1.23, 0.31], palmR: palm([0.45, 0.6, 0.65], [0.8, -0.2, -0.4]), handL: [0.125, 1.2, 0.31] }], [0.17, { handR: [-0.055, 1.215, 0.32], palmR: palm([0.45, 0.6, 0.65], [0.8, -0.2, -0.4]), handL: [0.1, 1.205, 0.315] }]] },
];
