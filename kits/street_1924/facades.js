// The rest of a building: buildBuilding() draws a good front and leaves the sides and back as bare walls. This gives them windows with frames, sills, lintels and
// shutters, a stone base, corner stones, a clay-tile eave, rain pipes, vents and lanterns, for a warm-country town of the 1920s. One mesh for all the solid parts and
// one for the glass, both vertex coloured, so a building costs two more draws and can still fade as a whole.
//
//   const pen = shapePen(seed); dressFacade(pen, built, spec);   // built: what buildBuilding() returned; in its frame: the front at +z
//   const g = pen.shapes(THREE);                                 // { solid, glass }: plain materials with vertexColors (glass: low roughness)
export const FACADE = {
  every: 2.5, margin: 1.05, win: { w: 0.95, h: 1.55, sill: 1.0, up: 0.95 }, // windows: one each so many m, kept off the corners; sill above the ground floor's and the upper floors' floor
  base: 0.55, quoin: { w: 0.46, h: 0.34, t: 0.035 }, eave: { out: 0.42, tile: 0.2, drop: 0.16 },
  stone: '#cbbfa4', clay: ['#b5623f', '#a85536', '#c27350', '#9c4c30'], pipe: '#6d6a5e', iron: '#34332f', glass: ['#20303a', '#2a3a42', '#1b272e', '#36434a'], curtain: ['#d9cfb8', '#c9b48c', '#b9c0b0'],
  shutter: ['#4f6e5a', '#4b6a7c', '#7a4a35', '#5b6b45', '#6b7f86', '#8a5a34'], frame: '#e6dcc6',
  styles: { brick: { shutters: 0.45, quoins: true, eave: false }, stone: { shutters: 0, quoins: true, eave: false }, stucco: { shutters: 1, quoins: false, eave: true }, clapboard: { shutters: 0.8, quoins: false, eave: true } },
};

