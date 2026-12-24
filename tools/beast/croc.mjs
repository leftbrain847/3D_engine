// The moat crocodile, sculpted (see sculpt.mjs): armoured back, long toothed jaws, a tail with two crests.
import { egg, limb, both } from './sculpt.mjs';
import { CROC_JOINTS as joints } from '../../kits/siege/croc_rig.js';

const S = (j, k, f, o = {}) => ({ j, k, f, ...o }), T = [[0.33, -0.55, 0.3, 0.25], [0.32, -1.1, 0.22, 0.225], [0.31, -1.5, 0.165, 0.2], [0.3, -1.9, 0.12, 0.175], [0.29, -2.3, 0.08, 0.145], [0.28, -2.7, 0.05, 0.11], [0.28, -3.05, 0.022, 0.05]];
/** A tail piece: an upright oval, thinner than it is tall. */
const fin = (a, b) => (x, y, z) => { const t = Math.max(0, Math.min(1, (z - a[1]) / (b[1] - a[1]))), c = a[0] + (b[0] - a[0]) * t, w = a[2] + (b[2] - a[2]) * t, h = a[3] + (b[3] - a[3]) * t, e = Math.max(0, z - a[1], b[1] - z), p = x / w, q = (y - c) / h, k0 = Math.hypot(p, q), k1 = Math.hypot(p / w, q / h); return Math.hypot(Math.max(0, k1 < 1e-6 ? -w : k0 * (k0 - 1) / k1), e) + Math.min(0, k1 < 1e-6 ? -w : k0 * (k0 - 1) / k1); };
const body = [
  S('body', 0.01, egg([0, 0.34, -0.12], [0.43, 0.27, 0.78])), S('chest', 0.25, egg([0, 0.34, 0.48], [0.38, 0.25, 0.5])), S('body', 0.2, egg([0, 0.34, -0.55], [0.34, 0.25, 0.4])), S('neck', 0.2, limb([0, 0.35, 0.75], [0, 0.37, 1.2], 0.25, 0.2)),
  ...both((s) => S('body', 0.12, limb([s * 0.2, 0.5, 0.5], [s * 0.17, 0.5, -0.7], 0.07, 0.06))),                                                    // the flat armoured back's edges
  // head: broad behind, then the long upper jaw with its waves, raised eyes and nostrils
  S('head', 0.12, egg([0, 0.41, 1.32], [0.27, 0.15, 0.27])), S('head', 0.12, limb([0, 0.395, 1.45], [0, 0.375, 2.2], 0.15, 0.095)), ...both((s) => [S('head', 0.08, egg([s * 0.12, 0.36, 1.62], [0.075, 0.06, 0.17])), S('head', 0.07, egg([s * 0.07, 0.36, 2.16], [0.075, 0.062, 0.12])), S('head', 0.05, egg([s * 0.125, 0.535, 1.42], [0.062, 0.072, 0.1])), S('head', 0.03, limb([s * 0.12, 0.58, 1.36], [s * 0.13, 0.57, 1.49], 0.03, 0.024)), S('head', 0.035, egg([s * 0.045, 0.455, 2.2], [0.036, 0.04, 0.055])), S('head', 0.05, limb([s * 0.1, 0.5, 1.52], [s * 0.05, 0.44, 2.05], 0.03, 0.024)), S('head', 0.1, egg([s * 0.22, 0.33, 1.28], [0.1, 0.13, 0.17]))]),
  { op: 'cut', k: 0.02, f: (x, y, z) => Math.max(y - 0.335 - 0.012 * Math.sin((z - 1.4) * 14), 1.36 - z) }, // flat under the upper jaw
  ...T.slice(0, -1).map((a, i) => S(i ? `tail_${i}` : 'body', i ? 0.012 : 0.12, fin(a, T[i + 1]), { melt: 0.1 })),
  ...both((s, n) => [
    S(`front${n}_upper`, 0.12, limb([s * 0.28, 0.3, 0.62], [s * 0.6, 0.27, 0.56], 0.125, 0.09)), S(`front${n}_lower`, 0.05, limb([s * 0.62, 0.26, 0.56], [s * 0.7, 0.08, 0.68], 0.085, 0.062)), S(`front${n}_lower`, 0.05, egg([s * 0.71, 0.055, 0.74], [0.085, 0.05, 0.1])),
    S(`back${n}_upper`, 0.14, limb([s * 0.26, 0.31, -0.52], [s * 0.66, 0.29, -0.42], 0.165, 0.105)), S(`back${n}_lower`, 0.06, limb([s * 0.68, 0.28, -0.42], [s * 0.76, 0.09, -0.56], 0.1, 0.068)), S(`back${n}_lower`, 0.05, egg([s * 0.78, 0.055, -0.47], [0.1, 0.05, 0.13])),
    ...[-0.5, -0.15, 0.2, 0.55].flatMap((a) => [S(`front${n}_lower`, 0.025, limb([s * 0.71, 0.05, 0.76], [s * (0.71 + Math.sin(a + 0.15) * 0.17), 0.028, 0.76 + Math.cos(a) * 0.16], 0.03, 0.017)), S(`back${n}_lower`, 0.025, limb([s * 0.78, 0.05, -0.42], [s * (0.78 + Math.sin(a + 0.15) * 0.2), 0.028, -0.42 + Math.cos(a) * 0.2], 0.034, 0.018))]),
  ]),
];
const jaw = [S('jaw', 0.01, limb([0, 0.28, 1.3], [0, 0.29, 2.12], 0.155, 0.085)), ...both((s) => [S('jaw', 0.08, limb([s * 0.16, 0.27, 1.24], [s * 0.08, 0.285, 1.9], 0.085, 0.05)), S('jaw', 0.05, egg([s * 0.05, 0.285, 2.1], [0.06, 0.05, 0.09]))]), { op: 'cut', k: 0.02, f: (x, y, z) => 0.322 + 0.012 * Math.sin((z - 1.4) * 14) - y }, S('jaw', 0.07, egg([0, 0.27, 1.06], [0.18, 0.1, 0.24]))];
const back = [], teeth = [], R = (i) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;
for (let i = 0; i < 15; i++) { const z = 0.78 - i * 0.107, w = 0.8 + 0.2 * Math.sin((i + 1) / 16 * Math.PI); for (const c of [0.055, 0.165, 0.27]) for (const s of [-1, 1]) back.push({ at: [s * c * w, 0.9, z + (c > 0.1 ? 0.03 : 0)], size: [0.05, 0.042 - c * 0.05 + 0.006 * R(back.length), 0.066], lean: -0.55, drop: true }); }
for (const [x, z] of [[0.06, 1.08], [0.15, 1.05], [0.06, 0.96], [0.14, 0.94]]) for (const s of [-1, 1]) back.push({ at: [s * x, 0.9, z], size: [0.05, 0.055, 0.06], drop: true });
for (let i = 0; i < 20; i++) { const z = -0.88 - i * 0.105, two = i < 10; for (const s of two ? [-1, 1] : [0]) back.push({ at: [s * (0.075 - i * 0.004) * (two ? 1 : 0) + (two ? s * 0.12 : 0), 0.9, z], up: two ? [s * 0.28, 0.96, 0] : [0, 1, 0], size: [0.026, two ? 0.055 + i * 0.003 : 0.095 - (i - 10) * 0.005, 0.07], drop: true, lean: -0.7 }); }
for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const z = 1.55 + i * 0.052, wide = 0.135 - (z - 1.45) * 0.065 + (Math.abs(z - 1.62) < 0.12 || z > 2.08 ? 0.018 : 0), big = [1, 5, 6, 11].includes(i) ? 1.5 : 1; teeth.push({ at: [s * wide, 0.335, z], up: [s * 0.12, -1, 0], size: [0.017, 0.05 * big, 0.017], joint: 'head', lean: 0, sink: 0.02 }, { at: [s * (wide - 0.022), 0.315, z + 0.026], up: [s * 0.12, 1, 0], size: [0.016, 0.045 * (i % 4 ? 1 : 1.4), 0.016], joint: 'jaw', lean: 0, sink: 0.02 }); }

export const croc = {
  name: 'croc', joints,
  bodies: [
    { tone: 'team', lo: [-1.05, -0.06, -3.2], hi: [1.05, 0.75, 2.4], cell: 0.018, soft: 0.016, budget: [3600, 1000, 200], shapes: body, keep: (x, y, z) => (z > 1.1 ? 4 : Math.abs(x) > 0.55 ? 2 : 1) },
    { tone: 'team', lo: [-0.35, 0.1, 0.8], hi: [0.35, 0.45, 2.3], cell: 0.016, soft: 0.014, budget: [420, 130, 24], shapes: jaw, joint: 'jaw' },
  ],
  bits: [{ tone: 'team', on: 0, levels: [1, 2, 0], list: back }, { tone: 'stone', levels: [1, 3, 0], list: teeth }],
};
