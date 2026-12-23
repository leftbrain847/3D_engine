// The town: two houses, the well, the market, the granary, barracks, archery range, stables and the siege workshop.
import { BUILDINGS, STEP, small, between, beam, later, walls, gable, gableRoof, fallen, door, window_, scorch, rubble, flagPole, barrel } from './buildings_parts.js';

const TAU = Math.PI * 2, C = BUILDINGS;
const base = (p, x, z, w, d, top = 0.3) => { p.step(STEP.base); p.block(p.level > 1 ? 'dark' : 'stone', x, -C.deep, z, w, C.deep + top, d, { b: 0.06, k: [0.6, 0.85] }); };
/** An upright timber with a little darkness at its foot. */
const post = (p, x, z, y, h, t = 0.22, damage = 0) => p.block('wood', x, y, z, t, damage > 1 ? h * between(p, 0.45, 1) : h, t, small({ k: damage > 1 ? [C.charred, C.charred * 1.4] : [0.65, 1] }));

/** The timber frame on a plaster box: corner posts, studs, rails and braces, on all four sides. */
function frame(p, x, z, w, d, y, h, damage, braces = true) {
  if (p.level > 1) return;
  const k = damage > 1 ? C.charred : 0.82;
  for (const [cx, cz, len, a] of [[x, z + d / 2, w, 0], [x, z - d / 2, w, Math.PI], [x + w / 2, z, d, Math.PI / 2], [x - w / 2, z, d, -Math.PI / 2]]) p.at(cx, y, cz, a, () => {
    const n = Math.max(1, Math.round(len / (p.level ? 3.5 : 1.9)));
    p.step(STEP.frame); post(p, len / 2, 0, 0, h, 0.26, damage); for (let i = 1; i < n; i++) post(p, -len / 2 + len * i / n, 0.01, 0, h, 0.15, damage); // the other corner is the next side's
    if (damage > 1) return;
    p.step(STEP.walls); for (const q of [0.04, h - 0.1]) p.block('wood', 0, q - 0.02, 0.02, len, 0.17, 0.16, small({ k }));
    if (braces && p.near) for (const s of [-1, 1]) beam(p, 'wood', [s * (len / 2 - 0.1), 0.15, 0.06], [s * (len / 2 - len / n + 0.1), h - 0.15, 0.06], 0.065, { k });
  });
}

function chimney(p, x, z, y, top, damage) {
  if (p.level > 1) { if (damage < 2) { p.step(STEP.roof); p.block('stone', x, y, z, 0.75, top - y, 0.75); } return; }
  p.step(STEP.walls); const h = (damage > 1 ? top * 0.72 : top) - y;
  p.block('stone', x, y, z, 0.8, h * 0.55, 0.8, { b: 0.05, k: [0.7, 0.9] }); p.step(STEP.roof); p.block('stone', x, y + h * 0.55, z, 0.7, h * 0.45, 0.7, { b: 0.05, k: [0.9, damage ? 0.5 : 1] });
  if (damage > 1 || p.level > 1) return;
  p.step(STEP.trim); p.block('dark', x, y + h, z, 0.9, 0.18, 0.9, small()).block('void', x, y + h + 0.18, z, 0.45, 0.04, 0.45, small());
}

export const house = (p, o) => ((o.seed >> 1) & 1 ? houseBig : houseSmall)(p, o); // the seed picks, apart from the side the chimney takes

function houseSmall(p, { damage, seed }) {
  const w = between(p, 4.4, 4.8), d = between(p, 3.8, 4.1), y = 0.75, h = 2.35, rise = between(p, 2.3, 2.6), side = seed % 2 ? 1 : -1, thatch = p.R() < 0.4, extra = p.R(), z = 0;
  const slot = thatch ? 'thatch' : 'roof', fz = z + d / 2;
  base(p, 0, z, w + 0.25, d + 0.25, y);
  walls(p, { slot: 'plaster', z, w, d, y, h, damage }); frame(p, 0, z, w, d, y, h, damage);
  gableRoof(p, { slot, z, w, d, y: y + h, rise, over: 0.4, side: 0.3, damage, floor: y });
  if (damage < 2 && p.near) { p.step(STEP.rafters); for (const s of [-1, 1]) p.at(s * (w / 2 + 0.03), y + h, z, s * Math.PI / 2, () => { p.block('wood', 0, 0, 0, 0.16, rise - 0.1, 0.08, small()).block('wood', 0, rise * 0.42, 0.01, d * 0.56, 0.14, 0.08, small()); if (s === side && p.near) window_(p, 0, 0.1, 0.02, { w: 0.55, h: 0.6, shutters: false }); }); }
  chimney(p, side * (w / 2 - 0.55), z - d / 2 + 0.7, y + h - 0.2, y + h + rise + 0.55, damage);
  door(p, -side * 0.9, y - 0.35, fz, { damage, h: 2.45 });
  window_(p, side * 1.15, y + 0.75, fz, { damage });
  for (const s of [-1, 1]) p.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(p, 0, y + 0.8, 0, { damage }));
  if (p.level > 1) { /* far off the dormer and lean-to are too small to see */ } else if (damage < 2 && extra < 0.34) { // a dormer
    const dp = later(p, STEP.trim);
    p.at(side * 1.0, y + h + 0.45, fz - 0.75, Math.PI / 2, () => { walls(dp, { slot: 'plaster', w: 1.2, d: 1.1, y: 0, h: 0.85, damage }); gableRoof(dp, { slot, w: 1.2, d: 1.1, y: 0.85, rise: 0.55, over: 0.18, side: 0.15, damage: 0, rafters: false, t: 0.12 }); });
    window_(p, side * 1.0, y + h + 0.55, fz - 0.15, { damage, w: 0.55, h: 0.55, shutters: false });
  } else if (extra < 0.67) { // a lean-to for wood
    const lx = side * (w / 2 + 0.45);
    p.step(STEP.frame); for (const q of [-1, 1]) post(p, lx + side * 0.35, z + q * 1.1, -0.1, 1.95, 0.16, damage);
    p.step(STEP.roof); if (damage < 2) p.block(slot, lx - side * 0.03, 2.05, z, 1.15, 0.14, 2.5, small({ rz: -side * 0.36 }));
    p.step(STEP.trim); if (p.level === 1) p.block('wood', lx - 0.03, 0, z, 0.9, 0.55, 1.8, small()); if (p.near) for (let i = 0; i < 6; i++) beam(p, 'wood', [lx - 0.35 + (i % 3) * 0.32 + (i > 2 ? 0.16 : 0), 0.18 + (i > 2 ? 0.3 : 0), z - 0.9], [lx - 0.35 + (i % 3) * 0.32 + (i > 2 ? 0.16 : 0), 0.18 + (i > 2 ? 0.3 : 0), z + 0.9], 0.14, { open: false, k: between(p, 0.7, 1) });
  } else if (damage < 2) { p.step(STEP.trim); barrel(p, side * (w / 2 - 0.5), 0, fz + 0.55); p.block('flag', side * 1.15, y + 0.42, fz + 0.2, 0.95, 0.16, 0.26, small({ k: 0.8 })); }
  if (damage === 1) { scorch(p, side * 1.1, y + 0.9, fz + 0.1, 1.6, 1.3); rubble(p, -side * 1.45, fz + 0.35, 0.7, 4); }
  if (damage > 1) { rubble(p, side * 0.9, fz + 0.3, 1.0); rubble(p, -1.0, z - 0.3, 1.2, 7); }
  return { door: [-side * 0.9, 0, fz + 0.8], smoke: damage > 1 ? [0, 1, z] : [side * (w / 2 - 0.55), y + h + rise + 0.85, z - d / 2 + 0.7], flag: undefined };
}

