// The caravan: each load near, at game distance, damaged, and the whole town on the road, in blue and red.
import { castleCart, CARTS } from '../../kits/castle/carts.js';

const LOADS = Object.keys(CARTS.loads);
/** A townsman in the side's plastic (the lab's own person is always blue). */
function man(ctx, side, [x, y, z]) {
  if (side === 'blue') return ctx.person(x, y, z);
  const { THREE } = ctx, mat = new THREE.MeshStandardMaterial({ color: '#d8432f', roughness: 0.42, metalness: 0.02 });
  for (const [g, up] of [[new THREE.CapsuleGeometry(0.29, 1.24, 6, 14), 0.9], [new THREE.SphereGeometry(0.17, 16, 12), 2.02]]) { const m = new THREE.Mesh(g, mat); m.position.set(x, y + up, z); m.castShadow = m.receiveShadow = true; ctx.scene.add(m); }
}
/** A cart with its wheels on, and two pulling it. */
function cart(ctx, load, x, z, ry = 0, side = 'blue', damage = 0, seed = 3, pullers = false) {
  const c = castleCart(ctx.THREE, ctx, { load, level: ctx.level, damage, seed }), co = Math.cos(ry), s = Math.sin(ry), at = (p) => [x + co * p.x + s * p.z, p.y, z - s * p.x + co * p.z];
  ctx.add(c.body, x, 0, z, ry, side); for (const w of c.wheels) ctx.add(c.wheel, ...at(w), ry, side);
  if (pullers) for (const q of [-0.3, 0.3]) man(ctx, side, at({ x: q, y: 0, z: c.hitch[2] + 0.15 }));
}
const scenes_ = {};
for (const [i, load] of LOADS.entries()) {
  scenes_[`${load}_near`] = (ctx) => { cart(ctx, load, 0, 0, 0, 'blue', 0, 3, true); ctx.person(-2.6, 0, -1); return { from: [8.5, 5.2, 6.5], to: [0, 1.4, -0.3], fov: 40 }; };
  scenes_[`${load}_back`] = (ctx) => { cart(ctx, load, 0, 0, 0, i % 2 ? 'blue' : 'red'); return { from: [-7, 5, -8.5], to: [0, 1.4, -0.5], fov: 40 }; };
  scenes_[`${load}_damage`] = (ctx) => { [0, 1, 2].forEach((d) => cart(ctx, load, (d - 1) * 8, 0, -0.9, 'blue', d)); return { from: [1, 12, 20], to: [0.8, 0.8, 0], fov: 42 }; };
}
scenes_.row = (ctx) => { LOADS.forEach((load, i) => cart(ctx, load, (i - 2.5) * 5, 0, 1.25, i % 2 ? 'red' : 'blue', 0, 3, true)); return { from: [3, 14, 29], to: [0, 1, 0], fov: 38 }; };
scenes_.row_far = (ctx) => { LOADS.forEach((load, i) => cart(ctx, load, (i % 3 - 1) * 9, Math.floor(i / 3) * 9 - 4, 0.9, i % 2 ? 'red' : 'blue', 0, 3, true)); return { from: [10, 36, 47], to: [0, 0, 0], fov: 40 }; };
scenes_.wrecks = (ctx) => { LOADS.forEach((load, i) => cart(ctx, load, (i % 3 - 1) * 9, Math.floor(i / 3) * 9 - 4, -0.9, i % 2 ? 'red' : 'blue', 2)); return { from: [10, 36, 47], to: [0, 0, 0], fov: 40 }; };
const ROAD = ['yurt', 'tent', 'granary', 'goods', 'siege', 'yurt', 'goods', 'tent', 'empty'];
/** Nine carts nose to tail along an S, seen as the game sees them. */
function caravan(ctx, side) {
  const path = (s) => [13 * Math.sin(s * 0.085), s - 29];
  let s = 0; ROAD.forEach((load, i) => { const half = CARTS.loads[load].length / 2; s += half; const [x, z] = path(s), [x1, z1] = path(s + 0.5); cart(ctx, load, x, z, Math.atan2(x1 - x, z1 - z), side, 0, i + 2, true); man(ctx, side, [x + 2.6, 0, z + 1.4]); s += half + 0.9; });
  return { from: [40, 40, 38], to: [0, 0, 1], fov: 40, span: 45 };
}
scenes_.caravan = (ctx) => caravan(ctx, 'blue');
scenes_.caravan_red = (ctx) => { ['yurt', 'granary', 'siege'].forEach((load, i) => cart(ctx, load, i * 7.5 - 7.5, i * 1.5, 1.3, 'red', 0, i + 4, true)); return { from: [8, 17, 30], to: [0, 1, 0], fov: 40 }; };
export const scenes = scenes_;
