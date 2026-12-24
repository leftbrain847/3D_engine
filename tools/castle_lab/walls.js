// Walls, corners and gates: each near and at game distance, damage, build order, and whole rings on uneven ground.
import { builtTo } from '../../kits/castle/index.js';
import { castleWall, castleCorner, castleGate, ringLayout } from '../../kits/castle/walls.js';

const KINDS = ['stone', 'palisade', 'stakes'], HIGH = { stone: 7.2, palisade: 4.2, stakes: 2.2 };

/** A gate with its leaves swung `swing` of the way open. */
function gate(ctx, o, x, y, z, ry, side, swing = 0.6) {
  const g = castleGate(ctx.THREE, ctx, o), m = [ctx.add(g.frame, x, y, z, ry, side)];
  for (const l of g.leaves) m.push(ctx.add(l.geometry, x + Math.cos(ry) * l.x + Math.sin(ry) * l.z, y + l.y, z - Math.sin(ry) * l.x + Math.cos(ry) * l.z, ry + l.open * swing, side));
  return m;
}
const wall = (ctx, o, x, y, z, ry = 0, side = 'blue') => { const g = castleWall(ctx.THREE, ctx, { level: ctx.level, ...o }); ctx.add(g, x, y, z, ry, side); for (const [i, p] of g.userData.posts.entries()) if (i % 3 === 1) ctx.person(x + Math.cos(ry) * p.x + Math.sin(ry) * p.z, y + p.y, z - Math.sin(ry) * p.x + Math.cos(ry) * p.z); return g; };

/** Corner, wall, corner, gate along a straight line. */
function sample(ctx, kind, side = 'blue', damage = 0) {
  const level = ctx.level, reach = { stone: 1.1, palisade: 0.85, stakes: 0.45 }[kind], gw = { stone: 7.4, palisade: 6.2, stakes: 4.8 }[kind];
  wall(ctx, { kind, length: 12, damage, seed: 3 }, -6, 0, 0, 0, side);
  for (const x of [-12 - reach, reach]) ctx.add(castleCorner(ctx.THREE, ctx, { kind, angle: 0, level, damage, seed: 5 }), x, 0, 0, 0, side);
  gate(ctx, { kind, level, damage, seed: 2 }, reach * 2 + gw / 2, 0, 0, 0, side);
  ctx.person(reach * 2 + gw / 2 - 1, 0, 2.6); ctx.person(reach * 2 + gw / 2 + 1, 0, 2.6); ctx.person(-8, 0, 3);
}
const scenes_ = {};
for (const k of KINDS) {
  const h = HIGH[k];
  scenes_[`${k}_near`] = (ctx) => { sample(ctx, k); return { from: [-9, h * 0.7 + 3.5, 13 + h * 1.4], to: [0, h * 0.4, 0], fov: 46 }; };
  scenes_[`${k}_close`] = (ctx) => { sample(ctx, k, 'red'); return { from: [13, h * 0.6 + 2, 5 + h], to: [6, h * 0.45, 0], fov: 46 }; };
  scenes_[`${k}_back`] = (ctx) => { sample(ctx, k); return { from: [-12, h + 6, -11 - h], to: [-1, h * 0.4, 0], fov: 46 }; };
  scenes_[`${k}_far`] = (ctx) => { sample(ctx, k); sample({ ...ctx, add: (g, x, y, z, ry) => ctx.add(g, x + 30, y, z - 6, ry, 'red'), person: (x, y, z) => ctx.person(x + 30, y, z - 6) }, k, 'red'); return { from: [16, 36, 56], to: [12, 0, -2], fov: 40 }; };
  scenes_[`${k}_damage`] = (ctx) => { [0, 1, 2].forEach((d, i) => wall(ctx, { kind: k, length: 16, damage: d, seed: 4 + i }, (i - 1) * 18, 0, 0, 0, i === 1 ? 'red' : 'blue')); return { from: [6, 24, 40], to: [0, 1.5, 0], fov: 44 }; };
  scenes_[`${k}_wrecked`] = (ctx) => { [1, 2].forEach((d, i) => sample({ ...ctx, add: (g, x, y, z, ry, side) => ctx.add(g, x + i * 30 - 16, y, z, ry, side), person: (x, y, z) => ctx.person(x + i * 30 - 16, y, z) }, k, 'blue', d)); return { from: [8, h + 17, 38], to: [3, h * 0.3, 0], fov: 46, span: 40 }; };
  scenes_[`${k}_breach`] = (ctx) => { wall(ctx, { kind: k, length: 20, damage: 2, seed: 6 }, 0, 0, 0); ctx.person(-1, 0, 4); return { from: [-7, h + 4, 14 + h], to: [0, h * 0.35, 0], fov: 46 }; };
  scenes_[`${k}_build`] = (ctx) => {
    const n = castleWall(ctx.THREE, ctx, { kind: k, length: 10, level: ctx.level }).userData.steps.length;
    for (let i = 0; i < n; i++) { const g = castleWall(ctx.THREE, ctx, { kind: k, length: 10, level: ctx.level, seed: 2 }); ctx.add(builtTo(g, (i + 1) / n), (i % 4) * 12 - 18, 0, Math.floor(i / 4) * 12 - 6, 0); }
    return { from: [0, 30, 38], to: [0, 0, 0], fov: 44 };
  };
}

