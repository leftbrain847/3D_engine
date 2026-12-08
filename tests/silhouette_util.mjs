// Silhouette smoothness, measured on a mesh (for the "no polygons" tests): the body's outer outline seen along a view
// direction (orthographic), traced exactly from the projected triangles' edges as the farthest point along rays from a
// centre, then walked in steps of a fixed length. A smooth outline turns a little at every step (step / radius); a
// polygon's outline turns nothing along a side and all at once at a corner. `kink` at a step is its turn less the
// median turn of the steps round it (a window of `window` m), counted where it turns further the convex way (the
// outline walked anticlockwise; a concave turn is where two shapes meet, as the ear meets the head): ~0 on a smooth arc,
// about half a polygon's corner or more at the corner. Only steps whose outline point lies on a triangle that
// `region(x, y, z)` (rest position, frest, x mirrored) accepts count.

/** -> { kinks: [deg], turns: [deg], points } along the outline between angles `from`..`to` (deg, 0 = image right, 90 = up). */
export function outlineKinks(geo, o) {
  const P = geo.attributes.position, F = geo.attributes.frest || P, I = geo.index.array;
  const step = o.step ?? 0.0005, window = o.window ?? 0.004, rays = o.rays ?? 1440;
  // the image plane: right = up x toward-camera, up' = toward-camera x right
  const l = Math.hypot(...o.dir), d = o.dir.map((x) => x / l), up0 = o.up || [0, 1, 0];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let rt = cr(up0, d); const rl = Math.hypot(...rt); rt = rt.map((x) => x / rl); const up = cr(d, rt);
  const pr = (x, y, z) => [x * rt[0] + y * rt[1] + z * rt[2] - (o.centre[0] * rt[0] + o.centre[1] * rt[1] + o.centre[2] * rt[2]), x * up[0] + y * up[1] + z * up[2] - (o.centre[0] * up[0] + o.centre[1] * up[1] + o.centre[2] * up[2])];
  const n = P.count, X = new Float64Array(2 * n); for (let i = 0; i < n; i++) { const p = pr(P.getX(i), P.getY(i), P.getZ(i)); X[2 * i] = p[0]; X[2 * i + 1] = p[1]; }
  const keep = o.keep || (() => true), reach = o.reach ?? 0.3;
  // edges binned by the angles they span (seen from the centre); each edge carries its triangle
  const bins = Array.from({ length: rays }, () => []), A = (x, y) => Math.atan2(y, x);
  const T = I.length / 3, triOk = new Uint8Array(T), triIn = new Uint8Array(T);
  for (let f = 0; f < T; f++) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const i = I[3 * f + k]; x += F.getX(i); y += F.getY(i); z += F.getZ(i); }
    triOk[f] = keep(x / 3, y / 3, z / 3) ? 1 : 0; triIn[f] = o.region(Math.abs(x / 3), y / 3, z / 3) ? 1 : 0;
  }
  for (let f = 0; f < T; f++) {
    if (!triOk[f]) continue;
    for (let k = 0; k < 3; k++) {
      const a = I[3 * f + k], b = I[3 * f + (k + 1) % 3];
      if (Math.hypot(X[2 * a], X[2 * a + 1]) > reach && Math.hypot(X[2 * b], X[2 * b + 1]) > reach) continue;
      let t0 = A(X[2 * a], X[2 * a + 1]), t1 = A(X[2 * b], X[2 * b + 1]); if (t1 < t0) [t0, t1] = [t1, t0];
      const span = t1 - t0 > Math.PI ? [[t1, t0 + 2 * Math.PI]] : [[t0, t1]];
      for (const [s0, s1] of span) for (let q = Math.floor((s0 + Math.PI) / (2 * Math.PI) * rays); q <= Math.floor((s1 + Math.PI) / (2 * Math.PI) * rays); q++) bins[((q % rays) + rays) % rays].push(a, b, f);
    }
  }
  // the outline: the farthest edge crossing along each ray (fine rays between `from` and `to`)
  const far = (th) => {
    const c = Math.cos(th), s = Math.sin(th), q = Math.floor((th + Math.PI) / (2 * Math.PI) * rays), B = bins[((q % rays) + rays) % rays];
    let best = -1, bf = -1;
    for (let j = 0; j < B.length; j += 3) {
      const ax = X[2 * B[j]], ay = X[2 * B[j] + 1], bx = X[2 * B[j + 1]], by = X[2 * B[j + 1] + 1], ex = bx - ax, ey = by - ay;
      const den = c * ey - s * ex; if (Math.abs(den) < 1e-15) continue;
      const t = (ax * ey - ay * ex) / den, u = (ax * s - ay * c) / den; // ray point t*(c,s) = a + u*e
      if (u >= 0 && u <= 1 && t > best) { best = t; bf = B[j + 2]; }
    }
    return [best * c, best * s, bf];
  };
  // walk: rays finely, then resample the polyline at `step`
  const pts = [], fine = Math.max(200, Math.round(Math.abs(o.to - o.from) * 40));
  for (let k = 0; k <= fine; k++) { const th = (o.from + (o.to - o.from) * k / fine) * Math.PI / 180; pts.push(far(th)); }
  const res = [[pts[0][0], pts[0][1], pts[0][2]]]; let carry = 0;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1, f] = pts[k], L = Math.hypot(x1 - x0, y1 - y0);
    if (L > 4 * step) { res.push(null); res.push([x1, y1, f]); carry = 0; continue; } // a jump (hidden concavity): a break
    let s = step - carry;
    while (s <= L) { res.push([x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, f]); s += step; }
    carry = L - (s - step);
  }
  const turns = [], ins = [];
  for (let k = 1; k + 1 < res.length; k++) {
    const a = res[k - 1], b = res[k], c = res[k + 1]; if (!a || !b || !c) { turns.push(NaN); ins.push(false); continue; }
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    turns.push(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI); ins.push(b[2] >= 0 && !!triIn[b[2]]);
  }
  const W = Math.max(2, Math.round(window / step / 2)), kinks = [], where = [];
  for (let k = 0; k < turns.length; k++) {
    if (!ins[k] || !Number.isFinite(turns[k])) continue;
    const near = []; for (let j = k - W; j <= k + W; j++) if (j !== k && Number.isFinite(turns[j])) near.push(turns[j]);
    if (near.length < W) continue;
    near.sort((p, q) => p - q); kinks.push(Math.max(0, turns[k] - near[near.length >> 1])); where.push(res[k + 1][2]);
  }
  return { kinks, where, turns: turns.filter((t, k) => ins[k] && Number.isFinite(t)), points: res.filter(Boolean).length };
}

