// Toy trees on the lab map: the forest mask, a few single trees round the castle, and some "units" in the woods view's
// wood so the see-through crowns show.
import { createToyTrees, plantForest, groundUnder } from '../../src/toy_trees.js';

export default function trees({ scene, ground }) {
  const list = plantForest(ground, ground.forest, { seed: 3, keepOut: [{ x: 0, z: 0, r: 60 }] });
  const at = (x, z) => { const i = Math.round((x + ground.size / 2) / ground.cell), j = Math.round((z + ground.size / 2) / ground.cell); return ground.h[j * ground.n + i]; };
  [['round', -52, 26], ['pine', -56, 30], ['bush', -49, 31], ['tall', 50, 34], ['round', 54, 29], ['bush', 47, 38], ['round', 22, 62], ['pine', 26, 58], ['bush', -16, 60], ['tall', -44, -38], ['round', -38, -46], ['pine', 40, -44]]
    .forEach(([kind, x, z], i) => list.push({ x, z, y: at(x, z) - 0.05, ...groundUnder(ground, x, z), kind, s: 0.9 + (i % 3) * 0.1, ry: i * 2.1 }));
  const T = createToyTrees(list, { seed: 3 }); scene.add(T.group);
  const near = new Float32Array([-66, -82, 5, -58, -88, 4, -73, -76, 4, 18, 66, 4]);
  return { trees: T, update({ t, camera }) { T.update(camera, null, near, 1); T.uniforms.uTime.value = t; } }; // a whole second, so stills show settled fades
}
