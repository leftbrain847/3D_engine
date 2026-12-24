// Low-poly pieces for the toy soldiers: a mesh that collects lofts, and the weapons, shields and hats made from them.
// Used by the bake only; a game loads the baked files. Pure (no three.js).
//
//   const m = createMesh(); spear(m, 0, bone)   // level 0 near, 1 middle, 2 far
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const V3 = { add, sub, mul, dot, cross, norm };

/** A mesh in the making: verts [{ p, b: [bone, bone], w (share of the first), tone }], tris [[i, j, k]]. */
export function createMesh() { return { verts: [], tris: [] }; }

/** Weights as { b, w } from [[bone, share], ...]: the two largest, made to add to one. */
export function skin(list) {
  const s = list.filter((x) => x[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (s.length === 1) return { b: [s[0][0], s[0][0]], w: 1 };
  return { b: [s[0][0], s[1][0]], w: s[0][1] / (s[0][1] + s[1][1]) };
}

/** One closed outline: n points of a superellipse (e 2 round, larger boxier) round c, half-widths along u and v. */
export function outline(r, n) {
  const out = [], e = r.e ?? 2, turn = r.turn ?? Math.PI / n;
  for (let k = 0; k < n; k++) {
    const a = turn + (2 * Math.PI * k) / n, c = Math.cos(a), s = Math.sin(a);
    out.push(add(r.c, add(mul(r.u, Math.sign(c) * Math.abs(c) ** (2 / e)), mul(r.v, Math.sign(s) * Math.abs(s) ** (2 / e)))));
  }
  return out;
}

/**
 * A surface through rings, each { c, u, v (half-width vectors), e, tone, skin: [[bone, share]] or (point) -> list }.
 * o.cap: [start, end] closes an end with a fan; o.points(ring, k, p) may move a point. Faces are turned to look out.
 * A ring repeated in place makes a crease (its normals are not shared across).
 */
export function loft(mesh, rings, n, o = {}) {
  const base = mesh.verts.length, first = mesh.tris.length, cap = o.cap ?? [true, true];
  const vert = (p, r, k) => mesh.verts.push({ p, ...skin(typeof r.skin === 'function' ? r.skin(p) : r.skin), tone: o.tone ? o.tone(r, k) : r.tone }) - 1;
  const ids = rings.map((r) => outline(r, n).map((p, k) => vert(o.points ? o.points(r, k, p) : p, r, k)));
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
    const a = ids[i][k], b = ids[i][(k + 1) % n], c = ids[i + 1][(k + 1) % n], d = ids[i + 1][k];
    mesh.tris.push([a, b, c], [a, c, d]);
  }
  for (const [end, on] of [[0, cap[0]], [rings.length - 1, cap[1]]]) {
    if (!on) continue;
    const ring = ids[end];
    for (let k = 1; k + 1 < n; k++) mesh.tris.push(end ? [ring[0], ring[k], ring[k + 1]] : [ring[0], ring[k + 1], ring[k]]);
  }
  // turn it outward: the volume the faces enclose (an open end counts as flat) must come out positive
  let vol = 0; const o0 = mesh.verts[base].p;
  for (let t = first; t < mesh.tris.length; t++) { const [a, b, c] = mesh.tris[t].map((i) => sub(mesh.verts[i].p, o0)); vol += dot(a, cross(b, c)); }
  if (vol < 0) for (let t = first; t < mesh.tris.length; t++) mesh.tris[t].reverse();
  // drop slivers where a ring closed to a point
  for (let t = mesh.tris.length - 1; t >= first; t--) { const [a, b, c] = mesh.tris[t].map((i) => mesh.verts[i].p); if (Math.hypot(...cross(sub(b, a), sub(c, a))) < 1e-7) mesh.tris.splice(t, 1); }
}

/** Ring round an axis: centre c, axis direction d, half-widths a and b (a along `side`). */
export function ring(c, d, a, b, o = {}) {
  const z = norm(d), s = o.side ?? (Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), u = norm(sub(s, mul(z, dot(s, z)))), v = cross(z, u);
  return { c, u: mul(u, a), v: mul(v, b), e: o.e, tone: o.tone, skin: o.skin, turn: o.turn };
}

/** A straight bar from a to b with radius r (r2 at b). */
export function rod(mesh, a, b, r, r2, n, tone, bones, o = {}) {
  const d = sub(b, a), s = { tone, skin: bones, side: o.side };
  loft(mesh, [ring(a, d, r, r, s), ring(b, d, r2, r2, s)], n, { cap: o.cap });
}

const G = CASTLE_SOLDIERS.big.gear, T = CASTLE_SOLDIERS.tone;
const at = (bone) => [[bone, 1]];

/** A spear: grip at the origin, point up +y. */
export function spear(m, level, bone) {
  const s = at(bone), butt = -0.98, neck = 1.36, tip = 1.72, W = CASTLE_SOLDIERS.thick[level], r = 0.028 * G * W;
  if (level === 2) { loft(m, [ring([0, butt, 0], [0, 1, 0], r, r, { tone: T.wood, skin: s }), ring([0, neck, 0], [0, 1, 0], r, r, { tone: T.wood, skin: s }), ring([0, tip, 0], [0, 1, 0], 0.004, 0.004, { tone: T.blade, skin: s })], 3, { cap: [false, false] }); return; }
  // near, the shaft is waisted to the grip the fingers close on
  if (!level) loft(m, [[butt, r], [-0.092, r], [-0.062, CASTLE_SOLDIERS.grip], [0.062, CASTLE_SOLDIERS.grip], [0.092, r], [neck, r * 0.92]].map(([y, a]) => ring([0, y, 0], [0, 1, 0], a, a, { tone: T.wood, skin: s })), 5, { cap: [true, false] });
  else rod(m, [0, butt, 0], [0, neck, 0], r, r * 0.92, 4, T.wood, s, { cap: [false, false] });
  if (!level) rod(m, [0, neck - 0.09, 0], [0, neck + 0.02, 0], r * 1.35, r * 1.25, 6, T.hilt, s);
  const leaf = (y, a, b) => ring([0, y, 0], [0, 1, 0], a * G * (0.5 + W / 2), b * G * W, { tone: T.blade, skin: s, side: [1, 0, 0], e: 1.1, turn: 0 });
  loft(m, level ? [leaf(neck, 0.02, 0.02), leaf(neck + 0.12, 0.066, 0.022), leaf(tip, 0.002, 0.002)] : [leaf(neck, 0.022, 0.022), leaf(neck + 0.08, 0.06, 0.022), leaf(neck + 0.16, 0.064, 0.02), leaf(tip, 0.002, 0.002)], 4, { cap: [true, false] });
}

/** An arming sword: grip at the origin, blade up +y, its width along x. */
export function sword(m, level, bone) {
  const s = at(bone), W = CASTLE_SOLDIERS.thick[level], flat = (y, a, b, tone = T.blade) => ring([0, y * G, 0], [0, 1, 0], a * G * (0.4 + 0.6 * W), b * G * W, { tone, skin: s, side: [1, 0, 0], e: 1.2, turn: 0 });
  if (level === 2) { loft(m, [flat(-0.08, 0.02, 0.02), flat(0.7, 0.045, 0.014), flat(0.92, 0.004, 0.004)], 3, { cap: [false, false] }); return; }
  loft(m, [flat(0.075, 0.042, 0.014), flat(0.66, 0.035, 0.012), flat(0.82, 0.002, 0.002)], 4, { cap: [false, false] });
  rod(m, [-0.125 * G, 0.075 * G, 0], [0.125 * G, 0.075 * G, 0], 0.022 * W, 0.022 * W, level ? 3 : 5, T.hilt, s);
  if (level) return;
  rod(m, [0, -0.085 * G, 0], [0, 0.07 * G, 0], CASTLE_SOLDIERS.grip, CASTLE_SOLDIERS.grip, 5, T.belt, s, { cap: [false, false] });
  loft(m, [flat(-0.14, 0.014, 0.014, T.hilt), flat(-0.11, 0.036, 0.026, T.hilt), flat(-0.08, 0.018, 0.018, T.hilt)], 6);
}

/** A heater shield: centre at the origin, face toward +z, top +y, curved round the body; a rim, a boss and a raised device
 *  ('cross' or 'chevron'), so no shield is blank. */
export function shield(m, level, bone, device = 'cross') {
  const s = at(bone), k = G * CASTLE_SOLDIERS.shield;
  // the outline, clockwise from the top left as seen from the front
  const full = [[-0.26, 0.31], [-0.13, 0.34], [0, 0.35], [0.13, 0.34], [0.26, 0.31], [0.255, 0.04], [0.16, -0.25], [0, -0.41], [-0.16, -0.25], [-0.255, 0.04]];
  const pts = (level ? [[-0.26, 0.32], [0, 0.345], [0.26, 0.32], [0.23, -0.08], [0, -0.41], [-0.23, -0.08]] : full).map(([x, y]) => [x * k, y * k]);
  const bulge = (x) => -1.3 * x * x;
  const v = (x, y, z, tone) => m.verts.push({ p: [x, y, z + bulge(x)], ...skin(s), tone }) - 1;
  const n = pts.length, fan = (ids, c, front) => { for (let i = 0; i < n; i++) m.tris.push(front ? [c, ids[(i + 1) % n], ids[i]] : [c, ids[i], ids[(i + 1) % n]]); };
  // far: one triangle each way, a hand's breadth apart so neither shades the other
  if (level === 2) {
    // five corners, clockwise from the top left
    const five = (z) => [[-0.25, 0.32], [0.25, 0.32], [0.24, -0.04], [0, -0.41], [-0.24, -0.04]].map(([x, y]) => m.verts.push({ p: [x * k, y * k, z], ...skin(s), tone: T.shield }) - 1), f = five(0.028), r = five(-0.028);
    for (let i = 1; i + 1 < 5; i++) m.tris.push([f[0], f[i + 1], f[i]], [r[0], r[i], r[i + 1]]);
    return;
  }
  // the device: flat strips laid just proud of the face, in the full team colour
  const strip = (line) => { const ids = line.map(([a, b]) => [v(a[0] * k, a[1] * k, 0.042, T.device), v(b[0] * k, b[1] * k, 0.042, T.device)]); for (let i = 0; i + 1 < ids.length; i++) m.tris.push([ids[i][0], ids[i][1], ids[i + 1][1]], [ids[i][0], ids[i + 1][1], ids[i + 1][0]]); };
  // each strip is pairs of [first edge, second edge], run so that its face looks out
  const upright = () => strip([[[-0.035, 0.3], [0.035, 0.3]], [[-0.035, -0.31], [0.035, -0.31]]].map(([a, b]) => [b, a]));
  const across = () => strip((level ? [-0.2, 0, 0.2] : [-0.215, -0.11, 0, 0.11, 0.215]).map((x) => [[x, 0.045], [x, 0.115]]));
  const chevron = () => strip([[[-0.21, -0.09], [-0.21, 0.01]], [[-0.1, -0.02], [-0.1, 0.08]], [[0, 0.05], [0, 0.15]], [[0.1, -0.02], [0.1, 0.08]], [[0.21, -0.09], [0.21, 0.01]]].map(([a, b]) => [a, b]));
  const from = m.tris.length;
  if (device === 'cross') { upright(); across(); } else chevron();
  // every strip faces the front
  for (let i = from; i < m.tris.length; i++) { const [a, b, c] = m.tris[i].map((j) => m.verts[j].p); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) m.tris[i].reverse(); }
  if (level === 1) {
    const front = pts.map(([x, y]) => v(x, y, 0.022, T.shield)), back = pts.map(([x, y]) => v(x, y, -0.022, T.rim));
    for (let i = 1; i + 1 < n; i++) m.tris.push([front[0], front[i + 1], front[i]], [back[0], back[i], back[i + 1]]);
    return;
  }
  const inner = pts.map(([x, y]) => [x * 0.86, (y - 0.01) * 0.87 + 0.01]);
  // rim: a raised band; face: flat across its curve; back: flat
  const out0 = pts.map(([x, y]) => v(x, y, -0.016, T.rim)), rimA = pts.map(([x, y]) => v(x, y, 0.038, T.rim)), rimB = inner.map(([x, y]) => v(x, y, 0.038, T.rim));
  const face = inner.map(([x, y]) => v(x, y, 0.022, T.shield)), mid = v(0, 0.02, 0.026, T.shield), back = pts.map(([x, y]) => v(x, y, -0.016, T.rim)), bc = v(0, 0, -0.016, T.rim);
  const band = (a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.tris.push([a[i], b[i], b[j]], [a[i], b[j], a[j]]); } };
  band(out0, rimA); band(rimA, rimB); band(rimB, face); fan(face, mid, true); fan(back, bc, false);
  const boss = (z, r) => ring([0, 0.08 * k, z], [0, 0, 1], r, r, { tone: T.boss, skin: s, side: [1, 0, 0] });
  loft(m, [boss(0.036, 0.082), boss(0.072, 0.063), boss(0.096, 0.014)], 8, { cap: [false, true] });
}

