// Frozen copy of nav.js step() from v0.1.0 (all-pairs). Reference for the equivalence test and tools/bench_nav.mjs; do not edit.
import { isBusy, boundsFor, NAV } from '../../src/nav.js';
const levelOf = (a) => a.level ?? 0;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function stepBrute(agents, dt, bounds = null, cfg = NAV) {
  const arrived = [];
  const A = cfg.avoid;
  const near = (a, b) => b !== a && !isBusy(b) && levelOf(b) === levelOf(a); // who counts as a neighbour
  for (const a of agents) {
    if (isBusy(a)) continue; // a ladder or a vehicle moves them
    if (a.fixed) { a.moving = false; a.speed = 0; continue; }
    let want = null; // desired direction (unit), or null to stand
    if (a.gait !== 'stop' && a.dest) {
      const dx = a.dest.x - a.x, dz = a.dest.z - a.z, d = Math.hypot(dx, dz);
      if (d <= cfg.arrive) { a.dest = null; arrived.push(a); }
      else want = { x: dx / d, z: dz / d };
    } else if (a.gait !== 'stop' && a.cruise) want = { x: Math.sin(a.heading), z: Math.cos(a.heading) };
    if (!want) { a.moving = false; a.speed = 0; continue; }
    // separation: push away from anyone inside personal space, weighted by how close (and ahead) they are
    let px = 0, pz = 0;
    for (const b of agents) {
      if (!near(a, b)) continue;
      const ox = a.x - b.x, oz = a.z - b.z, d = Math.hypot(ox, oz);
      const reach = A.radius * 2;
      if (d >= reach || d < 1e-6) continue;
      const ahead = (-ox * want.x - oz * want.z) / d; // 1 = straight ahead
      const w = (1 - d / reach) * (0.5 + 0.5 * Math.max(0, ahead));
      px += (ox / d) * w; pz += (oz / d) * w;
      // sidestep: when someone is ahead, also slide to the side (right of travel) so two walkers pass instead of stalling
      if (ahead > 0.3) { px += want.z * w * 0.7; pz += -want.x * w * 0.7; }
    }
    let vx = want.x + px * A.strength, vz = want.z + pz * A.strength;
    const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
    // turn toward the steering direction at a limited rate
    const target = Math.atan2(vx, vz), diff = wrapAngle(target - a.heading), maxTurn = cfg.turnRate * dt;
    a.heading = wrapAngle(a.heading + Math.max(-maxTurn, Math.min(maxTurn, diff)));
    // slow down while turning hard, so a U-turn doesn't sweep a wide arc
    const sp = cfg.speed[a.gait] * (a.pace ?? 1) * Math.max(0.25, Math.cos(Math.min(Math.PI / 2, Math.abs(diff))));
    a.x += Math.sin(a.heading) * sp * dt; a.z += Math.cos(a.heading) * sp * dt;
    const bd = boundsFor(a, bounds);
    if (bd) { a.x = Math.max(bd.minX, Math.min(bd.maxX, a.x)); a.z = Math.max(bd.minZ, Math.min(bd.maxZ, a.z)); if (bd.y != null) a.y = bd.y; }
    a.moving = true; a.speed = sp;
  }
  // last resort: no two agents overlap closer than half personal space (resolves crowding the steering couldn't)
  const minD = A.radius;
  for (let i = 0; i < agents.length; i++) for (let j = i + 1; j < agents.length; j++) {
    const a = agents[i], b = agents[j]; if (isBusy(a) || !near(a, b)) continue;
    const ox = a.x - b.x, oz = a.z - b.z, d = Math.hypot(ox, oz);
    if (d >= minD || d < 1e-6) continue;
    const push = (minD - d) / 2, ux = ox / d, uz = oz / d;
    if (!a.fixed && !b.fixed) { a.x += ux * push; a.z += uz * push; b.x -= ux * push; b.z -= uz * push; }
    else if (!a.fixed) { a.x += ux * push * 2; a.z += uz * push * 2; }
    else if (!b.fixed) { b.x -= ux * push * 2; b.z -= uz * push * 2; }
  }
  return arrived;
}
