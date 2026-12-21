/**
 * Auto camera v2: a third-person camera that follows the street the hero walks along, pulls back with speed, snaps 90°
 * to a side street on a quick swipe at a crossroads (a slow drag lingers between streets) and blends toward a focus
 * point the game gives each frame. Pure: no three.js, no DOM, no clock (the game passes `now` in ms and `dt` in s).
 *
 * From tomb_run's AUTO_CAM_CFG (2026-12-18: ease 0.45 s, look-ahead, auto returns 2 s after the last touch), with the
 * route replaced by the town plan's road axes (planTown's graph: straight runs between ends, turns and crossings).
 *
 *   const axes = roadAxes(plan);                      // once per town
 *   const cam = createAutoCam({ yaw });
 *   cam.touch(now);                                    // any manual camera input (drag, pinch, keys)
 *   cam.swipe(dxPx, ms, hero, axes, now);              // a camera swipe ended: 'snap' at a crossroads if quick, else 'drag'
 *   const v = cam.step(dt, now, hero, axes, focus);   // hero { x, z, vx, vz }; focus { x, z } or null
 *   // v: { yaw, distanceScale, look: { x, z }, mode: 'auto' | 'manual' | 'snap' }
 *
 * Yaw: the camera looks along yaw, 0 toward -z (Undercover's controls.js); a camera behind a hero heading h
 * (0 = +z, nav.js) has yaw h + π. Manual turns are the game's: while manual, step() leaves `yaw` alone, so the game
 * keeps setting cam.yaw from its drag.
 */

export const AUTO_CAM = {
  tauS: 0.45, // ease time constant for yaw, pull-back and focus (tomb_run)
  idleReturnS: 2, // auto takes the view back this long after the last manual input (tomb_run)
  movingMps: 0.3, // slower than this the hero is standing: the yaw holds
  street: {
    reachM: 6, // an axis this close to the hero counts (half a road's width plus sidewalk)
    alignCos: Math.cos(Math.PI / 4), // the hero moves along an axis when his velocity is within 45° of it
    lookAheadM: 7, // the look point leads the hero this far along the street (tomb_run lookAheadDist)
    lookAheadShare: 0.35, // ...by this share of it (the hero stays near the subject line)
  },
  pull: { walkMps: 1.4, sprintMps: 5.5, maxExtra: 0.45 }, // distance x (1 + maxExtra) at sprint, x 1 at a walk
  swipe: { fastPxPerS: 700, minPx: 40, crossM: 7 }, // a quick swipe at least minPx, within crossM of a crossing, snaps
  focus: { look: 0.5, yaw: 0.35, maxM: 30 }, // how far toward the focus the look point and the yaw go; farther focus ignored
};

const TAU = Math.PI * 2;
/** a - b wrapped to -π..π */
export const yawGap = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** The camera yaw that looks the way (dx, dz) points. */
export const yawAlong = (dx, dz) => Math.atan2(dx, dz) + Math.PI;
const ease = (dt, tau) => 1 - Math.exp(-Math.max(0, dt) / Math.max(1e-6, tau));

/**
 * The town's road axes from planTown's graph: segs [{ x0, z0, x1, z1, ux, uz, len }] (straight runs) and crossings
 * [{ x, z, degree }] (nodes where three or more runs meet, or a run turns).
 */
export function roadAxes(plan) {
  const nodes = plan?.graph?.nodes ?? [], edges = plan?.graph?.edges ?? [];
  const segs = [], deg = new Map(), dirs = new Map();
  for (const [a, b] of edges) {
    const p = nodes[a], q = nodes[b];
    if (!p || !q) continue;
    const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    segs.push({ x0: p.x, z0: p.z, x1: q.x, z1: q.z, ux: dx / len, uz: dz / len, len });
    for (const [n, u] of [[a, [dx / len, dz / len]], [b, [-dx / len, -dz / len]]]) {
      deg.set(n, (deg.get(n) ?? 0) + 1);
      (dirs.get(n) ?? dirs.set(n, []).get(n)).push(u);
    }
  }
  const crossings = [];
  for (const [n, d] of deg) {
    const u = dirs.get(n), turns = d === 2 && Math.abs(u[0][0] * u[1][0] + u[0][1] * u[1][1]) < 0.5;
    if (d >= 3 || turns) crossings.push({ x: nodes[n].x, z: nodes[n].z, degree: d });
  }
  return { segs, crossings };
}

/** The nearest point on a segment to (x, z), and its distance. */
function onSeg(s, x, z) {
  const t = Math.max(0, Math.min(s.len, (x - s.x0) * s.ux + (z - s.z0) * s.uz));
  const px = s.x0 + s.ux * t, pz = s.z0 + s.uz * t;
  return { px, pz, d: Math.hypot(x - px, z - pz) };
}

/**
 * The street the hero moves along: the nearest axis within reach whose direction is within 45° of his velocity, with
 * the way he's going ({ ux, uz }, unit), the closest point on it, or null (standing, off-street, moving across axes).
 */
export function streetAlong(axes, hero, C = AUTO_CAM) {
  const sp = Math.hypot(hero.vx ?? 0, hero.vz ?? 0);
  if (sp < C.movingMps || !axes?.segs?.length) return null;
  const vx = hero.vx / sp, vz = hero.vz / sp;
  let best = null;
  for (const s of axes.segs) {
    const dot = vx * s.ux + vz * s.uz;
    if (Math.abs(dot) < C.street.alignCos) continue;
    const q = onSeg(s, hero.x, hero.z);
    if (q.d > C.street.reachM || (best && q.d >= best.d)) continue;
    const sign = dot >= 0 ? 1 : -1;
    best = { ux: s.ux * sign, uz: s.uz * sign, px: q.px, pz: q.pz, d: q.d };
  }
  return best;
}

