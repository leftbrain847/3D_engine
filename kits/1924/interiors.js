// 1924 interior kinds for interiors.js: a shop, a diner, a bar with a stage, an office (bank, city hall, precinct and
// newspaper variants), a home, a church with pews, a workshop, a tribunal (courtroom), a jail cell block, a residence
// kitchen, a dining room and a balcony, plus the words that pick them (interiorFor).
// Layouts get the engine's toolkit T (interiors.js documents it) and place furniture in region r; they import nothing from src/.
// Keep each layout's calls to kit.rng() in order: the same seed must give the same room.
import { fireplaceFootprint } from './fireplace.js';

const PI = Math.PI;

/** spec.fireplace: reserve a fireplace against a side wall (x on that wall, heading into the room); the game puts
 *  buildFireplace(THREE, flames) at the 'fireplace' furniture record. Returns the record or null when it won't fit. */
function reserveFireplace(kit, r, room, T, side, z) {
  const F = fireplaceFootprint(room.h), x = side < 0 ? r.x0 + F.d / 2 : r.x1 - F.d / 2, h = side < 0 ? PI / 2 : -PI / 2;
  if (!T.fits(kit, r, T.footprint(x, z, h, F.w, F.d), 0.05)) return null;
  const f = kit.solid('fireplace', x, z, h, F.w, F.d, F.h);
  kit.spot('hearth', 'stand', { x: x - side * (F.d / 2 + 0.55), y: 0, z }, h);
  return f;
}


// --- finished scenes (UAT 0.0.06, J 02:17): hiding places, era props and stations for the five game rooms --------------
// Placed after each layout's own pieces (no kit.rng() calls), so a seed's room keeps its furniture where it was.
export const FINISH = {
  wardrobe: { w: 1.0, d: 0.6, h: 2.0 }, // a hiding place: you step in and close the doors
  screen: { w: 1.5, d: 0.35, h: 1.8, panels: 3 }, // a folding screen: you stand behind it
  cabinet: { w: 0.5, d: 0.6, h: 1.3 }, // filing cabinet
  desk: { w: 1.3, d: 0.65 },
  flag: { h: 2.1, w: 0.7, fh: 0.45 },
  clearance: 0.1, // m kept round each new piece
};

/** The first of `tries` ([x, z, heading]) where a w x d piece fits, or null. */
function firstFit(kit, r, T, tries, w, d, pad = FINISH.clearance) {
  for (const [x, z, h] of tries) if (T.fits(kit, r, T.footprint(x, z, h, w, d), pad)) return [x, z, h];
  return null;
}
/** Against each wall, facing into the room: corner and mid-wall positions for a w x d piece. */
function wallTries(r, w, d) {
  const out = [];
  for (const f of [0.15, 0.85, 0.5, 0.3, 0.7]) {
    out.push([r.x0 + d / 2, r.z0 + (r.z1 - r.z0) * f, PI / 2], [r.x1 - d / 2, r.z0 + (r.z1 - r.z0) * f, -PI / 2]);
    out.push([r.x0 + (r.x1 - r.x0) * f, r.z0 + d / 2, 0]);
  }
  return out;
}
/** A wardrobe someone can hide in: body, doors, a cornice; spot `hide_<name>` in front of its doors. */
function wardrobe(kit, r, T, name, tries) {
  const W = FINISH.wardrobe, at = firstFit(kit, r, T, [...(tries || []), ...wallTries(r, W.w, W.d)], W.w, W.d); // the preferred places, then any wall
  if (!at) return null;
  const [x, z, h] = at, f = T.fwd(h), q = Math.abs(Math.sin(h)) > 0.5;
  const along = (u, v) => ({ x: x + (q ? 0 : u) + (q ? v * Math.sign(Math.sin(h)) : 0), z: z + (q ? u : 0) + (q ? 0 : v) });
  kit.add('wood', T.box(q ? W.d : W.w, W.h, q ? W.w : W.d, x, W.h / 2, z));
  const fr = along(0, W.d / 2 + 0.01);
  kit.add('trim', T.merge([T.box(q ? 0.02 : 0.02, W.h - 0.2, q ? 0.02 : 0.02, fr.x, W.h / 2, fr.z), T.box(q ? W.d + 0.06 : W.w + 0.06, 0.08, q ? W.w + 0.06 : W.d + 0.06, x, W.h - 0.04, z)]));
  const w = kit.solid('wardrobe', x, z, h, W.w, W.d, W.h);
  kit.spot(`hide_${name}`, 'hide', { x: x + f.x * (W.d / 2 + 0.45), y: 0, z: z + f.z * (W.d / 2 + 0.45) }, h + PI, { furniture: w });
  return w;
}
/** A three-panel folding screen; spot `hide_<name>` behind it. */
function screen(kit, r, T, name, tries, size = {}) {
  const S = { ...FINISH.screen, ...size }, at = firstFit(kit, r, T, [...(tries || []), ...wallTries(r, S.w, S.d + 0.7)], S.w, S.d + 0.7);
  if (!at) return null;
  const [x, z, h] = at, f = T.fwd(h), q = Math.abs(Math.sin(h)) > 0.5, pw = S.w / S.panels, panels = [];
  // the screen stands 0.7 m out from the wall: the space behind it is the hiding place
  const sx = x + f.x * 0.35, sz = z + f.z * 0.35;
  for (let i = 0; i < S.panels; i++) { const u = -S.w / 2 + pw * (i + 0.5), zig = (i % 2 ? 1 : -1) * 0.08; panels.push(T.box(q ? 0.03 : pw - 0.02, S.h, q ? pw - 0.02 : 0.03, sx + (q ? zig : u), S.h / 2, sz + (q ? u : zig))); }
  kit.add('fabric', T.merge(panels));
  const s = kit.solid('screen', sx, sz, h, S.w, S.d, S.h);
  kit.spot(`hide_${name}`, 'hide', { x: x - f.x * 0.15, y: 0, z: z - f.z * 0.15 }, h, { furniture: s });
  return s;
}
/** A desk with a chair behind it (spot `<name>`, verb work). */
function desk(kit, r, T, name, tries) {
  const D = FINISH.desk, at = firstFit(kit, r, T, tries, D.w, D.d + 0.9);
  if (!at) return null;
  const [x, z, h] = at, f = T.fwd(h);
  const t = T.table(kit, x + f.x * 0.45, z + f.z * 0.45, q(h) ? D.d : D.w, q(h) ? D.w : D.d);
  T.chair(kit, name, x - f.x * 0.25, z - f.z * 0.25, h, 'work');
  return t;
}
const q = (h) => Math.abs(Math.sin(h)) > 0.5;
export { wardrobe, screen, desk, cabinet, flag, firstFit }; // the finishing pieces, for other layout files (regime_rooms.js)
/** A filing cabinet against a wall. */
function cabinet(kit, r, T, tries) {
  const C = FINISH.cabinet, at = firstFit(kit, r, T, tries ?? wallTries(r, C.w, C.d), C.w, C.d, 0.05);
  if (!at) return null;
  const [x, z, h] = at;
  kit.add('metal', T.box(q(h) ? C.d : C.w, C.h, q(h) ? C.w : C.d, x, C.h / 2, z));
  return kit.solid('cabinet', x, z, h, C.w, C.d, C.h);
}
/** A standing flag on a pole (decoration you can't walk through). */
function flag(kit, r, T, x, z, color = 'goods') {
  const F = FINISH.flag;
  if (!T.fits(kit, r, T.footprint(x, z, 0, 0.3, 0.3), 0.02)) return null;
  kit.add('metal', T.merge([T.cyl(0.02, F.h, x, 0, z, 6), T.box(0.3, 0.05, 0.3, x, 0.025, z)]));
  kit.add(color, T.box(F.w, F.fh, 0.02, x + F.w / 2 + 0.02, F.h - F.fh / 2 - 0.05, z));
  return kit.solid('flag', x, z, 0, 0.3, 0.3, F.h);
}

