// ms per nav step for a crowd, old all-pairs step (before) vs the spatial-hash step (after).
// node tools/bench_nav.mjs [steps=300]
import { makeAgent, goTo, step } from '../src/nav.js';
import { stepBrute } from '../tests/ref/nav_v0_1.js';

const BENCH = { sizes: [50, 200, 500], density: 0.5, warmup: 30, steps: Number(process.argv[2]) || 300, dt: 1 / 30, seed: 7 }; // density: agents per m^2

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function crowd(n) {
  const r = rng(BENCH.seed), span = Math.sqrt(n / BENCH.density), out = [];
  for (let i = 0; i < n; i++) { const a = makeAgent({ x: (r() - 0.5) * span, z: (r() - 0.5) * span, heading: r() * 6.28, cruise: r() < 0.3 }); if (!a.cruise) goTo(a, (r() - 0.5) * span, (r() - 0.5) * span); out.push(a); }
  return { agents: out, bounds: { minX: -span / 2, maxX: span / 2, minZ: -span / 2, maxZ: span / 2 } };
}
function time(fn, n) {
  const { agents, bounds } = crowd(n);
  for (let i = 0; i < BENCH.warmup; i++) fn(agents, BENCH.dt, bounds);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < BENCH.steps; i++) fn(agents, BENCH.dt, bounds);
  return Number(process.hrtime.bigint() - t0) / 1e6 / BENCH.steps;
}
console.log(`nav step, ${BENCH.steps} steps, ${BENCH.density} agents/m^2`);
console.log('agents   before (all pairs)   after (grid)   speedup');
for (const n of BENCH.sizes) {
  const before = time(stepBrute, n), after = time(step, n);
  console.log(`${String(n).padStart(6)}   ${before.toFixed(3).padStart(12)} ms   ${after.toFixed(3).padStart(9)} ms   ${(before / after).toFixed(1).padStart(6)}x`);
}