function houseBig(p, { damage, seed }) {
  const w = between(p, 4.6, 4.85), d = between(p, 3.75, 3.95), y = 0.7, h1 = 2.75, h2 = 2.35, jut = 0.45, rise = between(p, 2.8, 3.2), side = seed % 2 ? 1 : -1, z = -0.25, fz = z + d / 2, Y = y + h1 + 0.2;
  const thatch = p.R() < 0.25, slot = thatch ? 'thatch' : 'roof', uz = z + jut / 2, ud = d + jut;
  base(p, 0, z, w + 0.25, d + 0.25, y);
  // the ground floor is stone and timber, the floor above plaster, carried out over the door on beam ends
  walls(p, { slot: 'stone', z, w, d, y, h: h1, damage });
  if (damage < 2 && p.level < 2) { p.step(STEP.rafters); p.block('wood', 0, y + h1, uz, w + 0.3, 0.22, ud + 0.1, small({ k: 0.75 }));
    for (let i = 0; i < (p.level ? 4 : 7); i++) { const x = -w / 2 + 0.25 + (w - 0.5) * i / (p.level ? 3 : 6); p.block('wood', x, y + h1 - 0.22, fz + jut * 0.5, 0.2, 0.22, jut + 0.2, small({ k: 0.7 })); if (p.near && i % 2 === 0) beam(p, 'wood', [x, y + h1 - 0.85, fz + 0.04], [x, y + h1 - 0.15, fz + jut * 0.8], 0.06, { k: 0.7 }); } }
  const up = later(p, STEP.rafters);
  walls(up, { slot: 'plaster', z: uz, w: w + 0.3, d: ud, y: p.level > 1 ? y + h1 : Y, h: damage > 1 ? h2 * 0.6 : h2, damage }); frame(up, 0, uz, w + 0.3, ud, Y, h2, damage);
  gableRoof(p, { slot, z: uz, w: w + 0.3, d: ud, y: Y + h2, rise, over: 0.32, side: 0.2, damage, floor: y + h1 + 0.2 });
  if (damage < 2 && p.level < 2) { p.step(STEP.rafters); if (p.near) for (const s of [-1, 1]) p.at(s * (w / 2 + 0.18), Y + h2, uz, s * Math.PI / 2, () => { p.block('wood', 0, 0, 0, 0.18, rise - 0.1, 0.08, small()).block('wood', 0, rise * 0.45, 0.01, ud * 0.52, 0.15, 0.08, small()); window_(p, -0.8, 0.18, 0.02, { w: 0.5, h: 0.6, shutters: false, damage }); window_(p, 0.8, 0.18, 0.02, { w: 0.5, h: 0.6, shutters: false, damage }); }); }
  chimney(p, side * (w / 2 - 0.7), z - d / 2 + 0.8, y + h1, Y + h2 + rise + 0.6, damage);
  door(p, -side * 1.0, y - 0.35, fz, { damage, h: 2.6, w: 1.4 });
  for (const x of [1.15]) window_(p, side * x, y + 0.9, fz, { damage });
  for (const x of [-1.2, 1.2]) window_(p, x, Y + 0.75, uz + ud / 2, { damage });
  for (const s of [-1, 1]) p.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(p, 0, y + 0.9, 0, { damage }));
  for (const s of [-1, 1]) p.at(s * (w / 2 + 0.15), 0, uz, s * Math.PI / 2, () => window_(p, 0, Y + 0.75, 0, { damage }));
  if (damage < 2) {
    p.step(STEP.trim);
    if (p.level < 2) { beam(p, 'iron', [-side * 0.3, y + 2.6, fz], [-side * 0.3, y + 2.6, fz + 1.0], 0.035); p.block('flag', -side * 0.3, y + 1.85, fz + 0.75, 0.06, 0.65, 0.65, small()); barrel(p, side * (w / 2 - 0.45), 0, fz + 0.65); p.block('wood', side * 1.0, 0, fz + 0.6, 1.3, 0.45, 0.4, small()); }
  }
  if (damage === 1) { scorch(p, side * 1.1, y + 0.6, fz + 0.1, 1.8, 1.7); scorch(p, -side * 0.9, Y + 0.2, uz + ud / 2 + 0.1, 1.6, 1.6); rubble(p, -side * 1.8, fz + 0.5, 0.8, 5); }
  if (damage > 1) { rubble(p, side * 1.1, fz + 0.3, 1.1, 11); rubble(p, -1.3, fz + 0.1, 1.0, 8); rubble(p, 0.5, z, 1.5, 7); }
  return { door: [-side * 1.0, 0, fz + 0.9], smoke: damage > 1 ? [0, 1.2, z] : [side * (w / 2 - 0.7), Y + h2 + rise + 0.95, z - d / 2 + 0.8], flag: undefined };
}

