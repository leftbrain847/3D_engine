// The towers, gatehouse and keep: each near, at game distance, battered and broken, and half built.
import { castleTower, castleBanner } from '../../kits/castle/towers.js';
import { builtTo, castlePen } from '../../kits/castle/index.js';
import { castleKeep } from '../../kits/castle/keep.js';
import { castleGatehouse } from '../../kits/castle/gatehouse.js';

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

/** The gatehouse with its bridge (open 0 down .. 1 raised), portcullis (0 shut .. 1 open) and chains, and a stretch of wall each side if asked. */
export function gate(ctx, o, x, z, { raise = 0, open = 1, walls = 0, side = 'blue', done = 1 } = {}) {
  const { THREE, shapePen, add, level } = ctx, g = castleGatehouse(THREE, { shapePen }, { level, ...o }), B = g.bridge, P = g.portcullis, rot = B.down + (B.up - B.down) * raise;
  add(builtTo(g.frame, done), x, 0, z, 0, side); if (done < 1) return g;
  add(B.geometry, x, B.y, z + B.z, 0, side).rotation.x = rot; add(P.geometry, x + P.x, P.y + P.lift * open, z + P.z, 0, side);
  for (const c of g.chains) { const [bx, by, bz] = c.b, b = [bx, B.y + by * Math.cos(rot) - bz * Math.sin(rot), B.z + by * Math.sin(rot) + bz * Math.cos(rot)], pen = castlePen(shapePen, { level }); pen.rod('iron', [x + c.a[0], c.a[1], z + c.a[2]], [x + b[0], b[1], z + b[2]], 0.07, { seg: 5 }); add(pen.geometry(THREE), 0, 0, 0, 0, side); }
  if (!o.damage) for (const f of g.frame.userData.marks.flags) flag(ctx, x + f[0], f[1] - 0.3, z + f[2], 2.2, side);
  if (walls) for (const s of [-1, 1]) wall(ctx, x + s * g.frame.userData.joinX, z, x + s * (g.frame.userData.joinX + walls), z, side);
  return g;
}
/** A plain stretch of wall for the lab (the real walls are their own kit). */
export function wall(ctx, ax, az, bx, bz, side = 'blue') {
  const { THREE, shapePen, add, level } = ctx, L = Math.hypot(bx - ax, bz - az), pen = castlePen(shapePen, { level }), n = Math.floor(L / 1.7);
  pen.block('dark', 0, -1, 0, L, 1.8, 2.1, { k: [0.6, 0.9] }).block('stone', 0, 0.8, 0, L, 6.4, 1.7, { k: [0.75, 1] }); for (let i = 0; i < n; i++) pen.block('stone', (i - (n - 1) / 2) * (L / n), 7.2, 0.6, 0.95, 0.9, 0.45);
  add(pen.geometry(THREE), (ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), side);
}