/** A bow: grip at the origin, limbs along y, the target toward +z. String from the tips to the nocking point (bone `nock`). */
export const BOW = { half: 0.7, tip: -0.15, nock: -0.15 };
export function bow(m, level, bone, nock) {
  const s = at(bone), h = BOW.half, W = CASTLE_SOLDIERS.thick[level];
  const zAt = (t) => BOW.tip * t * t + (Math.abs(t) > 0.8 ? 0.05 * ((Math.abs(t) - 0.8) / 0.2) : 0);
  const seg = level === 2 ? [-1, 0, 1] : level ? [-1, -0.5, 0, 0.5, 1] : [-1, -0.78, -0.45, -0.1, 0.1, 0.45, 0.78, 1];
  loft(m, seg.map((t) => {
    const grip = Math.abs(t) <= 0.1, r = grip && !level ? CASTLE_SOLDIERS.grip / G : (grip ? 0.031 : 0.029 - 0.014 * Math.abs(t)) * W;
    // a D section: flat on the back, round toward the archer
    return ring([0, t * h, zAt(t)], [0, 1, 0], r * G, r * G * 0.85, { tone: grip ? T.belt : T.wood, skin: s, side: [1, 0, 0], e: 2.6, turn: 0 });
  }), level ? 3 : 5, { cap: [!level, !level] });
  const tipZ = zAt(1), rs = 0.0075 * W * (level ? 1.3 : 1);
  if (level === 2) {
    // far: the string is one ribbon, seen from the bow hand's side
    const p = (y, z) => m.verts.push({ p: [0, y, z], ...skin(s), tone: T.string }) - 1, a = p(h, tipZ - 0.022), b = p(h, tipZ + 0.022), c = p(-h, tipZ + 0.022), d = p(-h, tipZ - 0.022);
    m.tris.push([a, b, c], [a, c, d]);
    return;
  }
  for (const y of [-h, h]) {
    const tri = (c, b) => { const out = []; for (let k = 0; k < 3; k++) { const a = (2 * Math.PI * k) / 3; out.push(m.verts.push({ p: add(c, [rs * Math.cos(a), 0, rs * Math.sin(a)]), ...skin(at(b)), tone: T.string }) - 1); } return out; };
    const A = tri([0, y, tipZ], bone), B = tri([0, 0, BOW.nock], nock);
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; const q = y < 0 ? [[A[k], B[j], A[j]], [A[k], B[k], B[j]]] : [[A[k], A[j], B[j]], [A[k], B[j], B[k]]]; m.tris.push(...q); }
  }
}

