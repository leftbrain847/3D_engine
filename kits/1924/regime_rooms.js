// Four more rooms for an occupied town, in the same way as the other 1924 layouts (interiors.js documents the toolkit T):
// a telegraph office, a barracks, a card room and a commander's quarters. Each has its stations (operator, bunks, players,
// the desk), its era pieces and a hiding place. Registered with the kit's other kinds. No kit.rng() calls: a room is the
// same for every seed.
import { wardrobe, screen, cabinet, flag } from './interiors.js';

const PI = Math.PI;
export const REGIME = { bunk: { w: 0.85, l: 1.95, low: 0.42, high: 1.42 }, locker: { w: 0.45, d: 0.5, h: 1.8 }, poker: { r: 1.15 }, bed: { w: 1.7, l: 2.05 } };

/** A two-storey iron bunk, its head at the wall (z0), blankets and pillows; spot `bunk_<i>` to sleep in the lower one. */
function bunk(kit, T, x, z0, i) {
  const B = REGIME.bunk, z = z0 + B.l / 2, posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => T.box(0.05, B.high + 0.35, 0.05, x + a * (B.w / 2), (B.high + 0.35) / 2, z + b * (B.l / 2 - 0.03)));
  const rails = [B.low, B.high].flatMap((y) => [T.box(B.w, 0.05, B.l, x, y - 0.06, z), T.box(B.w, 0.22, 0.03, x, y + 0.16, z0 + 0.03), T.box(B.w, 0.12, 0.03, x, y + 0.1, z0 + B.l - 0.03)]);
  kit.add('metal', T.merge([...posts, ...rails, ...[0.75, 1.05].map((y) => T.box(0.03, 0.03, 0.3, x + B.w / 2, y, z0 + B.l - 0.2))]));
  kit.add('fabric', T.merge([B.low, B.high].map((y) => T.box(B.w - 0.06, 0.12, B.l - 0.5, x, y + 0.03, z + 0.2)))); kit.add('ceiling', T.merge([B.low, B.high].flatMap((y) => [T.box(B.w - 0.06, 0.1, 0.5, x, y + 0.02, z0 + 0.32), T.box(B.w - 0.3, 0.1, 0.3, x, y + 0.11, z0 + 0.25)])));
  const f = kit.solid('bunk', x, z, 0, B.w, B.l, B.high + 0.35, { seat: { x, y: B.low + 0.1, z } }); kit.spot(`bunk_${i}`, 'sleep', f.seat, 0, { furniture: f });
}