const KINDS = ['watch', 'round', 'square'], X = [-12, 0, 12];
export const scenes = {
  near(ctx) { KINDS.forEach((kind, i) => { const g = place(ctx, castleTower, { kind, seed: 3 + i }, X[i], 0); people(ctx, g.userData.posts, X[i]); ctx.person(X[i] + 4.6, 0, 3); }); return { from: [9, 13, 34], to: [0, 7.5, 0], fov: 46 }; },
  close(ctx) { const g = place(ctx, castleTower, { kind: 'round', seed: 3 }, 0, 0); people(ctx, g.userData.posts); ctx.person(4.4, 0, 2); return { from: [6, 12, 16], to: [0, 10.5, 0], fov: 46 }; },
  watch(ctx) { const g = place(ctx, castleTower, { kind: 'watch', seed: 3 }, 0, 0); people(ctx, g.userData.posts); ctx.person(3, 0, 2); return { from: [7, 8, 14], to: [0, 4.4, 0], fov: 46 }; },
  game(ctx) { KINDS.forEach((kind, i) => { const g = place(ctx, castleTower, { kind, seed: 3 + i }, X[i] * 1.2, 0); people(ctx, g.userData.posts, X[i] * 1.2); }); return far([0, 6, 0]); },
  damage(ctx) { KINDS.forEach((kind, i) => { for (const damage of [0, 1, 2]) place(ctx, castleTower, { kind, damage, seed: 3 + i }, (i * 3 + damage - 4) * 8.6, 0, 0, i % 2 ? 'red' : 'blue'); }); return { from: [6, 40, 90], to: [0, 4, 0], fov: 46 }; },
  broken(ctx) { KINDS.forEach((kind, i) => place(ctx, castleTower, { kind, damage: 2, seed: 3 + i }, X[i], 0)); place(ctx, castleTower, { kind: 'round', damage: 1, seed: 5 }, 23, 0); return { from: [13, 18, 36], to: [5, 5, 0], fov: 46 }; },
  steps(ctx) { [0.13, 0.3, 0.42, 0.55, 0.68, 0.8, 0.9, 1].forEach((done, i) => { const g = place(ctx, castleTower, { kind: 'round', seed: 3, damage: 0 }, (i - 3.5) * 8.4, 0); builtTo(g, done); const w = castleTower(ctx.THREE, ctx, { kind: 'watch', level: ctx.level, seed: 4 }); ctx.add(builtTo(w, done), (i - 3.5) * 8.4, 0, 11, 0); }); ctx.scene.children.filter((m) => m.isMesh && m.position.y > 5).forEach((m) => { m.visible = false; }); return { from: [0, 38, 80], to: [0, 5, 0], fov: 46 }; },
  gate(ctx) { const g = gate(ctx, { seed: 2 }, 0, 0, { open: 0.45, walls: 7 }); people(ctx, g.frame.userData.posts); ctx.person(0, 0.06, 6); ctx.person(1, 0, 0); return { from: [10, 10, 30], to: [0, 6.5, 2], fov: 46 }; },
  mouth(ctx) { gate(ctx, { seed: 2 }, 0, 0, { open: 0.3, walls: 5 }); ctx.person(0.6, 0.06, 3); return { from: [4, 4.5, 14], to: [0, 4, 0], fov: 46 }; },
  raised(ctx) { gate(ctx, { seed: 2 }, 0, 0, { raise: 1, open: 0, walls: 7 }); return { from: [26, 11, 24], to: [0, 7, 1], fov: 46 }; },
  gatefar(ctx) { gate(ctx, { seed: 2 }, 0, 0, { walls: 9 }); return far([0, 6, 3], 62); },
  gatedamage(ctx) { [0, 1, 2].forEach((damage) => gate(ctx, { seed: 2, damage }, (damage - 1) * 24, 0, { walls: 4, side: damage === 1 ? 'red' : 'blue' })); return { from: [8, 32, 74], to: [0, 5, 3], fov: 46 }; },
  gatesteps(ctx) { [0.13, 0.3, 0.42, 0.55, 0.68, 0.8, 1].forEach((done, i) => gate(ctx, { seed: 2 }, (i % 4 - 1.5) * 18 + (i > 3 ? 9 : 0), i > 3 ? 18 : -6, { done })); return { from: [6, 46, 62], to: [0, 3, 4], fov: 46 }; },
  keep1(ctx) { const g = place(ctx, castleKeep, { size: 1, seed: 4 }, 0, 0); people(ctx, g.userData.posts); const [x, y, z] = g.userData.marks.door; ctx.person(x, y, z + 0.6); ctx.person(7, 0, 9); return { from: [15, 17, 32], to: [0, 9, 0], fov: 46 }; },
  keep2(ctx) { const g = place(ctx, castleKeep, { size: 2, seed: 4 }, 0, 0); people(ctx, g.userData.posts); ctx.person(10, 0, 13); return { from: [24, 28, 58], to: [0, 16, 0], fov: 46 }; },
  keepfar(ctx) { place(ctx, castleKeep, { size: 1, seed: 4 }, -15, 0); place(ctx, castleKeep, { size: 2, seed: 4 }, 11, 0, 0, 'red'); return far([0, 12, 0], 85); },
  keepdamage(ctx) { [1, 2].forEach((size) => [0, 1, 2].forEach((damage) => place(ctx, castleKeep, { size, damage, seed: 4 }, (damage - 1) * 30, size === 1 ? 24 : -12))); return { from: [10, 56, 92], to: [0, 6, 4], fov: 48 }; },
  keepbroken(ctx) { place(ctx, castleKeep, { size: 1, damage: 2, seed: 4 }, -14, 0); place(ctx, castleKeep, { size: 2, damage: 2, seed: 4 }, 12, 0); return { from: [8, 30, 60], to: [0, 8, 0], fov: 46 }; },
  keepsteps(ctx) { [0.13, 0.3, 0.42, 0.55, 0.68, 0.8, 1].forEach((done, i) => { const size = 2, g = castleKeep(ctx.THREE, ctx, { size, level: ctx.level, seed: 4 }); ctx.add(builtTo(g, done), (i % 4 - 1.5) * 34 + (i > 3 ? 17 : 0), 0, i > 3 ? 30 : -34, 0); }); return { from: [4, 120, 120], to: [0, 0, 0], fov: 48 }; },
  // the reference picture: eight towers on a ring, the gatehouse in front, the great keep in the middle
  castle(ctx) {
    const R = 28, P = [...Array(8)].map((_, i) => { const a = (i + 0.5) / 8 * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * R, Math.sin(a) * R]; }), gz = P[0][1];
    P.forEach(([x, z], i) => { const g = place(ctx, castleTower, { kind: 'round', seed: i + 2, h: 11 + (i % 2) * 1.6 }, x, z, Math.atan2(x, z), 'blue'); if (ctx.level === 0) people(ctx, g.userData.posts.slice(0, 1), x, z); const q = P[(i + 1) % 8]; if (i < 7) wall(ctx, x, z, q[0], q[1]); });
    const G = gate(ctx, { seed: 2 }, 0, gz, { open: 0.4 }), j = G.frame.userData.joinX; wall(ctx, P[0][0], gz, -j, gz); wall(ctx, j, gz, P[7][0], gz);
    place(ctx, castleKeep, { size: 2, seed: 4 }, 0, -6);
    return { from: [42, 40, 92], to: [2, 6, 12], fov: 38 };
  },
  red(ctx) { KINDS.forEach((kind, i) => place(ctx, castleTower, { kind, seed: 3 + i }, X[i], 0, 0, 'red')); return far([0, 6, 0], 48); },
};
