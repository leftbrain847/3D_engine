// Kitchen work, as acts (src/acts.js): withActs(lib, skeleton, KITCHEN_ACTS). Body space: +x his left, +y up, +z ahead (m).
// Worktops are at 0.92 m, the stove's pots at about the same; each act says where its hands expect the work (`follow.anchor`).
import { LET_GO } from './acts.js';
const palm = (f, p, w = 1) => [...f, ...p, w], G = 'Kitchen';
const lean = (k, down = 14) => ({ pelvis: [k, 0, 0], back: [k * 0.8, 0, 0], spine: [k * 0.4, 0, 0], neck: [down * 0.6, 0, 0], head: [down * 0.7, 0, 0] });
const DOWN_R = palm([0.35, -0.55, 0.75], [0.75, -0.6, -0.25]), DOWN_L = palm([-0.35, -0.55, 0.75], [-0.75, -0.6, -0.25]);
const FLAT_R = palm([0.35, 0, 1], [0, -1, 0]), FLAT_L = palm([-0.35, 0, 1], [0, -1, 0]);

const LID = palm([0.25, -0.3, 0.92], [0, -0.95, -0.3]);
export const KITCHEN_ACTS = [
  { name: 'stir', group: G, seconds: 1.7, grips: { left: 'handle', right: 'handle' }, held: { right: 'ladle' }, table: 0.88, prop: 'pot', follow: { hands: ['left', 'right'], anchor: [0, 1.02, 0.5] },
    pose: { ...lean(5, 20), hips: [0.01, 0.99, 0.01], handL: [0.2, 1.04, 0.44], palmL: palm([-0.5, -0.2, 0.8], [-0.6, -0.8, 0]), handR: [-0.07, 1.24, 0.42], palmR: palm([0.5, -0.15, 0.85], [0.85, 0, -0.5]) },
    loop: [[0, { handR: [-0.07, 1.24, 0.38], chest: [2, 2, 0] }], [0.42, { handR: [0.0, 1.235, 0.43], chest: [2, 4, 0] }], [0.85, { handR: [-0.07, 1.24, 0.48], chest: [3, 1, 0] }], [1.28, { handR: [-0.14, 1.245, 0.43], chest: [2, -2, 0] }]] },
  { name: 'chop', group: G, seconds: 0.62, grips: { left: 'cup', right: 'knife' }, held: { right: 'knife' }, table: 0.92, prop: 'board', follow: { hands: ['left', 'right'], anchor: [0, 0.98, 0.42] },
    pose: { ...lean(5, 24), hips: [0, 0.985, -0.01], handL: [0.12, 1.02, 0.38], palmL: palm([-0.55, -0.6, 0.55], [-0.3, -0.75, -0.6]), handR: [-0.13, 1.05, 0.31], palmR: palm([0.4, -0.9, 0.15], [0.9, 0.4, 0.05]) },
    loop: [[0, { handR: [-0.13, 1.1, 0.3] }], [0.2, { handR: [-0.125, 1.02, 0.335], chest: [1.5, 0, 0] }], [0.32, { handR: [-0.13, 1.02, 0.33] }]] },
  { name: 'knead', group: G, seconds: 1.5, grips: { left: 'push', right: 'push' }, table: 0.92, prop: 'dough', follow: { hands: ['left', 'right'], anchor: [0, 1.0, 0.42] },
    pose: { ...lean(10, 20), footL: [0.14, 0.078, 0.12], footR: [-0.14, 0.078, -0.16], handL: [0.07, 1.0, 0.41], handR: [-0.07, 1.0, 0.41], palmL: palm([-0.2, 0.45, 0.9], [0, -0.75, 0.6]), palmR: palm([0.2, 0.45, 0.9], [0, -0.75, 0.6]), poleL: [0.8, 0, -0.6], poleR: [-0.8, 0, -0.6] },
    loop: [[0, { hips: [0, 0.985, -0.03] }], [0.55, { hips: [0, 0.965, 0.05], pelvis: [15, 0, 0], handL: [0.065, 0.975, 0.49], handR: [-0.065, 0.975, 0.49] }], [0.85, { hips: [0, 0.97, 0.03], handL: [0.09, 1.01, 0.48], handR: [-0.05, 1.03, 0.48] }], [1.15, { hips: [0, 0.98, -0.02], handL: [0.09, 1.04, 0.4], handR: [-0.05, 1.03, 0.41] }]] },
  { name: 'season', group: G, seconds: 0.9, grips: { left: 'relaxed', right: 'pinch' }, table: 0.88, prop: 'pot', follow: { hands: ['right'], anchor: [0, 1.02, 0.48] },
    pose: { ...lean(5, 22), handR: [-0.07, 1.33, 0.36], palmR: palm([0.45, -0.75, 0.5], [0.4, -0.35, -0.85]), handL: [0.24, 1.0, 0.34], palmL: FLAT_L },
    loop: [[0, { handR: [-0.09, 1.33, 0.36] }], [0.22, { handR: [-0.05, 1.322, 0.38] }], [0.45, { handR: [-0.085, 1.333, 0.39] }], [0.68, { handR: [-0.055, 1.325, 0.36] }]] },
  { name: 'taste', group: G, seconds: 3.6, grips: { left: 'relaxed', right: 'spoon' }, held: { right: 'spoon' }, table: 0.88, prop: 'pot',
    once: [[0, LET_GO], [0.7, { ...lean(9, 22), handR: [-0.08, 1.16, 0.42], palmR: palm([0.6, -0.45, 0.6], [0.45, -0.3, -0.8]) }], [1.0, { ...lean(9, 24), handR: [-0.06, 1.12, 0.44] }],
      [1.65, { ...lean(3, 8), handR: [-0.115, 1.55, 0.25], palmR: palm([0.8, 0.1, 0.1], [0.05, -0.2, -1]), poleR: [-0.9, -0.5, 0.1] }], [1.95, { ...lean(2, -2), handR: [-0.105, 1.575, 0.225] }], [2.3, { ...lean(0, -6), chest: [-3, 0, 0], handR: [-0.115, 1.56, 0.235] }], [2.8, { ...lean(0, 4), handR: [-0.16, 1.35, 0.32], neck: [4, 0, 5], head: [4, 0, 5] }],
      [3.6, LET_GO]] },
  { name: 'lift_lid', group: G, seconds: 2.8, grips: { left: 'relaxed', right: 'pinch' }, held: { right: 'lid' }, table: 0.88, prop: 'pot',
    once: [[0, LET_GO], [0.6, { ...lean(6, 20), handR: [-0.03, 1.15, 0.41], palmR: LID }], [0.8, { handR: [-0.03, 1.14, 0.41] }], [1.25, { ...lean(3, 24), handR: [-0.24, 1.34, 0.36], palmR: palm([0.3, -0.1, 0.95], [0.45, -0.88, 0.1]) }], [1.75, { ...lean(8, 28), handR: [-0.245, 1.34, 0.36] }], [2.25, { ...lean(6, 20), handR: [-0.03, 1.14, 0.41], palmR: LID }], [2.8, LET_GO]] },
  { name: 'carry_pot', group: G, seconds: 3, carry: true, grips: { left: 'handle', right: 'handle' }, held: { both: 'pot' },
    pose: { hips: [0, 0.99, 0.01], back: [-4, 0, 0], chest: [-3, 0, 0], neck: [4, 0, 0], handL: [0.2, 1.08, 0.31], handR: [-0.2, 1.08, 0.31], palmL: palm([-0.1, 0.1, 1], [-1, 0.15, 0]), palmR: palm([0.1, 0.1, 1], [1, 0.15, 0]), poleL: [0.45, -0.9, -0.5], poleR: [-0.45, -0.9, -0.5] },
    loop: [[0, {}], [1.5, { chest: [-4.5, 0, 0], handL: [0.2, 1.088, 0.31], handR: [-0.2, 1.088, 0.31] }]] },
  { name: 'wash_dishes', group: G, seconds: 1.3, grips: { left: 'page', right: 'flat' }, held: { left: 'plate' }, table: 0.85, prop: 'sink', follow: { hands: ['left', 'right'], anchor: [0, 1.0, 0.42] },
    pose: { ...lean(6, 25), handL: [0.13, 1.06, 0.39], palmL: palm([-0.6, 0.15, 0.7], [-0.4, 0.5, -0.8]), handR: [-0.04, 1.09, 0.36], palmR: palm([0.6, -0.1, 0.75], [0.35, -0.65, 0.65]) },
    loop: [[0, { handR: [-0.06, 1.11, 0.35] }], [0.33, { handR: [-0.01, 1.09, 0.38] }], [0.65, { handR: [-0.05, 1.06, 0.4], chest: [1, 2, 0] }], [0.98, { handR: [-0.1, 1.08, 0.37] }]] },
  { name: 'open_oven', group: G, seconds: 3.2, grips: { left: 'relaxed', right: 'handle' }, prop: 'oven',
    once: [[0, LET_GO], [0.7, { hips: [0, 0.82, -0.12], pelvis: [28, 0, 0], back: [14, 0, 0], neck: [-6, 0, 0], kneeL: 45, kneeR: 45, handR: [-0.08, 0.84, 0.44], palmR: palm([0.3, -0.3, 0.9], [0, -0.9, -0.3]), handL: [0.22, 0.66, 0.2], palmL: palm([0, -0.6, 0.8], [0, -0.8, -0.6]) }],
      [1.45, { hips: [0, 0.74, -0.24], pelvis: [36, 0, 0], back: [16, 0, 0], handR: [-0.08, 0.46, 0.5] }], [2.1, { hips: [0, 0.74, -0.24], pelvis: [38, 0, 0], back: [18, 0, 0], neck: [-14, 0, 0], handR: [-0.1, 0.5, 0.46] }], [2.5, { hips: [0, 0.84, -0.12], pelvis: [24, 0, 0], back: [10, 0, 0], neck: [0, 0, 0], handR: [-0.2, 0.75, 0.32] }], [3.2, LET_GO]] },
  { name: 'pour_wine', group: G, seconds: 3.6, grips: { left: 'relaxed', right: 'glass' }, held: { right: 'bottle' }, table: 0.76, prop: 'goblet',
    once: [[0, LET_GO], [0.7, { ...lean(8, 16), handR: [-0.16, 1.14, 0.36], palmR: palm([0.25, 0.1, 1], [1, 0, -0.2]), handL: [0.05, 1.03, -0.16], palmL: palm([-0.8, -0.3, -0.2], [0, 0, -1]), poleL: [0.9, -0.1, -0.6] }], [1.2, { ...lean(12, 20), handR: [-0.1, 1.17, 0.45], palmR: palm([0.2, 0.55, 0.85], [0.75, 0.65, -0.3]) }], [2.3, { ...lean(12, 21), handR: [-0.095, 1.185, 0.46], palmR: palm([0.2, 0.7, 0.75], [0.6, 0.75, -0.4]) }], [2.6, { ...lean(9, 16), handR: [-0.13, 1.17, 0.42], palmR: palm([0.25, 0.1, 1], [1, 0, -0.2]) }], [3.6, LET_GO]] },
  { name: 'plate_food', group: G, seconds: 2.4, grips: { left: 'page', right: 'spoon' }, held: { right: 'spoon' }, table: 0.92, prop: 'plate', follow: { hands: ['left', 'right'], anchor: [0, 0.98, 0.42] },
    pose: { ...lean(7, 26), handL: [0.17, 1.01, 0.38], palmL: palm([-0.7, -0.3, 0.6], [-0.4, -0.5, -0.7]) },
    loop: [[0, { handR: [-0.05, 1.09, 0.38], palmR: DOWN_R }], [0.4, { handR: [-0.03, 1.07, 0.4], chest: [2, 0, 0] }], [0.9, { handR: [-0.24, 1.14, 0.34], chest: [0, -6, 0] }], [1.3, { handR: [-0.27, 1.08, 0.38], chest: [2, -7, 0] }], [1.9, { handR: [-0.12, 1.16, 0.36], chest: [0, -2, 0] }]] },
  { name: 'hold_tray_up', group: G, seconds: 4, carry: true, grips: { left: 'tray', right: 'relaxed' }, held: { left: 'tray' },
    pose: { chest: [-3, 0, 0], neck: [3, 0, 0], clavL: [2, 2], handL: [0.31, 1.42, 0.17], palmL: palm([0.4, -0.25, 1], [0, 1, 0.2]), poleL: [0.35, -1, 0.05], handR: [-0.05, 1.03, -0.16], palmR: palm([0.8, -0.3, -0.2], [0, 0, -1]), poleR: [-0.9, -0.1, -0.6] },
    loop: [[0, {}], [2, { chest: [-4.5, 3, 0], neck: [3, 8, 0], handL: [0.31, 1.43, 0.172] }]] },
  { name: 'sweep', group: G, seconds: 1.5, grips: { left: 'handle', right: 'handle' }, held: { both: 'broom' },
    pose: { pelvis: [10, -8, 0], back: [10, -6, 0], neck: [12, 6, 0], head: [10, 4, 0], footL: [0.17, 0.078, 0.14], footR: [-0.16, 0.078, -0.1], handL: [0.02, 1.02, 0.34], palmL: palm([-0.9, -0.1, 0.35], [-0.1, -0.5, -0.8]), handR: [-0.17, 1.3, 0.24], palmR: palm([0.8, -0.1, 0.5], [0.4, 0.1, -0.9]) },
    loop: [[0, { handL: [0.13, 1.0, 0.36], hips: [0.02, 0.985, 0], chest: [0, 10, 0] }], [0.6, { handL: [-0.07, 0.99, 0.4], hips: [-0.03, 0.98, 0.01], chest: [0, -10, 0] }], [0.9, { handL: [-0.05, 1.05, 0.38], hips: [-0.025, 0.985, 0.01], chest: [0, -6, 0] }]] },
];
