// The buildings: each one near and at game distance, its damage states, its build steps, both sides, and a village seen as the game sees it.
import { builtTo } from '../../kits/castle/index.js';
import { BUILDINGS, castleBuilding } from '../../kits/castle/buildings.js';
import { buildingSite } from '../../kits/castle/site.js';

const KINDS = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].tier);
const make = (ctx, kind, o = {}) => castleBuilding(ctx.THREE, ctx, { kind, level: ctx.level, ...o });
/** A camera looking down at (0, ty, tz) from dist metres, front and a little to the side. */
const view = (dist, ty = 2, fov = 40, tz = 0, az = 0.45, el = 0.5) => ({ from: [Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, tz + Math.cos(az) * Math.cos(el) * dist], to: [0, ty, tz], fov });
export const scenes = {};
for (const kind of KINDS) {
  const s = BUILDINGS[kind], size = Math.max(s.w, s.h * 1.3, 4);
  scenes[`near_${kind}`] = (ctx) => { ctx.add(make(ctx, kind, { seed: +(ctx.q.seed ?? 1) }), 0, 0, 0); ctx.person(s.w * 0.32, 0, s.d / 2 + 0.4); return view(size * 1.75, s.h * 0.34, 40, 0, 0.5, 0.42); };
  scenes[`damage_${kind}`] = (ctx) => { const gap = s.w + 1.5; [0, 1, 2].forEach((damage, i) => ctx.add(make(ctx, kind, { damage, seed: 2 }), (i - 1) * gap, 0, 0)); return view(gap * 3.2, 1.5, 40, 0, 0.2, 0.55); };
  scenes[`steps_${kind}`] = (ctx) => { const gap = s.w + 1; for (let i = 0; i < 6; i++) ctx.add(builtTo(make(ctx, kind, { seed: 1 }), (i + 1) / 6), ((i % 3) - 1) * gap, 0, (i < 3 ? -1 : 1) * (s.d / 2 + 1.5)); return view(gap * 3.3, 0.5, 40, 0, 0.1, 0.7); };
}
scenes.near_house_big = (ctx) => { ctx.add(make(ctx, 'house', { seed: 2 }), 0, 0, 0); ctx.person(2.2, 0, 3.6); return view(15, 3, 40, 0, 0.5, 0.42); };
/** All of them together, as the reference picture sees a camp. */
const PLAN = [['barracks', -12, -13], ['house', -1, -14, 2], ['granary', 9, -13], ['house', 18, -6, 1, -0.5], ['workshop', -20, 0, 1, 0.35], ['yurt', -8, -1], ['well', 0, 1], ['pavilion', 8, -2], ['market', 0, 10, 2], ['house', 11, 8, 4, -0.3], ['tent', 18, 6, 2, -0.3], ['tent', 21, 1, 1, -0.6], ['stables', -14, 12, 1, 0.3], ['range', 17, 18, 1, -0.2], ['elephant_yard', -2, 25, 1]];
const village = (side, damage = 0) => (ctx) => {
  for (const [kind, x, z, seed = 1, ry = 0] of PLAN) ctx.add(make(ctx, kind, { seed, damage }), x, 0, z, ry, side);
  for (let i = 0; i < 9; i++) ctx.person(-9 + i * 2.6, 0, 4.5 + (i % 3));
  return view(70, 1, 44, 5, 0.12, 0.66);
};
scenes.village = village('blue'); scenes.village_red = village('red'); scenes.village_sacked = village('red', 2);
scenes.distance = (ctx) => { KINDS.forEach((kind, i) => ctx.add(make(ctx, kind, { seed: 1 + i }), ((i % 4) - 1.5) * 15, 0, (Math.floor(i / 4) - 1) * 14)); return view(66, 1, 42, 0, 0.3, 0.55); };
/** The elephant yard from above its pen: the biggest piece, too wide for the near view's frame. */
scenes.yard = (ctx) => { ctx.add(make(ctx, 'elephant_yard'), 0, 0, 0); ctx.person(0, 0, 4); return view(30, 2, 40, 0, 0.35, 0.8); };

/** The second pass's pieces side by side from 60 m, as the game sees them, then each one near (both tents). */
const PASS = [['yurt', 1], ['tent', 1], ['tent', 2], ['elephant_yard', 1], ['stables', 1], ['barracks', 1], ['market', 1], ['workshop', 1], ['well', 1], ['range', 1], ['pavilion', 1]];
const sheet = (damage = 0, side = 'blue') => (ctx) => { PASS.forEach(([kind, seed], i) => ctx.add(make(ctx, kind, { seed, damage }), ((i % 4) - 1.5) * 12.5 + (i > 7 ? 6 : 0), 0, (Math.floor(i / 4) - 1) * 12, 0, side)); ctx.person(0, 0, 6); return view(60, 1, 40, 1, 0.3, 0.6); };
scenes.pass = sheet(); scenes.pass_red = sheet(0, 'red'); scenes.pass_hit = sheet(1); scenes.pass_broken = sheet(2);
for (const [kind, seed] of PASS) scenes[`close_${kind}${kind === 'tent' ? seed : ''}`] = (ctx) => { const s = BUILDINGS[kind], size = Math.max(s.w, s.h * 1.3, 4); ctx.add(make(ctx, kind, { seed }), 0, 0, 0); ctx.person(s.w * 0.32, 0, s.d / 2 + 0.4); return view(size * 1.6, s.h * 0.3, 40, 0, 0.5, 0.45); };
/** Half built with its site beside it, as the game will show it. */
scenes.site = (ctx) => { ['house', 'barracks', 'yurt', 'stables', 'elephant_yard', 'well'].forEach((kind, i) => { const x = ((i % 3) - 1) * 13, z = (Math.floor(i / 3) - 0.5) * 14; ctx.add(builtTo(make(ctx, kind), 0.5), x, 0, z); ctx.add(buildingSite(ctx.THREE, ctx, { ...BUILDINGS[kind], level: ctx.level, seed: 1 + i }), x, 0, z); }); return view(48, 1, 40, 0, 0.3, 0.65); };
/** The elephant yard alone from 60 m: the sheet above hides it behind the workshop. */
scenes.yard_far = (ctx) => { ctx.add(make(ctx, 'elephant_yard'), 0, 0, 0); ctx.person(0, 0, 6); return view(60, 1, 24, 0, 0.3, 0.6); };
