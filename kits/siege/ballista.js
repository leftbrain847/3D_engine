// A ballista, the big bolt thrower: two twisted rope springs in an iron-bound frame, an arm through each, a string between
// the arm tips, a slider in a trough and a winch behind, on two wheels and a trail. The string keeps its length: where
// the slider is decides where the arms are. Aim with vary: { pitch, yaw } (radians, pitch up positive).
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (where it shoots) +z.
import { siegeTimber } from './ram.js';

export const BALLISTA = {
  pivot: { y: 1.2 },                                                            // the head turns and tips about this
  spring: { x: 0.7, z: 0.8, r: 0.15 }, string: { y: 1.4 },                      // the two skeins; the height of arms, string and bolt
  arm: { length: 0.95, rest: 12, drawn: 50 },                                   // m from the skein; degrees back from straight out
  bolt: { length: 1.95, r: 0.048 },
  winch: { z: -1.45, drum: 0.11, turns: 2 },
  wheel: { r: 0.52, x: 1.08, z: 0.08 },
  aim: { pitch: [-0.2, 0.45], yaw: [-0.5, 0.5] },
  release: 0.1,                                                                 // s into `shoot`: the bolt is gone, send yours from the `bolt` anchor
  acts: {
    ready: { seconds: 1, loop: true, fade: 0.2 }, shoot: { seconds: 1.2, fade: 0 }, load: { seconds: 4, fade: 0.2 }, empty: { seconds: 1, loop: true, fade: 0.3 },
    roll: { seconds: 1, loop: true, fade: 0.4 }, wreck: { seconds: 1.8, fade: 0.12 },
  },
};
const B = BALLISTA, RAD = Math.PI / 180, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
const X = B.spring.x, Z = B.spring.z, Y = B.string.y, LA = B.arm.length, TIP = X + LA;
/** Half the string: straight from tip to tip when the arms are at rest. */
const HALF = X + LA * Math.cos(B.arm.rest * RAD);
/** Where the middle of the string is (z) with the arms `deg` back from straight out. */
export const ballistaNock = (deg) => Z - LA * Math.sin(deg * RAD) - Math.sqrt(Math.max(0, HALF * HALF - (X + LA * Math.cos(deg * RAD)) ** 2));
const REST = ballistaNock(B.arm.rest), DRAWN = ballistaNock(B.arm.drawn);
/** The arms' angle (radians) that keeps the string its length with its middle at z = s. */
function armsFor(s) {
  const dz = Z - s, K = (HALF * HALF - X * X - LA * LA - dz * dz) / (2 * LA);
  return Math.acos(Math.max(-1, Math.min(1, K / Math.hypot(X, dz)))) - Math.atan2(dz, X);
}

const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'stand', parent: 'root', at: [0, B.wheel.r, B.wheel.z] },
  { name: 'bow', parent: 'root', at: [0, B.pivot.y, 0] },
  { name: 'arm_left', parent: 'bow', at: [X, Y, Z] }, { name: 'arm_right', parent: 'bow', at: [-X, Y, Z] },
  { name: 'slider', parent: 'bow', at: [0, Y, DRAWN] }, { name: 'bolt', parent: 'slider', at: [0, Y, DRAWN + B.bolt.length / 2] },
  { name: 'winch', parent: 'bow', at: [0, B.pivot.y, B.winch.z] },
  { name: 'string_left', parent: 'root', at: [0, 0, 0] }, { name: 'string_right', parent: 'root', at: [0, 0, 0] }, { name: 'cord', parent: 'root', at: [0, 0, 0] },
  { name: 'wheel_left', parent: 'root', at: [B.wheel.x, B.wheel.r, B.wheel.z] }, { name: 'wheel_right', parent: 'root', at: [-B.wheel.x, B.wheel.r, B.wheel.z] },
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));
const P = [0, 0, 0], Q = [0, 0, 0];