/** o: { front: true to put an eave and a lantern on the front too (default), skip: Set of 'left' | 'right' | 'back' }. Returns { windows }. */
export function dressFacade(p, built, spec, o = {}, C = FACADE) {
  const { w, d } = built.footprint, st = C.styles[spec.wall] ?? C.styles.stucco, S = 'solid', G = 'glass', floors = spec.floors ?? 1, ground = spec.ground_height ?? 4, up = spec.floor_height ?? 3.2, roof = ground + (floors - 1) * up, paint = p.pick(C.shutter), W = C.win; let windows = 0;
  const flat = (c, x, y, z, bw, bh, bd, q = {}) => p.board(S, c, x, y, z, bw, bh, bd, { b: 0, corners: false, ...q });
  const pane = (x, y, tall) => { const h = tall ?? W.h, dark = p.pick(C.glass); windows++;
    p.board(G, dark, x, y + h / 2, 0.012, W.w - 0.04, h - 0.04, 0.012, { b: 0, corners: false }); if (p.R() < 0.55) { const c = p.pick(C.curtain), s = 0.2 + p.R() * 0.12; for (const q of [-1, 1]) flat(c, x + q * (W.w / 2 - s / 2 - 0.03), y + h / 2, 0.019, s, h - 0.1, 0.004, { k: 0.62 }); }
    for (const q of [-1, 1]) flat(C.frame, x + q * (W.w / 2 - 0.02), y + h / 2, 0.035, 0.07, h, 0.07); flat(C.frame, x, y + h - 0.03, 0.035, W.w, 0.07, 0.07); flat(C.frame, x, y + h * 0.52, 0.03, W.w - 0.08, 0.045, 0.05); flat(C.frame, x, y + h / 2, 0.028, 0.03, h - 0.06, 0.036);
    p.board(S, C.stone, x, y - 0.045, 0.07, W.w + 0.26, 0.09, 0.17, { b: 0.012, corners: false }); if (st.quoins) p.board(S, C.stone, x, y + h + 0.09, 0.03, W.w + 0.34, 0.18, 0.08, { b: 0.01, corners: false });
    if (p.R() < st.shutters) { const open = p.R() < 0.86; for (const q of [-1, 1]) { const sw = W.w / 2 + 0.01, cx = open ? x + q * (W.w / 2 + sw / 2 + 0.02) : x + q * sw / 2, z = open ? 0.035 : 0.085; for (const e of [-1, 1]) { flat(paint, cx + e * (sw / 2 - 0.035), y + h / 2, z, 0.07, h, 0.04); } for (const yy of [0.045, h * 0.5, h - 0.045]) flat(paint, cx, y + yy, z, sw - 0.13, 0.09, 0.038); const n = 8; for (let i = 0; i < n; i++) flat(paint, cx, y + 0.12 + (i + 0.5) * (h - 0.24) / n, z - 0.006, sw - 0.13, (h - 0.24) / n * 0.92, 0.014, { rx: 0.55, k: 0.85 }); } } };
  const side = (len, fn) => { const n = Math.max(1, Math.round((len - 2 * C.margin) / C.every)), s = (len - 2 * C.margin) / n; for (let i = 0; i < n; i++) fn(-len / 2 + C.margin + (i + 0.5) * s, i, n); };
  const eave = (len) => { const E = C.eave, n = Math.round((len + 0.5) / E.tile), y = roof + 0.02; p.board(S, '#6d4a30', 0, y - 0.06, E.out / 2, len + 0.3, 0.05, E.out, { b: 0, corners: false, rx: 0.36 }); for (let i = 0; i < n; i++) { const x = -(len + 0.5) / 2 + (i + 0.5) * (len + 0.5) / n; p.turn(x, y + 0.055, -0.04, Math.PI / 2 + 0.36, 0, 0, () => p.turned(S, p.pick(C.clay), 0, 0, 0, [[E.tile * 0.5, 0], [E.tile * 0.56, E.out + 0.1]], { seg: 5, a0: Math.PI, a1: Math.PI * 2, sz: 0.62 })); } side(len, (x) => p.board(S, '#6d4a30', x, y - 0.13, 0.15, 0.09, 0.12, 0.32, { b: 0.01, corners: false, rx: 0.3 })); };
  for (const [name, a, len, off] of [['back', Math.PI, w, d / 2], ['left', -Math.PI / 2, d, w / 2], ['right', Math.PI / 2, d, w / 2]]) {
    if (o.skip?.has(name)) continue; p.at(Math.sin(a) * off, Math.cos(a) * off, a, () => {
      const tall = ground > 5.5 ? { y: ground * 0.38, h: ground * 0.34 } : null, door = name === 'back' && len > 6 ? Math.floor(p.R() * 2) : -1; // big halls get tall windows; most backs have a yard door
      for (let f = 0; f < floors; f++) side(len, (x, i) => { if (f === 0 && i === door) { for (const q of [-1, 1]) flat(C.frame, x + q * 0.52, 1.1, 0.03, 0.09, 2.2, 0.09); flat(C.frame, x, 2.2, 0.03, 1.13, 0.1, 0.09); flat(paint, x, 1.08, 0.018, 0.96, 2.12, 0.03); for (let k = 0; k < 6; k++) flat(paint, x - 0.4 + k * 0.16, 1.08, 0.037, 0.145, 2.08, 0.012, { k: 0.9 }); p.board(S, C.stone, x, 0.06, 0.2, 1.3, 0.12, 0.42, { b: 0.012 }); return; } pane(x, tall && f === 0 ? tall.y : f === 0 ? W.sill + (ground > 4.5 ? 0.35 : 0.1) : ground + (f - 1) * up + W.up - 0.1, tall && f === 0 ? tall.h : undefined); });
      p.board(S, C.stone, 0, C.base / 2, 0.02, len + 0.06, C.base, 0.07, { b: 0.012, corners: false, k: 0.86 }); if (floors > 1) p.board(S, C.stone, 0, ground - 0.12, 0.025, len + 0.06, 0.13, 0.09, { b: 0.016, corners: false });
      const px = len / 2 - 0.42; p.rod(S, C.pipe, [px, 0.2, 0.09], [px, roof - 0.25, 0.09], 0.045, { seg: 7 }); for (let y = 1; y < roof; y += 1.8) flat(C.iron, px, y, 0.05, 0.14, 0.04, 0.1); p.rod(S, C.pipe, [px, 0.24, 0.09], [px, 0.08, 0.26], 0.045, { seg: 7 });
      flat(C.iron, -len / 2 + 0.75, C.base + 0.16, 0.03, 0.34, 0.2, 0.02); for (let k = 0; k < 4; k++) flat('#1b1a18', -len / 2 + 0.63 + k * 0.08, C.base + 0.16, 0.042, 0.035, 0.15, 0.006);
      if (st.eave) eave(len);
    });
  }
  if (st.quoins) for (const a of [-1, 1]) for (const b of [-1, 1]) for (let y = C.base, i = 0; y < roof - 0.2; y += C.quoin.h, i++) { const long = i & 1, q = C.quoin; p.board(S, C.stone, a * (w / 2 + q.t / 2 - q.w * (long ? 0.5 : 0.32)), y + q.h / 2, b * (d / 2 + q.t / 2 - q.w * (long ? 0.32 : 0.5)), q.w * (long ? 1 : 0.64) + q.t, q.h - 0.02, q.w * (long ? 0.64 : 1) + q.t, { b: 0.012, k: 0.9 + p.R() * 0.12 }); }
  if (o.front !== false) { const D = built.door; if (st.eave) p.at(0, d / 2, 0, () => eave(w)); if (D) for (const s of [-1, 1]) p.at(D.x + s * (D.width / 2 + 0.42), d / 2, 0, () => { const y = 2.15; p.board(S, C.iron, 0, y + 0.28, 0.02, 0.09, 0.2, 0.03, { b: 0.006 }); p.rod(S, C.iron, [0, y + 0.32, 0.02], [0, y + 0.36, 0.2], 0.012, { seg: 6 }); p.turned(S, C.iron, 0, y + 0.22, 0.2, [[0.1, 0], [0.06, 0.07], [0.015, 0.11], [0, 0.14]], { seg: 6 }); p.turned(S, '#ffdf9e', 0, y, 0.2, [[0.055, 0], [0.085, 0.22]], { seg: 6 }); for (let i = 0; i < 6; i++) { const q = i * 1.0472; p.rod(S, C.iron, [Math.cos(q) * 0.057, y, 0.2 + Math.sin(q) * 0.057], [Math.cos(q) * 0.088, y + 0.22, 0.2 + Math.sin(q) * 0.088], 0.006, { seg: 4 }); } p.turned(S, C.iron, 0, y - 0.03, 0.2, [[0, 0], [0.05, 0.01], [0.06, 0.03]], { seg: 6 }); }); }
  return { windows };
}
