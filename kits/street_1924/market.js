// Market stalls for a warm-country square of the 1920s: a plank counter with a slatted front, round posts, a sagging striped awning with a scalloped edge, and what is for
// sale: oranges, lemons, limes, tomatoes, melons, peppers, bananas, corn, loaves, pots and sacks, in tilted crates and baskets. Same footprint as the town builder's plain
// stalls (town_dress.js), so walking and hiding places don't change. All stalls of a square are two draws: the wood (give it any plank surface) and everything else.
//
//   const m = marketStalls(THREE, { mergeGeometries }, townDressing(plan).flatMap((d) => d.stalls), { y: 0.1 });   scene.add(m.group);   m.wood is the wood's material
export const MARKET = {
  w: 2.4, d: 1.5, h: 0.92, front: 2.12, back: 2.5, over: 0.42, sag: 0.09, // the counter; the awning's height in front and at the back, how far it reaches out, how much it sags
  stripes: 9, scallops: 9, valance: 0.2, segs: 18, tile: 1.3,
  wood: ['#a87c50', '#94683f', '#b58a5c'], post: '#7d5836', crate: '#c19a68', basket: '#b98d4f', sack: '#cbb68c',
  cloth: [['#b5382f', '#f1e6cf'], ['#d59a2e', '#f3ead4'], ['#2f6a57', '#efe5cd'], ['#35577f', '#f0e7d2'], ['#efe5cd', '#c8b48c']],
  goods: { // colour(s), size (m), how round
    orange: { c: ['#e98a24', '#ee9a35', '#d97a1c'], r: 0.043 }, lemon: { c: ['#ecc93c', '#e3bb2f'], r: 0.034, long: 1.35 }, lime: { c: ['#6f9a35', '#5e8a2c', '#86a944'], r: 0.031 }, tomato: { c: ['#c5331f', '#b32a1b', '#d6492c'], r: 0.04, long: 0.82 },
    melon: { c: ['#5d7f3d', '#6c8c48', '#c8ab5b'], r: 0.105, long: 1.2 }, pepper: { c: ['#b3261c', '#d9762b', '#4f7a2e'], r: 0.03, long: 1.9 }, potato: { c: ['#b38c5a', '#a27c4b', '#c09b6a'], r: 0.036, long: 1.3 }, loaf: { c: ['#c48a45', '#b67a38'], r: 0.06, long: 2.1 },
  },
  menus: [['orange', 'lemon', 'lime', 'melon'], ['tomato', 'pepper', 'potato', 'lime'], ['loaf', 'loaf', 'potato', 'lemon'], ['melon', 'orange', 'tomato', 'pepper']],
};

