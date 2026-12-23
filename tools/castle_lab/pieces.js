// The kit's surfaces on plain shapes: a wall block, a round tower, a roof, planks, cloth, a flag.
import { castlePen } from '../../kits/castle/index.js';
export const scenes = {
  surfaces({ THREE, shapePen, add, person, level }) {
    const pen = castlePen(shapePen, { seed: 4, level });
    pen.block('dark', -6, 0, 0, 5.3, 0.5, 2).block('stone', -6, 0.5, 0, 5, 4, 1.6, { k: [0.75, 1] }); for (let i = 0; i < 3; i++) pen.block('stone', -7.7 + i * 1.7, 4.5, 0.55, 1, 0.9, 0.5, { b: 0.05 });
    pen.drum('stone', 0, 0, 0, [[2.2, 0], [2.0, 5]], { k: [0.75, 1] }).drum('dark', 0, 5, 0, [[2.0, 0], [2.4, 0.7], [2.4, 1], [0, 1]]).drum('roof', 0, 6, 0, [[2.5, 0], [0.02, 3.6]]);
    pen.block('planks', 5, 0, 0, 3, 3, 0.2).block('plaster', 8.6, 0, 0, 3, 3, 0.3).block('thatch', 5, 3.6, 0, 3, 0.3, 2.5, { rx: 0.7 }).block('roof', 8.6, 3.6, 0, 3, 0.15, 2.5, { rx: 0.7 }).block('rubble', 12, 0, 0, 2.6, 2.4, 1).drum('hide', 15.6, 0, 0, [[1.8, 0], [0.1, 3.4]]);
    pen.rod('wood', [3, 0, 1], [3, 6, 1], 0.09).sheet('flag', (u, v) => [3 + u * 1.8, 5.9 - v, 1 + Math.sin(u * 6) * 0.15 * u], { w: 1.8, h: 1 });
    add(pen.geometry(THREE)); person(-3, 0, 3); return { from: [4, 7, 21], to: [4, 2.6, 0], fov: 46 };
  },
};