export function well(p, { damage }) {
  const R = 1.15, H = 1.05, far = p.level > 1, seg = far ? 7 : p.level ? 10 : 18;
  p.step(STEP.base); if (!far) p.drum('dark', 0, -C.deep, 0, [[R + 0.32, 0], [R + 0.32, C.deep + 0.14], [0, C.deep + 0.14]], { seg, k: 0.85 });
  p.step(STEP.walls);
  if (damage < 2) p.drum('stone', 0, far ? -C.deep : 0.12, 0, far ? [[R, 0], [R, C.deep + H]] : [[R, 0], [R, H - 0.3], [R + 0.1, H - 0.28], [R + 0.1, H - 0.08], [R - 0.38, H - 0.08], [R - 0.38, 0]], { seg, k: far ? 0.9 : [0.7, 0.95, 1, 1, 0.9, 0.3] });
  else for (let i = 0; i < 6; i++) { const h = i % 3 ? between(p, 0.2, 0.55) : H - 0.15, a = { a0: i / 6 * TAU, a1: (i + 1) / 6 * TAU, seg: far ? 1 : 3 }; p.drum('stone', 0, 0, 0, far ? [[R, -C.deep], [R, h]] : [[R, 0], [R, h], [R - 0.34, h], [R - 0.34, 0]], { ...a, k: far ? [0.7, 1] : [0.7, 1, 0.8, 0.4] }); }
  if (!far) p.drum('void', 0, 0.3, 0, [[R - 0.36, 0], [0.01, 0.01]], { seg });
  p.step(STEP.frame); for (const s of [-1, 1]) post(p, s * 1.12, 0, 0.1, 2.45, 0.2, damage);
  if (damage < 2) {
    if (!far) { p.step(STEP.rafters); beam(p, 'wood', [-1.1, 1.75, 0], [1.1, 1.75, 0], 0.11); beam(p, 'iron', [1.1, 1.75, 0], [1.45, 1.75, 0], 0.035); beam(p, 'iron', [1.43, 1.75, 0], [1.43, 1.42, 0.18], 0.035);
      p.step(STEP.trim); beam(p, 'hide', [0.15, 1.7, 0.12], [0.15, 1.45, 0.12], 0.018); p.drum('planks', 0.15, 1.1, 0.12, [[0, 0], [0.17, 0], [0.23, 0.34]], { seg: p.level ? 6 : 9 }); if (p.near) p.drum('iron', 0.15, 1.36, 0.12, [[0.23, 0], [0.235, 0.05]], { seg: 9 }); }
    gableRoof(p, { z: far && damage ? 0.18 : 0, w: 2.35, d: 1.8, y: 2.5, rise: 0.85, over: 0.3, side: 0.14, damage: far ? 0 : damage, gables: far ? null : 'planks', rafters: !far && damage > 0, t: 0.12 });
  } else { rubble(p, 0.3, 0.6, 0.65, 7); p.block('roof', -0.7, 0.05, -0.9, 1.6, 0.12, 0.9, small({ rx: 0.25, ry: 0.5, k: 0.5 })); }
  return { door: [0, 0, R + 0.35], smoke: undefined, flag: undefined };
}

function stall(p, x, z, ry, kind, damage) {
  p.at(x, 0, z, ry, () => {
    const far = p.level > 1;
    p.step(STEP.base); p.block('dark', 0, -C.deep, 0, 2.8, C.deep + 0.06, 2.1, small({ k: 0.8 }));
    p.step(STEP.frame); if (far) post(p, 0, -0.9, 0, 2.9, 0.2, damage); else for (const s of [-1, 1]) { post(p, s * 1.25, 0.9, 0, 2.25, 0.15, damage); post(p, s * 1.25, -0.9, 0, 2.9, 0.15, damage); }
    p.step(STEP.walls); if (damage < 2 || kind !== 1) p.block('planks', 0, 0.06, 0.65, 2.5, 0.9, 0.6, small({ k: [0.7, 1] }));
    // the awning: bright and striped, sagging a little, with a hanging edge
    p.step(STEP.roof);
    const n = far ? 3 : 5, W = 2.9;
    for (let i = 0; i < n; i++) {
      if (damage > 1 && i !== 0 && i !== (far ? 1 : 3) || damage === 1 && i === (far ? 1 : 3)) continue;
      const slot = i % 2 ? 'hide' : 'flag',  u0 = -W / 2 + W * i / n, s = W / n, drop = damage > 1 ? 1.9 : 0;
      p.sheet(slot, (u, v) => [u0 + u * s, 3.05 - v * 0.68 - drop * v - 0.12 * Math.sin(v * Math.PI), -1.05 + v * 2.45], { nu: 1, nv: far ? 1 : 4, w: s, h: 2.6, vary: damage > 1 || damage && i === 2 ? 0.55 : 0.03 });
      if (!far && damage < 2) p.sheet(slot, (u, v) => [u0 + u * s, 2.37 - v * (0.2 + 0.14 * Math.sin(u * Math.PI)), 1.4], { nu: p.level ? 2 : 4, nv: 1, w: s, h: 0.3 });
    }
    if (far) return;
    p.step(STEP.trim);
    if (p.near) p.block('wood', 0, 0.96, 0.67, 2.65, 0.1, 0.75, small());
    if (damage > 1) { rubble(p, 0, 0.3, 1.2, 5); return; }
    for (let i = 0; i < (p.near ? 9 : 4); i++) { const gx = -1.0 + (p.near ? i * 0.25 : i * 0.66), slot = kind === 0 ? (i % 3 ? 'thatch' : 'flag') : kind === 1 ? (i % 2 ? 'hide' : 'wood') : (i % 3 ? 'iron' : 'plaster'); p.block(slot, gx, 1.04, 0.6 + (i % 2) * 0.2, p.near ? 0.24 : 0.5, between(p, 0.12, 0.3), 0.24, small({ ry: between(p, -0.6, 0.6) })); }
  });
}
/** A full sack, slumped. */
const sack = (p, x, y, z) => p.drum('hide', x, y, z, [[0.3, 0], [0.42, 0.25], [0.28, 0.65], [0.09, 0.76], [0.14, 0.9]], { seg: p.level ? 6 : 9, k: [0.65, 0.95, 1, 0.7, 0.9] });
const crate = (p, x, y, z, s, ry) => { p.block('planks', x, y, z, s, s, s, small({ ry, k: [0.7, 1] })); if (p.near) p.block('wood', x, y + s, z, s + 0.08, 0.07, s + 0.08, small({ ry })); };