/** The spots the faceting sheet found, in rest space (x mirrored): their regions, views and outline arcs. */
export const SPOTS = {
  // the ear's helix: seen from behind and from above, it stands out of the head's outline
  ear: { region: (x, y, z) => x > 0.062 && x < 0.125 && y > 1.665 && y < 1.825 && z > -0.065 && z < 0.07, views: [
    { dir: [0, 0, -1], centre: [0, 1.74, 0], from: -60, to: 60 }, { dir: [0, 0, -1], centre: [0, 1.74, 0], from: 120, to: 240 },
    { dir: [0, 1, 0], up: [0, 0, -1], centre: [0, 1.74, 0], from: -60, to: 60 },
  ] },
  // the bald skull's outline from behind, the side and above-behind
  skull: { region: (x, y, z) => x < 0.13 && y > 1.72 && z < 0.07 && !(x > 0.062 && y < 1.825 && z > -0.065), views: [
    { dir: [0, 0, -1], centre: [0, 1.74, 0], from: 20, to: 160 }, { dir: [1, 0, 0], centre: [0, 1.74, 0], from: 20, to: 160 },
    { dir: [0.6, 0.3, -0.75], centre: [0, 1.74, 0], from: 20, to: 160 },
  ] },
  // the shoulders' tops from the front, the back and three-quarters
  shoulder: { region: (x, y, z) => x > 0.07 && x < 0.24 && y > 1.40 && y < 1.62, views: [
    { dir: [0, 0, 1], centre: [0, 1.36, 0], from: 5, to: 80 }, { dir: [0, 0, 1], centre: [0, 1.36, 0], from: 100, to: 175 },
    { dir: [0, 0, -1], centre: [0, 1.36, 0], from: 5, to: 80 }, { dir: [0.8, 0, 0.6], centre: [0, 1.36, 0], from: 100, to: 175 },
  ], keep: (x, y) => y > 1.2 },
};

/** The worst kink (deg) over a spot's views, and the 99th percentile. */
export function spotKinks(geo, spot, o = {}) {
  let all = [], worst = null;
  for (const [vi, v] of spot.views.entries()) { const r = outlineKinks(geo, { ...v, region: spot.region, keep: spot.keep, ...o }); r.kinks.forEach((k, j) => { if (!worst || k > worst.kink) worst = { kink: k, view: vi, tri: r.where[j] }; }); all = all.concat(r.kinks); }
  all.sort((p, q) => p - q); const max = all.length ? all[all.length - 1] : 0;
  return { n: all.length, max, worst, p99: all.length ? all[Math.floor(0.99 * (all.length - 1))] : 0, p95: all.length ? all[Math.floor(0.95 * (all.length - 1))] : 0 };
}