export const finishes = {
  // the warden's office in front of the cells: desk, filing cabinet, a uniform locker to hide in
  jail_cell(kit, r, room, T) {
    const zf = r.z1; // the office runs between the cell fronts and the door zone
    desk(kit, r, T, 'warden', [[r.x1 - 1.0, zf - 0.85, PI], [r.x0 + 1.0, zf - 0.85, PI], [0, zf - 0.85, PI]]);
    cabinet(kit, r, T, [[r.x1 - 0.3, zf - 2.0, -PI / 2], [r.x0 + 0.3, zf - 2.0, PI / 2]]);
    wardrobe(kit, r, T, 'locker', [[r.x0 + 0.3, zf - 1.0, PI / 2], [r.x1 - 0.3, zf - 1.0, -PI / 2], [r.x0 + 0.6, zf - 0.3, PI]]);
  },
  // the court clerk's desk, the colours behind the bench, a robing wardrobe and a screen in the gallery corner
  tribunal(kit, r, room, T) {
    for (const x of [r.x0 + 0.2, r.x1 - 0.2]) flag(kit, r, T, x, r.z0 + 0.2); // the colours in the back corners (clear of the way round the bench)
    desk(kit, r, T, 'clerk', [[r.x0 + 1.0, r.z0 + 2.3, PI / 2], [r.x0 + 1.0, r.z0 + 3.0, PI / 2]]);
    wardrobe(kit, r, T, 'robes', [[r.x0 + 0.3, r.z0 + 0.6, PI / 2], [r.x1 - 0.3, r.z0 + 0.6, -PI / 2]]);
    screen(kit, r, T, 'gallery', [[r.x1 - 0.5, r.z1 - 0.9, -PI / 2], [r.x0 + 0.5, r.z1 - 0.9, PI / 2]]);
  },
  // a pantry to hide in, shelves of stores, a sink and stacked crates
  kitchen(kit, r, room, T) {
    wardrobe(kit, r, T, 'pantry');
    const sl = Math.min(2.0, (r.x1 - r.x0) / 2 - 0.4), at = firstFit(kit, r, T, [[(r.x0 + r.x1) / 2 + 1.2, r.z0 + 0.2, 0], [(r.x0 + r.x1) / 2 - 1.2, r.z0 + 0.2, 0]], sl, 0.35);
    if (sl > 0.8 && at) T.shelf(kit, at[0], at[1], 0, sl, 0.35, 1.8, 4, null);
    const sink = firstFit(kit, r, T, wallTries(r, 0.9, 0.55), 0.9, 0.55);
    if (sink) { kit.add('metal', T.box(q(sink[2]) ? 0.55 : 0.9, 0.85, q(sink[2]) ? 0.9 : 0.55, sink[0], 0.425, sink[1])); kit.solid('sink', sink[0], sink[1], sink[2], 0.9, 0.55, 0.85); kit.spot('sink', 'work', { x: sink[0] + T.fwd(sink[2]).x * 0.7, y: 0, z: sink[1] + T.fwd(sink[2]).z * 0.7 }, sink[2] + PI); }
    const cr = firstFit(kit, r, T, wallTries(r, 0.7, 0.7), 0.7, 0.7);
    if (cr) { kit.add('wood', T.merge([T.box(0.7, 0.6, 0.7, cr[0], 0.3, cr[1]), T.box(0.6, 0.5, 0.6, cr[0], 0.85, cr[1])])); kit.solid('crates', cr[0], cr[1], 0, 0.7, 0.7, 1.1); }
  },
  // a china cabinet, a screen by the service door, candelabra on the table
  dining(kit, r, room, T) {
    wardrobe(kit, r, T, 'linen');
    screen(kit, r, T, 'service', [[r.x1 - 0.5, r.z0 + 1.3, -PI / 2], [r.x1 - 0.5, r.z1 - 0.9, -PI / 2], [r.x0 + 0.5, r.z1 - 0.9, PI / 2]]);
    const table = kit.furniture.find((f) => f.kind === 'table');
    if (table) { const cz = (table.box.minZ + table.box.maxZ) / 2; kit.add('metal', T.merge([-0.7, 0.7].flatMap((dz) => [T.cyl(0.05, 0.02, 0, 0.76, cz + dz, 8), T.cyl(0.012, 0.32, 0, 0.78, cz + dz, 6), T.box(0.24, 0.015, 0.015, 0, 1.08, cz + dz)]))); }
  },
  // a screen by the door (the cigar is smoked unseen), tall plants, a drinks trolley
  balcony(kit, r, room, T) {
    const tries = [[r.x0 + 0.75, r.z1 - 0.8, PI / 2], [r.x1 - 0.75, r.z1 - 0.8, -PI / 2], [r.x0 + 0.75, r.z1 - 0.55, PI / 2], [r.x1 - 0.75, r.z1 - 0.55, -PI / 2]]; // clear of the side railings
    screen(kit, r, T, 'door', tries) || screen(kit, r, T, 'door', tries, { w: 1.0, panels: 2 }); // a narrow balcony gets a two-panel screen
    const tr = firstFit(kit, r, T, [[r.x1 - 0.6, (r.z0 + r.z1) / 2 + 0.6, -PI / 2], [r.x0 + 0.6, (r.z0 + r.z1) / 2 + 0.6, PI / 2]], 0.7, 0.45);
    if (tr) { kit.add('metal', T.merge([T.box(q(tr[2]) ? 0.45 : 0.7, 0.03, q(tr[2]) ? 0.7 : 0.45, tr[0], 0.75, tr[1]), T.box(q(tr[2]) ? 0.45 : 0.7, 0.03, q(tr[2]) ? 0.7 : 0.45, tr[0], 0.3, tr[1])])); kit.add('glass', T.cyl(0.04, 0.28, tr[0], 0.765, tr[1], 6)); kit.solid('trolley', tr[0], tr[1], tr[2], 0.7, 0.45, 0.8); }
  },
};

