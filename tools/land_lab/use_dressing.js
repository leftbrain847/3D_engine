// Dressing on the lab map: boulders, shore stones, reeds and tufts, kept off the castle hill and the road.
import { createDressing, scatterDressing } from '../../src/land_dressing.js';

export default function dressing({ scene, ground: G }) {
  const { n, cell, size } = G, path = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { // the same road use_land.js paints
    const x = i * cell - size / 2, z = j * cell - size / 2;
    path[j * n + i] = z > 40 ? Math.max(0, 1 - Math.abs(x - 4 * Math.sin(z * 0.06)) / 4.2) : 0;
  }
  const list = scatterDressing(G, { waterLevel: G.level, sand: G.sand, path, forest: G.forest, seed: 3, keepOut: [{ x: 0, z: 0, r: 50 }] });
  const D = createDressing(list, { seed: 3 }); scene.add(D.group);
  return { dressing: D, list, update({ t, camera }) { D.update(camera, t); } };
}
