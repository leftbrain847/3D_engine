// A seeded town scene for vehicle tests and tools/bench_vehicles.mjs. Pass the vehicles module (old or new).
import { makeAgent, goTo } from '../src/nav.js';

export const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A town of blocks with buildings, a ring road with traffic, free drivers and walkers. Same seed = same world. */
export function scene(M, seed, nVehicles, nBuildings) {
  const r = rng(seed), obstacles = [], side = Math.ceil(Math.sqrt(nBuildings)), pitch = 14;
  for (let i = 0; i < nBuildings; i++) {
    const gx = i % side, gz = Math.floor(i / side), w = 4 + r() * 5, d = 4 + r() * 5;
    const x = gx * pitch + 3 + r() * 2, z = gz * pitch + 3 + r() * 2; obstacles.push({ minX: x, maxX: x + w, minZ: z, maxZ: z + d });
  }
  const size = side * pitch, bounds = { minX: -20, maxX: size + 20, minZ: -20, maxZ: size + 20 };
  const traffic = M.makeTraffic([{ points: [[-10, -10], [size + 10, -10], [size + 10, size + 10], [-10, size + 10]], loop: true }]);
  const list = [], kinds = ['car', 'truck', 'cart'];
  for (let i = 0; i < nVehicles; i++) {
    const v = M.makeVehicle({ x: r() * size, z: r() * size, heading: r() * 6.28, kind: kinds[i % 3], id: `v${i}` });
    const mode = i % 3;
    if (mode === 0) traffic.add(v, i % traffic.lanes.length, (i * 23) % 200);
    else if (mode === 1) M.driveTo(v, r() * size, r() * size);
    else M.driveInput(v, r() * 2 - 1, r() * 2 - 1);
    list.push(v);
  }
  const agents = [];
  for (let i = 0; i < 30; i++) { const a = makeAgent({ x: r() * size, z: r() * size, id: `a${i}` }); goTo(a, r() * size, r() * size); agents.push(a); }
  return { list, traffic, world: { bounds, obstacles, agents } };
}