export const layouts = {
  shop(kit, r, room, spec, T) {
    const pal = spec.palette;
    const backLen = r.x1 - r.x0;
    T.shelf(kit, (r.x0 + r.x1) / 2, r.z0 + 0.2, 0, backLen, 0.4, Math.min(2.2, room.h - 0.4), 4, pal);
    // counter parallel to the back wall, an aisle behind it for the clerk, a gap at one end to get through
    const len = Math.min(3.4, backLen - 2.2), cz = r.z0 + 0.4 + 1.0 + 0.3;
    const gapLeft = kit.rng() < 0.5, cx = gapLeft ? r.x1 - 0.5 - len / 2 : r.x0 + 0.5 + len / 2;
    if (len > 0.8) {
      T.counter(kit, cx, cz, 0, len);
      kit.spot('clerk', 'serve', { x: cx, y: 0, z: cz - 0.75 }, 0);
      if (len > 2.6) kit.spot('clerk_2', 'serve', { x: cx + (gapLeft ? -1 : 1) * len * 0.3, y: 0, z: cz - 0.75 }, 0);
      kit.spot('customer', 'shop', { x: cx, y: 0, z: cz + 0.8 }, PI);
    }
    // side shelves from in front of the counter to the door zone
    const z0 = cz + 0.6, sl = r.z1 - z0;
    if (sl > 1.2) for (const s of [-1, 1]) {
      const x = s < 0 ? r.x0 + 0.2 : r.x1 - 0.2, zc = z0 + sl / 2;
      T.shelf(kit, x, zc, -s * PI / 2, sl, 0.4, Math.min(2.0, room.h - 0.5), 4, pal);
      kit.spot(`browse_${s < 0 ? 'l' : 'r'}`, 'shop', { x: x - s * 0.75, y: 0, z: zc }, s * PI / 2);
    }
    // a display table in the middle when there's room
    const tz = z0 + sl / 2, tb = T.footprint(0, tz, 0, 1.2, 0.7);
    if (r.x1 - r.x0 > 5 && sl > 2 && T.fits(kit, r, tb, 0.9)) {
      T.table(kit, 0, tz, 1.2, 0.7);
      for (let i = 0; i < 6; i++) kit.put('goods', -0.45 + i * 0.18, 0.76, tz + (kit.rng() - 0.5) * 0.3, kit.rng() * PI, [0.14, 0.1 + kit.rng() * 0.12, 0.14], T.tint(kit, pal));
      kit.spot('browse_table', 'shop', { x: 0, y: 0, z: tz + 0.8 }, PI);
    }
  },

  diner(kit, r, room, spec, T) {
    const W = r.x1 - r.x0;
    // back bar (kitchen pass) along the back wall, counter in front of it with stools
    kit.add('metal', T.box(W, 0.95, 0.55, (r.x0 + r.x1) / 2, 0.475, r.z0 + 0.275)); kit.solid('backbar', (r.x0 + r.x1) / 2, r.z0 + 0.275, 0, W, 0.55, 0.95);
    kit.add('metal', T.cyl(0.18, 0.55, r.x0 + 0.6, 0.95, r.z0 + 0.28, 10));
    const len = Math.min(6, W - 1.6), cz = r.z0 + 0.55 + 0.9 + 0.3, cx = r.x1 - len / 2 - 0.2;
    T.counter(kit, cx, cz, 0, len);
    kit.spot('cook', 'work', { x: r.x0 + 0.6, y: 0, z: r.z0 + 0.95 }, PI);
    kit.spot('waiter', 'serve', { x: cx, y: 0, z: cz - 0.65 }, 0);
    const n = Math.floor((len - 0.2) / 0.75);
    for (let i = 0; i < n; i++) T.stool(kit, `stool_${i}`, cx - len / 2 + 0.45 + i * 0.75, cz + 0.6, PI);
    // booths along the side walls: bench, table, bench (along z)
    const z0 = cz + 0.6 + 1.4, unit = 0.55 + 0.75 + 0.55 + 0.25; let k = 0;
    for (const s of W > 5.2 ? [-1, 1] : [1]) {
      for (let z = z0; z + unit - 0.25 <= r.z1; z += unit) {
        const tx = s < 0 ? r.x0 + 0.6 : r.x1 - 0.6, tz = z + 0.55 + 0.375;
        if (!T.fits(kit, r, T.footprint(tx, tz, 0, 1.2, unit - 0.25))) continue;
        T.table(kit, tx, tz, 1.1, 0.75);
        const a = T.bench(kit, tx, z + 0.275, 0, 1.2, 'fabric'), b = T.bench(kit, tx, z + unit - 0.25 - 0.275, PI, 1.2, 'fabric');
        kit.spot(`booth_${k}_a`, 'sit', a.seat, 0, { furniture: a, from: s < 0 ? PI / 2 : -PI / 2 });
        kit.spot(`booth_${k}_b`, 'sit', b.seat, PI, { furniture: b, from: s < 0 ? PI / 2 : -PI / 2 });
        k++;
      }
    }
  },

  bar(kit, r, room, spec, T) {
    const pal = spec.palette;
    // bar along the left wall, back shelf of bottles behind it
    const len = Math.min(r.z1 - r.z0 - 1.0, 7), bz = r.z0 + 1.0 + len / 2, bx = r.x0 + 0.4 + 0.8 + 0.3;
    T.shelf(kit, r.x0 + 0.2, bz, PI / 2, len, 0.35, Math.min(2.1, room.h - 0.4), 4, pal);
    T.counter(kit, bx, bz, PI / 2, len, 0.6, 1.08);
    kit.spot('bartender', 'serve', { x: bx - 0.7, y: 0, z: bz }, PI / 2);
    const n = Math.floor((len - 0.3) / 0.8);
    for (let i = 0; i < n; i++) T.stool(kit, `bar_${i}`, bx + 0.62, bz - len / 2 + 0.5 + i * 0.8, -PI / 2, 'drink');
    // stage in the back-right corner
    const sw = Math.min(4, (r.x1 - r.x0) * 0.45), sd = Math.min(2.4, (r.z1 - r.z0) * 0.3), sh = 0.45;
    const sx = r.x1 - sw / 2, sz = r.z0 + sd / 2;
    kit.add('wood', T.box(sw, sh, sd, sx, sh / 2, sz)); kit.solid('stage', sx, sz, 0, sw, sd, sh);
    kit.spot('stage', 'stand', { x: sx, y: sh, z: sz }, 0, { raised: true });
    if (sw > 2.4) kit.spot('stage_2', 'stand', { x: sx - sw * 0.25, y: sh, z: sz - sd * 0.15 }, 0, { raised: true });
    // round tables with chairs in the open floor
    const x0 = bx + 0.62 + 0.9 + 0.9, z0 = sz + sd / 2 + 1.0; let k = 0;
    for (let z = z0 + 0.45; z + 0.9 <= r.z1; z += 2.1) for (let x = x0; x + 0.9 <= r.x1; x += 2.1) {
      if (!T.fits(kit, r, T.footprint(x, z, 0, 1.8, 1.8))) continue;
      T.table(kit, x, z, 0.8, 0.8, true);
      const seats = 2 + Math.floor(kit.rng() * 3); // 2-4
      const order = [0, PI, PI / 2, -PI / 2];
      for (let i = 0; i < seats; i++) { const h = order[i], f = T.fwd(h); T.chair(kit, `table_${k}_${i}`, x - f.x * 0.62, z - f.z * 0.62, h); }
      k++;
    }
  },

  office(kit, r, room, spec, T) {
    const v = spec.variant || null;
    // filing cabinets along the left wall from the back
    const nc = Math.min(6, Math.floor((r.z1 - r.z0) * 0.5 / 0.55));
    for (let i = 0; i < nc; i++) {
      const z = r.z0 + 0.3 + i * 0.55;
      kit.add('metal', T.box(0.6, 1.32, 0.5, r.x0 + 0.3, 0.66, z));
      kit.add('trim', T.merge([0.35, 0.75, 1.1].map((y) => T.box(0.02, 0.03, 0.18, r.x0 + 0.61, y, z))));
      kit.solid('cabinet', r.x0 + 0.3, z, PI / 2, 0.5, 0.6, 1.32);
    }
    let z0 = r.z0 + 0.4, x0 = r.x0 + 0.6 + 1.0;
    if (v === 'bank' || v === 'city_hall' || v === 'precinct') {
      // a counter across the room, a gap at the left end; banks get a teller cage of bars on it
      const cz = r.z0 + 2.6, len = r.x1 - x0, cx = x0 + len / 2;
      T.counter(kit, cx, cz, 0, len, 0.6, 1.05);
      const tellers = Math.max(1, Math.min(4, Math.floor(len / 1.6)));
      const at = Array.from({ length: tellers }, (_, i) => x0 + (i + 0.5) * (len / tellers));
      if (v === 'bank') {
        const bars = []; const top = Math.min(2.3, room.h - 0.2);
        for (let x = x0 + 0.05; x < x0 + len - 0.02; x += 0.12) if (!at.some((t) => Math.abs(t - x) < 0.3)) bars.push(T.cyl(0.012, top - 1.05, x, 1.05, cz, 4));
        bars.push(T.box(len, 0.05, 0.05, cx, top, cz));
        kit.add('metal', T.merge(bars));
        kit.add('metal', T.box(1.4, 2.0, 0.2, r.x1 - 1.0, 1.0, r.z0 + 0.1)); kit.solid('vault', r.x1 - 1.0, r.z0 + 0.1, 0, 1.4, 0.2, 2.0);
      }
      at.forEach((x, i) => {
        kit.spot(`${v === 'bank' ? 'teller' : 'clerk'}_${i}`, 'serve', { x, y: 0, z: cz - 0.75 }, 0);
        kit.spot(`window_${i}`, 'stand', { x, y: 0, z: cz + 0.8 }, PI);
      });
      z0 = cz + 0.3 + 1.6; x0 = r.x0 + 0.6 + 1.0;
    }
    // desks in rows, everyone facing the door; a chair behind each
    let k = 0;
    for (let z = z0 + 0.35; z + 0.35 + 0.95 <= r.z1 + 0.6; z += 2.3) for (let x = x0 + 0.7; x + 0.7 <= r.x1; x += 2.2) {
      if (!T.fits(kit, r, T.footprint(x, z + 0.2, 0, 1.4, 1.4))) continue;
      kit.add('wood', T.merge([T.box(1.4, 0.04, 0.7, x, 0.74, z + 0.35), T.box(0.04, 0.72, 0.68, x - 0.68, 0.36, z + 0.35), T.box(0.04, 0.72, 0.68, x + 0.68, 0.36, z + 0.35), T.box(1.36, 0.5, 0.03, x, 0.45, z + 0.68)]));
      kit.solid('desk', x, z + 0.35, 0, 1.4, 0.7, 0.76);
      T.chair(kit, `desk_${k}`, x, z - 0.25, 0, 'work');
      k++;
    }
    if (v === 'newspaper' && T.fits(kit, r, T.footprint(r.x1 - 1.0, r.z0 + 0.8, 0, 1.6, 1.2))) {
      kit.add('metal', T.merge([T.box(1.6, 1.3, 1.2, r.x1 - 1.0, 0.65, r.z0 + 0.8), T.cyl(0.35, 1.3, r.x1 - 1.0, 0.3, r.z0 + 0.8, 10)]));
      kit.solid('press', r.x1 - 1.0, r.z0 + 0.8, 0, 1.6, 1.2, 1.6);
      kit.spot('pressman', 'work', { x: r.x1 - 1.0, y: 0, z: r.z0 + 1.9 }, PI);
    }
  },

  home(kit, r, room, spec, T) {
    const s = kit.rng() < 0.5 ? -1 : 1; // bed side
    const bx = s < 0 ? r.x0 + 0.5 : r.x1 - 0.5, bz = r.z0 + 1.0;
    kit.add('wood', T.merge([T.box(1.0, 0.3, 2.0, bx, 0.15, bz), T.box(1.0, 0.9, 0.06, bx, 0.45, r.z0 + 0.03)]));
    kit.add('fabric', T.merge([T.box(0.94, 0.18, 1.9, bx, 0.39, bz + 0.03), T.box(0.6, 0.1, 0.3, bx, 0.53, r.z0 + 0.25)]));
    const bed = kit.solid('bed', bx, bz, 0, 1.0, 2.0, 0.55, { seat: { x: bx, y: 0.5, z: bz } });
    kit.spot('bed', 'sleep', bed.seat, 0, { furniture: bed });
    // stove against the back wall on the other side, its pipe up to the ceiling
    const sx = s < 0 ? r.x1 - 0.45 : r.x0 + 0.45, sz = r.z0 + 0.32;
    kit.add('metal', T.merge([T.box(0.75, 0.85, 0.6, sx, 0.425, sz), T.cyl(0.07, room.h - 0.85, sx, 0.85, sz - 0.15)]));
    kit.solid('stove', sx, sz, 0, 0.75, 0.6, 0.85);
    kit.spot('stove', 'work', { x: sx, y: 0, z: sz + 0.75 }, PI);
    // table with two chairs, on the stove side toward the front
    const tx = s < 0 ? r.x1 - 1.1 : r.x0 + 1.1, tz = Math.max(sz + 0.3 + 1.0 + 0.4, (r.z0 + r.z1) / 2 + 0.2);
    if (T.fits(kit, r, T.footprint(tx, tz, 0, 2.2, 0.8), 0.15)) {
      T.table(kit, tx, tz, 0.8, 0.8);
      T.chair(kit, 'table_a', tx - 0.62, tz, PI / 2); T.chair(kit, 'table_b', tx + 0.62, tz, -PI / 2);
    }
    // a chest at the foot of the bed if it fits
    const cz = bz + 1.0 + 0.3;
    if (T.fits(kit, r, T.footprint(bx, cz, 0, 0.9, 0.45))) { kit.add('wood', T.box(0.9, 0.5, 0.45, bx, 0.25, cz)); kit.solid('chest', bx, cz, 0, 0.9, 0.45, 0.5); }
    if (room.windowX != null) kit.spot('window', 'stand', { x: room.windowX, y: 0, z: room.iz - 0.55 }, 0);
    if (spec.variant === 'full') { // lived in: a wardrobe to hide in, a dresser, a washstand by the bed, an armchair with its lamp, a bookshelf
      const along = (kind, w, d, h, places, slot = 'wood') => { for (const [x, z, a] of [...places, ...wallTries(r, w, d)]) if (T.fits(kit, r, T.footprint(x, z, a, w, d), 0.12)) { kit.add(slot, T.box(w, h, d, 0, h / 2, 0).rotateY(a).translate(x, 0, z)); return kit.solid(kind, x, z, a, w, d, h); } return null; };
      const e = -s, wall = (side, dd) => (side < 0 ? r.x0 + dd / 2 + 0.02 : r.x1 - dd / 2 - 0.02), face = (side) => (side < 0 ? PI / 2 : -PI / 2), back = r.z0 + 0.25, mid = (r.x0 + r.x1) / 2;
      wardrobe(kit, r, T, 'clothes', [[wall(s, 0.6), bz + 2.2, face(s)], [mid - s * 0.2, r.z0 + 0.32, 0]]); along('washstand', 0.7, 0.42, 0.82, [[bx - s * 0.98, back, 0], [wall(e, 0.42), tz + 1.5, face(e)]]);
      along('dresser', 1.15, 0.45, 0.95, [[mid + s * 0.1, back, 0], [mid - s * 0.45, back, 0], [wall(e, 0.45), tz + 1.9, face(e)]]); along('bookshelf', 0.9, 0.3, 1.9, [[wall(e, 0.3), r.z1 + 0.45, face(e)], [wall(e, 0.3), r.z1 - 0.3, face(e)], [wall(s, 0.3), r.z1 + 0.3, face(s)]]);
      const c = along('armchair', 0.78, 0.8, 0.95, [[mid + s * 1.15, r.z1 - 0.42, PI], [mid - s * 0.6, r.z1 - 0.42, PI]], 'fabric'); if (c) { c.seat = { x: c.x, y: 0.45, z: c.z }; kit.spot('armchair', 'sit', c.seat, c.heading, { furniture: c }); }
    }
  },

  church(kit, r, room, spec, T) {
    // altar and lectern at the back, an aisle runner, pews either side
    const az = r.z0 + 1.3;
    kit.add('trim', T.box(Math.min(3.4, r.x1 - r.x0 - 1), 0.04, 2.4, 0, 0.02, r.z0 + 1.2)); // chancel carpet (flat, walkable)
    kit.add('wood', T.box(1.6, 1.0, 0.7, 0, 0.5, az)); kit.add('fabric', T.box(1.66, 0.02, 0.76, 0, 1.01, az));
    kit.solid('altar', 0, az, 0, 1.6, 0.7, 1.0);
    kit.spot('priest', 'stand', { x: 0, y: 0, z: az - 0.85 }, 0);
    const lx = Math.min(1.9, r.x1 - 0.5);
    kit.add('wood', T.box(0.5, 1.15, 0.4, lx, 0.575, az + 0.6)); kit.solid('lectern', lx, az + 0.6, 0, 0.5, 0.4, 1.15);
    kit.add('fabric', T.box(1.1, 0.01, r.z1 - az - 0.4, 0, 0.005, (az + 0.4 + room.iz) / 2));
    const aisle = 0.7, side = 0.65, pl = Math.min(4.5, room.ix - aisle - side);
    if (pl < 1.2) return;
    let row = 0;
    for (let z = az + 0.35 + 1.4; z + 0.3 <= r.z1; z += 1.05, row++) for (const s of [-1, 1]) {
      const x = s * (aisle + pl / 2);
      const p = T.bench(kit, x, z, PI, pl, 'wood', 0.95); p.kind = 'pew';
      const n = Math.max(1, Math.floor(pl / 0.65));
      for (let i = 0; i < n; i++) kit.spot(`pew_${row}_${s < 0 ? 'l' : 'r'}_${i}`, 'pray', { x: x - pl / 2 + (i + 0.5) * (pl / n), y: 0.47, z }, PI, { furniture: p, from: PI });
    }
  },

  workshop(kit, r, room, spec, T) {
    const pal = spec.palette;
    // work benches along both side walls
    let k = 0;
    for (const s of [-1, 1]) for (let z = r.z0 + 1.8; z + 1.0 <= r.z1; z += 2.6) {
      const x = s < 0 ? r.x0 + 0.4 : r.x1 - 0.4, h = -s * PI / 2;
      if (!T.fits(kit, r, T.footprint(x, z, h, 2.0, 0.8))) continue;
      const g = T.merge([T.box(2.0, 0.08, 0.8, 0, 0.86, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => T.box(0.07, 0.82, 0.07, a * 0.92, 0.41, b * 0.35)), T.box(1.9, 0.04, 0.7, 0, 0.2, 0)]).rotateY(h).translate(x, 0, z);
      kit.add('wood', g); kit.solid('bench', x, z, h, 2.0, 0.8, 0.9);
      kit.add('metal', T.box(0.25, 0.2, 0.2, x - s * 0.1, 0.99, z + 0.5));
      kit.spot(`bench_${k++}`, 'work', { x: x - s * 1.05, y: 0, z }, s * PI / 2);
    }
    // machinery blocks down the middle
    const mx0 = r.x0 + 0.4 + 0.8 + 1.3, mx1 = r.x1 - 0.4 - 0.8 - 1.3; k = 0;
    if (mx1 - mx0 > 1.0) for (let z = r.z0 + 2.0; z + 1.0 <= r.z1 - 0.6; z += 3.0) {
      const sx = Math.min(mx1 - mx0, 1.2 + kit.rng() * 1.2), sz = 1.0 + kit.rng() * 0.8, hh = 1.0 + kit.rng() * 1.2, x = (mx0 + mx1) / 2;
      if (!T.fits(kit, r, T.footprint(x, z + sz / 2, 0, sx, sz))) continue;
      kit.add('metal', T.merge([T.box(sx, hh, sz, x, hh / 2, z + sz / 2), T.cyl(0.5, 0.15, x + sx / 2 + 0.08, hh * 0.6 - 0.5, z + sz / 2, 12)]));
      kit.solid('machine', x, z + sz / 2, 0, sx + 0.3, sz, hh);
      kit.spot(`machine_${k++}`, 'work', { x, y: 0, z: z + sz + 0.55 }, PI);
    }
    // crate stacks in the back corners
    for (const s of [-1, 1]) {
      const cx = s < 0 ? r.x0 + 0.55 : r.x1 - 0.55, cz = r.z0 + 0.55;
      const n = 1 + Math.floor(kit.rng() * 3);
      for (let i = 0; i < n; i++) { const e = 0.85 - i * 0.08; kit.put('crate', cx + (kit.rng() - 0.5) * 0.06, i * 0.85 - i * 0.04 * (i ? 1 : 0), cz, (kit.rng() - 0.5) * 0.2, [e, 0.8, e], T.tint(kit, pal)); }
      if (T.fits(kit, r, T.footprint(cx + s * -1.0, cz, 0, 0.8, 0.8))) { kit.put('crate', cx - s * 1.0, 0, cz, 0.1, [0.7, 0.7, 0.7], T.tint(kit, pal)); kit.solid('crate', cx - s * 1.0, cz, 0, 0.8, 0.8, 0.7); }
      kit.solid('crates', cx, cz, 0, 1.0, 1.0, n * 0.8);
    }
    kit.spot('foreman', 'stand', { x: 0, y: 0, z: r.z1 - 0.2 }, PI);
  },

  // A cell block: cells side by side along the back wall, each a cot, a bucket, and a front of bars with a gap
  // (the open cell door); a guard's spot outside. Bars between cells too. Small rooms get one cell.
  jail_cell(kit, r, room, spec, T) {
    const W = r.x1 - r.x0, D = r.z1 - r.z0;
    const cd = Math.min(2.6, Math.max(1.4, D - 0.9)), zb = r.z0 + cd, top = Math.min(2.4, room.h - 0.1);
    const n = Math.max(1, Math.min(4, Math.floor(W / 2.8))), cw = W / n, bars = [];
    const rail = (x0, x1, z) => { for (let x = x0 + 0.06; x < x1 - 0.03; x += 0.13) bars.push(T.cyl(0.012, top - 0.1, x, 0.05, z, 4)); bars.push(T.box(x1 - x0, 0.05, 0.05, (x0 + x1) / 2, top - 0.05, z), T.box(x1 - x0, 0.05, 0.05, (x0 + x1) / 2, 0.025, z)); };
    for (let i = 0; i < n; i++) {
      const x0 = r.x0 + i * cw, x1 = x0 + cw, gap = Math.min(0.9, cw - 0.8);
      // front bars, the open door gap at the cell's right end
      rail(x0, x1 - gap - 0.05, zb); kit.solid('bars', (x0 + x1 - gap - 0.05) / 2, zb, 0, x1 - gap - 0.05 - x0, 0.06, top);
      if (i < n - 1) { bars.push(T.box(0.05, top, cd, x1, top / 2, r.z0 + cd / 2)); kit.solid('bars', x1, r.z0 + cd / 2, 0, 0.06, cd, top); }
      // cot along the back wall, a bucket in the other corner
      const cl = Math.min(1.9, cw - 0.75), cx = x0 + 0.1 + cl / 2, cz = r.z0 + 0.4;
      kit.add('metal', T.merge([T.box(cl, 0.05, 0.75, cx, 0.42, cz), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => T.box(0.04, 0.42, 0.04, cx + a * (cl / 2 - 0.03), 0.21, cz + b * 0.33))]));
      kit.add('fabric', T.box(cl - 0.06, 0.08, 0.7, cx, 0.48, cz));
      const cot = kit.solid('cot', cx, cz, 0, cl, 0.75, 0.52, { seat: { x: cx, y: 0.5, z: cz } });
      kit.spot(`cot_${i}`, 'sleep', cot.seat, 0, { furniture: cot, from: 0 });
      const bx = x1 - 0.3, bz = r.z0 + 0.3;
      if (T.fits(kit, r, T.footprint(bx, bz, 0, 0.32, 0.32), 0.02)) { kit.add('metal', T.cyl(0.15, 0.32, bx, 0, bz, 8)); kit.solid('bucket', bx, bz, 0, 0.32, 0.32, 0.32); }
      kit.spot(`cell_${i}`, 'stand', { x: x1 - gap / 2 - 0.05, y: 0, z: r.z0 + cd * 0.7 }, PI);
    }
    kit.add('metal', T.merge(bars));
    kit.spot('guard', 'stand', { x: r.x0 + cw - 0.5, y: 0, z: Math.min(zb + 0.9, room.iz - 0.4) }, PI);
    finishes.jail_cell(kit, r, room, T);
  },

  // A courtroom: the judge's bench at the back, a witness box beside it, counsel tables, the dock, a rail with a gate
  // gap across the room and gallery benches behind it.
  tribunal(kit, r, room, spec, T) {
    const W = r.x1 - r.x0, D = r.z1 - r.z0;
    const bl = Math.min(2.6, W - 1.8), bz = r.z0 + 0.95, bh = 1.15;
    kit.add('wood', T.merge([T.box(bl, bh, 0.7, 0, bh / 2, bz), T.box(bl + 0.6, 0.25, 1.6, 0, 0.125, bz - 0.25)]));
    kit.add('trim', T.box(bl + 0.06, 0.05, 0.78, 0, bh + 0.025, bz));
    kit.solid('judge_bench', 0, bz, 0, bl, 0.7, bh);
    T.chair(kit, 'judge', 0, r.z0 + 0.3, 0, 'sit');
    // witness box to the side of the bench
    const wx = Math.min(bl / 2 + 0.9, r.x1 - 0.5);
    if (T.fits(kit, r, T.footprint(wx, bz, 0, 0.8, 0.8))) { kit.add('wood', T.box(0.8, 1.0, 0.8, wx, 0.5, bz)); kit.solid('witness_box', wx, bz, 0, 0.8, 0.8, 1.0); kit.spot('witness', 'stand', { x: wx, y: 0, z: bz + 0.75 }, PI); }
    // counsel tables facing the bench
    const tz = bz + 1.7;
    for (const s of [-1, 1]) {
      const tx = s * Math.min(1.4, W / 2 - 0.9);
      if (!T.fits(kit, r, T.footprint(tx, tz + 0.25, 0, 1.3, 1.3))) continue;
      T.table(kit, tx, tz, 1.2, 0.6); T.chair(kit, `counsel_${s < 0 ? 'l' : 'r'}`, tx, tz + 0.55, PI, 'work');
    }
    // the dock: low rails on three sides, open at the back
    const dx = r.x1 - 0.8, dz = tz + 1.5, rails = [];
    if (W > 5 && T.fits(kit, r, T.footprint(dx, dz, 0, 1.3, 1.3))) {
      rails.push(T.box(1.3, 1.0, 0.06, dx, 0.5, dz - 0.62), T.box(0.06, 1.0, 1.24, dx - 0.62, 0.5, dz), T.box(0.06, 1.0, 1.24, dx + 0.62, 0.5, dz));
      kit.solid('dock', dx, dz - 0.62, 0, 1.3, 0.06, 1.0); kit.solid('dock', dx - 0.62, dz, 0, 0.06, 1.24, 1.0); kit.solid('dock', dx + 0.62, dz, 0, 0.06, 1.24, 1.0);
      kit.spot('accused', 'stand', { x: dx, y: 0, z: dz }, PI);
    }
    // the bar rail with a gate gap in the middle, then gallery benches facing the bench
    const zr = Math.max(dz + 1.5, tz + 1.4);
    if (zr + 0.4 < r.z1) for (const s of [-1, 1]) {
      const x0 = s < 0 ? r.x0 : 0.5, x1 = s < 0 ? -0.5 : r.x1, len = x1 - x0;
      if (len < 0.3) continue;
      const np = Math.max(2, Math.ceil(len / 0.3));
      rails.push(T.box(len, 0.05, 0.06, (x0 + x1) / 2, 0.9, zr), ...Array.from({ length: np }, (_, i) => T.box(0.03, 0.88, 0.03, x0 + 0.02 + (i / (np - 1)) * (len - 0.04), 0.44, zr)));
      kit.solid('rail', (x0 + x1) / 2, zr, 0, len, 0.06, 0.95);
    }
    if (rails.length) kit.add('wood', T.merge(rails));
    const gl = Math.min(4.2, W / 2 - 0.9);
    let row = 0;
    if (gl >= 1.2) for (let z = zr + 0.9; z + 0.3 <= r.z1; z += 1.05, row++) for (const s of [-1, 1]) {
      const x = s * (0.45 + gl / 2), b = T.bench(kit, x, z, PI, gl, 'wood', 0.9), k = Math.max(1, Math.floor(gl / 0.65));
      for (let i = 0; i < k; i++) kit.spot(`gallery_${row}_${s < 0 ? 'l' : 'r'}_${i}`, 'sit', { x: x - gl / 2 + (i + 0.5) * (gl / k), y: 0.47, z }, PI, { furniture: b, from: PI });
    }
    kit.spot('bailiff', 'stand', { x: r.x0 + 0.5, y: 0, z: bz + 0.9 }, PI / 2);
    finishes.tribunal(kit, r, room, T);
  },

  // A residence kitchen: a range against the back wall with a soup pot and a frying pan on it, a work counter along a
  // side wall, a small table with two chairs.
  kitchen(kit, r, room, spec, T) {
    const s = kit.rng() < 0.5 ? -1 : 1; // counter side
    const sx = s < 0 ? r.x1 - 0.6 : r.x0 + 0.6, sz = r.z0 + 0.35;
    kit.add('metal', T.merge([T.box(1.1, 0.85, 0.65, sx, 0.425, sz), T.box(1.1, 0.5, 0.06, sx, 1.1, sz - 0.3), T.cyl(0.07, room.h - 0.85, sx + 0.35, 0.85, sz - 0.2)]));
    // soup pot (with soup) and frying pan on the hob
    kit.add('metal', T.merge([T.cyl(0.14, 0.22, sx - 0.25, 0.85, sz + 0.05, 10), T.cyl(0.13, 0.04, sx + 0.12, 0.85, sz + 0.08, 10), T.box(0.22, 0.02, 0.03, sx + 0.36, 0.87, sz + 0.08)]));
    kit.add('goods', T.cyl(0.13, 0.01, sx - 0.25, 1.05, sz + 0.05, 10));
    kit.solid('stove', sx, sz, 0, 1.1, 0.65, 0.85);
    kit.spot('cook', 'work', { x: sx, y: 0, z: sz + 0.85 }, PI);
    // counter along the side wall
    const cl = Math.min(2.4, r.z1 - r.z0 - 1.2), cx = s < 0 ? r.x0 + 0.3 : r.x1 - 0.3, cz = r.z0 + 0.1 + cl / 2;
    if (cl > 0.8 && T.fits(kit, r, T.footprint(cx, cz, PI / 2, cl, 0.6))) {
      T.counter(kit, cx, cz, PI / 2, cl, 0.6, 0.9);
      kit.spot('counter', 'work', { x: cx - s * 0.75, y: 0, z: cz }, s * PI / 2);
    }
    if (spec.fireplace) reserveFireplace(kit, r, room, T, -s, Math.max(r.z0 + 1.6, (r.z0 + r.z1) / 2));
    const tx = (r.x0 + r.x1) / 2, tz = Math.max(sz + 0.35 + 1.2, (r.z0 + r.z1) / 2 + 0.3);
    if (T.fits(kit, r, T.footprint(tx, tz, 0, 2.2, 0.8), 0.15)) {
      T.table(kit, tx, tz, 0.8, 0.8);
      T.chair(kit, 'table_a', tx - 0.62, tz, PI / 2); T.chair(kit, 'table_b', tx + 0.62, tz, -PI / 2);
    }
    finishes.kitchen(kit, r, room, T);
  },

  // A residence dining room: a long table with chairs down both sides and at the ends, wine glasses laid at each
  // place, and a sideboard against the back wall where the server stands.
  dining(kit, r, room, spec, T) {
    const sbl = Math.min(1.8, r.x1 - r.x0 - 1.0), sbz = r.z0 + 0.25;
    if (sbl > 0.6) {
      kit.add('wood', T.box(sbl, 0.9, 0.45, 0, 0.45, sbz)); kit.solid('sideboard', 0, sbz, 0, sbl, 0.45, 0.9);
      kit.spot('server', 'serve', { x: 0, y: 0, z: sbz + 0.7 }, PI);
    }
    let tl = Math.max(0.9, Math.min(3.2, r.z1 - r.z0 - 2.8)); const tw = 0.95, tz = (sbz + 0.6 + 0.9 + r.z1) / 2;
    if (spec.fireplace) reserveFireplace(kit, r, room, T, -1, Math.max(r.z0 + 1.6, tz));
    // a shallow room (Undercover's 10 x 7) gets a shorter table rather than none: shrink it until it fits
    while (tl > 0.9 && !T.fits(kit, r, T.footprint(0, tz, 0, tw + 1.3, tl + 1.1), 0.05)) tl = Math.max(0.9, tl - 0.1);
    if (!T.fits(kit, r, T.footprint(0, tz, 0, tw + 1.3, tl + 1.1), 0.05)) { finishes.dining(kit, r, room, T); return; }
    T.table(kit, 0, tz, tw, tl);
    const per = Math.max(1, Math.floor(tl / 0.65)), glasses = [];
    for (const s of [-1, 1]) for (let i = 0; i < per; i++) {
      const z = tz - tl / 2 + (i + 0.5) * (tl / per);
      T.chair(kit, `seat_${s < 0 ? 'l' : 'r'}_${i}`, s * (tw / 2 + 0.2), z, -s * PI / 2);
      glasses.push([s * (tw / 2 - 0.18), z - 0.12]);
    }
    T.chair(kit, 'seat_head', 0, tz - tl / 2 - 0.2, 0); glasses.push([0.12, tz - tl / 2 + 0.18]);
    T.chair(kit, 'seat_foot', 0, tz + tl / 2 + 0.2, PI); glasses.push([-0.12, tz + tl / 2 - 0.18]);
    // wine glasses: foot, stem, bowl
    kit.add('glass', T.merge(glasses.flatMap(([x, z]) => [T.cyl(0.035, 0.006, x, 0.76, z, 6), T.cyl(0.004, 0.08, x, 0.766, z, 4), T.cyl(0.035, 0.09, x, 0.846, z, 6)])));
    finishes.dining(kit, r, room, T);
  },

  // A balcony room: a railing along the back and sides (the open edge), a small round table with chairs, and bushes in
  // planters in the back corners.
  balcony(kit, r, room, spec, T) {
    const rails = [], post = (x, z) => rails.push(T.box(0.04, 0.95, 0.04, x, 0.475, z));
    const bz = r.z0 + 0.05, bl = r.x1 - r.x0;
    rails.push(T.box(bl, 0.06, 0.08, 0, 1.0, bz)); for (let x = r.x0 + 0.05; x <= r.x1 - 0.04; x += 0.2) post(x, bz);
    kit.solid('railing', 0, bz, 0, bl, 0.1, 1.0);
    for (const s of [-1, 1]) {
      const x = s < 0 ? r.x0 + 0.05 : r.x1 - 0.05, l = r.z1 - bz - 0.1;
      rails.push(T.box(0.08, 0.06, l, x, 1.0, bz + 0.05 + l / 2)); for (let z = bz + 0.25; z <= r.z1 - 0.04; z += 0.2) post(x, z);
      kit.solid('railing', x, bz + 0.05 + l / 2, 0, 0.1, l, 1.0);
    }
    kit.add('metal', T.merge(rails));
    // planters with bushes in the back corners
    for (const s of [-1, 1]) {
      const px = s < 0 ? r.x0 + 0.5 : r.x1 - 0.5, pz = r.z0 + 0.5;
      if (!T.fits(kit, r, T.footprint(px, pz, 0, 0.7, 0.7), 0)) continue;
      kit.add('wood', T.box(0.7, 0.4, 0.7, px, 0.2, pz));
      kit.put('goods', px, 0.4, pz, kit.rng(), [0.62, 0.45, 0.6], 0x2f4f3a); kit.put('goods', px + 0.05, 0.75, pz - 0.03, kit.rng(), [0.42, 0.3, 0.42], 0x3f6e4a);
      kit.solid('bushes', px, pz, 0, 0.7, 0.7, 1.05);
    }
    // a round table with two to four chairs
    const tz = Math.min(r.z0 + 1.9, (r.z0 + r.z1) / 2), seats = (r.x1 - r.x0) > 5 ? 4 : 2;
    if (T.fits(kit, r, T.footprint(0, tz, 0, 1.9, 1.9), 0.05)) {
      T.table(kit, 0, tz, 0.7, 0.7, true);
      const order = [PI / 2, -PI / 2, 0, PI];
      for (let i = 0; i < seats; i++) { const h = order[i], f = T.fwd(h); T.chair(kit, `chair_${i}`, -f.x * 0.6, tz - f.z * 0.6, h); }
    }
    kit.spot('view', 'stand', { x: (r.x0 + r.x1) / 2 + 1.2 > r.x1 - 0.4 ? 0 : 1.2, y: 0, z: r.z0 + 0.55 }, PI);
    finishes.balcony(kit, r, room, T);
  },
};

