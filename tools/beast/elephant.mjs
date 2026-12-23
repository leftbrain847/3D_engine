// The war elephant, sculpted (see sculpt.mjs). Solid toy plastic in one colour; a leather cloth, girths and a head plate over it.
import { egg, limb, both, field, smin } from './sculpt.mjs';
import { ELEPHANT_JOINTS as joints } from '../../kits/siege/elephant_rig.js';

const S = (j, k, f, o = {}) => ({ j, k, f, ...o });
const trunk = [[2.42, 1.93, 0.285], [2.1, 2.12, 0.235], [1.74, 2.22, 0.195], [1.39, 2.3, 0.165], [1.07, 2.36, 0.14], [0.79, 2.44, 0.12], [0.6, 2.62, 0.105], [0.6, 2.8, 0.1]];
const body = [
  S('body', 0.01, egg([0, 2.02, -0.3], [0.88, 0.92, 1.32])), S('body', 0.4, egg([0, 2.2, -1.05], [0.76, 0.82, 0.72])), S('chest', 0.45, egg([0, 2.12, 0.62], [0.74, 0.86, 0.7])), S('body', 0.4, egg([0, 1.62, -0.25], [0.68, 0.5, 1.0])),
  S('body', 0.35, limb([0, 2.86, -0.55], [0, 2.74, 0.5], 0.13, 0.12)), S('chest', 0.4, limb([0, 2.45, 0.8], [0, 2.6, 1.35], 0.52, 0.46)), // backbone, neck
  // head: high domed brow in two bumps, cheeks, the trunk's root
  S('head', 0.3, egg([0, 2.66, 1.55], [0.46, 0.52, 0.5])), ...both((s) => S('head', 0.16, egg([s * 0.17, 3.02, 1.46], [0.25, 0.26, 0.3]))), S('head', 0.22, egg([0, 2.62, 1.86], [0.33, 0.42, 0.26])), ...both((s) => S('head', 0.18, egg([s * 0.3, 2.36, 1.66], [0.21, 0.28, 0.3]))),
  ...both((s) => [S('head', 0.09, limb([s * 0.3, 2.9, 1.96], [s * 0.44, 2.84, 1.7], 0.062, 0.05)), S('head', 0.07, limb([s * 0.36, 2.62, 1.95], [s * 0.45, 2.62, 1.76], 0.04, 0.036)), { op: 'cut', k: 0.05, f: egg([s * 0.44, 2.735, 1.86], [0.07, 0.062, 0.085]) }]), // brow ridge, cheek bone, the eye's hollow
  S('jaw', 0.14, limb([0, 2.16, 1.55], [0, 2.02, 1.93], 0.2, 0.09)),
  ...trunk.slice(0, -1).map((a, i) => { const b = trunk[i + 1]; return S(i ? `trunk_${Math.min(6, i)}` : 'head', 0.12, limb([0, a[0], a[1]], [0, b[0], b[1]], a[2], b[2]), { melt: 0.05 }); }),
  ...Array.from({ length: 11 }, (_, i) => { const t = i / 11 * 5.2 + 0.7, n = Math.floor(t), k = t - n, a = trunk[n], b = trunk[n + 1], y = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, r = a[2] + (b[2] - a[2]) * k; return S(`trunk_${Math.max(1, Math.min(6, n))}`, 0.03, egg([0, y, z + r * 0.2], [r * 0.93, 0.03, r * 0.93], 14)); }), // rings
  ...both((s) => S('head', 0.09, limb([s * 0.24, 2.24, 1.84], [s * 0.3, 2.02, 2.02], 0.125, 0.112))), // the tusks' sockets
  S('tail_1', 0.14, limb([0, 2.42, -1.62], [0, 1.85, -1.9], 0.085, 0.05), { melt: 0.05 }), S('tail_2', 0.05, limb([0, 1.85, -1.9], [0, 1.28, -1.92], 0.05, 0.036), { melt: 0.05 }), S('tail_2', 0.06, egg([0, 1.14, -1.92], [0.055, 0.19, 0.075])),
  ...both((s, n) => [
    S(`front${n}_upper`, 0.34, egg([s * 0.5, 1.9, 0.72], [0.34, 0.62, 0.44])), S(`front${n}_upper`, 0.2, limb([s * 0.47, 1.6, 0.82], [s * 0.46, 1.0, 0.86], 0.29, 0.225)), S(`front${n}_lower`, 0.08, egg([s * 0.46, 0.95, 0.89], [0.225, 0.2, 0.22])), S(`front${n}_lower`, 0.12, limb([s * 0.46, 0.92, 0.86], [s * 0.46, 0.34, 0.82], 0.205, 0.195)), S(`front${n}_foot`, 0.1, limb([s * 0.46, 0.2, 0.83], [s * 0.46, 0.13, 0.85], 0.235, 0.25)),
    S(`back${n}_upper`, 0.36, egg([s * 0.46, 1.82, -1.02], [0.36, 0.7, 0.5])), S(`back${n}_upper`, 0.22, limb([s * 0.45, 1.5, -1.02], [s * 0.44, 1.02, -0.98], 0.32, 0.225)), S(`back${n}_lower`, 0.1, egg([s * 0.44, 0.98, -0.98], [0.21, 0.19, 0.21])), S(`back${n}_lower`, 0.13, limb([s * 0.44, 0.92, -1.04], [s * 0.44, 0.34, -1.18], 0.2, 0.185)), S(`back${n}_foot`, 0.1, limb([s * 0.44, 0.2, -1.17], [s * 0.44, 0.13, -1.14], 0.22, 0.235)),
    ...[-0.55, 0, 0.55].flatMap((a) => [S(`front${n}_foot`, 0.018, egg([s * 0.46 + Math.sin(a * 1.35) * 0.245, 0.1, 0.85 + Math.cos(a * 1.35) * 0.245], [0.062, 0.075, 0.035], -12, a * 77)), S(`back${n}_foot`, 0.018, egg([s * 0.44 + Math.sin(a * 1.35) * 0.23, 0.1, -1.14 + Math.cos(a * 1.35) * 0.23], [0.06, 0.07, 0.035], -12, a * 77))]),
  ]),
  { op: 'cut', k: 0.05, f: (x, y) => y }, // flat soles
];
const curve = (P, n) => { const o = []; for (let i = 0; i <= n; i++) { const u = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(u)), t = u - k, p = (j) => P[Math.max(0, Math.min(P.length - 1, j))]; o.push([0, 1, 2, 3].map((c) => { const [a, b, d, e] = [p(k - 1)[c], p(k)[c], p(k + 1)[c], p(k + 2)[c]]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); })); } return o; };
const tusks = both((s) => { const C = curve([[s * 0.29, 2.08, 1.96, 0.078], [s * 0.37, 1.84, 2.24, 0.074], [s * 0.42, 1.74, 2.56, 0.062], [s * 0.4, 1.8, 2.88, 0.044], [s * 0.34, 1.97, 3.12, 0.014]], 14); return C.slice(0, -1).map((a, i) => S('head', 0.012, limb(a, C[i + 1], a[3], C[i + 1][3]))); });
// ears: a thick fold at the root, a broad thin fan with a turned edge and shallow ribs
const ears = both((s, n) => { const fan = field([S('', 0.1, egg([s * 0.72, 2.7, 1.3], [0.38, 0.46, 0.062], 0, s * 27, s * 8)), S('', 0.12, egg([s * 0.98, 2.62, 1.14], [0.28, 0.48, 0.055], 0, s * 32, s * 6)), S('', 0.12, egg([s * 0.8, 2.26, 1.2], [0.25, 0.34, 0.055], 0, s * 28, s * -14))]), rib = (x, y, z) => fan(x, y, z) - 0.007 * Math.sin(Math.atan2(y - 2.72, (x - s * 0.42) * s) * 13);
  return [S('head', 0.05, limb([s * 0.41, 2.94, 1.42], [s * 0.42, 2.46, 1.44], 0.085, 0.075), { melt: 0.06 }), S(`ear${n}`, 0.09, rib, { melt: 0.09 }), S(`ear${n}_tip`, 0.02, limb([s * 0.98, 2.95, 1.12], [s * 1.02, 2.3, 1.1], 0.03, 0.02), { melt: 0.16 }), S(`ear${n}`, 0.07, limb([s * 0.46, 3.03, 1.43], [s * 0.94, 3.07, 1.2], 0.06, 0.05), { melt: 0.09 })]; });
