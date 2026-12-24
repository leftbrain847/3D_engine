// A covered battering ram: a wheeled shed with a steep roof of hides, open sides, and a log with a ram's head hung on
// ropes from the ridge. The log swings as a pendulum on two equal ropes, so it stays level and the ropes stay on it.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (where it hits) +z.
export const RAM = {
  length: 6, sill: { x: 1.25, y: 0.72 }, eave: { x: 1.55, y: 2.14 }, ridge: 3.55, roof: 5.4,   // m
  posts: { z: 2.55, top: { x: 1.3, y: 2.18 } },
  log: { y: 1.14, r: 0.27, back: -2.5, front: 3.0 },
  hang: { z: 1.5, top: 3.25, rope: 0.042 },                                        // the two ropes: where they hang from the ridge beam
  wheel: { r: 0.52, x: 1.53, z: 1.9 },
  shields: { z: [-1.95, -0.65, 0.65, 1.95], r: 0.36, y: 1.74 },
  swing: { back: 0.36, forward: 0.44, drawn: 1.25, loose: 1.36 },                 // rad, rad, s: fully drawn back, s: let go
  hit: 1.82,                                                                    // s into `swing`: the head is furthest forward
  acts: { ready: { seconds: 3, loop: true, fade: 0.3 }, swing: { seconds: 2.8, loop: true, fade: 0.2 }, roll: { seconds: 1, loop: true, fade: 0.4 }, wreck: { seconds: 2.2, fade: 0 } },
};
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;

/** The joiner's parts the siege engines share, on a shapePen at a detail level: bevelled boards near, plain ones further off. */
export function siegeTimber(pen, level) {
  const near = level === 0, far = level === 2;
  const board = (s, x, y, z, w, h, d, o = {}) => pen.board(s, '#fff', x, y, z, w, h, d, { corners: near, ...o, b: near ? o.b ?? 0.025 : 0 });
  /** A squared timber from a to b (w across x, h the other way). */
  const beam = (s, p, q, w, h, o = {}) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), rx = Math.acos(d[1] / L), ry = Math.hypot(d[0], d[2]) < 1e-6 ? 0 : Math.atan2(d[0], d[2]); pen.turn((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, ry, 0, () => board(s, 0, 0, 0, w, L + (o.over ?? 0), h, { rx, long: 1, k: o.k })); };
  /** A bolt head standing out along 'x', '-x', 'y', 'z' or '-z'. Near only. */
  const bolt = (s, x, y, z, way, r = 0.04) => { if (near) pen.turned(s, '#fff', x, y, z, [[r, 0], [r * 0.75, r * 0.7], [0, r * 0.9]], { seg: 6, ...{ x: { rz: -Math.PI / 2 }, '-x': { rz: Math.PI / 2 }, y: {}, z: { rx: Math.PI / 2 }, '-z': { rx: -Math.PI / 2 } }[way] }); };
  /** A plank wheel with an iron tyre and hub, its axle along x, on side s (+1 or -1). */
  const wheel = (joint, x, r, z, s, w = 0.15) => {
    pen.turned(`${joint}:wood`, '#fff', x - w / 2, r, z, [[0, 0], [r - 0.03, 0], [r - 0.03, w], [0, w]], { seg: near ? 14 : far ? 7 : 10, rz: -Math.PI / 2 });
    if (far) return;
    pen.turned(`${joint}:iron`, '#fff', x - w / 2 - 0.005, r, z, [[r - 0.055, -0.004], [r, 0.012], [r, w - 0.002], [r - 0.055, w + 0.014]], { seg: near ? 14 : 9, rz: -Math.PI / 2 });
    pen.turned(`${joint}:iron`, '#fff', x + s * (w / 2 - 0.005), r, z, [[0.13, 0], [0.11, 0.07], [0.055, 0.09], [0, 0.095]], { seg: near ? 6 : 4, rz: -s * Math.PI / 2 });
    if (near) for (const e of [-0.19, 0.19]) board(`${joint}:wood_dark`, x + s * (w / 2 + 0.006), r, z + e, 0.035, Math.sqrt(r * r - e * e) * 1.75, 0.09, { b: 0 });
  };
  return { near, far, board, beam, bolt, wheel };
}