export const interiors = {
  kinds: {
    shop: { layout: layouts.shop, tris: 30000 },
    diner: { layout: layouts.diner, tris: 30000 },
    bar: { layout: layouts.bar, tris: 30000 },
    office: { layout: layouts.office, tris: 30000, variants: ['bank', 'city_hall', 'precinct', 'newspaper'] },
    home: { layout: layouts.home, tris: 20000 },
    church: { layout: layouts.church, tris: 30000, windowSides: ['left', 'right'], window: { sill: 1.2, top: 3.6, w: 0.8 } },
    workshop: { layout: layouts.workshop, tris: 30000, windowSides: ['front', 'left', 'right'] },
    tribunal: { layout: layouts.tribunal, tris: 30000, windowSides: ['left', 'right'] },
    jail_cell: { layout: layouts.jail_cell, tris: 30000, windowSides: ['back'], window: { w: 0.5, sill: 1.8, top: 2.3 } },
    kitchen: { layout: layouts.kitchen, tris: 20000 },
    dining: { layout: layouts.dining, tris: 20000, windowSides: ['front', 'left'] },
    balcony: { layout: layouts.balcony, tris: 20000, windowSides: ['front', 'left', 'right'], window: { w: 1.4, sill: 0.6 } },
  },
  // what people do at the spots these layouts make
  verbs: ['serve', 'sit', 'stand', 'work', 'pray', 'sleep', 'drink', 'shop', 'hide'],
  // interiorFor(place): the first rule with a word among the place's props, tags, kind, type or name words wins
  rules: [
    { words: ['bank'], kind: 'office', variant: 'bank' },
    { words: ['precinct', 'police'], kind: 'office', variant: 'precinct' },
    { words: ['city_hall', 'hall', 'civic', 'courthouse'], kind: 'office', variant: 'city_hall' },
    { words: ['newspaper', 'press', 'paper'], kind: 'office', variant: 'newspaper' },
    { words: ['faith', 'church', 'chapel', 'temple'], kind: 'church' },
    { words: ['food', 'diner', 'cafe', 'restaurant', 'eat'], kind: 'diner' },
    { words: ['leisure', 'bar', 'club', 'saloon', 'speakeasy', 'drink'], kind: 'bar' },
    { words: ['home', 'house', 'flat', 'tenement', 'room', 'apartment'], kind: 'home' },
    { words: ['office', 'clerk', 'admin'], kind: 'office' },
    { words: ['work', 'industry', 'factory', 'ironworks', 'warehouse', 'workshop', 'mill', 'garage'], kind: 'workshop' },
    // added later: after the rules above so places they already matched keep their kind
    { words: ['tribunal', 'courtroom', 'trial'], kind: 'tribunal' },
    { words: ['jail', 'cell', 'lockup', 'prison'], kind: 'jail_cell' },
    { words: ['kitchen', 'scullery'], kind: 'kitchen' },
    { words: ['dining', 'dining_room'], kind: 'dining' },
    { words: ['balcony', 'terrace', 'veranda'], kind: 'balcony' },
  ],
  fallback: 'shop',
};