export function market(p, { damage, seed }) {
  stall(p, -2.35, 0.5, -0.6, seed % 3, damage); stall(p, 0, -2.2, 0, (seed + 1) % 3, damage); stall(p, 2.35, 0.5, 0.6, (seed + 2) % 3, damage);
  p.step(STEP.trim);
  if (p.level < 2) {
    crate(p, -0.95, 0, 1.6, 0.7, 0.3); crate(p, -0.8, 0.7, 1.6, 0.46, -0.2); crate(p, -0.2, 0, 2.1, 0.55, -0.4); sack(p, 0.9, 0, 1.7); sack(p, 1.3, 0, 2.4); sack(p, 0.5, 0, 2.7); barrel(p, -1.6, 0, 2.9); barrel(p, 2.1, 0, 2.9, 0.36, 0.85);
    if (p.near) { crate(p, -0.6, 0, 3.3, 0.6, 0.7); barrel(p, -2.7, 0, -2.0); sack(p, 2.4, 0, -1.9); }
  } else { crate(p, -0.9, 0, 1.8, 0.8, 0.3); crate(p, 0.9, 0, 2.1, 0.8, 0); }
  if (damage === 1) rubble(p, 0.3, 1.8, 0.9, 4);
  return { door: [0, 0, 1.4], smoke: undefined, flag: flagPole(p, -0.3, 0, -0.2, 3.8, { damage, size: 0.9 }) };
}

export function granary(p, { damage }) {
  const R = 2.5, Y = 1.35, H = 2.7, far = p.level > 1, seg = far ? 8 : p.level ? 14 : 24, TOP = Y + H + 2.9;
  p.step(STEP.base);
  // staddle stones: stems with mushroom caps that rats cannot climb over
  const feet = far ? 4 : 7;
  for (let i = 0; i < feet; i++) { const a = (i + 0.5) / feet * TAU, r = i === feet - 1 && !far ? 0 : R * 0.72, x = Math.cos(a) * r, z = Math.sin(a) * r - 0.2;
    p.drum('stone', x, -C.deep, z, far ? [[0.35, 0], [0.45, C.deep + Y - 0.3]] : [[0.42, 0], [0.26, C.deep + 0.8], [0.62, C.deep + 0.85], [0.5, C.deep + 1.1], [0, C.deep + 1.12]], { seg: far ? 4 : p.level ? 6 : 9, k: far ? 0.8 : [0.6, 0.8, 0.75, 1, 0.9] }); }
  p.at(0, 0, -0.2, 0, () => {
    p.step(STEP.frame); p.drum('wood', 0, Y - 0.25, 0, [[0, 0], [R + 0.12, 0], [R + 0.12, 0.3], [0, 0.3]], { seg, k: 0.75 });
    if (!far) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; post(p, Math.cos(a) * (R + 0.02), Math.sin(a) * (R + 0.02), Y, H, 0.17, damage); }
    p.step(STEP.walls);
    if (damage < 2) { p.drum('planks', 0, Y, 0, [[R - 0.1, 0], [R + 0.05, H / 2]], { seg, k: [0.75, 1] }).drum('planks', 0, Y + H / 2, 0, [[R + 0.05, 0], [R - 0.05, H / 2]], { seg, k: [1, 0.8] }); if (!far) for (const q of [0.3, 2.2]) p.drum('wood', 0, Y + q, 0, [[R + 0.06, 0], [R + 0.06, 0.16]], { seg, k: 0.8 }); }
    else for (let i = 0; i < 8; i++) { const a = { a0: i / 8 * TAU, a1: (i + 1) / 8 * TAU, seg: far ? 1 : 3 }, h = between(p, 0.4, 1.9); p.drum('planks', 0, Y, 0, [[R, 0], [R, h]], { ...a, k: i % 3 ? 0.8 : 0.3 }).drum('planks', 0, Y, 0, [[R - 0.15, h], [R - 0.15, 0]], { ...a, k: 0.35 }); }
    if (damage < 2) {
      const prof = [[R + 0.8, Y + H - 0.3], [R + 0.72, Y + H], [R * 0.6, Y + H + 1.55], [0.12, TOP]];
      if (!far) { p.step(STEP.rafters); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; beam(p, 'wood', [Math.cos(a) * (R + 0.3), Y + H - 0.1, Math.sin(a) * (R + 0.3)], [0, TOP - 0.3, 0], 0.07); } }
      p.step(STEP.roof);
      if (!damage) { p.drum('thatch', 0, 0, 0, far ? [prof[0], prof[3]] : prof, { seg, k: far ? [0.8, 1] : [0.6, 0.85, 1, 0.9] }); if (!far) p.drum('thatch', 0, 0, 0, [[R * 0.78, Y + H + 0.95], [R * 0.45, Y + H + 1.95], [0.14, TOP + 0.12]], { seg, k: [0.75, 1, 1] }); }
      else for (let i = 0; i < 8; i++) { const holed = i === 1 || i === 5, o = { a0: i / 8 * TAU, a1: (i + 1) / 8 * TAU, seg: far ? 1 : 3 }; p.drum('thatch', 0, 0, 0, holed ? prof.slice(0, 2) : prof, { ...o, k: i === 0 || i === 2 ? 0.4 : 0.9 }); if (!far) p.drum('void', 0, -0.1, 0, prof.slice().reverse(), o); }
      p.step(STEP.trim); p.drum('thatch', 0, TOP - 0.1, 0, [[0.36, 0], [0.22, 0.4], [0.02, 0.75]], { seg: far ? 5 : 10, k: 0.75 });
      // the door and the ladder up to it
      p.block('void', 0, Y + 0.05, R - 0.03, 1.3, 2.2, 0.14, small());
      if (!far) { p.block('planks', damage ? 0.5 : 0, Y + 0.1, R + 0.09, 1.1, 2.05, 0.09, small({ rz: damage ? -0.18 : 0, k: 0.8 })); for (const s of [-1, 1]) p.block('wood', s * 0.75, Y, R + 0.08, 0.18, 2.35, 0.2, small()); p.block('wood', 0, Y + 2.3, R + 0.1, 1.75, 0.2, 0.26, small()); }
    } else { p.step(STEP.roof); p.drum('thatch', 0.3, 0.05, 2.0, [[1.4, 0], [0.9, 0.5], [0.05, 0.75]], { seg: far ? 5 : 10, k: 0.45 }); rubble(p, -1.4, 2.2, 1.4); rubble(p, 1.6, -0.8, 1.4, 7); }
    if (!far && damage < 2) { p.step(STEP.trim); for (const s of [-1, 1]) beam(p, 'wood', [s * 0.45, -0.1, R + 1.38], [s * 0.45, Y + 0.45, R + 0.1], 0.07); for (let i = 1; i < 6; i++) p.block('wood', 0, i * 0.27 - 0.05, R + 1.38 - (i * 0.27 + 0.1) * 0.69, 0.85, 0.07, 0.14, small()); sack(p, 1.6, 0, R + 0.3); sack(p, 2.3, 0, R - 0.3); }
  });
  return { door: [0, 0, R + 1.3], smoke: damage > 1 ? [0, 1.6, -0.2] : undefined, flag: undefined };
}

