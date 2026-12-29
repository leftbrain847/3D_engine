// A camera for anything that flies: the pilot's eyes, behind the tail, or looking down from above. Pure numbers, no three.js.
//   const cam = createFlightCamera(); cam.set('behind');            // 'cockpit' | 'behind' | 'above'
//   const v = cam.update(dt, { x, y, z, f, u, speed: 0..1 }, floor);  // f, u: the craft's forward and up as [x, y, z]; reach: times as far off (a tall phone screen wants about 1.4)
//   camera.position.set(...v.pos); camera.up.set(...v.up); camera.lookAt(...v.look); camera.fov = v.fov;
export const FLIGHT_CAMERA = {
  views: ['cockpit', 'behind', 'above'],
  cockpit: { eye: [0, 1.12, -0.42], tilt: -0.26, fov: 72, faster: 6 },   // eye in the craft's own frame: [left, up, forward]
  behind: { back: 15, up: 4.6, ahead: 12, follow: 5, bank: 0.35, fov: 56, faster: 10, stretch: 4 }, // bank: share of the craft's roll the picture takes
  above: { up: 62, back: 30, ahead: 16, follow: 3.2, fov: 48, faster: 4, stretch: 14 },
  clearance: 2.2, // metres kept over the ground
};
const lerp = (a, b, t) => a + (b - a) * t, unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export function createFlightCamera(config = {}) {
  const C = { ...FLIGHT_CAMERA, ...config }; let mode = 'behind', dir = null, up = [0, 1, 0], flat = [0, 0, 1];
  const out = { pos: [0, 0, 0], look: [0, 0, 1], up: [0, 1, 0], fov: 60, mode };
  return {
    get mode() { return mode; },
    set(m) { if (!C.views.includes(m)) throw new Error(`no flight view ${m}`); mode = m; dir = null; },
    next() { this.set(C.views[(C.views.indexOf(mode) + 1) % C.views.length]); return mode; },
    /** Forget where it was: the next update jumps there (after a restart). */
    cut() { dir = null; },
    update(dt, p, floor = -Infinity) {
      const { f, u } = p, fast = p.speed ?? 0; out.mode = mode;
      // over the top of a loop the ground heading flips; keep the last one while the nose is near straight up or down
      const h = Math.hypot(f[0], f[2]); if (h > 0.25) flat = [f[0] / h, 0, f[2] / h];
      if (mode === 'cockpit') {
        const c = C.cockpit, l = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], ct = Math.cos(c.tilt), st = Math.sin(c.tilt);
        for (let i = 0; i < 3; i++) { out.pos[i] = [p.x, p.y, p.z][i] + l[i] * c.eye[0] + u[i] * c.eye[1] + f[i] * c.eye[2]; out.look[i] = out.pos[i] + f[i] * ct + u[i] * st; out.up[i] = u[i]; } out.fov = c.fov + c.faster * fast; return out;
      }
      const c = C[mode], want = mode === 'behind' ? f : flat, k = dir ? 1 - Math.exp(-c.follow * dt) : 1;
      dir = unit([0, 1, 2].map((i) => lerp(dir ? dir[i] : 0, want[i], k)));
      const far = p.reach ?? 1, back = (c.back + (mode === 'behind' ? c.stretch * fast : 0)) * far, high = (c.up + (mode === 'above' ? c.stretch * fast : 0)) * far;
      out.pos = [p.x - dir[0] * back, p.y - dir[1] * back + high, p.z - dir[2] * back]; out.look = [p.x + dir[0] * c.ahead, p.y + dir[1] * c.ahead, p.z + dir[2] * c.ahead];
      const lean = mode === 'behind' ? c.bank : 0, level = Math.abs(dir[1]) > 0.93 ? u : [0, 1, 0], wantUp = unit([0, 1, 2].map((i) => lerp(level[i], u[i], lean))); up = unit([0, 1, 2].map((i) => lerp(up[i], wantUp[i], k))); out.up = up;
      const low = (typeof floor === 'function' ? floor(out.pos[0], out.pos[2]) : floor) + C.clearance; if (out.pos[1] < low) out.pos[1] = low;
      out.fov = c.fov + c.faster * fast; return out;
    },
  };
}