export function marketStalls(THREE, { mergeGeometries }, stalls, o = {}) {
  const C = { ...MARKET, ...o.config }, y0 = o.y ?? 0, wood = [], rest = [], col = new THREE.Color(), axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const turn = (rx, ry, rz) => { const q = new THREE.Quaternion().setFromAxisAngle(axes[0], rx); return q.multiply(new THREE.Quaternion().setFromAxisAngle(axes[1], ry)).multiply(new THREE.Quaternion().setFromAxisAngle(axes[2], rz)); }; // about x, then y, then z
  const paint = (g, c, shade = null) => { g = g.index ? g.toNonIndexed() : g; col.set(c); const P = g.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = shade ? shade(P.getX(i), P.getY(i), P.getZ(i)) : 1; a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  stalls.forEach((st, n) => {
    let s = (Math.round(st.x * 971 + st.z * 577) ^ 0x51f3) >>> 0; const R = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), pick = (a) => a[Math.floor(R() * a.length) % a.length];
    const at = new THREE.Matrix4().makeRotationY(st.heading ?? 0).setPosition(st.x, st.y ?? y0, st.z), W = C.w / 2, D = C.d / 2;
    /** a board: worn edges come from the small chamfer; grain runs along the longest side */
    const board = (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, k = 1 / C.tile, ox = R(), oz = R(), long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
      for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], b = [N.getX(i), N.getY(i), N.getZ(i)].map(Math.abs), f = b.indexOf(Math.max(...b)), ax = [0, 1, 2].filter((q) => q !== f), l = ax.includes(long) ? long : ax[0]; uv.setXY(i, p[l] * k + ox, p[ax.find((q) => q !== l)] * k + oz); }
      paint(g, c); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn(rx, ry, rz)).setPosition(x, y, z)).applyMatrix4(at); wood.push(g);
    };
    const add = (g, c, m, shade) => { g = paint(g, c, shade); g.deleteAttribute('uv'); g.applyMatrix4(m).applyMatrix4(at); rest.push(g); };
    const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn(rx, ry, rz), new THREE.Vector3(sx, sy, sz));
    // the counter: top boards along its length, a slatted front and ends, a plinth, a shelf behind
    for (let i = 0; i < 6; i++) board(0, C.h - 0.02 + R() * 0.004, -D + 0.125 + i * 0.25, C.w + (R() - 0.5) * 0.03, 0.04, 0.242, pick(C.wood));
    for (let i = 0; i < 14; i++) board(-W + 0.115 + i * (C.w - 0.23) / 13, C.h / 2 - 0.02 + (R() - 0.5) * 0.012, D - 0.06, 0.152, C.h - 0.09, 0.022, pick(C.wood));
    for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) board(sx * (W - 0.045), C.h / 2 - 0.02, -D + 0.13 + i * 0.176, 0.022, C.h - 0.09, 0.166, pick(C.wood));
    board(0, C.h - 0.085, D - 0.04, C.w, 0.09, 0.03, C.post); board(0, 0.06, D - 0.04, C.w, 0.12, 0.03, C.post); board(0, 0.42, -0.1, C.w - 0.12, 0.03, C.d - 0.3, C.wood[1]);
    // posts and rails
    const zf = D + 0.2, zb = -D + 0.06, rail = (y, z, w) => add(new THREE.CylinderGeometry(0.026, 0.026, w, 8), C.post, M(0, y, z, 0, 0, Math.PI / 2));
    for (const sx of [-1, 1]) { for (const [z, h] of [[zf, C.front], [zb, C.back]]) add(new THREE.CylinderGeometry(0.036, 0.044, h, 10), C.post, M(sx * (W - 0.05), h / 2, z), (x, y) => 0.8 + 0.2 * Math.min(1, (y + h / 2) / 0.5)); const L = Math.hypot(zf - zb, C.back - C.front); add(new THREE.CylinderGeometry(0.024, 0.024, L, 7), C.post, M(sx * (W - 0.05), (C.front + C.back) / 2, (zf + zb) / 2, Math.atan2(zf - zb, C.front - C.back), 0, 0)); }
    rail(C.front - 0.02, zf, C.w + 0.16); rail(C.back - 0.02, zb, C.w + 0.16);
    // the awning: stripes run front to back, the cloth hangs between the rails, and its front edge is scalloped
    const cloth = C.cloth[(Math.floor((st.roof ?? R()) * C.cloth.length) + n) % C.cloth.length], X = C.stripes * 6, Z = 8, w2 = W + 0.16, z1 = zb - 0.08, z2 = zf + C.over, P = [], K = [], c0 = new THREE.Color(cloth[0]), c1 = new THREE.Color(cloth[1]), lift = R() * 6;
    const h = (u, v) => { const z = z1 + (z2 - z1) * v, t = (z - zb) / (zf - zb), base = C.back + (C.front - C.back) * t; const inside = Math.max(0, Math.min(1, t)); return base + 0.02 - Math.sin(inside * Math.PI) * C.sag * (0.75 + 0.25 * Math.cos(u * 9 + lift)) - (t > 1 ? (t - 1) * 0.12 : 0) + 0.012 * Math.sin(u * 23 + v * 5 + lift); };
    const quad = (a, b, c, d, k, sh) => { P.push(...a, ...b, ...c, ...b, ...d, ...c); const q = k ? c1 : c0; for (let i = 0; i < 6; i++) K.push(q.r * sh, q.g * sh, q.b * sh); };
    const pt = (i, j) => { const u = i / X, v = j / Z; return [-w2 + 2 * w2 * u, h(u, v), z1 + (z2 - z1) * v]; };
    for (let i = 0; i < X; i++) for (let j = 0; j < Z; j++) quad(pt(i, j), pt(i, j + 1), pt(i + 1, j), pt(i + 1, j + 1), Math.floor(i / 6) & 1, 0.93 + 0.07 * Math.sin(i * 1.7 + j));
    const edge = (i, f) => { const u = i / X, e = Math.abs(Math.sin(u * Math.PI * C.stripes)); return [-w2 + 2 * w2 * u, h(u, 1) - (C.valance * (0.55 + 0.45 * Math.sqrt(e))) * f, z2 + 0.015 * f * Math.sin(u * 17 + lift)]; };
    for (let i = 0; i < X; i++) { quad(edge(i, 0), edge(i, 0.5), edge(i + 1, 0), edge(i + 1, 0.5), Math.floor(i / 6) & 1, 0.96); quad(edge(i, 0.5), edge(i, 1), edge(i + 1, 0.5), edge(i + 1, 1), Math.floor(i / 6) & 1, 0.9); }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); g.applyMatrix4(at); rest.push(g); }
    // what is for sale: three tilted crates and a basket or two on the counter, sacks and a crate on the ground
    const menu = C.menus[n % C.menus.length], fruit = (kind, x, y, z, k = 1) => { const F = C.goods[kind], r = F.r * k * (0.9 + R() * 0.2), g = new THREE.SphereGeometry(r, r > 0.08 ? 14 : 8, r > 0.08 ? 10 : 5); add(g, pick(F.c), M(x, y, z, (R() - 0.5) * 0.9, R() * 6.28, F.long > 1.5 ? 0 : (R() - 0.5), F.long ?? 1, 1, 1), (a, b) => 0.72 + 0.28 * Math.min(1, (b / r + 1) * 0.8)); };
    menu.slice(0, 3).forEach((kind, i) => {
      const x = -W + 0.42 + i * 0.77, z = 0.28, tilt = 0.24, cw = 0.66, cd = 0.46, y = C.h + 0.1, q = (dx, dy, dz) => { const c = Math.cos(tilt), t = Math.sin(tilt); return [x + dx, y + dy * c - dz * t, z + dy * t + dz * c]; };
      const slat = (dx, dy, dz, w, hh, d) => board(...q(dx, dy, dz), w, hh, d, C.crate, tilt);
      slat(0, 0, 0, cw, 0.014, cd); for (const sz of [-1, 1]) for (const yy of [0.04, 0.1]) slat(0, yy, sz * cd / 2, cw, 0.046, 0.012); for (const sx of [-1, 1]) for (const yy of [0.04, 0.1]) slat(sx * cw / 2, yy, 0, 0.012, 0.046, cd);
      const F = C.goods[kind], rx = F.r * (F.long ?? 1), nx = Math.max(2, Math.floor((cw - 0.05) / (rx * 2.02))), nz = Math.max(2, Math.floor((cd - 0.05) / (F.r * 2.05)));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const [fx, fy, fz] = q((a + 0.5 - nx / 2) * rx * 2.04 + (R() - 0.5) * 0.012, 0.075 + R() * 0.02 + 0.03 * Math.sin((a + 0.5) / nx * Math.PI) * Math.sin((b + 0.5) / nz * Math.PI), (b + 0.5 - nz / 2) * F.r * 2.06); fruit(kind, fx, fy, fz); }
    });
    for (let i = 0; i < 2; i++) { const x = -0.7 + i * 1.35 + R() * 0.15, z = -0.36, r = 0.2; add(new THREE.CylinderGeometry(r, r * 0.74, 0.16, 18, 3, true), C.basket, M(x, C.h + 0.08, z), (a, b, c) => 0.78 + 0.22 * Math.sin(Math.atan2(c, a) * 18 + Math.round(b * 40) * 3.1)); add(new THREE.TorusGeometry(r, 0.014, 6, 20), C.basket, M(x, C.h + 0.16, z, Math.PI / 2)); add(new THREE.CircleGeometry(r * 0.95, 16), '#5a4327', M(x, C.h + 0.1, z, -Math.PI / 2)); const kind = menu[(i + 2) % 4], F = C.goods[kind], m = Math.min(22, Math.floor((r / (F.r * (F.long ?? 1))) ** 2 * 1.1) + 2); for (let k = 0; k < m; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.4) / m) * (r - F.r); fruit(kind, x + Math.cos(a) * d, C.h + 0.13 + (1 - d / r) * 0.07, z + Math.sin(a) * d); } }
    for (let i = 0; i < 2; i++) { const x = (n + i) & 1 ? W - 0.35 - i * 0.44 : -W + 0.35 + i * 0.44, z = D + 0.06; if (R() < 0.35) continue; add(new THREE.SphereGeometry(0.19, 14, 10), C.sack, M(x, 0.2, z + 0.12, 0, R() * 3, 0, 1, 1.1, 0.86), (a, b, c) => 0.8 + 0.12 * Math.sin(a * 60 + b * 9) + 0.08 * Math.sin(c * 50)); add(new THREE.CylinderGeometry(0.15, 0.13, 0.07, 14, 1, true), C.sack, M(x, 0.42, z + 0.12)); fruit('potato', x + 0.04, 0.42, z + 0.13, 1.1); fruit('potato', x - 0.05, 0.42, z + 0.11, 1.1); fruit('potato', x, 0.43, z + 0.06, 1.1); }
    // a hanging scale
    { const x = W - 0.42, z = zf - 0.12, y = C.front - 0.05; add(new THREE.CylinderGeometry(0.003, 0.003, 0.5, 4), '#4a4038', M(x, y - 0.25, z)); add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 18), '#d8cfba', M(x, y - 0.5, z, Math.PI / 2)); add(new THREE.TorusGeometry(0.072, 0.009, 6, 20), '#8a6a35', M(x, y - 0.5, z + 0.012)); for (let k = 0; k < 3; k++) { const a = k * 2.094; add(new THREE.CylinderGeometry(0.002, 0.002, 0.32, 3), '#4a4038', M(x + Math.cos(a) * 0.06, y - 0.72, z + Math.sin(a) * 0.06, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)); } add(new THREE.SphereGeometry(0.15, 16, 5, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), '#a37c3f', M(x, y - 0.75, z)); }
  });
  const group = new THREE.Group(); group.name = 'market_stalls'; if (!stalls.length) return { group, wood: null, goods: null, triangles: 0 };
  const woodMat = o.wood ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), goodsMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  let triangles = 0; for (const [parts, mat, name] of [[wood, woodMat, 'market_wood'], [rest, goodsMat, 'market_goods']]) { const mesh = new THREE.Mesh(mergeGeometries(parts, false), mat); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; triangles += mesh.geometry.attributes.position.count / 3; group.add(mesh); }
  return { group, wood: woodMat, goods: goodsMat, triangles };
}