export function barracks(p, { damage }) {
  const w = 7.4, d = 4, y = 0.9, h = 2.7, rise = 2.7, z = -0.4, fz = z + d / 2, far = p.level > 1;
  base(p, 0, z, w + 0.4, d + 0.4, y);
  walls(p, { slot: 'stone', z, w, d, y, h, damage });
  if (!far) { p.step(STEP.frame); for (const x of [-3.7, -1.85, 1.85, 3.7]) for (const s of [-1, 1]) p.block('stone', x * 0.985, 0, z + s * (d / 2 + 0.08), 0.6, damage > 1 ? between(p, 0.9, 2.4) : y + h - 0.35, 0.45, { b: 0.06, k: [0.65, 0.95] }); }
  gableRoof(p, { z, w, d, y: y + h, rise, over: 0.45, side: 0.3, damage, gables: 'planks', floor: y });
  chimney(p, -w / 2 - 0.1, z, 0, y + h + rise + 0.5, damage);
  door(p, 0, y - 0.6, fz, { damage, w: 1.9, h: 2.9 });
  if (damage < 2 && !far) { p.step(STEP.frame); for (const s of [-1, 1]) post(p, s * 1.35, fz + 1.2, 0, 3.0, 0.2); p.at(0, 0, fz + 0.6, Math.PI / 2, () => gableRoof(later(p, STEP.roof), { w: 1.5, d: 3.1, y: 3.0, rise: 0.9, over: 0.2, side: 0.12, damage: 0, gables: 'planks', rafters: false, t: 0.12 })); }
  for (const x of [-2.6, 2.6]) window_(p, x, y + 1.1, fz, { damage, w: 0.7, h: 0.9 });
  for (const s of [-1, 1]) p.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(p, 0, y + 1.1, 0, { damage }));
  p.step(STEP.trim);
  // shields in a row under the windows, a rack of spears, and the company's banner
  if (!far) for (let i = 0; i < 6; i++) { const x = (i < 3 ? -3.3 + i * 0.8 : 1.7 + (i - 3) * 0.8); if (damage && i % 3 === 1) continue;
    p.turn(x, damage > 1 ? 0.3 : y + 0.5, fz + (damage > 1 ? 0.7 : 0.1), Math.PI / 2 - (damage > 1 ? 0.5 : 0), 0, 0, () => { p.drum('flag', 0, 0, 0, [[0.4, 0], [0.34, 0.09], [0, 0.11]], { seg: p.level ? 6 : 10 }); if (p.near) p.drum('iron', 0, 0.09, 0, [[0.12, 0], [0, 0.09]], { seg: 6 }); }); }
  if (!far) {
    const rz = fz + 1.3; for (const x of [1.9, 3.6]) post(p, x, rz, 0, 1.5, 0.16, damage);
    if (damage < 2) { p.block('wood', 2.75, 1.3, rz, 1.8, 0.12, 0.14, small()).block('wood', 2.75, 0.35, rz, 1.8, 0.1, 0.12, small());
      for (let i = 0; i < 5; i += p.level ? 2 : 1) { const x = 2.05 + i * 0.35; beam(p, 'wood', [x, 0.05, rz + 0.35], [x, 2.75, rz - 0.15], 0.035); beam(p, 'iron', [x, 2.75, rz - 0.15], [x, 3.1, rz - 0.21], 0.07, { r1: 0.005 }); } }
    // a training post and a water butt
    post(p, -2.8, fz + 1.6, 0, 1.9, 0.26, damage); p.block('wood', -2.8, 1.35, fz + 1.6, 1.1, 0.14, 0.14, small()); barrel(p, -1.8, 0, fz + 0.75);
  }
  if (damage < 2) for (const x of far ? [-1.6] : [-1.6, 1.6]) p.block('flag', x, y + h - 1.95, fz + 0.12, 0.85, 1.85, 0.07, small({ rz: damage && x > 0 ? 0.2 : 0 }));
  if (damage === 1) { scorch(p, 2.4, y + 0.6, fz + 0.14, 2.2, 1.8); rubble(p, -3.2, fz + 0.9, 1.0, 5); }
  if (damage > 1) { rubble(p, -2, fz + 0.9, 1.5, 11); rubble(p, 2, fz + 0.4, 1.5, 9); rubble(p, 0, z, 1.8, 9); }
  return { door: [0, 0, fz + 1.4], smoke: [-w / 2 - 0.1, damage > 1 ? 4.8 : y + h + rise + 0.85, z], flag: flagPole(p, -3.8, 0, fz + 1.0, 6.2, { damage, size: 1.3 }) };
}

