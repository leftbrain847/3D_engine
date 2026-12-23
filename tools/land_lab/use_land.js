// The land lab's terrain: the sample map through src/land.js, with a path to the gate and a worn yard painted in.
import { createLand } from '/src/land.js';

export default function use({ scene, ground: G }) {
  const { n, cell, size } = G, path = new Float32Array(n * n);
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * cell - size / 2, z = j * cell - size / 2, road = z > 40 ? 1 - ss(1.8, 5, Math.abs(x - 4 * Math.sin(z * 0.06))) : 0, yard = 1 - ss(25, 33, Math.hypot(x, z));
    path[j * n + i] = Math.max(road * 0.9, yard * 0.8);
  }
  const land = createLand(G, { sand: G.sand, path, seed: 3, config: { waterLevel: G.level } });
  scene.add(land.group);
  return { land, update: ({ camera }) => land.update(camera) };
}