const R = RAM, L = R.hang.top - (R.log.y + R.log.r);
const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'chassis', parent: 'root', at: [0, R.sill.y, 0] },
  { name: 'ridge', parent: 'chassis', at: [0, R.ridge, 0] },
  { name: 'left', parent: 'chassis', at: [R.sill.x, R.sill.y, 0] }, { name: 'right', parent: 'chassis', at: [-R.sill.x, R.sill.y, 0] },
  { name: 'roof_left', parent: 'chassis', at: [R.eave.x, R.eave.y, 0] }, { name: 'roof_right', parent: 'chassis', at: [-R.eave.x, R.eave.y, 0] },
  { name: 'log', parent: 'root', at: [0, R.log.y, 0] },
  { name: 'rope_front', parent: 'root', at: [0, 0, 0] }, { name: 'rope_back', parent: 'root', at: [0, 0, 0] },
  { name: 'wheels_front', parent: 'root', at: [0, R.wheel.r, R.wheel.z] }, { name: 'wheels_back', parent: 'root', at: [0, R.wheel.r, -R.wheel.z] },
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

/** The ropes' angle from hanging straight, `t` seconds into one blow: forward is positive. */
export function ramSwing(t, T = RAM) {
  const S = T.swing;
  if (t <= S.drawn) return -S.back * ease(t / S.drawn);
  if (t <= S.loose) return -S.back;
  if (t <= T.hit) { const k = (t - S.loose) / (T.hit - S.loose); return -S.back + (S.back + S.forward) * k * k; }
  const u = t - T.hit, D = T.acts.swing.seconds - T.hit; return S.forward * Math.cos(u * 6.5) * (1 - ease(u / D));
}
/** Put the log at rope angle a, raised or dropped by dy, then hang both ropes from where the ridge beam is now. */
function hang(J, a, dy = 0, roll = 0, dx = 0) {
  J.move(ID.log, dx, L * (1 - Math.cos(a)) + dy, L * Math.sin(a)); J.turn(ID.log, 0, 0, roll);
  J.solve(0, ID.log);
  for (const [n, z] of [['rope_front', R.hang.z], ['rope_back', -R.hang.z]]) {
    const p = J.point(ID.ridge, 0, R.hang.top, z, A), q = J.point(ID.log, 0, R.log.y + R.log.r, z, B); J.span(ID[n], q[0], q[1], q[2], p[0], p[1], p[2]); // from the log up, so it never points straight down
  }
}
const A = [0, 0, 0], B = [0, 0, 0];
const POSE = {
  ready(J, c) { hang(J, 0.018 * Math.sin((c.t / R.acts.ready.seconds) * TAU)); },
  swing(J, c) {
    const D = R.acts.swing.seconds, t = c.t % D, u = t - R.hit;
    if (u > 0) { const j = Math.sin(u * 30) * Math.exp(-u * 7) * (1 - ease(u / (D - R.hit))); J.turn(ID.chassis, 0.016 * j); J.move(ID.chassis, 0, 0, 0.07 * j); J.turn(ID.roof_left, 0, 0, 0.03 * j); J.turn(ID.roof_right, 0, 0, -0.03 * j); }
    hang(J, ramSwing(t));
  },
  roll(J, c) { const b = Math.sin(c.dist * 4.3); J.turn(ID.chassis, 0.004 * b, 0, 0.006 * Math.sin(c.dist * 2.9)); hang(J, 0.06 * Math.sin(c.dist * 2.1)); },
  wreck(J, c) {
    const f = Math.min(1, c.t / 1.15) ** 2, set = c.t > 1.15 && c.t < 2.2 ? Math.sin((c.t - 1.15) * 20) * Math.exp(-(c.t - 1.15) * 6) * 0.04 * (1 - part(c.t, 1.8, 2.2)) : 0;
    const fall = Math.min(1, c.t / 1) ** 2, down = Math.min(1, Math.max(0, (c.t - 0.12) / 0.55)) ** 2;
    J.turn(ID.left, 0.05 * f, 0, -1.3 * f + set); J.turn(ID.right, -0.07 * f, 0, 1.42 * f - set);
    J.turn(ID.roof_left, 0.03 * f, 0.07 * f, 0.93 * f - set); J.move(ID.roof_left, 0.5 * f, -0.74 * f, 0.12 * f);
    J.turn(ID.roof_right, -0.02 * f, 0.02 * f, -1.01 * f + set); J.move(ID.roof_right, -0.46 * f, -0.82 * f, -0.2 * f);
    J.turn(ID.ridge, 0.04 * fall, 0.09 * fall, -0.12 * fall + set); J.move(ID.ridge, -0.22 * fall, -2.4 * fall, 0);
    hang(J, 0.09 * part(c.t, 0, 1.2), lerp(0, R.log.r + 0.01 - R.log.y, down), 0.5 * down, 0.1 * down);
  },
};

