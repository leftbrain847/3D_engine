// The gallop, made here (the engine horse has no gait past a canter): a hand gallop with each leg solved in the side
// plane so a hoof that is down stays flat and moves back at exactly the ground speed, a back that pitches and folds, a
// pumping neck, a streaming tail and a moment with all four off the ground.
import * as THREE from 'three';
import { CASTLE_CAVALRY as C } from '../../kits/castle/soldiers/cavalry/config.js';

const TAU = 2 * Math.PI, D2R = Math.PI / 180, X = new THREE.Vector3(1, 0, 0);
const ease = (k) => k * k * (3 - 2 * k);
export const GALLOP = C.gallop;

/** Which part of its step a hoof is in: { down, s (0..1 through stance or swing) }. */
export function step(phase, start) {
  const u = (((phase - start) % 1) + 1) % 1, D = GALLOP.duty;
  return u < D ? { down: true, s: u / D } : { down: false, s: (u - D) / (1 - D) };
}

/** The horse's skinning transforms at phase 0..1. rest: joint name -> Vector3 at rest. */
export function gallopFrame(rest, phase) {
  const G = GALLOP, out = {}, wave = (at) => Math.cos(TAU * (phase - at));
  const turn = (deg) => new THREE.Quaternion().setFromAxisAngle(X, deg * D2R);
  /** parent's transform, then a turn about this joint's rest place. */
  const about = (parent, joint, deg, lift = 0) => {
    const q = turn(deg), j = rest[joint];
    const p = j.clone().sub(j.clone().applyQuaternion(q)).applyQuaternion(parent.q).add(parent.p);
    p.y += lift;
    return { q: parent.q.clone().multiply(q), p, s: 1 };
  };
  const carried = (t, joint) => rest[joint].clone().applyQuaternion(t.q).add(t.p);
  // the trunk: up in the gathered float, nose up as the quarters drive, nose down as the forehand takes it
  const trunk = (() => {
    const q = turn(-G.pitch * wave(G.drive)), c = new THREE.Vector3(0, 1.25, -0.05);
    const p = c.clone().sub(c.clone().applyQuaternion(q)); p.y += G.bob * wave(G.float) - G.crouch;
    return { q, p, s: 1 };
  })();
  out.back = trunk;
  out.chest = about(trunk, 'back', 0);
  out.pelvis = about(trunk, 'pelvis', -G.fold * wave(G.float));
  const reach = 0.5 - 0.5 * wave(G.float); // 0 gathered .. 1 stretched out
  out.neck1 = about(out.chest, 'neck1', G.neck[0] + (G.neck[1] - G.neck[0]) * reach);
  out.neck3 = about(out.neck1, 'neck3', 8 * reach);
  out.head = about(out.neck3, 'head', -6 - 14 * reach);
  out.ear_L = about(out.head, 'ear_L', -28); out.ear_R = about(out.head, 'ear_R', -28);
  // the dock lifts, the hair below it falls away and a wave runs down it
  out.tail1 = about(out.pelvis, 'tail1', G.tail + 9 * wave(0.2));
  out.tail3 = about(out.tail1, 'tail3', -G.droop + 24 * wave(0.5));

  for (const [hoof, start] of Object.entries(G.start)) {
    const front = hoof[0] === 'f', s = hoof.slice(-1);
    const names = (front ? ['humerus', 'radius', 'fcannon', 'fpastern'] : ['femur', 'tibia', 'hcannon', 'hpastern']).map((n) => `${n}_${s}`).concat(hoof);
    const r = names.map((n) => rest[n]), { down, s: u } = step(phase, start);
    const L = G.speed * G.seconds * G.duty, mid = front ? G.under[0] : G.under[1];
    // where the hoof joint goes (z, y) and how far the foot is curled under
    let z, y = r[4].y, curl = 0;
    if (down) z = mid + L / 2 - L * u;
    else {
      const e = ease(u);
      z = mid - L / 2 + L * e + (front ? 0.2 : 0.1) * Math.sin(Math.PI * u) * (u - 0.35) * 2;
      y += (front ? G.lift[0] : G.lift[1]) * Math.sin(Math.PI * u ** 0.8);
      curl = Math.sin(Math.PI * u ** 0.7) * (front ? 95 : 80);
    }
    const target = new THREE.Vector3(r[4].x, y, z);
    const root = carried(front ? out.chest : out.pelvis, names[0]);
    root.z += 0.22 * (z - mid); // the shoulder blade and hip swing with the leg
    const pastern = r[3].clone().sub(r[4]).applyQuaternion(turn(curl * 0.8));
    const fet = target.clone().add(pastern);
    // the upper bone swings part of the way; the two below it are solved to reach the fetlock
    const swing = Math.atan2(fet.z - root.z, root.y - fet.y);
    const upperRest = r[1].clone().sub(r[0]), upperLen = Math.hypot(upperRest.y, upperRest.z);
    const upper = upperRest.clone().applyQuaternion(turn(-swing * 0.45 / D2R));
    const joint = root.clone().add(upper);
    const a = Math.hypot(r[2].y - r[1].y, r[2].z - r[1].z), b = Math.hypot(r[3].y - r[2].y, r[3].z - r[2].z);
    const dy = fet.y - joint.y, dz = fet.z - joint.z, d = Math.hypot(dy, dz), dd = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-4, d));
    // short of reach, the whole leg comes down toward the hoof (a little give the skin takes up)
    const short = d - dd, give = new THREE.Vector3(0, (dy / d) * short, (dz / d) * short);
    const alpha = Math.acos(Math.max(-1, Math.min(1, (a * a + dd * dd - b * b) / (2 * a * dd))));
    // fore knee comes forward, hock goes back (angles here are atan2(z, y))
    const base = Math.atan2(dz, dy), bend = front ? 1 : -1;
    const cand = (sign) => new THREE.Vector3(0, a * Math.cos(base + sign * alpha), a * Math.sin(base + sign * alpha));
    const one = cand(1), two = cand(-1), knee = joint.clone().add((one.z - two.z) * bend > 0 ? one : two).add(give);
    const J = [root.clone().add(give.clone().multiplyScalar(0.5)), joint.clone().add(give.clone().multiplyScalar(0.8)), knee, fet, target];
    J[0].x = r[0].x; for (let i = 1; i < 5; i++) J[i].x = r[i].x;
    for (let i = 0; i < 4; i++) {
      const from = r[i + 1].clone().sub(r[i]), to = J[i + 1].clone().sub(J[i]);
      const q = turn((Math.atan2(to.z, to.y) - Math.atan2(from.z, from.y)) / D2R);
      out[names[i]] = { q, p: J[i].clone().sub(r[i].clone().applyQuaternion(q)), s: 1 };
    }
    const q = turn(down ? 0 : curl);
    out[hoof] = { q, p: target.clone().sub(r[4].clone().applyQuaternion(q)), s: 1 };
  }
  return C.horseBones.map((n) => out[n]);
}
