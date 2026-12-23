// More than one floor, and stairs you walk up. A house is some floors, each open where it is open, and ramps between them; the same (x, z) can be
// ground to one man and a landing to the man above him. Pure: no three.js, no DOM.
//
//   const H = createFloors({ bounds: { x0, z0, x1, z1 }, floors: [{ y: 0, open: (x, z) => bool }, { y: 5, open }], ramps: [{ x0, x1, z0, z1, along: 'z', y0: 0, y1: 2.5 }] });
//   const p = { x, y, z }; H.walk(p, dx, dz);                      // moves him, sliding along what is in the way, up and down with the steps
//   const way = H.path(a, b);                                     // [{ x, y, z }...] corners, over the stairs when it has to
//   H.stand(x, z, y);                                              // the height he would stand at there coming from height y, or null
//
// A ramp is a flight (y0 at its low-coordinate end, y1 at its high one; the same for a landing). You can step on to anything within FLOORS.step of
// where you are, so a flight is entered at its ends and its open side needs a banister only to look at.
export const FLOORS = { cell: 0.25, step: 0.4, side: 0.18, reach: 1.5, maxNodes: 60_000 }; // m a cell; m up or down in one pace; how far in from a flight's edges you keep; how far a start or goal may be nudged

export function createFloors({ bounds: B, floors, ramps = [] }, C = FLOORS) {
  const onRamp = (r, x, z) => { const a = r.along === 'x' ? 0 : C.side, b = r.along === 'x' ? C.side : 0; if (r.flat ? x < r.x0 + C.side || x > r.x1 - C.side || z < r.z0 || z > r.z1 : x < r.x0 + a || x > r.x1 - a || z < r.z0 + b || z > r.z1 - b) return null; const t = r.along === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0); return r.y0 + (r.y1 - r.y0) * t; };
  /** Every height you could stand at at (x, z). */
  const heights = (x, z) => { const out = []; for (const r of ramps) { const y = onRamp(r, x, z); if (y != null) out.push(y); } for (const f of floors) if (f.open(x, z)) out.push(f.y); return out; };
  const stand = (x, z, y) => { let best = null; for (const r of ramps) { const h = onRamp(r, x, z); if (h != null && Math.abs(h - y) <= C.step && (best == null || h > best)) best = h; } for (const f of floors) if (Math.abs(f.y - y) <= C.step && (best == null || f.y > best) && f.open(x, z)) best = f.y; return best; };
  const nearest = (p, r = C.reach) => { const y = stand(p.x, p.z, p.y); if (y != null) return { x: p.x, y, z: p.z }; let best = null; for (let dx = -r; dx <= r; dx += C.cell) for (let dz = -r; dz <= r; dz += C.cell) { const d = Math.hypot(dx, dz), h = d <= r && (!best || d < best.d) ? stand(p.x + dx, p.z + dz, p.y) : null; if (h != null) best = { d, x: p.x + dx, y: h, z: p.z + dz }; } return best && { x: best.x, y: best.y, z: best.z }; };
  /** Can you walk straight from a to b? */
  const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (C.cell * 0.4)); let y = a.y; for (let i = 1; i <= n; i++) { y = stand(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, y); if (y == null) return false; } return Math.abs(y - b.y) <= C.step; };

  return {
    heights, stand, nearest, straight,
    /** Move p by (dx, dz), sliding along whatever stops him. Returns whether he moved. */
    walk(p, dx, dz) { for (const [x, z] of [[p.x + dx, p.z + dz], [p.x + dx, p.z], [p.x, p.z + dz]]) { if (x === p.x && z === p.z) continue; const y = stand(x, z, p.y); if (y != null) { p.x = x; p.y = y; p.z = z; return true; } } return false; },
    /** A way on foot from a to b ({ x, y, z }): its corners, a first; null when there is none. */
    path(from, to) {
      const a = nearest(from), b = nearest(to); if (!a || !b) return null; if (straight(a, b)) return [a, b];
      const W = Math.round((B.x1 - B.x0) / C.cell) + 1, at = (i, k) => [B.x0 + i * C.cell, B.z0 + k * C.cell], key = (i, k, y) => (Math.round(y / C.step * 1.5) + 40) * 1e7 + k * W + i, cell = (p) => [Math.round((p.x - B.x0) / C.cell), Math.round((p.z - B.z0) / C.cell)];
      const near = (p) => { const [i, k] = cell(p); let best = null; for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) { const [x, z] = at(i + di, k + dk), y = stand(x, z, p.y), d = Math.hypot(x - p.x, z - p.z); if (y != null && (!best || d < best.d)) best = { i: i + di, k: k + dk, y, d }; } return best; };
      const s = near(a), g = near(b); if (!s || !g) return null; const far = (n) => Math.hypot(n.i - g.i, n.k - g.k) * C.cell + Math.abs(n.y - g.y) * 1.2, open = [], seen = new Map();
      const push = (n) => { open.push(n); let i = open.length - 1; while (i) { const q = (i - 1) >> 1; if (open[q].f <= open[i].f) break; [open[q], open[i]] = [open[i], open[q]]; i = q; } }, pop = () => { const t = open[0], l = open.pop(); if (open.length) { open[0] = l; let i = 0; for (;;) { let m = i; const x = 2 * i + 1; if (x < open.length && open[x].f < open[m].f) m = x; if (x + 1 < open.length && open[x + 1].f < open[m].f) m = x + 1; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return t; };
      s.g = 0; s.f = far(s); s.up = null; push(s); seen.set(key(s.i, s.k, s.y), 0); let done = null, n = 0;
      while (open.length && n++ < C.maxNodes) { const c = pop(); if (c.i === g.i && c.k === g.k && Math.abs(c.y - g.y) < C.step) { done = c; break; } if (c.g > (seen.get(key(c.i, c.k, c.y)) ?? Infinity)) continue;
        for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) { if (!di && !dk) continue; const [x, z] = at(c.i + di, c.k + dk), y = stand(x, z, c.y); if (y == null) continue; if (di && dk) { const [x1] = at(c.i + di, c.k), [, z1] = at(c.i, c.k + dk), [cx, cz] = at(c.i, c.k); if (stand(x1, cz, c.y) == null || stand(cx, z1, c.y) == null) continue; } const q = c.g + Math.hypot(di, dk) * C.cell, id = key(c.i + di, c.k + dk, y); if (q >= (seen.get(id) ?? Infinity)) continue; seen.set(id, q); const m = { i: c.i + di, k: c.k + dk, y, g: q, up: c }; m.f = q + far(m); push(m); } }
      if (!done) return null; const cells = []; for (let c = done; c; c = c.up) { const [x, z] = at(c.i, c.k); cells.push({ x, y: c.y, z }); } cells.reverse(); const pts = [a, ...cells, b], out = [a]; let i = 0;
      while (i < pts.length - 1) { let j = i + 1; for (let q = Math.min(pts.length - 1, i + 40); q > j; q--) if (straight(pts[i], pts[q])) { j = q; break; } out.push(pts[j]); i = j; } return out;
    },
  };
}
