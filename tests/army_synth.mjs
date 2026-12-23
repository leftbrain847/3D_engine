// Made-up army data in the baked format (army.json + army.bin), for the tests and tools/army_lab.html: a moulded little
// man of four bones (body, weapon arm, two legs) with a few clips, in two kinds. Pure; not a test file itself.
//   const { json, buffer } = synthArmy();

const UNIT = 1 / 8192, FPS = 30;
export const SYNTH_BONES = ['body', 'arm_r', 'leg_l', 'leg_r'];
const PIVOT = [[0, 0.92, 0], [-0.23, 1.42, 0], [0.11, 0.92, 0], [-0.11, 0.92, 0]];

const qx = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], qy = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (q, v) => { const r = mul(mul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]); return [r[0], r[1], r[2]]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// a frame's pose: body lean/twist/lift and its fall, arm and leg swings (radians about x; minus is forward)
function pose({ lean = 0, twist = 0, lift = 0, arm = 0, legL = 0, legR = 0, fall = 0 }) {
  const fq = qx(-fall * Math.PI / 2), feet = [0, fall * 0.16, 0];
  const bq = mul(qy(twist), qx(lean)), bt = add(sub(PIVOT[0], turn(bq, PIVOT[0])), [0, lift, 0]);
  const local = [[bq, bt], null, null, null];
  const child = (i, q, parent) => {
    const t = sub(PIVOT[i], turn(q, PIVOT[i]));
    return parent ? [mul(parent[0], q), add(parent[1], turn(parent[0], t))] : [q, add(t, [0, lift, 0])];
  };
  local[1] = child(1, qx(arm), local[0]); local[2] = child(2, qx(legL)); local[3] = child(3, qx(legR));
  return local.map(([q, t]) => [mul(fq, q), add(turn(fq, t), feet)]);
}

const smooth = (u) => u * u * (3 - 2 * u);
const key = (u, keys) => { // keys: [[u, value]], eased between
  let i = 1; while (i < keys.length - 1 && u > keys[i][0]) i++;
  const [a, va] = keys[i - 1], [b, vb] = keys[i];
  return va + (vb - va) * smooth(Math.min(1, Math.max(0, (u - a) / (b - a || 1))));
};
const TAU = Math.PI * 2;
export const SYNTH_CLIPS = {
  hold: { frames: 60, loop: true, speed: 0, at: (u) => ({ arm: -0.55 + 0.04 * Math.sin(u * TAU), lift: 0.008 * Math.sin(u * TAU), twist: 0.05 * Math.sin(u * TAU) }) },
  march: { frames: 30, loop: true, speed: 1.3, at: (u) => ({ legL: 0.55 * Math.sin(u * TAU), legR: -0.55 * Math.sin(u * TAU), arm: -0.45, lift: 0.035 * Math.abs(Math.cos(u * TAU)) - 0.02 }) },
  run: { frames: 20, loop: true, speed: 3, at: (u) => ({ legL: 0.95 * Math.sin(u * TAU), legR: -0.95 * Math.sin(u * TAU), arm: -1.25, lean: 0.28, lift: 0.08 * Math.abs(Math.cos(u * TAU)) - 0.03 }) },
  attack_a: { frames: 33, loop: false, speed: 0, events: { strike: 0.5 }, at: (u) => ({ arm: key(u, [[0, -0.55], [0.35, 0.4], [0.48, -1.7], [0.65, -1.6], [1, -0.55]]), twist: key(u, [[0, 0], [0.35, -0.5], [0.48, 0.35], [1, 0]]), lean: key(u, [[0, 0], [0.35, -0.1], [0.48, 0.3], [1, 0]]), legL: key(u, [[0, 0], [0.48, -0.5], [1, 0]]), legR: key(u, [[0, 0], [0.48, 0.35], [1, 0]]) }) },
  attack_b: { frames: 30, loop: false, speed: 0, events: { strike: 0.53 }, at: (u) => ({ arm: key(u, [[0, -0.55], [0.4, -2.8], [0.55, -0.8], [0.7, -0.7], [1, -0.55]]), twist: key(u, [[0, 0], [0.4, -0.35], [0.55, 0.25], [1, 0]]), lean: key(u, [[0, 0], [0.4, -0.2], [0.55, 0.35], [1, 0]]), legL: key(u, [[0, 0], [0.55, -0.45], [1, 0]]), legR: key(u, [[0, 0], [0.55, 0.25], [1, 0]]) }) },
  hit: { frames: 12, loop: false, speed: 0, at: (u) => ({ lean: key(u, [[0, 0], [0.3, -0.45], [1, 0]]), arm: key(u, [[0, -0.55], [0.3, -0.1], [1, -0.55]]) }) },
  fall: { frames: 30, loop: false, speed: 0, at: (u) => ({ fall: key(u, [[0, 0], [0.75, 1], [1, 1]]), arm: key(u, [[0, -0.55], [0.3, -2.4], [1, -2.9]]), legL: key(u, [[0, 0], [0.5, -0.5], [1, -0.12]]), legR: key(u, [[0, 0], [0.5, -0.2], [1, 0.1]]) }) },
};