/** A round straw butt on a three-legged easel, facing +z, with arrows in it. */
function target(p, x, z, damage, down) {
  p.at(x, 0, z, 0, () => {
    const far = p.level > 1, seg = far ? 6 : p.level ? 10 : 18, R = 0.95, cy = down ? 0.3 : far ? 0.95 : 1.55; // no easel far off, so the butt rests on the ground
    if (!far) { p.step(STEP.frame); for (const s of [-1, 1]) beam(p, 'wood', [s * 0.95, -0.1, 0.35], [s * 0.2, down ? 1.0 : 2.5, -0.15], 0.07); beam(p, 'wood', [0, -0.1, -1.25], [0, down ? 1.0 : 2.5, -0.2], 0.07); }
    p.step(STEP.walls);
    p.turn(0, cy, down ? 0.7 : 0.1, down ? 0.25 : Math.PI / 2 - 0.12, 0, 0, () => {
      p.drum('thatch', 0, -0.14, 0, far ? [[R, 0], [R, 0.3], [0, 0.3]] : [[0, 0], [R - 0.08, 0], [R, 0.08], [R, 0.22], [R - 0.08, 0.3], [0, 0.3]], { seg, k: damage > 1 ? 0.4 : 1 });
      p.step(STEP.trim); const ring = (slot, r, lift) => p.drum(slot, 0, 0.16 + lift, 0, [[r, 0], [0, 0.005]], { seg });
      ring('hide', 0.72, 0); ring('flag', 0.52, 0.015); if (!far) { ring('hide', 0.34, 0.03); ring('flag', 0.16, 0.045); }
      if (far || down) return;
      for (let i = 0; i < (p.near ? 5 : 3); i++) { const ax = between(p, -0.45, 0.45), az = between(p, -0.45, 0.45), tip = [ax, 0.18, az], end = [ax + between(p, -0.12, 0.12), 0.85, az + between(p, -0.05, 0.2)]; beam(p, 'wood', tip, end, 0.018); beam(p, 'flag', [end[0] * 0.98 + tip[0] * 0.02, 0.68, end[2]], end, 0.05, { r1: 0.012 }); }
    });
  });
}

export function range(p, { damage }) {
  const far = p.level > 1;
  p.step(STEP.base); p.block('planks', -1.9, -C.deep, 1.55, 3.6, C.deep + 0.08, 3.3, small({ k: 0.7 }));
  // the open shelter at the side, where bows and arrows wait out the rain
  p.at(-1.9, 0, 1.55, 0, () => {
    p.step(STEP.frame); for (const x of [-1.5, 1.5]) for (const z of far ? [1.35] : [-1.35, 1.35]) post(p, x, z, 0, 2.8, 0.24, damage);
    if (damage < 2 && !far) for (const z of [-1.35, 1.35]) p.block('wood', 0, 2.6, z, 3.3, 0.2, 0.2, small());
    gableRoof(p, { slot: 'thatch', w: 3.1, d: 2.8, y: 2.8, rise: 1.15, over: 0.3, side: 0.2, damage, gables: 'planks', t: 0.24 });
    if (!far) { p.step(STEP.walls); p.block('planks', 0, 0, -1.35, 3, damage > 1 ? 0.6 : 1.15, 0.12, small({ k: [0.65, 1] })); p.step(STEP.trim); barrel(p, -1.0, 0, -0.7, 0.35, 0.8); p.block('planks', 0.5, 0.75, -0.7, 1.5, 0.1, 0.55, small()); for (const x of [0, 1.0]) post(p, x, -0.7, 0, 0.75, 0.12); if (p.near && damage < 2) for (let i = 0; i < 6; i++) { beam(p, 'wood', [-1.0 + (i % 3 - 1) * 0.1, 0.8, -0.7 + (i > 2 ? 0.1 : -0.1)], [-1.0 + (i % 3 - 1) * 0.22, 1.5, -0.7 + (i > 2 ? 0.2 : -0.2)], 0.015); } }
  });
  [[-2.2, -2.7], [0, -3.2], [2.2, -2.7]].forEach(([x, z], i) => target(p, x, z, damage, damage > 1 ? i !== 1 : damage === 1 && i === 2));
  p.step(STEP.trim);
  if (!far) { for (let i = 0; i < 4; i++) post(p, -2.4 + i * 1.6, -4.45, 0, 1.1, 0.16, damage); if (damage < 2) p.block('wood', 0, 0.85, -4.45, 5, 0.12, 0.1, small()); }
  if (damage && !far || damage > 1) rubble(p, 2.4, -1.4, 0.9, damage > 1 ? 9 : 3);
  if (damage > 1) rubble(p, -2, 2.2, 1.3);
  return { door: [-0.3, 0, 2.6], smoke: undefined, flag: flagPole(p, 2.6, 0, 2.6, 4.2, { damage, size: 0.9 }) };
}