export const regimeLayouts = {
  // The telegraph: a counter across the room, the operator's table with the set and its coil behind it, pigeonholes full of
  // forms, a wall clock, a bench for whoever waits.
  telegraph(kit, r, room, spec, T) {
    const cz = r.z0 + 2.7, len = r.x1 - r.x0 - 1.1, cx = r.x0 + len / 2; T.counter(kit, cx, cz, 0, len, 0.55, 1.05);
    kit.add('metal', T.merge(Array.from({ length: Math.floor(len / 0.14) }, (_, i) => T.cyl(0.01, 0.55, r.x0 + 0.1 + i * 0.14, 1.05, cz, 4)).filter((_, i) => i % 12 > 2))); kit.add('trim', T.box(len, 0.05, 0.06, cx, 1.62, cz));
    const tx = r.x0 + 1.5, tz = r.z0 + 0.85; T.table(kit, tx, tz, 1.5, 0.75); T.chair(kit, 'operator', tx, tz + 0.72, PI, 'work');
    kit.add('wood', T.merge([T.box(0.34, 0.05, 0.2, tx, 0.785, tz + 0.05), T.box(0.5, 0.34, 0.22, tx - 0.45, 0.93, tz - 0.2)])); // the key's board, the receiver's case
    kit.add('metal', T.merge([T.cyl(0.045, 0.09, tx - 0.06, 0.81, tz + 0.05, 10), T.cyl(0.045, 0.09, tx + 0.05, 0.81, tz + 0.05, 10), T.box(0.16, 0.02, 0.025, tx, 0.85, tz + 0.13), T.cyl(0.012, 0.05, tx, 0.86, tz + 0.18, 8), T.cyl(0.07, 0.03, tx + 0.5, 0.78, tz - 0.12, 12), ...[0, 1, 2].map((i) => T.cyl(0.03, 0.02, tx - 0.58 + i * 0.13, 1.1, tz - 0.2, 8))]));
    kit.add('ceiling', T.merge([T.box(0.22, 0.012, 0.3, tx + 0.42, 0.768, tz + 0.12), T.box(0.05, 0.004, 0.9, tx + 0.62, 0.764, tz)])); // forms and the paper tape
    const px = r.x1 - 1.2, cols = 7, rows = 5, w = 1.9, h = 1.3; kit.add('wood', T.merge([T.box(w, h, 0.03, px, 1.45, r.z0 + 0.03), ...Array.from({ length: cols + 1 }, (_, i) => T.box(0.025, h, 0.3, px - w / 2 + (i * w) / cols, 1.45, r.z0 + 0.16)), ...Array.from({ length: rows + 1 }, (_, i) => T.box(w, 0.025, 0.3, px, 0.8 + (i * h) / rows, r.z0 + 0.16)), T.box(w, 0.8, 0.45, px, 0.4, r.z0 + 0.23)]));
    kit.add('ceiling', T.merge(Array.from({ length: cols * rows }, (_, i) => i).filter((i) => (i * 7) % 5 !== 0).map((i) => T.box(0.18, 0.05 + ((i * 3) % 4) * 0.035, 0.2, px - w / 2 + ((i % cols) + 0.5) * (w / cols), 0.83 + Math.floor(i / cols) * (h / rows) + 0.03, r.z0 + 0.16)))); kit.solid('pigeonholes', px, r.z0 + 0.23, 0, w, 0.45, 2.1);
    kit.spot('window', 'stand', { x: cx, y: 0, z: cz + 0.8 }, PI); kit.spot('sorter', 'work', { x: px, y: 0, z: r.z0 + 0.95 }, PI);
    const b = T.bench(kit, r.x1 - 0.3, r.z1 - 0.9, -PI / 2, 1.5); kit.spot('waiting', 'sit', b.seat, -PI / 2, { furniture: b, from: -PI / 2 });
    wardrobe(kit, r, T, 'forms', [[r.x0 + 0.3, r.z1 - 0.7, PI / 2], [r.x0 + 0.3, cz + 1.2, PI / 2]]);
  },

  // The barracks: bunks along the back wall, lockers and a rifle rack down one side, a stove and a table with stools.
  barracks(kit, r, room, spec, T) {
    const B = REGIME.bunk, L = REGIME.locker, n = Math.max(2, Math.min(5, Math.floor((r.x1 - r.x0 + 0.5) / (B.w + 0.8)))), step = (r.x1 - r.x0 - B.w) / (n - 1);
    for (let i = 0; i < n; i++) bunk(kit, T, r.x0 + B.w / 2 + i * step, r.z0 + 0.05, i);
    const lz = r.z0 + B.l + 1.0, nl = Math.max(2, Math.min(4, Math.floor((r.z1 - lz) / L.w))); for (let i = 0; i < nl; i++) { const z = lz + i * (L.w + 0.02); kit.add('metal', T.box(L.d, L.h, L.w, r.x0 + L.d / 2, L.h / 2, z)); kit.add('trim', T.merge([T.box(0.02, 0.1, 0.02, r.x0 + L.d + 0.01, 1.0, z + 0.14), ...[1.45, 1.52, 1.59].map((y) => T.box(0.01, 0.02, 0.22, r.x0 + L.d + 0.005, y, z))])); }
    const k = kit.solid('lockers', r.x0 + L.d / 2, lz + ((nl - 1) * (L.w + 0.02)) / 2, PI / 2, nl * (L.w + 0.02), L.d, L.h); kit.spot('hide_locker', 'hide', { x: r.x0 + L.d + 0.5, y: 0, z: lz + 0.3 }, -PI / 2, { furniture: k });
    const rx = r.x1 - 0.18, rz = r.z1 - 0.9; kit.add('wood', T.merge([T.box(0.3, 0.12, 1.5, rx, 0.06, rz), T.box(0.12, 0.1, 1.5, rx + 0.06, 0.95, rz), ...[0, 1, 2, 3].flatMap((i) => [T.box(0.05, 0.75, 0.06, rx - 0.03, 0.5, rz - 0.55 + i * 0.36)])])); kit.add('metal', T.merge([0, 1, 2, 3].map((i) => T.cyl(0.012, 0.45, rx, 0.86, rz - 0.55 + i * 0.36, 6)))); kit.solid('rifle_rack', rx, rz, -PI / 2, 1.5, 0.36, 1.3);
    const tx = (r.x0 + r.x1) / 2 + 0.4, tz = r.z0 + B.l + 1.7; if (T.fits(kit, r, T.footprint(tx, tz, 0, 2.2, 1.2), 0.1)) { T.table(kit, tx, tz, 1.4, 0.75); T.stool(kit, 'mess_a', tx - 0.4, tz + 0.65, PI); T.stool(kit, 'mess_b', tx + 0.4, tz - 0.65, 0); kit.add('metal', T.merge([T.cyl(0.05, 0.08, tx - 0.3, 0.76, tz + 0.1, 8), T.cyl(0.05, 0.08, tx + 0.35, 0.76, tz - 0.12, 8), T.cyl(0.12, 0.03, tx + 0.02, 0.76, tz, 10)])); }
    kit.spot('corporal', 'stand', { x: r.x1 - 1.3, y: 0, z: r.z1 - 0.3 }, -PI / 2);
  },

  // The card room: a round table in lamp light with cards, chips and glasses, four chairs, a small bar and a screen.
  card_room(kit, r, room, spec, T) {
    const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2 + 0.2, R = REGIME.poker.r / 2 + 0.1;
    kit.add('wood', T.merge([T.cyl(R, 0.05, x, 0.71, z, 20), T.cyl(0.07, 0.72, x, 0, z, 8), T.cyl(0.35, 0.04, x, 0, z, 12)])); kit.add('goods', T.cyl(R - 0.08, 0.012, x, 0.757, z, 20)); kit.solid('table', x, z, 0, R * 2 * 0.8, R * 2 * 0.8, 0.76);
    const cards = [], chips = []; for (let i = 0; i < 4; i++) { const h = (i * PI) / 2 + 0.0, f = T.fwd(h), s = { x: f.z, z: -f.x }; T.chair(kit, `player_${i}`, x - f.x * (R + 0.34), z - f.z * (R + 0.34), h); for (let c = 0; c < 3; c++) cards.push(T.box(0.06, 0.003, 0.09, x - f.x * (R - 0.22) + s.x * (c - 1) * 0.055, 0.771 + c * 0.002, z - f.z * (R - 0.22) + s.z * (c - 1) * 0.055)); for (let c = 0; c < 2; c++) chips.push(T.cyl(0.02, 0.02 + ((i + c) % 3) * 0.02, x - f.x * (R - 0.3) + s.x * (0.16 + c * 0.05), 0.768, z - f.z * (R - 0.3) + s.z * (0.16 + c * 0.05), 8)); }
    kit.add('ceiling', T.merge([...cards, ...[[0.02, 0.05], [-0.06, -0.03], [0.09, -0.04]].map(([a, b]) => T.box(0.06, 0.003, 0.09, x + a, 0.771, z + b))])); kit.add('fabric', T.merge(chips));
    const bl = Math.min(2.4, r.x1 - r.x0 - 2.2), bx = r.x0 + 0.2 + bl / 2; T.counter(kit, bx, r.z0 + 1.15, 0, bl, 0.5, 1.05); T.shelf(kit, bx, r.z0 + 0.2, 0, bl, 0.3, 2.0, 4, spec.palette); kit.spot('barman', 'serve', { x: bx, y: 0, z: r.z0 + 0.62 }, 0);
    kit.spot('onlooker', 'stand', { x: x + R + 1.1, y: 0, z: z + 0.6 }, -PI / 2); screen(kit, r, T, 'cards', [[r.x1 - 0.5, r.z0 + 0.9, -PI / 2], [r.x0 + 0.5, r.z1 - 0.8, PI / 2]]);
  },

  // The commander's quarters: a wide desk under his colours, a bed, a map table, a wardrobe full of uniforms.
  quarters(kit, r, room, spec, T) {
    const D = { w: 1.9, d: 0.95 }, dx = (r.x0 + r.x1) / 2, dz = r.z0 + 1.55; kit.add('wood', T.merge([T.box(D.w, 0.06, D.d, dx, 0.75, dz), ...[-1, 1].map((s) => T.box(0.5, 0.72, D.d - 0.1, dx + s * (D.w / 2 - 0.27), 0.36, dz)), T.box(D.w - 1.1, 0.45, 0.04, dx, 0.5, dz + D.d / 2 - 0.08)])); kit.add('trim', T.merge([-1, 1].flatMap((s) => [0.18, 0.4, 0.6].map((y) => T.box(0.14, 0.025, 0.02, dx + s * (D.w / 2 - 0.27), y, dz + D.d / 2 - 0.04))))); kit.solid('desk', dx, dz, 0, D.w, D.d, 0.78);
    T.chair(kit, 'commander', dx, dz - 0.75, 0, 'work'); kit.add('fabric', T.box(1.1, 0.008, 0.55, dx, 0.784, dz)); kit.add('ceiling', T.merge([T.box(0.22, 0.012, 0.3, dx - 0.25, 0.795, dz), T.box(0.21, 0.05, 0.29, dx + 0.62, 0.81, dz - 0.1)])); kit.add('metal', T.merge([T.cyl(0.05, 0.05, dx + 0.35, 0.79, dz + 0.22, 10), T.cyl(0.09, 0.02, dx - 0.7, 0.78, dz - 0.15, 12), T.cyl(0.015, 0.3, dx - 0.7, 0.8, dz - 0.15, 6)])); kit.add('goods', T.cyl(0.13, 0.14, dx - 0.7, 1.08, dz - 0.15, 12));
    for (const s of [-1, 1]) flag(kit, r, T, dx + s * 1.5, r.z0 + 0.2);
    const Q = REGIME.bed, bx = r.x0 + Q.l / 2, bz = r.z1 - Q.w / 2 - 0.1; if (T.fits(kit, r, T.footprint(bx, bz, 0, Q.l, Q.w), 0.05)) { kit.add('wood', T.merge([T.box(Q.l, 0.3, Q.w, bx, 0.25, bz), T.box(0.07, 1.15, Q.w + 0.1, r.x0 + 0.035, 0.57, bz), T.box(0.06, 0.6, Q.w + 0.1, r.x0 + Q.l, 0.3, bz)])); kit.add('fabric', T.box(Q.l - 0.6, 0.2, Q.w - 0.04, bx + 0.25, 0.48, bz)); kit.add('ceiling', T.merge([T.box(0.6, 0.18, Q.w - 0.06, r.x0 + 0.4, 0.47, bz), ...[-1, 1].map((s) => T.box(0.35, 0.14, 0.6, r.x0 + 0.3, 0.6, bz + s * 0.38))])); const f = kit.solid('bed', bx, bz, 0, Q.l, Q.w, 0.6, { seat: { x: bx, y: 0.6, z: bz } }); kit.spot('bed', 'sleep', f.seat, PI / 2, { furniture: f }); }
    const mx = r.x1 - 1.0, mz = r.z1 - 0.95; if (T.fits(kit, r, T.footprint(mx, mz, 0, 1.3, 0.9), 0.05)) { T.table(kit, mx, mz, 1.3, 0.9); kit.add('goods', T.box(1.15, 0.006, 0.78, mx, 0.765, mz)); kit.add('metal', T.merge([[-0.3, 0.1], [0.05, -0.2], [0.35, 0.15]].map(([a, b]) => T.cyl(0.02, 0.06, mx + a, 0.768, mz + b, 6)))); kit.spot('map', 'work', { x: mx, y: 0, z: mz - 0.85 }, 0); }
    wardrobe(kit, r, T, 'uniforms', [[r.x1 - 0.3, r.z0 + 1.1, -PI / 2], [r.x0 + 0.3, r.z0 + 1.1, PI / 2]]); cabinet(kit, r, T, [[r.x0 + 0.3, r.z0 + 0.6, PI / 2]]);
    kit.spot('visitor', 'stand', { x: dx, y: 0, z: dz + 1.1 }, PI);
  },
};

export const regimeKinds = {
  telegraph: { layout: regimeLayouts.telegraph, tris: 30000, windowSides: ['front', 'left'] }, barracks: { layout: regimeLayouts.barracks, tris: 30000, windowSides: ['left', 'right'] },
  card_room: { layout: regimeLayouts.card_room, tris: 30000, windowSides: [] }, quarters: { layout: regimeLayouts.quarters, tris: 30000, windowSides: ['left', 'right'], window: { w: 1.1, sill: 0.8 } },
};
export const regimeRules = [{ words: ['telegraph', 'wireless'], kind: 'telegraph' }, { words: ['barracks', 'bunkhouse'], kind: 'barracks' }, { words: ['card_room', 'cards', 'casino'], kind: 'card_room' }, { words: ['quarters', 'commander'], kind: 'quarters' }];
