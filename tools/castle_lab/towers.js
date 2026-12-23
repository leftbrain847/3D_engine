// The towers, gatehouse and keep: each near, at game distance, battered and broken, and half built.
import { castleTower, castleBanner } from '../../kits/castle/towers.js';
import { builtTo } from '../../kits/castle/index.js';

const DEG = Math.PI / 180;
/** A piece with its flag flying at each of its flag points. */
export function place(ctx, make, o, x, z, ry = 0, side = 'blue') {
  const { THREE, shapePen, add, level } = ctx, g = make(THREE, { shapePen }, { level, ...o });
  add(g, x, 0, z, ry, side);
  const f = g.userData.marks?.flag; if (f && !o.damage) flag(ctx, x + f[0] * Math.cos(ry) + f[2] * Math.sin(ry), f[1] - 0.3, z - f[0] * Math.sin(ry) + f[2] * Math.cos(ry), 2.2, side);
  return g;
}
export function flag({ THREE, shapePen, add, level }, x, y, z, h, side = 'blue', seed = Math.round(x * 7 + z)) { const b = castleBanner(THREE, { shapePen }, { h, level, seed }); add(b.pole, x, y, z, 0, side); add(b.cloth, x, y, z, 0, side); }
/** A game-distance view: from above and in front, like the reference. */
export const far = (to, d = 60) => ({ from: [to[0] + d * Math.sin(22 * DEG) * Math.cos(24 * DEG), to[1] + d * Math.sin(24 * DEG), to[2] + d * Math.cos(22 * DEG) * Math.cos(24 * DEG)], to, fov: 40 });
export const people = (ctx, posts, x = 0, z = 0) => { for (const p of posts) ctx.person(x + p.x, p.y, z + p.z); };

const KINDS = ['watch', 'round', 'square'], X = [-12, 0, 12];
export const scenes = {
  near(ctx) { KINDS.forEach((kind, i) => { const g = place(ctx, castleTower, { kind, seed: 3 + i }, X[i], 0); people(ctx, g.userData.posts, X[i]); ctx.person(X[i] + 4.6, 0, 3); }); return { from: [9, 13, 34], to: [0, 7.5, 0], fov: 46 }; },
  close(ctx) { const g = place(ctx, castleTower, { kind: 'round', seed: 3 }, 0, 0); people(ctx, g.userData.posts); ctx.person(4.4, 0, 2); return { from: [6, 12, 16], to: [0, 10.5, 0], fov: 46 }; },
  watch(ctx) { const g = place(ctx, castleTower, { kind: 'watch', seed: 3 }, 0, 0); people(ctx, g.userData.posts); ctx.person(3, 0, 2); return { from: [7, 8, 14], to: [0, 4.4, 0], fov: 46 }; },
  game(ctx) { KINDS.forEach((kind, i) => { const g = place(ctx, castleTower, { kind, seed: 3 + i }, X[i] * 1.2, 0); people(ctx, g.userData.posts, X[i] * 1.2); }); return far([0, 6, 0]); },
  damage(ctx) { KINDS.forEach((kind, i) => { for (const damage of [0, 1, 2]) place(ctx, castleTower, { kind, damage, seed: 3 + i }, (i * 3 + damage - 4) * 8.6, 0, 0, i % 2 ? 'red' : 'blue'); }); return { from: [6, 40, 90], to: [0, 4, 0], fov: 46 }; },
  broken(ctx) { KINDS.forEach((kind, i) => place(ctx, castleTower, { kind, damage: 2, seed: 3 + i }, X[i], 0)); place(ctx, castleTower, { kind: 'round', damage: 1, seed: 5 }, 23, 0); return { from: [13, 18, 36], to: [5, 5, 0], fov: 46 }; },
  steps(ctx) { [0.13, 0.3, 0.42, 0.55, 0.68, 0.8, 0.9, 1].forEach((done, i) => { const g = place(ctx, castleTower, { kind: 'round', seed: 3, damage: 0 }, (i - 3.5) * 8.4, 0); builtTo(g, done); const w = castleTower(ctx.THREE, ctx, { kind: 'watch', level: ctx.level, seed: 4 }); ctx.add(builtTo(w, done), (i - 3.5) * 8.4, 0, 11, 0); }); ctx.scene.children.filter((m) => m.isMesh && m.position.y > 5).forEach((m) => { m.visible = false; }); return { from: [0, 38, 80], to: [0, 5, 0], fov: 46 }; },
  red(ctx) { KINDS.forEach((kind, i) => place(ctx, castleTower, { kind, seed: 3 + i }, X[i], 0, 0, 'red')); return far([0, 6, 0], 48); },
};
