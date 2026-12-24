// A scaling ladder with iron-tipped hooks: carried flat by four, raised from a planted foot onto a wall in front, stood
// there, and pushed off again. One rigid piece that turns about its foot. The foot is planted at the kind's origin, so put
// that LADDER.reach metres out from the face of a wall LADDER.height high.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (the wall) +z.
import { siegeTimber } from './ram.js';

const LENGTH = 7.5, LEAN = 70, RAD = Math.PI / 180;
export const LADDER = {
  length: LENGTH, half: 0.37, rung: 0.38,                                      // m: half the width, rung spacing
  lean: LEAN,                                                                  // degrees up from the ground when it stands on a wall
  height: LENGTH * Math.sin(LEAN * RAD), reach: LENGTH * Math.cos(LEAN * RAD),  // where its top is then: up, and in front of the foot
  carry: { y: 1.1, bounce: 0.035, stride: 1.4, at: [1.4, 5.4] },               // height it is carried at, m of bounce per stride, hands along it
  lying: 0.12,                                                                 // height of its axis lying on the ground
  landed: 1.8,                                                                 // s into `fall`: it hits the ground
  bands: [4.9, 6.75],                                                          // where the side's colour is bound round the rails
  acts: { carry: { seconds: 1, loop: true, fade: 0.3 }, raise: { seconds: 2.4, fade: 0.15 }, up: { seconds: 1, loop: true, fade: 0.2 }, fall: { seconds: 2.4, fade: 0 } },
};
const L = LADDER, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
// turned about x: 0 is upright, positive leans towards the wall, -90 lies flat behind the foot
const STOOD = (90 - L.lean) * RAD, FLAT = -Math.PI / 2;
const JOINTS = [{ name: 'root', parent: null, at: [0, 0, 0] }, { name: 'ladder', parent: 'root', at: [0, 0, 0] }];
const ID = { root: 0, ladder: 1 };
const set = (J, a, y) => { J.turn(ID.ladder, a); J.move(ID.ladder, 0, y, 0); };
const POSE = {
  carry(J, c) { const w = (c.dist / L.carry.stride) * Math.PI; set(J, FLAT + 0.004 * Math.sin(w * 2), L.carry.y + L.carry.bounce * Math.abs(Math.sin(w))); },
  raise(J, c) {
    const k = c.k, down = part(k, 0, 0.18);                                     // set the foot down first
    const up = Math.min(1, Math.max(0, (k - 0.18) / 0.68)), turn = up * up * (1.7 - 0.7 * up); // then walk it up, quickening
    const knock = k > 0.86 ? Math.sin(((k - 0.86) / 0.14) * Math.PI) * 0.035 : 0;              // it meets the wall and gives a little
    set(J, lerp(FLAT, STOOD, turn) - knock, lerp(L.carry.y, lerp(L.lying, 0, turn), down));
  },
  up(J) { set(J, STOOD, 0); },
  fall(J, c) {
    const T = L.acts.fall.seconds, hit = L.landed, k = c.k * T, f = Math.min(1, k / hit), a = lerp(STOOD, FLAT, f * f * (0.8 + 0.2 * f));   // slow off the wall, then fast
    const b = k > hit ? Math.abs(Math.sin(((k - hit) / (T - hit)) * Math.PI * 2)) * 0.07 * (1 - part(k, hit, T)) : 0;             // two small bounces
    set(J, a + b, L.lying * f * f);
  },
};