const bumps = (x, z) => 1.4 * Math.sin(x * 0.09 + 1) * Math.cos(z * 0.07) + 0.7 * Math.sin((x + z) * 0.13) + 0.5;
function land(ctx, height) {
  const g = new ctx.THREE.PlaneGeometry(600, 600, 300, 300).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals(); ctx.ground.geometry = g;
}
function ring(ctx, kind, x, z, r, height, side = 'blue', damage = () => 0) {
  const pieces = ringLayout({ x, z, r, gates: [0], kind, height });
  pieces.forEach((p, i) => {
    if (p.piece === 'wall') wall(ctx, { kind, length: p.length, rise: p.rise, seed: i + 1, damage: damage(i) }, p.x, p.y, p.z, p.ry, side);
    else if (p.piece === 'gate') gate(ctx, { kind, width: p.length, level: ctx.level, seed: i }, p.x, p.y, p.z, p.ry, side);
    else ctx.add(castleCorner(ctx.THREE, ctx, { kind, angle: p.angle, level: ctx.level, seed: i }), p.x, p.y, p.z, p.ry, side);
  });
}
// one corner of the fence close up, and the whole ring from where it is only a line
scenes_.stakes_corner = (ctx) => { ring(ctx, 'stakes', 0, 0, 14, () => 0); const c = ringLayout({ r: 14, gates: [0], kind: 'stakes' }).filter((p) => p.piece === 'corner')[0]; ctx.person(c.x * 1.4, 0, c.z * 1.4); return { from: [c.x * 1.2 + 7, 7, c.z * 1.2 + 6], to: [c.x, 1, c.z], fov: 42 }; };
scenes_.ring_150 = (ctx) => { land(ctx, bumps); ring(ctx, 'stakes', 0, 0, 14, bumps); return { from: [46, 80, 119], to: [0, 0, 0], fov: 40, span: 30 }; };
// the reference picture's camera: high, a little to one side
scenes_.ring_stone = (ctx) => { ring(ctx, 'stone', 0, 0, 28, () => 0); for (let i = 0; i < 24; i++) ctx.person(-8 + (i % 8) * 2, 0, 40 + Math.floor(i / 8) * 2); return { from: [26, 40, 78], to: [0, 0, 4], fov: 40, span: 60 }; };
scenes_.ring_palisade = (ctx) => { land(ctx, bumps); ring(ctx, 'palisade', 0, 0, 16, bumps); return { from: [17, 28, 46], to: [0, 0, 2], fov: 40, span: 36 }; };
// one corner of a ring from above and inside: how the two walks and their rails meet
scenes_.corner_walk = (ctx) => { ring(ctx, 'palisade', 0, 0, 16, () => 0); const c = ringLayout({ r: 16, gates: [0], kind: 'palisade' }).filter((p) => p.piece === 'corner')[1]; return { from: [c.x * 0.45, 13, c.z * 0.45], to: [c.x, 3, c.z], fov: 46 }; };
scenes_.ring_stakes = (ctx) => { land(ctx, bumps); ring(ctx, 'stakes', 0, 0, 14, bumps, 'red'); return { from: [14, 23, 38], to: [0, 0, 2], fov: 40, span: 30 }; };
scenes_.ring_slope = (ctx) => { const h = (x, z) => bumps(x, z) * 1.6; land(ctx, h); ring(ctx, 'stone', 0, 0, 28, h, 'red', (i) => (i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0)); return { from: [-34, 36, 72], to: [0, 0, 2], fov: 40, span: 60 }; };
// game distance: about 60 m from above, a whole stretch with its corners and gate, then the three damage states
const at60 = (to) => ({ from: [to[0] + 21, to[1] + 24.4, to[2] + 50.8], to, fov: 40, span: 34 });
for (const k of KINDS) {
  scenes_[`${k}_game`] = (ctx) => { sample(ctx, k); return at60([0, 1.5, 0]); };
  scenes_[`${k}_hurt`] = (ctx) => { [0, 1, 2].forEach((d, i) => wall(ctx, { kind: k, length: 11, damage: d, seed: 4 + i }, (i - 1) * 13, 0, 0, 0, i === 1 ? 'red' : 'blue')); return at60([0, 2, 0]); };
}
export const scenes = scenes_;