export function stables(p, { damage }) {
  const w = 7.9, d = 3.8, z = -0.95, fz = z + d / 2, back = z - d / 2, hf = 3.5, hb = 2.5, far = p.level > 1, a = Math.atan2(hf - hb, d), n = 3;
  p.step(STEP.base); p.block('thatch', 0, -C.deep, z, w + 0.3, C.deep + 0.1, d + 0.3, small({ k: 0.6 }));
  p.step(STEP.frame); for (let i = 0; i <= (far ? 1 : n); i++) { const x = -w / 2 + 0.12 + (w - 0.24) * i / (far ? 1 : n); post(p, x, fz - 0.15, 0, hf, 0.26, damage); post(p, x, back + 0.15, 0, hb, 0.26, damage); }
  p.step(STEP.walls);
  const bh = damage > 1 ? 1.1 : hb;
  if (far) p.block('planks', 0, 0.05, back, w, bh, 0.2, small({ k: [0.6, 0.9] })); else p.block('planks', 0, 0.05, back, w, bh / 2, 0.2, small({ k: [0.6, 0.9] })).block('planks', 0, 0.05 + bh / 2, back, damage > 1 ? w * 0.45 : w, bh / 2, 0.2, small({ k: [0.9, 0.8] }));
  for (const s of [-1, 1]) p.block('planks', s * w / 2, 0.05, z, 0.18, damage > 1 ? 0.9 : hb - 0.1, d, small({ k: [0.6, 0.95] }));
  if (!far) for (let i = 1; i < n; i++) p.block('planks', -w / 2 + w * i / n, 0.05, z - 0.35, 0.14, 1.5, d - 0.9, small({ k: [0.55, damage > 1 ? 0.4 : 0.95] }));
  const slope = (x, wide, slot, th, lift, len, off, o) => p.block(slot, x, (hf + hb) / 2 + lift + off * Math.sin(a) - th / 2, z + off * Math.cos(a), wide, th, len, { rx: -a, ...o });
  if (!far && damage < 2) { p.step(STEP.rafters); for (let i = 0; i <= (p.level ? 4 : 8); i++) { slope(-w / 2 + 0.12 + (w - 0.24) * i / (p.level ? 4 : 8), 0.15, 'wood', 0.18, 0.06, d + 0.5, 0, small({ k: damage > 1 ? C.charred : 0.75 })); } }
  p.step(STEP.roof);
  const cols = damage ? (far ? 3 : 6) : 1, len = (d + 1.2) / Math.cos(a), W = w + 0.7;
  for (let i = 0; i < cols; i++) { if (damage > 1) break; if (damage === 1 && i === (far ? 1 : 3)) continue; slope(-W / 2 + W / cols * (i + 0.5), W / cols + 0.002, 'roof', 0.16, 0.28, len, 0, small({ k: damage && (i === 2 || i === 4) ? C.scorch : 1 })); }
  if (damage > 1) for (const s of [-1, 1]) fallen(p, 'roof', s * 2.3, 0.1, z - 1.4, 2.2, 2.4, 1);
  if (damage === 1 && !far) slope(-W / 2 + W / 6 * 3.5, W / 6, 'roof', 0.16, 0.28, len * 0.4, -len * 0.3, small({ k: C.scorch }));
  p.step(STEP.trim);
  if (damage < 2 && !far) { p.block('wood', 0, hf - 0.15, fz - 0.15, w, 0.22, 0.22, small()); slope(0, W + 0.1, 'wood', 0.2, 0.26, 0.14, len / 2 + 0.02, small()); }
  if (!far) {
    // straw on the floor and in the racks, a water trough, and the paddock fence
    for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + 0.5) / n; p.drum('thatch', x + between(p, -0.4, 0.4), 0.05, z - 1.3, [[0.85, 0], [0.6, 0.4], [0.05, 0.6]], { seg: p.level ? 6 : 9, k: damage > 1 ? 0.35 : 1 }); }
    p.block('planks', -2.2, 0, fz + 0.65, 2.2, 0.55, 0.7, small({ k: [0.6, 1] })).block('void', -2.2, 0.54, fz + 0.65, 2, 0.04, 0.5, small());
    for (let i = 0; i < 3; i++) p.block('thatch', 1.9 + (i % 2) * 1.15, i === 2 ? 0.65 : 0, fz + 0.75 + (i === 1 ? 0.15 : 0), 1.1, 0.65, 0.75, { b: 0.1, ry: between(p, -0.2, 0.2), k: damage > 1 ? 0.35 : 1 });
    const fence = (x0, z0, x1, z1, k) => { const L = Math.hypot(x1 - x0, z1 - z0), m = Math.round(L / 1.7); for (let i = 0; i <= m; i++) post(p, x0 + (x1 - x0) * i / m, z0 + (z1 - z0) * i / m, -0.1, 1.35, 0.15, damage); if (damage > 1) return; for (const y of [0.55, 1.05]) if (!(damage && k && y > 1)) beam(p, 'wood', [x0, y, z0], [x1, y, z1], 0.06); };
    fence(-4.1, fz, -4.1, 3.4, 0); fence(4.1, fz, 4.1, 3.4, 0); fence(-4.1, 3.4, -1, 3.4, 1); fence(1, 3.4, 4.1, 3.4, 0);
  } else { p.block('thatch', 2.6, 0, fz + 0.8, 1.8, 0.9, 1); }
  if (damage) rubble(p, -2.8, fz + 0.3, 1.3, damage > 1 ? 9 : 4);
  if (damage > 1) rubble(p, 1.5, z + 0.5, 1.6, 9);
  return { door: [0, 0, 3.5], smoke: undefined, flag: flagPole(p, -w / 2 + 0.1, damage > 1 ? 0 : hf, fz - 0.15, damage > 1 ? 3 : 1.2, { size: 0.9 }) };
}