/** The nearest crossing within `reach` of the hero, or null. */
export function crossingNear(axes, hero, reach = AUTO_CAM.swipe.crossM) {
  let best = null, bd = reach;
  for (const c of axes?.crossings ?? []) { const d = Math.hypot(c.x - hero.x, c.z - hero.z); if (d <= bd) { best = c; bd = d; } }
  return best;
}

/** Distance scale for a hero moving at `speed` m/s: 1 at a walk, 1 + maxExtra at a sprint. */
export function pullFor(speed, C = AUTO_CAM) {
  const P = C.pull, t = Math.max(0, Math.min(1, (speed - P.walkMps) / Math.max(1e-6, P.sprintMps - P.walkMps)));
  return 1 + P.maxExtra * t;
}

/** A finished camera swipe as 'fast' (quick enough to snap) or 'slow'. dxPx: horizontal travel, ms: its duration. */
export function swipeKind(dxPx, ms, C = AUTO_CAM) {
  const v = Math.abs(dxPx) / Math.max(1, ms) * 1000;
  return Math.abs(dxPx) >= C.swipe.minPx && v >= C.swipe.fastPxPerS ? 'fast' : 'slow';
}

/**
 * The yaw a quick swipe at a crossroads snaps to: square to the street grid, then turned 90° the way a drag turns the
 * view (Undercover: a drag right lowers yaw, so facing east a swipe right looks south).
 */
export function snapYaw(yaw, dxPx) {
  const q = Math.PI / 2, base = Math.round(yaw / q) * q; // the street grid is axis-aligned: square to it first
  return base + (dxPx > 0 ? -q : q);
}

/** A new auto camera. Its fields are plain data: the game may read or set yaw (a manual drag) and save nothing. */
export function createAutoCam({ yaw = 0, config = AUTO_CAM } = {}) {
  const C = config;
  const S = { yaw, lastInputAt: -Infinity, snap: null, pull: 1, look: null, mode: 'auto' };
  return {
    get yaw() { return S.yaw; },
    set yaw(v) { S.yaw = v; },
    get mode() { return S.mode; },
    state: S,
    /** Any manual camera input at `now` ms: auto holds off for idleReturnS. */
    touch(now) { S.lastInputAt = now; S.snap = null; },
    /** Is auto driving the view at `now`? */
    auto(now) { return now - S.lastInputAt >= C.idleReturnS * 1000; },
    /**
     * A camera swipe ended (dxPx horizontal px, ms long). Quick, at a crossroads: the view eases 90° to the side street
     * and auto follows from there ('snap'). Otherwise a drag: the game turned the camera itself, and it lingers there
     * until idleReturnS passes ('drag').
     */
    swipe(dxPx, ms, hero, axes, now) {
      if (swipeKind(dxPx, ms, C) === 'fast' && crossingNear(axes, hero, C.swipe.crossM)) {
        S.snap = { yaw: snapYaw(S.yaw, dxPx), at: now };
        S.lastInputAt = -Infinity;
        return 'snap';
      }
      S.lastInputAt = now; S.snap = null;
      return 'drag';
    },
    /** One frame. Returns { yaw, distanceScale, look, mode }. */
    step(dt, now, hero, axes, focus = null) {
      const k = ease(dt, C.tauS), speed = Math.hypot(hero.vx ?? 0, hero.vz ?? 0);
      const street = streetAlong(axes, hero, C);
      let want = null;
      if (S.snap) {
        want = S.snap.yaw;
        // the snap holds until the hero walks off the crossroads along the new street (or stops being near one)
        if (!crossingNear(axes, hero, C.swipe.crossM) || (street && Math.abs(yawGap(yawAlong(street.ux, street.uz), S.snap.yaw)) < 0.2)) S.snap = null;
        S.mode = 'snap';
      } else if (this.auto(now)) {
        S.mode = 'auto';
        if (street) want = yawAlong(street.ux, street.uz);
      } else S.mode = 'manual';
      // the look point: a little ahead along the street, then toward the focus
      let lx = hero.x, lz = hero.z;
      if (street) { const a = C.street.lookAheadM * C.street.lookAheadShare; lx += street.ux * a; lz += street.uz * a; }
      const f = focus && Number.isFinite(focus.x) && Number.isFinite(focus.z) && Math.hypot(focus.x - hero.x, focus.z - hero.z) <= C.focus.maxM ? focus : null;
      if (f) {
        lx += (f.x - lx) * C.focus.look; lz += (f.z - lz) * C.focus.look;
        if (want !== null && S.mode !== 'manual') { const fy = yawAlong(f.x - hero.x, f.z - hero.z); want += yawGap(fy, want) * C.focus.yaw; }
      }
      if (want !== null && S.mode !== 'manual') S.yaw += yawGap(want, S.yaw) * k;
      S.yaw = ((S.yaw % TAU) + TAU) % TAU;
      S.pull += (pullFor(speed, C) - S.pull) * k;
      S.look = S.look ? { x: S.look.x + (lx - S.look.x) * k, z: S.look.z + (lz - S.look.z) * k } : { x: lx, z: lz };
      return { yaw: S.yaw, distanceScale: S.pull, look: { ...S.look }, mode: S.mode };
    },
  };
}
