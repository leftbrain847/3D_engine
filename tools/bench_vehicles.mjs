// ms per stepVehicles call among buildings, old (rebuilds every box per call) vs new (prepared obstacles, scratch boxes).
// node tools/bench_vehicles.mjs [steps=300]
import * as NEW from '../src/vehicles.js';
import * as OLD from '../tests/ref/vehicles_v0_1.js';
import { scene } from '../tests/vehicle_scene.mjs';

const BENCH = { vehicles: [10, 40], buildings: 200, warmup: 30, steps: Number(process.argv[2]) || 300, dt: 1 / 30, seed: 3 };

function time(M, nv) {
  const s = scene(M, BENCH.seed, nv, BENCH.buildings);
  const tick = () => { s.traffic.update(s.list); M.stepVehicles(s.list, BENCH.dt, s.world); };
  for (let i = 0; i < BENCH.warmup; i++) tick();
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < BENCH.steps; i++) tick();
  return Number(process.hrtime.bigint() - t0) / 1e6 / BENCH.steps;
}
console.log(`stepVehicles (+ traffic.update), ${BENCH.buildings} buildings, 30 walkers, ${BENCH.steps} steps`);
console.log('vehicles   before   after   speedup');
for (const nv of BENCH.vehicles) {
  const before = time(OLD, nv), after = time(NEW, nv);
  console.log(`${String(nv).padStart(8)}   ${before.toFixed(3)} ms   ${after.toFixed(3)} ms   ${(before / after).toFixed(1)}x`);
}
