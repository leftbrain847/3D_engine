// Whole castles through castleView: what the game will show, on uneven ground, with work going on and holes in the wall.
import { castleLibrary, castleView } from '../../kits/castle/index.js';
import * as kit from '../../kits/castle/index.js';
const ring = (r, wall, o = {}) => ({ r, wall, gates: [0], hpMax: 100, hp: 2400, segs: new Array(24).fill(100), ...o });
const hill = (x, z) => 2.2 * Math.sin(x * 0.05 + 1) * Math.cos(z * 0.045) + 0.8 * Math.sin(z * 0.11);
export const FULL = { yurt: 600, tent: 60, house: 180, well: 150, granary: 220, market: 160, barracks: 320, range: 240, stables: 300, workshop: 300, elephant_yard: 420, watchtower: 260, tower: 900, gatehouse: 1400, keep: 3000 };
function show(ctx, castle, { side = 'blue', gate = 1, at = 0 } = {}) {
  const { THREE, scene, shapePen, mats, level, ground } = ctx; if (!ground.userData.hills) { ground.geometry = new THREE.PlaneGeometry(600, 600, 200, 200).rotateX(-Math.PI / 2); const P = ground.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hill(P.getX(i), P.getZ(i))); ground.geometry.computeVertexNormals(); ground.userData.hills = true; }
  const v = castleView(THREE, castleLibrary(THREE, { shapePen }, kit.CASTLE_MAKERS), { material: mats[side], height: hill, full: FULL }); v.look([10, 70, 500][level]); v.gate = gate; v.sync(castle); const t = performance.now(); while (!v.work(1e9)); console.warn(`${v.triangles} triangles, ${v.group.children.filter((m) => m.visible).length} meshes, drawn in ${Math.round(performance.now() - t)} ms`); mats[side].userData.time.value = at; scene.add(v.group); for (const p of v.posts) if ((p.x * 7 + p.z * 3 | 0) % 2) ctx.person(p.x, p.y, p.z); return v;
}
const B = (kind, x, z, ry, done = 1, hp = 1) => ({ kind, x, z, ry, done, hp: FULL[kind] * hp });
const from = [42, 40, 92], to = [2, 6, 12];
export const scenes = {
  camp: (c) => (show(c, { x: 0, z: 0, rings: [ring(16, 'stakes')], buildings: [B('yurt', 0, 0, 0), B('tent', -7, 5, 0.6), B('tent', 7, 5, -0.5), B('tent', -8, -4, 1.2), B('barracks', 6, -8.5, 0.3, 0.5), B('well', 6, 0, 0)], town: {} }), { from: [16, 20, 40], to: [0, 1, 2], fov: 40 }),
  palisade: (c) => (show(c, { x: 0, z: 0, rings: [ring(20, 'stakes')], buildings: [B('yurt', 0, 0, 0), B('house', -9, 6, 0.6), B('house', 9, 6, -0.5), B('granary', -10, -5, 1.2), B('barracks', 6, -9, 0.3), B('market', -3, 11, 0.2), B('watchtower', 14.8, 14.8, 0)], town: { work: [{ kind: 'wall', ring: 0, to: 'palisade', done: 0.7 }] } }), { from: [22, 28, 56], to: [0, 1, 4], fov: 40 }),
  stone: (c) => { const segs = new Array(24).fill(100); segs[3] = 0; segs[4] = 40; show(c, { x: 0, z: 0, rings: [ring(28, 'stone', { segs })], buildings: [B('keep', 0, -5, 0), B('gatehouse', 0, 28, 0), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => B('tower', Math.sin((i - 0.5) * Math.PI / 4) * 29, Math.cos((i - 0.5) * Math.PI / 4) * 29, 0, i === 3 ? 0.5 : 1)), B('house', -15, 6, 0.6), B('house', 15, 8, -0.5), B('stables', -15, -8, 1.2), B('workshop', 15, -8, -1), B('well', -5, 12, 0), B('market', 7, 15, 0)], town: {} }); return { from, to, fov: 38 }; },
  // everything that has scaffolding, half built: a stone ring going up, towers, the keep, the gatehouse
  halfway: (c) => { show(c, { x: 0, z: 0, rings: [ring(28, 'none')], buildings: [B('keep', 0, -5, 0, 0.5), B('gatehouse', 0, 28, 0, 0.5), ...[1, 4, 5, 8].map((i) => B('tower', Math.sin((i - 0.5) * Math.PI / 4) * 29, Math.cos((i - 0.5) * Math.PI / 4) * 29, 0, 0.55)), B('watchtower', 17, 9, 0, 0.5), B('house', -15, 6, 0.6, 0.5), B('yurt', 0, 13, 0, 0.5), B('granary', -13, -9, 0, 0.5)], town: { work: [{ kind: 'wall', ring: 0, to: 'stone', done: 0.55 }] } }); return { from, to, fov: 38 }; },
  halfnear: (c) => { show(c, { x: 0, z: 0, rings: [ring(28, 'none')], buildings: [B('tower', -13, 2, 0, 0.6), B('watchtower', -3, 6, 0, 0.55), B('gatehouse', 12, -2, 0, 0.5)], town: {} }); return { from: [8, 24, 48], to: [-1, 3, 0], fov: 40 }; },
};
/** The level 2 camp seen from 150 m: level 1 on the left, level 2 on the right, to compare. */
scenes.camp150 = (ctx) => {
  const lib = castleLibrary(ctx.THREE, ctx, kit.CASTLE_MAKERS), camp = [['yurt', 0, 0, 0, 1], ['tent', -7, 5, 0.6, 1], ['tent', 7, 5, -0.5, 2], ['tent', -8, -4, 1.2, 3], ['pavilion', -1, -10, 0, 1], ['barracks', 9, -8.5, 0.3, 1], ['well', 6, 1, 0, 1]];
  [1, 2].forEach((level, i) => { for (const [make, x, z, ry, seed] of camp) ctx.add(lib.get({ make, o: { damage: 0, seed } }, level).geometry, x + (i ? 13 : -13), 0, z, ry); });
  return { from: [0, 75, 130], to: [0, 0, 0], fov: 16 };
};
scenes.caravan = (ctx) => {
  const { THREE, scene, shapePen, mats, ground } = ctx; ground.geometry = new THREE.PlaneGeometry(600, 600, 200, 200).rotateX(-Math.PI / 2); const P = ground.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hill(P.getX(i), P.getZ(i))); ground.geometry.computeVertexNormals();
  const v = kit.caravanView(THREE, { shapePen }, { material: mats.blue, height: hill, full: { cart: 160, heart: 700 } }), kinds = ['yurt', 'tent', 'granary', 'tent', 'house', 'trebuchet', 'tent', 'granary'], carts = kinds.map((kind, i) => { const a = -0.9 + i * 0.27; return { kind, x: Math.sin(a) * 26, z: Math.cos(a) * 26 - 14, h: a - Math.PI / 2, hp: i === 3 ? 60 : 160, heart: !i }; });
  v.look([10, 60, 400][ctx.level]); v.update(carts, 0.1); carts.splice(4, 1); v.update(carts, 0.1); scene.add(v.group); for (const c of carts) for (const s of [-1, 1]) { const x = c.x + Math.sin(c.h) * 3.2 + Math.cos(c.h) * s * 0.6, z = c.z + Math.cos(c.h) * 3.2 - Math.sin(c.h) * s * 0.6; ctx.person(x, hill(x, z), z); } return { from: [4, 22, 44], to: [2, 0, 6], fov: 40 };
};