function draw(pen, level) {
  const { near, far, board, beam, bolt, wheel } = siegeTimber(pen, level), T = R, sx = T.sill.x, sy = T.sill.y, H = T.length / 2, P = T.posts, E = T.eave;
  // the chassis: two sills, cross timbers, two axles
  for (const s of [-1, 1]) {
    board('chassis:wood', s * sx, sy, 0.02 * s, 0.28, 0.3, T.length - 0.1);
    if (!far) for (const z of [-2.6, 2.6]) { board('chassis:iron', s * sx, sy, z, 0.31, 0.33, 0.09, { b: 0.01 }); bolt('chassis:iron', s * (sx + 0.155), sy, z, s > 0 ? 'x' : '-x'); }
  }
  if (!far) for (const z of [-2.82, -0.95, 0.95, 2.82]) board('chassis:wood_dark', 0, sy - 0.05, z, sx * 2 + 0.34, 0.17, 0.2);
  for (const [n, z] of [['wheels_front', T.wheel.z], ['wheels_back', -T.wheel.z]]) {
    if (!far) pen.rod(`${n}:wood_dark`, '#fff', [-T.wheel.x, T.wheel.r, z], [T.wheel.x, T.wheel.r, z], 0.08, { seg: near ? 8 : 5 });
    for (const s of [-1, 1]) wheel(n, s * T.wheel.x, T.wheel.r, z, s, 0.17);
  }
  // each side: three leaning posts, the plate they carry, braces
  for (const [n, s] of [['left', 1], ['right', -1]]) {
    for (const z of far ? [-P.z, P.z] : [-P.z, 0, P.z]) beam(`${n}:wood`, [s * sx, sy + 0.08, z], [s * P.top.x, P.top.y, z], 0.2, 0.22);
    board(`${n}:wood_pale`, s * P.top.x, P.top.y, 0, 0.2, 0.17, T.length - 0.16, { k: 0.95 });
    if (far) continue;
    for (const e of [-1, 1]) {
      beam(`${n}:wood_dark`, [s * (sx + 0.01), 1.3, e * (P.z - 0.05)], [s * (P.top.x + 0.01), P.top.y - 0.06, e * (P.z - 0.75)], 0.11, 0.12);
      beam(`${n}:wood_dark`, [s * (sx + 0.01), 1.3, e * 0.05], [s * (P.top.x + 0.01), P.top.y - 0.06, e * 0.75], 0.11, 0.12);
    }
    for (const z of [-P.z, 0, P.z]) {
      bolt(`${n}:iron`, s * (P.top.x + 0.105), P.top.y, z, s > 0 ? 'x' : '-x', 0.05);
      if (near) { board(`${n}:iron`, s * (sx + 0.012), sy + 0.26, z, 0.24, 0.12, 0.25, { b: 0.008, corners: false }); bolt(`${n}:iron`, s * (sx + 0.13), sy + 0.26, z, s > 0 ? 'x' : '-x'); }
    }
  }
  // the gables: tie beams, king posts and the ridge beam the log hangs from
  for (const e of far ? [] : [-1, 1]) {
    const z = e * P.z;
    board('ridge:wood', 0, P.top.y + 0.04, z, P.top.x * 2 + 0.2, 0.16, 0.16);
    beam('ridge:wood_dark', [0, P.top.y + 0.1, z], [0, T.ridge - 0.25, z], 0.15, 0.15);
  }
  board('ridge:wood_dark', 0, T.ridge - 0.19, 0.04, 0.22, 0.24, T.roof + 0.4);
  if (!far) for (const z of [-T.hang.z, T.hang.z]) {
    pen.turned('ridge:rope', '#fff', 0, T.hang.top + 0.11, z, [[0.14, -0.07], [0.18, 0], [0.14, 0.07]], { seg: near ? 10 : 6, rx: Math.PI / 2 });
  }
  // the roof: a plank backing on rafters, three rows of overlapping hides, a ridge cap
  const rise = T.ridge - E.y, slope = Math.hypot(E.x, rise), tilt = Math.atan2(rise, E.x);
  for (const [n, s] of [['roof_left', 1], ['roof_right', -1]]) {
    const at = (v, out, z) => [s * (E.x * (1 - v) + out * Math.sin(tilt)), E.y + rise * v + out * Math.cos(tilt), z]; // v up the slope, out from it
    const mid = at(0.5, 0, 0);
    board(`${n}:wood_dark`, mid[0], mid[1], 0, slope, 0.07, T.roof - 0.08, { rz: -s * tilt, long: 2 });
    if (!far) {
      for (const z of [-P.z, P.z]) beam(`${n}:wood`, at(-0.06, -0.09, z), at(0.97, -0.09, z), 0.16, 0.15);
      const rows = 3, cols = near ? 5 : 3, w = (T.roof + 0.14) / cols;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const tone = ['hide', 'wood', 'wood_pale', 'hide', 'wood_dark'][(q * 2 + r * 3 + (s > 0 ? 0 : 1)) % 5], z0 = -T.roof / 2 - 0.07 + q * w - (r % 2) * 0.12 + 0.06, v0 = r / rows - 0.03 - pen.R() * 0.035, v1 = Math.min(1, (r + 1) / rows + 0.09), hem = [pen.R(), pen.R(), pen.R(), pen.R(), pen.R()];
        const wide = w + 0.05, lift = 0.085 + pen.R() * 0.012 + (q % 2) * 0.008;
        pen.sheet(`${n}:${tone}`, '#fff', (u, v) => { const k = s > 0 ? 1 - u : u, i = Math.min(3, Math.floor(k * 4)), h = lerp(hem[i], hem[i + 1], k * 4 - i); return at(lerp(v0 - h * 0.1, v1, v), lift - v * 0.038 + Math.sin(k * Math.PI) * 0.014 * (1 - v), z0 + k * wide); }, { nu: near ? 4 : 1, nv: 1, one: true });
        if (near && r < 2) for (const k of [0.5]) { const p = at(v0 + 0.05, lift + 0.004, z0 + k * wide); pen.turned(`${n}:iron`, '#fff', p[0], p[1], p[2], [[0.034, 0], [0, 0.028]], { seg: 5, rz: -s * tilt }); }
      }
      const c = at(1, 0.11, 0); board(`${n}:team`, c[0] + s * 0.14, c[1] - 0.13, 0, 0.44, 0.08, T.roof + 0.24, { rz: -s * tilt, long: 2 });
    } else {
      const p = at(0.5, 0.06, 0); board(`${n}:hide`, p[0], p[1], 0, slope * 0.94, 0.05, T.roof + 0.06, { rz: -s * tilt, long: 2 });
    }
    // shields hung along the eave, in the side's own colour
    const S = T.shields;
    for (const z of far ? [-1.6, 0, 1.6] : S.z) {
      const x = s * (E.x + 0.09);
      if (far) { board(`${n}:team`, x, S.y, z, 0.1, S.r * 1.9, S.r * 2.1); continue; }
      pen.turned(`${n}:team`, '#fff', x - s * 0.04, S.y, z, [[0, 0], [S.r, 0], [S.r, 0.05], [S.r * 0.6, 0.11], [0, 0.135]], { seg: near ? 10 : 8, rz: -s * Math.PI / 2 });
      pen.turned(`${n}:iron`, '#fff', x + s * 0.08, S.y, z, [[0.1, 0], [0.075, 0.055], [0, 0.075]], { seg: near ? 6 : 4, rz: -s * Math.PI / 2 });
    }
  }
  // the log, bound in iron, with the ram's head on its front end
  const G = T.log, len = G.front - G.back;
  pen.turned('log:wood', '#fff', 0, G.y, G.back, [[0, 0], [G.r * 0.9, 0], [G.r, 0.08], [G.r * 0.97, len], [0, len]], { seg: near ? 12 : far ? 5 : 8, rx: Math.PI / 2 });
  if (!far) for (const z of [G.back + 0.18, -T.hang.z - 0.14, -T.hang.z + 0.14, T.hang.z - 0.14, T.hang.z + 0.14, G.front - 0.22]) pen.turned('log:iron', '#fff', 0, G.y, z, [[G.r, -0.05], [G.r + 0.022, -0.035], [G.r + 0.022, 0.035], [G.r, 0.05]], { seg: near ? 10 : 7, rx: Math.PI / 2 });
  if (near) for (const z of [-T.hang.z, T.hang.z]) pen.turned('log:rope', '#fff', 0, G.y, z, [[G.r, -0.07], [G.r + 0.035, 0], [G.r, 0.07]], { seg: 10, rx: Math.PI / 2 });
  const f = G.front;
  if (far) { board('log:team', 0, G.y + 0.04, f + 0.3, 0.6, 0.66, 0.66); return; }
  pen.turned('log:iron', '#fff', 0, G.y, f - 0.04, [[G.r + 0.03, 0], [G.r + 0.055, 0.07], [G.r + 0.01, 0.15]], { seg: near ? 14 : 8, rx: Math.PI / 2 });
  pen.cushion('log:team', '#fff', 0, G.y + 0.05, f + 0.3, 0.56, 0.6, 0.56, { seg: near ? 12 : 8, e: 0.55, ey: 0.7 });                    // skull
  pen.cushion('log:team', '#fff', 0, G.y - 0.08, f + 0.6, 0.36, 0.34, 0.42, { seg: near ? 10 : 6, e: 0.5, ey: 0.7, rx: 0.28 });         // muzzle
  board('log:iron', 0, G.y + 0.2, f + 0.52, 0.2, 0.3, 0.1, { rx: -0.75, b: 0.03 });                                                    // brow plate
  if (near) for (const s of [-1, 1]) { pen.cushion('log:iron', '#fff', s * 0.22, G.y + 0.1, f + 0.52, 0.09, 0.08, 0.09, { seg: 6, e: 1, ey: 1 }); bolt('log:iron', s * 0.07, G.y - 0.07, f + 0.81, 'z', 0.035); }
  for (const s of [-1, 1]) { // horns: curled back, down and round, tapering
    const n = near ? 9 : 5, p = (k) => { const a = 1.25 + k * 4.9, r = 0.27 - 0.15 * k; return [s * (0.24 + 0.17 * k), G.y + 0.09 + r * Math.sin(a), f + 0.24 + r * Math.cos(a)]; };
    for (let i = 0; i < n; i++) pen.rod('log:wood_pale', '#fff', p(i / n), p((i + 1.12) / n), 0.095 - 0.07 * (i / n), { r1: 0.095 - 0.07 * ((i + 1) / n), seg: near ? 6 : 4 });
  }
}

function drawRopes(pen, level) {
  for (const n of ['rope_front', 'rope_back']) pen.rod(`${n}:rope`, '#fff', [0, 0, 0], [0, 1, 0], level === 2 ? 0.06 : R.hang.rope, { seg: level === 0 ? 7 : 4 });
}

export const ram = {
  name: 'ram', radius: 4.2, seed: 5, joints: JOINTS, acts: RAM.acts,
  draw(pen, level) { draw(pen, level); drawRopes(pen, level); },
  anchors: {
    head: { joint: 'log', at: [0, R.log.y - 0.06, R.log.front + 0.82] },
    ...Object.fromEntries([1.7, 0, -1.7].flatMap((z, i) => [[`crew_${i * 2 + 1}`, { joint: 'root', at: [0.7, 0, z] }], [`crew_${i * 2 + 2}`, { joint: 'root', at: [-0.7, 0, z] }]])),
  },
  pose(J, c) {
    POSE[c.act](J, c);
    const w = c.dist / R.wheel.r; J.turn(ID.wheels_front, w); J.turn(ID.wheels_back, w);
  },
};
