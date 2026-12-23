// Ambient occlusion a vertex: rays over the hemisphere it faces, against the whole figure and the ground.
export function occlusion(pos, nrm, tris, C) {
  const T = tris.map((t) => { const [a, b, c] = t.map((i) => pos[i]); const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; const r = Math.max(...[a, b, c].map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))); return [a, e1, e2, m, r]; });
  // evenly spread directions, weighted by how squarely they leave the surface
  const dirs = []; for (let i = 0; i < C.rays; i++) { const z = 1 - (2 * (i + 0.5)) / C.rays, r = Math.sqrt(1 - z * z), a = i * 2.399963; dirs.push([r * Math.cos(a), z, r * Math.sin(a)]); }
  const buried = new Set();
  const ao = pos.map((p, i) => {
    const n = nrm[i], o = [p[0] + n[0] * 0.006, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006];
    const near = T.filter(([, , , m, r]) => Math.hypot(m[0] - o[0], m[1] - o[1], m[2] - o[2]) < C.reach + r);
    let all = 0, shut = 0;
    for (const d of dirs) {
      const w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (w <= 0.05) continue; all += w;
      let best = C.reach;
      if (d[1] < -1e-3) { const t = -o[1] / d[1]; if (t > 0 && t < best) best = t; }
      for (const [a, e1, e2] of near) {
        const px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz;
        if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1 / det, sx = o[0] - a[0], sy = o[1] - a[1], sz = o[2] - a[2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = sy * e1[2] - sz * e1[1], qy = sz * e1[0] - sx * e1[2], qz = sx * e1[1] - sy * e1[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) * inv; if (t > 0 && t < best) best = t;
      }
      if (best < C.reach) shut += w * (1 - (best / C.reach) ** 2);
    }
    if (all && shut / all > 0.86) buried.add(i);
    return Math.max(C.floor, 1 - C.strength * (all ? shut / all : 0));
  });
  // a corner shut inside another part would smear its dark across the faces that show: it takes its open neighbours' light
  const near = pos.map(() => []); for (const t of tris) for (const i of t) near[i].push(...t);
  for (let pass = 0; pass < 2; pass++) for (const i of [...buried]) { const open = near[i].filter((j) => !buried.has(j)); if (!open.length) continue; ao[i] = open.reduce((a, j) => a + ao[j], 0) / open.length; buried.delete(i); }
  return ao;
}