const skin = field(body.filter((s) => s.op !== 'cut' && !/tail|foot|lower|trunk|jaw/.test(s.j ?? ''))), trunkless = field(body.filter((s) => /^(body|chest)$/.test(s.j ?? ''))), torso = field(body.filter((s) => /body|chest|upper/.test(s.j ?? '')));
const smax = (a, b, k) => -smin(-a, -b, k), round = (v, a, b) => Math.max(a - v, v - b);
// the cloth lies close on the back and stops well above the belly; its hem is cut in points with a braid along it
const Z0 = -1.2, Z1 = 0.36, off = (y) => 0.026 + 0.03 * Math.max(0, Math.min(1, (2.7 - y) / 0.8)), wrinkle = (y, z) => Math.sin(z * 11 + Math.sin(z * 5) * 1.2) * 0.009 * Math.max(0, Math.min(1, (2.75 - y) / 0.6)), tri = (v) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2;
const hem = (z) => 1.93 + 0.13 * tri((z - Z0) / 0.26), cloth = (x, y, z) => smax(torso(x, y, z) - off(y) - wrinkle(y, z), Math.max(hem(z) - y, round(z, Z0, Z1)), 0.025);
const trim = (x, y, z) => smax(torso(x, y, z) - off(y) - 0.022 - wrinkle(y, z), Math.max(Math.min(Math.abs(y - 2.14) - 0.028, Math.abs(z - Z0 - 0.05) - 0.03, Math.abs(z - Z1 + 0.05) - 0.03), 2.08 - y, round(z, Z0, Z1)), 0.012);
const girth = (x, y, z) => Math.min(...[-0.36, 0.2].map((c) => smax(trunkless(x, y, z) - (y > 1.9 ? 0.085 : 0.03), Math.abs(z - c) - 0.05, 0.015)));
// the head plate: a pointed leather guard down the brow with a raised rim
const mask = (y, x) => Math.abs(x) - 0.2 * Math.sqrt(Math.max(0, Math.min(1, (3.2 - y) / 0.18))) * Math.max(0, Math.min(1, (y - 2.2) / 0.55)), guard = (x, y, z) => smax(skin(x, y, z) - 0.028, Math.max(mask(y, x), 1.5 - z), 0.012), guardRim = (x, y, z) => smax(skin(x, y, z) - 0.05, Math.max(Math.abs(mask(y, x)) - 0.022, 1.5 - z, 2.2 - y), 0.012);
const eyes = both((s) => S('head', 0.001, egg([s * 0.412, 2.735, 1.862], [0.046, 0.044, 0.05])));