// Lathed, squashed shapes along y (or x/z). bone: (y) => [bone0, bone1, weight0]
function builder() {
  const v = [], idx = [];
  const vert = (p, n, b, tone, ao) => (v.push({ p, n, b, tone, ao }), v.length - 1);
  return {
    v, idx,
    /** rings: [y, rx, rz]; centre [x, z]; ends closed to a point. */
    lathe(rings, sides, [cx, cz], bone, tone = 1) {
      const base = v.length, R = rings.length;
      for (let i = 0; i < R; i++) {
        const [y, rx, rz] = rings[i], a = rings[Math.max(0, i - 1)], c = rings[Math.min(R - 1, i + 1)];
        const slope = (c[1] - a[1]) / (Math.abs(c[0] - a[0]) || 1e-3);
        for (let s = 0; s < sides; s++) {
          const t = (s / sides) * TAU, sn = Math.sin(t), cs = Math.cos(t), n = [sn / Math.max(rx, 0.02), -slope / Math.max(rx, 0.02), cs / Math.max(rz, 0.02)], l = Math.hypot(...n);
          vert([cx + sn * rx, y, cz + cs * rz], n.map((q) => q / l), bone(y), tone, Math.min(1, 0.45 + y * 0.5));
        }
      }
      for (let i = 0; i < R - 1; i++) for (let s = 0; s < sides; s++) {
        const a = base + i * sides + s, b = base + i * sides + ((s + 1) % sides), c = a + sides, d = b + sides;
        idx.push(a, b, d, a, d, c);
      }
      for (const [i, up] of [[0, -1], [R - 1, 1]]) {
        const [y] = rings[i], m = vert([cx, y, cz], [0, up, 0], bone(y), tone, Math.min(1, 0.45 + y * 0.5));
        for (let s = 0; s < sides; s++) { const a = base + i * sides + s, b = base + i * sides + ((s + 1) % sides); if (up > 0) idx.push(a, b, m); else idx.push(b, a, m); }
      }
    },
  };
}

const rigid = (b) => () => [b, b, 1];
const skirt = (leg) => (y) => (y > 0.98 ? [0, 0, 1] : y > 0.8 ? [0, leg, (y - 0.8) / 0.18] : [leg, leg, 1]);

function man(level, kind) {
  const b = builder(), sides = [12, 5, 3][level], few = level === 2;
  const pick = (rings) => (level === 0 ? rings : level === 1 ? rings.filter((_, i) => i % 2 === 0 || i === rings.length - 1) : [rings[0], rings[rings.length - 1]]);
  for (const [bone, x] of [[2, 0.11], [3, -0.11]]) {
    if (few) b.lathe([[0, 0.09, 0.11], [0.95, 0.1, 0.1]], 3, [x, 0], rigid(bone), 0.8);
    else {
      b.lathe(pick([[0.1, 0.06, 0.065], [0.3, 0.085, 0.09], [0.5, 0.068, 0.075], [0.7, 0.092, 0.095], [0.95, 0.105, 0.105]]), sides, [x, 0], skirt(bone), 0.85);
      b.lathe(pick([[0, 0.085, 0.14], [0.06, 0.09, 0.145], [0.13, 0.06, 0.08]]), sides, [x, 0.035], rigid(bone), 0.55);
    }
  }
  if (few) b.lathe([[0.75, 0.21, 0.15], [1.5, 0.23, 0.15]], 4, [0, 0], rigid(0), 1);
  else b.lathe(pick([[0.72, 0.23, 0.17], [0.9, 0.19, 0.14], [1.0, 0.165, 0.12], [1.02, 0.175, 0.128], [1.2, 0.19, 0.135], [1.38, 0.23, 0.14], [1.47, 0.19, 0.11], [1.52, 0.07, 0.07]]), sides, [0, 0], (y) => (y < 0.8 ? [0, 0, 1] : [0, 0, 1]), 1);
  if (level === 0) b.lathe([[0.99, 0.19, 0.142], [1.05, 0.19, 0.142]], sides, [0, 0], rigid(0), 0.55);
  if (!few) b.lathe(pick([[1.49, 0.06, 0.06], [1.55, 0.1, 0.105], [1.63, 0.115, 0.12], [1.72, 0.1, 0.11]]), sides, [0, 0.01], rigid(0), 1);
  b.lathe(few ? [[1.55, 0.13, 0.13], [1.86, 0.02, 0.02]] : pick([[1.66, 0.14, 0.145], [1.69, 0.128, 0.132], [1.77, 0.098, 0.1], [1.84, 0.05, 0.05], [1.87, 0.012, 0.012]]), sides, [0, 0.005], rigid(0), 0.7);
  if (!few) b.lathe(pick([[0.85, 0.05, 0.055], [0.98, 0.06, 0.065], [1.15, 0.05, 0.055], [1.3, 0.065, 0.07], [1.45, 0.085, 0.085]]), sides, [0.27, 0], rigid(0), 1);
  b.lathe(few ? [[0.9, 0.06, 0.06], [1.47, 0.08, 0.08]] : pick([[0.88, 0.052, 0.052], [0.96, 0.042, 0.042], [1.12, 0.056, 0.056], [1.3, 0.06, 0.06], [1.47, 0.085, 0.085]]), few ? 3 : sides, [-0.27, 0], rigid(1), 1);
  if (level === 0) b.lathe([[0.82, 0.02, 0.02], [0.86, 0.06, 0.055], [0.92, 0.055, 0.05], [0.95, 0.03, 0.03]], sides, [-0.27, 0], rigid(1), 0.9);
  const long = kind === 'spear';
  b.lathe([[long ? 0.15 : 0.82, 0.028, 0.028], [long ? 2.15 : 1.55, 0.028, 0.028]], few ? 3 : 6, [-0.31, 0.08], rigid(1), 0.6);
  if (!few) b.lathe([[long ? 2.13 : 1.52, 0.02, 0.012], [long ? 2.25 : 1.6, 0.07, 0.02], [long ? 2.45 : 1.8, 0.005, 0.004]], 6, [-0.31, 0.08], rigid(1), 0.9);
  if (!few) b.lathe(pick([[0.8, 0.02, 0.012], [0.95, 0.17, 0.03], [1.2, 0.23, 0.045], [1.42, 0.22, 0.03], [1.46, 0.02, 0.012]]), sides, [0.3, 0.13], rigid(0), 0.82);
  return b;
}