export function workshop(p, { damage }) {
  const w = 5.4, d = 4.6, x = -0.75, z = -0.95, h = 4.6, rise = 2.9, far = p.level > 1;
  p.step(STEP.base); p.block('planks', x, -C.deep, z, w + 0.6, C.deep + 0.12, d + 0.6, small({ k: 0.7 }));
  p.at(x, 0, z, 0, () => {
    p.step(STEP.frame);
    for (const px of far ? [-w / 2, w / 2] : [-w / 2, 0, w / 2]) for (const s of [-1, 1]) { post(p, px, s * d / 2, 0, h, 0.36, damage); if (!far) p.block('stone', px, 0, s * d / 2, 0.62, 0.4, 0.62, { b: 0.06 }); }
    if (damage < 2 && !far) { for (const s of [-1, 1]) p.block('wood', 0, h - 0.2, s * d / 2, w + 0.4, 0.28, 0.28, small()); if (!far) for (const px of [-w / 2, w / 2]) p.block('wood', px, h - 0.2, 0, 0.28, 0.28, d, small()); }
    if (!far && damage < 2) for (const px of [-w / 2, 0, w / 2]) for (const s of [-1, 1]) beam(p, 'wood', [px, h - 1.3, s * d / 2], [px + (px > 0 ? -1.1 : 1.1), h - 0.15, s * d / 2], 0.09);
    p.step(STEP.walls); p.block('planks', 0, 0.1, -d / 2 + 0.1, w, damage > 1 ? 1.2 : h - 0.5, 0.16, small({ k: [0.55, 0.85] }));
    if (!far) for (const s of [-1, 1]) p.block('planks', s * (w / 2 - 0.1), 0.1, -d / 4, 0.16, damage > 1 ? 0.8 : h - 1.9, d / 2, small({ k: [0.55, 0.95] }));
    gableRoof(p, { w: w + 0.2, d, y: h, rise, over: 0.4, side: 0.3, damage, gables: 'planks' });
    if (!far) {
      p.step(STEP.trim);
      // the bench, the anvil on its stump, the forge
      p.block('planks', -1.1, 0.95, -1.55, 2.4, 0.14, 0.8, small()); for (const q of [-2.1, -0.1]) post(p, q, -1.55, 0.1, 0.85, 0.16);
      p.drum('wood', 1.0, 0.1, 0.9, [[0.36, 0], [0.3, 0.55], [0, 0.55]], { seg: 8 }); p.block('iron', 1.0, 0.65, 0.9, 0.34, 0.22, 0.28, small()).block('iron', 1.05, 0.87, 0.9, 0.85, 0.2, 0.34, { b: 0.04 });
      p.block('stone', 1.8, 0.1, -1.4, 1.3, 0.95, 1, { b: 0.06 }).block('flag', 1.8, 1.05, -1.4, 0.7, 0.07, 0.5, small({ k: 0.6 }));
    }
  });
  // timber waiting to be cut, at the front left
  p.step(STEP.trim);
  for (let i = 0; i < (far ? (damage ? 0 : 1) : 9); i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, col = i - [0, 4, 7][row], lx = -3.6 + col * 0.46 + row * 0.23, ly = 0.22 + row * 0.38; if (far) p.block('wood', -3, 0, 2.6, 1.4, 0.8, 1.9); else beam(p, 'wood', [lx, ly, 1.7], [lx + between(p, -0.1, 0.1), ly, between(p, 3.4, 3.7)], 0.18, { open: false, k: between(p, 0.7, damage > 1 ? 0.5 : 1.05) }); }
  // a siege wheel on trestles, half built: the rim stops short and two spokes are still to go in
  p.at(0.1, 0, 3.0, -0.15, () => {
    if (far) { if (damage < 2) p.block('wood', 0, 0, 0, 2.3, 2.3, 0.2); return; }
    const R = 1.35, cy = 1.55, m = 12, have = 9;
    for (let i = 0; i < have; i++) { if (damage > 1 && i % 2) continue; const q = (i + 0.5) / m * TAU - 0.6, len = TAU * R / m + 0.08; p.block('wood', Math.cos(q) * R, cy + Math.sin(q) * R - 0.15, 0, len, 0.3, 0.26, small({ rz: q + Math.PI / 2 })); }
    if (!far) { for (let i = 0; i < 6; i++) { if (i === 2 || i === 5) continue; const q = i / 6 * TAU - 0.35; beam(p, 'wood', [0, cy, 0], [Math.cos(q) * (R - 0.1), cy + Math.sin(q) * (R - 0.1), 0], 0.08); } beam(p, 'iron', [0, cy, -0.3], [0, cy, 0.3], 0.2, { open: false }); for (const s of [-1, 1]) { beam(p, 'wood', [s * 0.8, -0.1, 0.45], [0, cy, 0.22], 0.08); beam(p, 'wood', [s * 0.8, -0.1, -0.45], [0, cy, -0.22], 0.08); } }
  });
  // the crane: mast, jib, stay and a block of stone on the rope
  const mx = 3.4, mz = -0.6, top = damage > 1 ? 3.2 : 7.8;
  p.step(STEP.frame); p.block('wood', mx, 0, mz, 0.42, top, 0.42, { b: 0.06, k: [0.6, damage > 1 ? C.charred : 1] });
  if (!far) p.block('wood', mx, 0, mz, 2.6, 0.3, 0.3, small()).block('wood', mx, 0, mz, 0.3, 0.3, 2.6, small());
  if (!far) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) beam(p, 'wood', [mx + ox * 1.15, 0.2, mz + oz * 1.15], [mx, 2.4, mz], 0.1);
  p.step(STEP.rafters);
  if (damage < 2) {
    const tip = [mx - 2.0, 7.5, mz + 3.2]; beam(p, 'wood', [mx, 5.2, mz], tip, 0.15);
    if (!far) { beam(p, 'hide', [mx, top, mz], tip, 0.03); p.step(STEP.trim); const load = damage ? 0.5 : 3; beam(p, 'hide', tip, [tip[0], load + 0.55, tip[2]], 0.025); p.block('stone', tip[0], load, tip[2], 0.85, 0.55, 0.65, { b: 0.06 }); p.drum('wood', mx, 1.2, mz + 0.3, [[0.3, 0], [0.3, 0.55], [0, 0.55]], { seg: 8 }); }
  } else { beam(p, 'wood', [mx, 3, mz], [mx - 1.4, 0.2, mz + 3.4], 0.16, { k: C.charred }); rubble(p, mx - 0.6, mz + 2, 1.3); }
  if (damage && !far || damage > 1) rubble(p, 1.2, 2.6, 1, damage > 1 ? 9 : 3);
  if (damage === 1) p.at(x, 0, z - d / 2, 0, () => scorch(p, 0, 1, d + 0.0, 1, 0.1));
  if (damage > 1) rubble(p, x, z + 1, 2.0, 11);
  return { door: [x, 0, z + d / 2 + 0.6], smoke: damage > 1 ? [x, 1.2, z] : [x + 1.8, 1.3, z - 1.4], flag: flagPole(p, x - w / 2 - 0.2, damage > 1 ? 0 : h + rise, z, damage > 1 ? 4 : 1.3, { size: 1 }) };
}