export const elephant = {
  name: 'elephant', joints,
  bodies: [
    { tone: 'team', lo: [-1.45, -0.1, -2.15], hi: [1.45, 3.45, 3.25], cell: 0.024, soft: 0.034, budget: [6400, 1500, 300], shapes: body, keep: (x, y, z) => (z > 1.2 ? 5 : y < 0.4 ? 2 : 1) },
    { tone: 'team', lo: [-1.45, 1.75, 0.7], hi: [1.45, 3.3, 1.75], cell: 0.02, soft: 0.03, budget: [1100, 260, 56], shapes: ears },
    { tone: 'team', lo: [-0.6, 1.55, 1.7], hi: [0.6, 2.35, 3.3], cell: 0.014, soft: 0.012, budget: [380, 120, 28], shapes: tusks, joint: 'head' },
    { tone: 'iron', lo: [-0.55, 2.6, 1.75], hi: [0.55, 2.85, 1.97], cell: 0.012, soft: 0.01, budget: [160, 72, 0], shapes: eyes, joint: 'head' },
    { tone: 'hide', lo: [-1.2, 1.7, -1.35], hi: [1.2, 3.2, 0.5], cell: 0.024, soft: 0.02, budget: [1300, 380, 80], shapes: [{ f: cloth, j: 'body' }], joint: 'body' },
    { tone: 'wood_dark', lo: [-1.2, 1.9, -1.35], hi: [1.2, 3.2, 0.5], cell: 0.018, soft: 0.015, budget: [700, 200, 0], shapes: [{ f: trim, j: 'body' }], joint: 'body' },
    { tone: 'wood_dark', lo: [-1.2, 0.9, -0.8], hi: [1.2, 3.2, 0.34], cell: 0.022, soft: 0.015, budget: [420, 130, 0], shapes: [{ f: girth, j: 'body' }], joint: 'body' },
    { tone: 'hide', lo: [-0.4, 2.1, 1.4], hi: [0.4, 3.5, 2.5], cell: 0.018, soft: 0.015, budget: [240, 90, 0], shapes: [{ f: guard, j: 'head' }], joint: 'head' },
    { tone: 'wood_dark', lo: [-0.4, 2.1, 1.4], hi: [0.4, 3.5, 2.5], cell: 0.014, soft: 0.01, budget: [300, 90, 0], shapes: [{ f: guardRim, j: 'head' }], joint: 'head' },
  ],
};