export function synthArmy() {
  const chunks = [];
  let size = 0;
  const put = (bytes) => { const offset = size; chunks.push([offset, bytes]); size += Math.ceil(bytes.byteLength / 4) * 4; return offset; };
  const B = SYNTH_BONES.length, names = Object.keys(SYNTH_CLIPS), frames = names.reduce((a, n) => a + SYNTH_CLIPS[n].frames, 0);
  const poses = new Int16Array(frames * B * 8), clips = {};
  let f = 0; const last = SYNTH_BONES.map(() => [0, 0, 0, 1]);
  for (const name of names) {
    const c = SYNTH_CLIPS[name];
    clips[name] = { start: f, frames: c.frames, loop: c.loop, speed: c.speed, events: c.events ?? {} };
    for (let i = 0; i < c.frames; i++, f++) pose(c.at(i / (c.loop ? c.frames : c.frames - 1))).forEach(([q, t], b) => {
      const sign = q[0] * last[b][0] + q[1] * last[b][1] + q[2] * last[b][2] + q[3] * last[b][3] < 0 ? -1 : 1;
      last[b] = q.map((v) => v * sign);
      poses.set([...last[b].map((v) => Math.round(v * 32767)), ...t.map((v) => Math.round(v / UNIT)), 32767], (f * B + b) * 8);
    });
  }
  const posesAt = put(new Uint8Array(poses.buffer));
  const kinds = {};
  for (const kind of ['spear', 'sword']) {
    const lods = [0, 1, 2].map((level) => {
      const m = man(level, kind), bytes = new Uint8Array(m.v.length * 16), dv = new DataView(bytes.buffer);
      m.v.forEach((v, i) => {
        const o = i * 16;
        v.p.forEach((x, c) => dv.setInt16(o + c * 2, Math.round(x / UNIT), true));
        dv.setUint8(o + 6, v.b[0]); dv.setUint8(o + 7, v.b[1]);
        v.n.forEach((x, c) => dv.setInt8(o + 8 + c, Math.round(x * 127)));
        dv.setUint8(o + 11, Math.round(v.b[2] * 255)); dv.setUint8(o + 12, Math.round(v.ao * 255)); dv.setUint8(o + 13, Math.round(v.tone * 255));
      });
      return { verts: { offset: put(bytes), count: m.v.length }, index: { offset: put(new Uint8Array(new Uint16Array(m.idx).buffer)), count: m.idx.length } };
    });
    kinds[kind] = { height: 1.87, radius: 0.35, lods, actions: { hold: ['hold'], march: ['march'], run: ['run'], walk: ['march'], attack: ['attack_a', 'attack_b'], hit: ['hit'], fall: ['fall'] } };
  }
  const buffer = new ArrayBuffer(size);
  for (const [offset, bytes] of chunks) new Uint8Array(buffer).set(bytes, offset);
  return { json: { v: 1, fps: FPS, unit: UNIT, bones: SYNTH_BONES, frames, poses: { offset: posesAt }, clips, kinds }, buffer };
}
