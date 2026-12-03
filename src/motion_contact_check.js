// Contact checks for a paired clip (bake-time tooling and tests): the two bodies as capsules (each bone a segment with
// the body radius at its ends, src/motion_author.js AUTHOR.radius) in one space, to measure how deep they pass into
// each other, how far a hand is from the bone it grabs, and whether a body hangs in the air with nothing under it.
import * as THREE from 'three';
import { AUTHOR } from './motion_author.js';

/** Bone segments with radii, from a poser's joints: [{ a, b, ra, rb, names: [parent, child] }]. */
export function capsules(poser, joints) {
  const out = [];
  for (const b of poser.order) {
    const r = AUTHOR.radius[b.name]; if (r == null) continue;
    const kid = b.children.find((k) => k.isBone && AUTHOR.radius[k.name] != null);
    if (kid) out.push({ a: joints[b.name], b: joints[kid.name], ra: r, rb: AUTHOR.radius[kid.name], names: [b.name, kid.name] });
    else out.push({ a: joints[b.name], b: joints[b.name], ra: r, rb: r, names: [b.name, b.name] });
  }
  return out;
}

const V = (a) => new THREE.Vector3(...a);
/** Closest points between segments p1-q1 and p2-q2: [s, t] along each (0..1). */
function closest(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); let s, t;
  if (a < 1e-9 && e < 1e-9) return [0, 0];
  if (a < 1e-9) { s = 0; t = Math.min(1, Math.max(0, f / e)); } else {
    const c = d1.dot(r);
    if (e < 1e-9) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else {
      const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  return [s, t];
}

/** Deepest overlap (m) between two capsule sets, skipping bones in `skip` on either side; -> { depth, a, b }. */
export function overlap(A, B, skip = () => false) {
  let best = { depth: -Infinity, a: null, b: null };
  for (const x of A) {
    if (skip(x.names[0], 'a')) continue;
    for (const y of B) {
      if (skip(y.names[0], 'b')) continue;
      const p1 = V(x.a), q1 = V(x.b), p2 = V(y.a), q2 = V(y.b), [s, t] = closest(p1, q1, p2, q2);
      const d = p1.lerp(q1, s).distanceTo(p2.lerp(q2, t)), depth = x.ra + (x.rb - x.ra) * s + y.ra + (y.rb - y.ra) * t - d;
      if (depth > best.depth) best = { depth, a: x.names.join('-'), b: y.names.join('-') };
    }
  }
  return best;
}

/** Lowest body surface (m) of a capsule set. */
export const lowest = (C) => Math.min(...C.map((c) => Math.min(c.a[1] - c.ra, c.b[1] - c.rb)));

/**
 * A pair's two bodies at time t in b's body space: { A, B, jointsA, jointsB } (A: a's capsules moved by align).
 * delay: b starts this much later. defs: { a, b } clip definitions (sample(t) -> channels); poser: any poser on the rig.
 */
export function pairAt(poser, defs, align, t, delay = 0) {
  poser.pose(defs.b.sample(Math.min(Math.max(0, t - delay), defs.b.duration))); const jb = poser.joints();
  poser.pose(defs.a.sample(Math.min(t, defs.a.duration))); const ja = poser.joints();
  const c = Math.cos(align.yaw), s = Math.sin(align.yaw), place = ([x, y, z]) => [align.x + c * x + s * z, y, align.z - s * x + c * z];
  const jA = Object.fromEntries(Object.entries(ja).map(([k, v]) => [k, place(v)]));
  return { A: capsules(poser, jA), B: capsules(poser, jb), jointsA: jA, jointsB: jb };
}