/** Set the head and the string. draw: 0 slack forward .. 1 wound right back; cord: 0 none .. 1 hooked to the slider. */
function set(J, c, draw, cord, kick = 0) {
  const pitch = clamp(c.vary?.pitch ?? 0, B.aim.pitch), yaw = clamp(c.vary?.yaw ?? 0, B.aim.yaw), s = lerp(REST, DRAWN, draw), a = armsFor(s);
  J.turn(ID.bow, -pitch - 0.05 * kick, yaw); J.move(ID.bow, 0, 0, -0.06 * Math.abs(kick));
  J.turn(ID.arm_left, 0, a); J.turn(ID.arm_right, 0, -a); J.move(ID.slider, 0, 0, s - DRAWN);
  strings(J, cord, s);
}
/** Run the string from each arm tip to the slider, and the winch cord from its drum, wherever the head has got to. */
function strings(J, cord, s) {
  J.solve(0, ID.winch);
  for (const [string, arm, side] of [['string_left', ID.arm_left, 1], ['string_right', ID.arm_right, -1]]) {
    const p = J.point(arm, side * TIP, Y, Z, P), q = J.point(ID.slider, 0, Y, DRAWN, Q); J.span(ID[string], p[0], p[1], p[2], q[0], q[1], q[2]);
  }
  if (cord <= 0) { J.hide(ID.cord); return; }
  const p = J.point(ID.bow, 0, B.pivot.y + B.winch.drum, B.winch.z, P), q = J.point(ID.slider, 0, Y - 0.04, DRAWN - 0.2, Q);
  J.span(ID.cord, p[0], p[1], p[2], lerp(p[0], q[0], cord), lerp(p[1], q[1], cord), lerp(p[2], q[2], cord));
}
const POSE = {
  ready(J, c) { set(J, c, 1, 1); },
  empty(J, c) { set(J, c, 0, 0); J.hide(ID.bolt); },
  shoot(J, c) {
    const u = c.t - B.release;
    if (u < 0) { const k = c.t / B.release; set(J, c, 1 - k * k, 0); return; }
    const fade = 1 - part(u, 0, B.acts.shoot.seconds - B.release), kick = Math.sin(u * 28) * Math.exp(-u * 6) * fade;
    set(J, c, 0.05 * Math.abs(Math.sin(u * 34)) * Math.exp(-u * 9) * fade, 0, kick); J.hide(ID.bolt);
  },
  load(J, c) {
    const out = part(c.k, 0.03, 0.17), wind = part(c.k, 0.19, 0.74), lay = part(c.k, 0.77, 0.94);
    J.turn(ID.winch, -wind * B.winch.turns * Math.PI * 2);
    set(J, c, wind, out);
    if (c.k < 0.76) J.hide(ID.bolt); else J.move(ID.bolt, 0.6 * (1 - lay), 0.5 * Math.sin(lay * Math.PI) * 0.6 + 0.3 * (1 - lay), -0.1 * (1 - lay));
  },
  roll(J, c) { set(J, { vary: c.vary }, 0, 0); J.hide(ID.bolt); const b = 0.008 * Math.sin(c.dist * 5); J.turn(ID.bow, -clamp(c.vary?.pitch ?? 0, B.aim.pitch) + b, clamp(c.vary?.yaw ?? 0, B.aim.yaw), b); strings(J, 0, REST); },
  wreck(J, c) {
    const k = Math.min(1, c.t / 0.8), f = k * k, shake = c.t > 0.8 ? Math.sin((c.t - 0.8) * 22) * Math.exp(-(c.t - 0.8) * 6) * (1 - part(c.t, 1.4, 1.8)) : 0, drop = Math.min(1, c.t / 0.55) ** 2;
    set(J, c, 0, 0); J.hide(ID.bolt);
    const pitch = clamp(c.vary?.pitch ?? 0, B.aim.pitch), yaw = clamp(c.vary?.yaw ?? 0, B.aim.yaw);
    J.turn(ID.bow, lerp(-pitch, 0.16, drop) + 0.04 * shake, lerp(yaw, 0.3, drop), 0.2 * drop); J.move(ID.bow, 0.1 * drop, -0.55 * drop, 0.1 * drop);
    J.turn(ID.arm_left, 0, armsFor(REST) + 0.45 * f); J.turn(ID.arm_right, 0, -armsFor(REST) + 0.3 * f, 0.2 * f);
    J.turn(ID.stand, 0, 0, -1.35 * f + 0.05 * shake); J.move(ID.stand, 0, -0.24 * f, 0);
    strings(J, 0, REST);
    for (const [n, s, late] of [['wheel_left', 1, 1], ['wheel_right', -1, 1.25]]) {
      const w = Math.min(1, c.t / (0.8 * late)) ** 2, tip = (Math.PI / 2 - 0.04) * w; J.turn(ID[n], 0, 0, -s * tip); // over onto its face, resting on whichever edge is lowest
      J.move(ID[n], s * 0.45 * w, B.wheel.r * Math.cos(tip) + 0.1 * Math.sin(tip) - B.wheel.r + 0.01 * w, -0.15 * s * w);
    }
  },
};

