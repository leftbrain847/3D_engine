// The elephant yard: a tall open-fronted timber barn with great doors swung wide, hay, and a pen of stout logs. Elephants stand about 4 m at the game's scale.
import { BUILDINGS, STEP, small, between, beam, gableRoof, rubble, flagPole, barrel } from './buildings_parts.js';

const C = BUILDINGS, W = 8, D = 4, H = 5.4, Z = -2.4, FZ = Z + D / 2;
// the pen's corners, from the barn's left round to its right; the gap between the fourth and fifth is the gate
const PEN = [[-4.3, -0.4], [-5.2, 2.4], [-3.4, 4.7], [-1.7, 5.1], [1.7, 5.1], [3.4, 4.7], [5.2, 2.4], [4.3, -0.4]];

export function elephant_yard(p, { damage }) {
  const far = p.level > 1, post = (x, z, h, t) => p.block('wood', x, -0.1, z, t, damage > 1 ? h * between(p, 0.4, 0.9) : h, t, small({ k: damage > 1 ? [C.charred, C.charred * 1.5] : [0.6, 1] }));
  p.step(STEP.base); p.block('thatch', 0, -C.deep, Z + 0.2, W + 0.4, C.deep + 0.1, D + 0.6, small({ k: 0.55 }));
  p.step(STEP.frame);
  for (const x of far ? [-W / 2, W / 2] : [-W / 2, -2.3, 2.3, W / 2]) post(x, FZ, H, 0.45);
  for (const x of far ? [] : [-W / 2, 0, W / 2]) post(x, Z - D / 2, H, 0.4);
  if (!far && damage < 2) { p.block('wood', 0, H - 0.3, FZ, W + 0.5, 0.4, 0.4, small()); for (const s of [-1, 1]) beam(p, 'wood', [s * 2.3, H - 1.5, FZ], [s * 1.1, H - 0.2, FZ], 0.13); }
  p.step(STEP.walls);
  p.block('planks', 0, 0, Z - D / 2, W, damage > 1 ? 1.5 : H - 0.3, 0.2, small({ k: [0.5, 0.85] }));
  for (const s of [-1, 1]) { p.block('planks', s * W / 2, 0, Z, 0.2, damage > 1 ? 1.1 : H - 0.3, D, small({ k: [0.55, 0.95] })); if (!far && damage < 2) p.block('planks', s * (W / 2 - 0.85), 0, FZ, 1.25, H - 0.4, 0.14, small({ k: [0.6, 1] })); }
  gableRoof(p, { z: Z, w: W, d: D, y: H, rise: 2.4, over: 0.45, side: 0.3, damage, gables: 'planks' });
  // the great doors, each a leaf of planks with braces, swung out from the posts
  p.step(STEP.trim);
  for (const s of [-1, 1]) {
    if (damage > 1) { if (s > 0) p.block('planks', 1.6, 0.05, FZ + 1.6, 2.1, 0.16, 4, small({ ry: 0.45, k: 0.45 })); continue; }
    p.at(s * 2.3, 0, FZ + 0.2, s * 0.5, () => {
      const lean = damage && s > 0 ? 0.12 : 0;
      p.block('planks', s * 0.14, 0.1, 1.0, 0.16, 4.7, 2.1, small({ rx: lean, k: [0.65, 1] }));
      if (far) return;
      for (const y of [0.6, 4.2]) p.block('iron', s * 0.24, y, 1.0, 0.05, 0.14, 2.0, small());
      beam(p, 'wood', [s * 0.27, 0.7, 0.1], [s * 0.27, 4.2, 1.9], 0.09);
    });
  }
  // the pen: stout posts and two courses of logs
  if (far) { p.step(STEP.trim); for (const [a, b] of [[0, 2], [2, 3], [4, 5], [5, 7]]) if (!(damage > 1 && a % 2 === 0)) beam(p, 'wood', [PEN[a][0], 1.3, PEN[a][1]], [PEN[b][0], 1.3, PEN[b][1]], 0.22); }
  else for (let i = 0; i < PEN.length; i++) {
    const [x, z] = PEN[i], h = damage > 1 ? between(p, 0.6, 1.6) : 2.1;
    p.step(STEP.frame);
    p.drum('wood', x, -0.5, z, [[0.27, 0], [0.24, h + 0.5], [0, h + 0.66]], { seg: p.level ? 5 : 8, k: [0.55, damage > 1 ? 0.4 : 1, 0.9] });
    if (i === PEN.length - 1 || i === 3) continue;
    const [u, v] = PEN[i + 1];
    p.step(STEP.trim);
    for (const y of [0.75, 1.65]) {
      if (damage > 1 && i % 2 === 0 || damage === 1 && i === 5) { if (y < 1) beam(p, 'wood', [x, 1.0, z], [(x + u) / 2, 0.1, (z + v) / 2], 0.13, { k: 0.45 }); continue; }
      beam(p, 'wood', [x, y, z], [u, y, v], 0.14);
    }
  }
  p.step(STEP.trim);
  const stack = (x, z, r, h) => p.drum('thatch', x, 0.05, z, [[r, 0], [r * 0.85, h * 0.6], [0.05, h]], { seg: far ? 5 : p.level ? 7 : 12, k: damage > 1 ? [0.3, 0.45, 0.4] : [0.7, 1, 0.9] });
  stack(-2.6, Z - 0.3, 1.25, 1.9); if (!far) stack(3.5, 2.5, 1.0, 1.3);
  if (!far) {
    for (let i = 0; i < 4; i++) p.block('thatch', 2.2 + (i % 2) * 1.05, i > 1 ? 0.62 : 0.05, Z - 0.9 + (i > 1 ? 0.1 : 0), 1, 0.62, 0.7, { b: 0.1, ry: between(p, -0.2, 0.2) });
    p.block('planks', -3.3, 0, 2.2, 0.9, 0.7, 2.2, small({ ry: -0.35, k: [0.6, 1] })).block('void', -3.3, 0.69, 2.2, 0.66, 0.04, 1.9, small({ ry: -0.35 }));
    barrel(p, -1.0, 0, Z - 1.2, 0.5, 1.2);
  }
  if (damage && !far) rubble(p, -3.4, 3.4, 1.0, damage > 1 ? 9 : 3);
  if (damage > 1) { rubble(p, 0, Z, 2.2, 11); rubble(p, 2.2, FZ + 0.6, 1.5); }
  return { door: [0, 0, FZ + 1], smoke: damage > 1 ? [0, 1.4, Z] : undefined, flag: flagPole(p, -W / 2 - 0.1, damage > 1 ? 0 : H, FZ + 0.3, damage > 1 ? 4 : 2.4, { damage: 0, size: 1.2 }) };
}