/** An arrow: nock at the origin, flying toward +z. */
export function arrow(m, level, bone) {
  if (level === 2) return;
  const s = at(bone);
  const W = CASTLE_SOLDIERS.thick[level];
  rod(m, [0, 0, 0], [0, 0, 0.8], 0.012 * W, 0.012 * W, 3, T.wood, s, { cap: [false, false], side: [0, 1, 0] });
  rod(m, [0, 0, 0.78], [0, 0, 0.88], 0.028 * W, 0.001, level ? 3 : 4, T.blade, s, { cap: [true, false], side: [0, 1, 0] });
  if (level) return;
  for (const side of [[1, 0, 0], [0, 1, 0]]) { const f = (z, w) => ring([0, 0, z], [0, 0, 1], w, 0.003, { tone: T.fletch, skin: s, side, turn: 0 }); loft(m, [f(0.03, 0.04), f(0.16, 0.014)], 3, { cap: [true, false] }); }
}

/** A conical helm, or a kettle hat, over a head whose crown is at y `top` (body space), centred at (0, z). */
export function hat(m, level, kind, bone, top, z) {
  const s = at(bone), k = CASTLE_SOLDIERS.big.head;
  const r = (dy, rx, rz, tone = T.helm, dz = 0) => ring([0, top + dy * k, z + dz * k], [0, 1, 0], rx * k, rz * k, { tone, skin: s, side: [1, 0, 0] });
  if (level === 2) return;
  if (kind === 'kettle') {
    const rings = level ? [r(-0.085, 0.19, 0.2, T.brim), r(-0.055, 0.115, 0.125), r(0.045, 0.02, 0.02)] : [r(-0.092, 0.192, 0.202, T.brim), r(-0.074, 0.188, 0.198, T.brim), r(-0.05, 0.122, 0.132), r(-0.05, 0.122, 0.132), r(0.012, 0.1, 0.108), r(0.048, 0.056, 0.06), r(0.058, 0.004, 0.004)];
    loft(m, rings, level ? 6 : 12, { cap: [true, false] });
    return;
  }
  const rings = level ? [r(-0.085, 0.108, 0.126, T.brim), r(0, 0.092, 0.096), r(0.12, 0.004, 0.004)] : [r(-0.092, 0.101, 0.119, T.brim), r(-0.056, 0.099, 0.117, T.brim), r(-0.056, 0.095, 0.112), r(0.012, 0.092, 0.098), r(0.082, 0.047, 0.05), r(0.14, 0.004, 0.004)];
  loft(m, rings, level ? 6 : 10, { cap: [true, false] });
}