function draw(pen, level) {
  const { near, far, board, bolt } = siegeTimber(pen, level), H = L.half, top = L.length;
  const [b0, b1] = L.bands;
  for (const s of [-1, 1]) {
    const x = s * H, end = top + (s > 0 ? 0 : -0.07);
    board('ladder:wood', x, end / 2, 0, 0.15, end, 0.2, { b: 0.028, long: 1 });
    board('ladder:team', x, (b0 + b1) / 2, 0, 0.18, b1 - b0, 0.23, { b: 0.02, long: 1 });
    if (far) continue;
    for (const y of [b0, b1]) board('ladder:iron', x, y, 0, 0.195, 0.08, 0.245, { b: 0 });
    board('ladder:iron', x, 0.13, 0, 0.18, 0.24, 0.23, { b: 0.015 });
    if (near) pen.turned('ladder:iron', '#fff', x, -0.07, 0, [[0, 0], [0.05, 0.1]], { seg: 6 });   // foot spike
  }
  // rungs, their ends through the rails, lashed with rope
  const n = Math.floor((top - 0.45) / L.rung), every = far ? 4 : 1;
  for (let i = 0; i < n; i += every) {
    const y = 0.45 + i * L.rung + (pen.R() - 0.5) * 0.03, over = 0.08 + pen.R() * 0.05, tone = y > b0 - 0.1 && y < b1 + 0.1 ? 'ladder:wood_dark' : 'ladder:wood_pale';
    if (near) pen.rod(tone, '#fff', [-H - over, y, 0.005], [H + over, y + (pen.R() - 0.5) * 0.02, 0.005], 0.055, { seg: 7, open: false });
    else board(tone, 0, y, 0, H * 2 + over * 2, far ? 0.13 : 0.1, 0.1);
    if (near && i % 2 === 0 && tone === 'ladder:wood_pale') for (const s of [-1, 1]) pen.turned('ladder:rope', '#fff', s * H, y, 0, [[0.12, -0.06], [0.145, 0], [0.12, 0.06]], { seg: 8, sx: 0.84, sz: 1.04 });
    else if (near) for (const s of [-1, 1]) bolt('ladder:iron', s * (H + 0.077), y, 0, s > 0 ? 'x' : '-x', 0.026);
  }
  // hooks: out over the wall from the head of each rail and down behind its edge
  for (const s of [-1, 1]) {
    const x = s * H, end = top + (s > 0 ? 0 : -0.07), way = [[end - 0.14, 0.02], [end + 0.16, 0.16], [end + 0.1, 0.42], [end - 0.2, 0.52]];
    if (far) { board('ladder:team', x, end + 0.08, 0.26, 0.1, 0.12, 0.5); board('ladder:team', x, end - 0.08, 0.5, 0.1, 0.3, 0.1); continue; }
    for (let i = 0; i < way.length - 1; i++) pen.rod('ladder:team', '#fff', [x, way[i][0], way[i][1]], [x, way[i + 1][0], way[i + 1][1]], 0.075 - i * 0.009, { r1: 0.066 - i * 0.009, seg: near ? 7 : 4, open: false });
    pen.rod('ladder:iron', '#fff', [x, way[3][0], way[3][1]], [x, way[3][0] - 0.17, way[3][1] - 0.02], 0.042, { r1: 0.006, seg: near ? 6 : 4 });
    if (near) { board('ladder:iron', x, end - 0.14, 0, 0.19, 0.22, 0.24, { b: 0.012 }); for (const y of [end - 0.2, end - 0.08]) bolt('ladder:iron', x + s * 0.1, y, 0, s > 0 ? 'x' : '-x', 0.03); }
  }
}

export const ladder = {
  name: 'ladder', radius: 4.2, seed: 11, joints: JOINTS, acts: LADDER.acts, draw,
  anchors: {
    foot: { joint: 'ladder', at: [0, 0, 0] }, top: { joint: 'ladder', at: [0, LENGTH, 0] },
    ...Object.fromEntries(LADDER.carry.at.flatMap((y, i) => [[`carry_${i * 2 + 1}`, { joint: 'ladder', at: [LADDER.half, y, 0] }], [`carry_${i * 2 + 2}`, { joint: 'ladder', at: [-LADDER.half, y, 0] }]])),
  },
  pose(J, c) { POSE[c.act](J, c); },
};
