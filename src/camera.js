/**
 * Camera rig for a person-scale world. Modes:
 *   'behind'  raised chase camera
 *   'pov'     through the target's eyes
 *   'explore' a bodiless explorer: same as pov, at eye height, on an invisible agent
 * The player's drag angle (yaw/pitch) is kept until they change it: the rig never swings back on its own.
 * clamp(pos) (optional) keeps the camera out of walls. Pure maths on {x,y,z}; the game copies the result into its camera.
 */
export const CAMERA = {
  behind: { dist: 3.6, height: 2.2, look: 1.35, ahead: 1.25, ease: 4 },
  pov: { eye: 1.6, ahead: 0.14, pitch: -0.06, ease: 10 },
  explore: { eye: 1.65, ahead: 0, pitch: -0.04, ease: 6 },
  pitchLimit: [-0.6, 0.5],
  dragYaw: 160, // px per radian
  dragPitch: 220,
};

export function createRig(cfg = CAMERA) {
  const st = { mode: 'behind', yaw: 0, pitch: 0, pos: null, look: null, drag: null };
  const cam = (m) => (m === 'behind' ? cfg.behind : m === 'explore' ? cfg.explore : cfg.pov);
  return {
    get mode() { return st.mode; },
    get yaw() { return st.yaw; },
    get pitch() { return st.pitch; },
    setMode(m) { if (m !== st.mode) { st.mode = m; st.pos = null; } },
    /** Jump to the new target next frame instead of gliding (a new person, a teleport). */
    snap() { st.pos = null; },
    dragStart(px, py) { st.drag = { px, py, yaw: st.yaw, pitch: st.pitch }; },
    dragMove(px, py) {
      if (!st.drag) return;
      st.yaw = st.drag.yaw - (px - st.drag.px) / cfg.dragYaw;
      if (st.mode !== 'behind') st.pitch = Math.max(cfg.pitchLimit[0], Math.min(cfg.pitchLimit[1], st.drag.pitch - (py - st.drag.py) / cfg.dragPitch));
    },
    dragEnd() { st.drag = null; },
    /**
     * target: {x, y, z, heading}. Returns {pos, look} for this frame (eased), with clamp applied to pos.
     * A jump of more than `snapDist` metres (a walker looping round) snaps instead of sweeping.
     */
    update(target, dt, clamp = null, snapDist = 12) {
      const c = cam(st.mode), h = target.heading + st.yaw, fx = Math.sin(h), fz = Math.cos(h);
      let want, look;
      if (st.mode === 'behind') {
        want = { x: target.x - fx * c.dist, y: target.y + c.height, z: target.z - fz * c.dist };
        look = { x: target.x + fx * c.ahead, y: target.y + c.look, z: target.z + fz * c.ahead };
      } else {
        want = { x: target.x + fx * c.ahead, y: target.y + c.eye, z: target.z + fz * c.ahead };
        const p = c.pitch + st.pitch;
        look = { x: want.x + fx * 4, y: want.y + Math.tan(p) * 4, z: want.z + fz * 4 };
      }
      if (clamp) want = clamp(want);
      const far = st.pos && Math.hypot(st.pos.x - want.x, st.pos.y - want.y, st.pos.z - want.z) > snapDist;
      if (!st.pos || far) { st.pos = { ...want }; st.look = { ...look }; }
      else {
        const k = 1 - Math.exp(-dt * c.ease);
        for (const a of ['x', 'y', 'z']) { st.pos[a] += (want[a] - st.pos[a]) * k; st.look[a] += (look[a] - st.look[a]) * k; }
      }
      if (clamp) st.pos = clamp(st.pos);
      return { pos: st.pos, look: st.look };
    },
  };
}