/** A quiver slung across the back, its arrows' feathers showing over the right shoulder. */
export function quiver(m, level, bone) {
  if (level === 2) return;
  const s = at(bone), a = [0.1, 1.08, -0.2], b = [-0.15, 1.52, -0.21], d = sub(b, a);
  rod(m, a, b, 0.052, 0.07, level ? 4 : 6, T.quiver, s, { side: [1, 0, 0] });
  if (level) { rod(m, b, add(b, mul(norm(d), 0.13)), 0.05, 0.03, 3, T.fletch, s); return; }
  rod(m, add(a, mul(d, 0.93)), b, 0.078, 0.078, 6, T.belt, s, { side: [1, 0, 0], cap: [false, false] });
  for (const [x, z, l] of [[0.028, 0.02, 0.17], [-0.025, -0.02, 0.14]]) {
    const p = add(b, [x, 0, z]), q = add(p, mul(norm(d), l));
    rod(m, p, q, 0.008, 0.008, 3, T.wood, s, { cap: [false, false] });
    const f = (t, w) => ring(add(p, mul(norm(d), t)), d, w, 0.006, { tone: T.fletch, skin: s, side: [1, 0.4, 0] });
    loft(m, [f(l - 0.085, 0.012), f(l - 0.04, 0.03), f(l, 0.012)], 4);
  }
}
