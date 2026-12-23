// Water on the sample map: the lake, the pond, the ring moat, and a river. The map has no river bed, so one is carved
// into this page's copy of the heights (ground.js itself is untouched) and whatever drew the land is told.
import { createShoreWater } from '../../src/shore_water.js';
import { SAMPLE } from './ground.js';

export const RIVER = [
  { x: 6, z: -126, level: -0.25, w: 7 }, { x: -18, z: -96, level: -0.4, w: 9 }, { x: -46, z: -74, level: -0.6, w: 9 },
  { x: -58, z: -46, level: -0.85, w: 10 }, { x: -78, z: -24, level: -1.05, w: 11 }, { x: -86, z: -4, level: -1.2, w: 13 },
];

function carve(G, points, bed = 1.7, bank = 5) {
  const half = G.size / 2;
  for (let j = 0; j < G.n; j++) for (let i = 0; i < G.n; i++) {
    const x = i * G.cell - half, z = j * G.cell - half, k = j * G.n + i;
    for (let s = 0; s < points.length - 1; s++) {
      const a = points[s], b = points[s + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), w = (a.w + (b.w - a.w) * t) / 2;
      const u = Math.max(0, Math.min(1, (d - w * 0.4) / (w * 0.6 + bank)));
      if (u >= 1) continue;
      const floor = a.level + (b.level - a.level) * t - bed, e = u * u * (3 - 2 * u);
      G.h[k] = Math.min(G.h[k], floor + (G.h[k] - floor) * e);
    }
  }
}

export default function water({ scene, renderer, ground: G, live }) {
  carve(G, RIVER);
  const land = live.land?.land ?? live.land;
  if (land?.setHeights) land.setHeights();
  else scene.traverse((o) => { // the plain stand-in ground has no setHeights
    const p = o.geometry?.attributes.position;
    if (!o.isMesh || p?.count !== G.h.length) return;
    for (let i = 0; i < p.count; i++) p.setY(i, G.h[i]);
    p.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere();
  });
  const w = createShoreWater(G, [
    { kind: 'lake', level: SAMPLE.level, x: -92, z: 8 },
    { kind: 'lake', level: SAMPLE.level, x: 70, z: 86 },
    { kind: 'river', points: RIVER },
    { kind: 'ring', ...SAMPLE.moat },
  ], { seed: 3, renderer });
  scene.add(w.group);
  return { water: w, update: ({ t }) => w.update(t), setHeights: w.setHeights };
}