function draw(pen, level) {
  const { near, far, board, beam, bolt, wheel } = siegeTimber(pen, level), W = B.wheel, seg = near ? 8 : far ? 4 : 5;
  // the carriage: axle, wheels, a trail down to the ground behind
  for (const [n, s] of [['wheel_left', 1], ['wheel_right', -1]]) wheel(n, s * W.x, W.r, W.z, s, 0.14);
  pen.rod('root:wood_dark', '#fff', [-W.x, W.r, W.z], [W.x, W.r, W.z], 0.075, { seg, open: false });
  board('root:wood', 0, W.r, W.z, 0.66, 0.2, 0.3);
  for (const s of far ? [0] : [-1, 1]) beam('root:wood', [s * 0.24, W.r, W.z - 0.05], [s * 0.1, 0.11, -1.95], 0.13, 0.15);
  if (!far) {
    board('root:wood_dark', 0, 0.31, -1.0, 0.46, 0.09, 0.12); board('root:wood_dark', 0, 0.11, -1.97, 0.66, 0.17, 0.13); board('root:iron', 0, 0.11, -2.045, 0.7, 0.13, 0.03, { b: 0.008 });
    for (const s of [-1, 1]) { bolt('root:iron', s * 0.25, 0.12, -1.9, 'y'); board('root:iron', s * 0.25, W.r, W.z, 0.06, 0.22, 0.32, { b: 0.008 }); bolt('root:iron', s * 0.28, W.r, W.z, s > 0 ? 'x' : '-x'); }
  }
  // the post the head turns on
  beam('stand:wood', [0, W.r, W.z], [0, B.pivot.y - 0.08, 0], 0.24, 0.24);
  if (!far) {
    for (const s of [-1, 1]) beam('stand:wood_dark', [s * 0.3, W.r + 0.06, W.z], [s * 0.08, B.pivot.y - 0.2, 0.02], 0.09, 0.1);
    beam('stand:wood_dark', [0, W.r + 0.04, -0.34], [0, B.pivot.y - 0.2, -0.04], 0.1, 0.1);
    pen.turned('stand:iron', '#fff', 0, B.pivot.y - 0.14, 0, [[0.19, 0], [0.19, 0.07], [0, 0.07]], { seg: near ? 10 : 6 });
  }
  // the stock and its trough
  board('bow:wood', 0, B.pivot.y + 0.07, -0.22, 0.3, 0.13, 2.74, { long: 2 });
  if (!far) {
    for (const s of [-1, 1]) board('bow:wood_pale', s * 0.11, Y - 0.04, -0.14, 0.055, 0.05, 2.55, { b: 0.01, long: 2 });
    board('bow:wood_dark', 0, B.pivot.y - 0.02, 0.02, 0.36, 0.1, 0.5);
    for (const z of [-1.25, -0.4, 0.35]) board('bow:iron', 0, B.pivot.y + 0.07, z, 0.33, 0.155, 0.06, { b: 0.008 });
  }
  // the spring frame: top and bottom beams, two inner posts, two outer ones set forward so the arms pass behind them
  const top = 1.79, foot = 1.09;
  for (const y of [foot, top]) {
    board('bow:wood', 0, y, Z + 0.02, 2.14, 0.13, 0.32);
    if (far) continue;
    for (const x of [-0.47, 0.47, -1.01, 1.01]) { board('bow:iron', x, y, Z + 0.02, 0.1, 0.15, 0.34, { b: 0.008 }); bolt('bow:iron', x, y, Z + 0.19, 'z'); }
  }
  for (const s of [-1, 1]) {
    if (!far) board('bow:wood', s * 0.47, (top + foot) / 2, Z + 0.02, 0.13, top - foot, 0.22, { long: 1 });
    board('bow:wood', s * 1.01, (top + foot) / 2, Z + 0.14, 0.11, top - foot, 0.11, { long: 1 });
  }
  // the skeins: twisted rope from washer to washer, keyed with an iron bar
  for (const s of [-1, 1]) {
    const x = s * X, r = B.spring.r, y0 = foot - 0.08, y1 = top + 0.08;
    pen.turned('bow:rope', '#fff', x, foot + 0.04, Z, [[r, 0], [r * 0.82, (Y - foot) - 0.04], [r * 0.82, Y - foot], [r, top - foot - 0.08]], { seg: near ? 10 : far ? 5 : 7 });
    if (near) for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, p = (t) => [x + Math.cos(a + t * 1.9) * r * (1 - 0.16 * Math.sin(t * Math.PI)), lerp(foot + 0.07, top - 0.07, t), Z + Math.sin(a + t * 1.9) * r * (1 - 0.16 * Math.sin(t * Math.PI))]; for (let j = 0; j < 3; j++) pen.rod('bow:rope', '#fff', p(j / 3), p((j + 1) / 3), 0.028, { seg: 4 }); }
    if (far) continue;
    for (const [y, h] of [[y0, 0.07], [y1 - 0.07, 0.07]]) pen.turned('bow:iron', '#fff', x, y, Z, [[0, 0], [r + 0.02, 0], [r + 0.02, h], [0, h]], { seg: near ? 12 : 7 });
    for (const y of [y0 - 0.015, y1 + 0.015]) board('bow:iron', x, y, Z, 0.07, 0.05, 0.4, { b: 0.012 });
  }
  // the side's shield on top of the frame
  if (far) board('bow:team', 0, top + 0.33, Z + 0.1, 0.62, 0.56, 0.08);
  else {
    pen.turned('bow:team', '#fff', 0, top + 0.33, Z + 0.07, [[0, 0], [0.29, 0], [0.29, 0.045], [0.18, 0.095], [0, 0.115]], { seg: near ? 16 : 9, rx: Math.PI / 2 });
    pen.turned('bow:iron', '#fff', 0, top + 0.33, Z + 0.06, [[0.29, 0], [0.33, 0], [0.33, 0.065], [0.29, 0.065]], { seg: near ? 16 : 9, rx: Math.PI / 2 });
    pen.turned('bow:iron', '#fff', 0, top + 0.33, Z + 0.175, [[0.09, 0], [0.065, 0.05], [0, 0.065]], { seg: near ? 8 : 5, rx: Math.PI / 2 });
    board('bow:wood_dark', 0, top + 0.08, Z + 0.02, 0.26, 0.11, 0.09, { b: 0.01 });
  }
  // the arms: thick in the skein, tapering to an iron-capped tip
  for (const [n, s] of [['arm_left', 1], ['arm_right', -1]]) {
    pen.turned(`${n}:wood_pale`, '#fff', s * (X - 0.16), Y, Z, [[0, 0], [0.066, 0], [0.072, 0.3], [0.04, LA + 0.16], [0, LA + 0.16]], { seg: near ? 9 : far ? 4 : 6, rz: -s * Math.PI / 2 });
    if (far) continue;
    for (const [d, r] of [[0.3, 0.074], [LA - 0.04, 0.05]]) pen.turned(`${n}:iron`, '#fff', s * (X + d), Y, Z, [[r, -0.035], [r + 0.012, 0], [r, 0.035]], { seg: near ? 9 : 6, rz: -s * Math.PI / 2 });
  }
  for (const n of ['string_left', 'string_right']) pen.rod(`${n}:rope`, '#fff', [0, 0, 0], [0, 1, 0], far ? 0.035 : 0.022, { seg: near ? 6 : far ? 3 : 4 });
  pen.rod('cord:rope', '#fff', [0, 0, 0], [0, 1, 0], far ? 0.03 : 0.02, { seg: near ? 5 : 3 });
  // the slider with its claw, and the bolt in the side's colour
  board('slider:wood_dark', 0, Y - 0.045, DRAWN + 0.14, 0.15, 0.055, 0.66, { b: 0.01, long: 2 });
  if (!far) for (const s of [-1, 1]) board('slider:iron', s * 0.07, Y, DRAWN - 0.05, 0.045, 0.1, 0.14, { b: 0.01 });
  const G = B.bolt, z0 = DRAWN + 0.01, z1 = z0 + G.length;
  pen.rod('bolt:team', '#fff', [0, Y, z0], [0, Y, z1 - 0.22], far ? 0.07 : G.r, { seg: near ? 8 : 4, open: false });
  pen.turned('bolt:iron', '#fff', 0, Y, z1 - 0.24, [[0, 0], [0.11, 0.03], [0, 0.29]], { seg: near ? 8 : 4, rx: Math.PI / 2 });
  if (!far) for (const a of [-0.9, 0.9]) pen.turn(0, Y, z0 + 0.2, 0, 0, a, () => board('bolt:team', 0, 0.09, 0, 0.022, 0.13, 0.32, { b: 0 }));
  // the winch: a drum across the back of the stock, with handspikes
  const wz = B.winch.z, wy = B.pivot.y;
  pen.rod('winch:wood', '#fff', [-0.27, wy, wz], [0.27, wy, wz], B.winch.drum, { seg: near ? 10 : far ? 4 : 7, open: false });
  if (far) return;
  for (const s of [-1, 1]) {
    board('bow:wood_dark', s * 0.19, wy + 0.04, wz + 0.02, 0.08, 0.2, 0.24);
    pen.rod('winch:iron', '#fff', [s * 0.26, wy, wz], [s * 0.4, wy, wz], 0.045, { seg: near ? 8 : 5, open: false });
    for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2 + Math.PI / 4, l = 0.34, x = s * (0.33 + i * 0.03); pen.rod('winch:wood_pale', '#fff', [x, wy - l * Math.cos(a), wz - l * Math.sin(a)], [x, wy + l * Math.cos(a), wz + l * Math.sin(a)], 0.028, { seg: near ? 6 : 4, open: false }); }
  }
  if (near) for (let i = 0; i < 5; i++) pen.turned('winch:rope', '#fff', -0.1 + i * 0.05, wy, wz, [[B.winch.drum, -0.025], [B.winch.drum + 0.025, 0], [B.winch.drum, 0.025]], { seg: 9, rz: -Math.PI / 2 });
}

export const ballista = {
  name: 'ballista', radius: 2.6, seed: 7, joints: JOINTS, acts: BALLISTA.acts, draw,
  anchors: {
    bolt: { joint: 'bolt', at: [0, Y, DRAWN + B.bolt.length / 2] },
    crew_left: { joint: 'root', at: [0.85, 0, -1.45] }, crew_right: { joint: 'root', at: [-0.85, 0, -1.45] },
  },
  pose(J, c) {
    POSE[c.act](J, c);
    if (c.act !== 'wreck') { const w = c.dist / B.wheel.r; J.turn(ID.wheel_left, w); J.turn(ID.wheel_right, w); }
  },
};
