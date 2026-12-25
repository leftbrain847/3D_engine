// The football helmet (and the officials' cap) as procedural geometry. No imports: src/figures.js passes THREE.
// Local frame: centred on the helmet, +z forward (the face), +y up, +x the wearer's left; metres.
//
//   buildHelmet(THREE, helmet, fit, detail) -> { group, parts: { shell, mask, strap, visor? } }
//   helmetShellUv(...)  the shell's own coordinates for stripes and decals (attribute `hel`: x across, y up, z along)
//   buildCap(THREE, color, fit)
//
// `fit`: { center: [x, y, z], size: [w, h, d] } of the head at rest (figures.js measures it from the skin).

/** The helmet's shape and its mask bars, in metres from the helmet's centre (+y up, +z the face) unless said. */
export const HELMET = {
  pad: [0.031, 0.028, 0.032],      // shell clearance over the head (m), x, y (top), z
  lift: 0.004, back: -0.012,       // shell centre over the head's centre
  thick: 0.012,                    // shell wall (m)
  // below its middle the shell runs down like a wall, not a ball: it reaches `depth` below centre at polar angle pi,
  // drawing in by `taper` of its radius on the way (so it covers the jaw and the nape instead of curling under the ears)
  below: { depth: 0.17, taper: 0.2 },
  // the shell's lower edge by azimuth (radians, 0 = front) as a height: the brow over the eyes, then the front of the
  // jaw flap dropping to the jaw line, round under the ear, and up a little to the nape
  edge: [[0, 0.04], [0.46, 0.04], [0.6, 0.012], [0.74, -0.062], [0.9, -0.108], [1.9, -0.112], [2.5, -0.094], [3.15, -0.086]],
  trimColor: '#0c0c0e',
  earHole: { az: 1.5, y: -0.03, r: 0.011, out: 0.0015 },   // a dark port over each ear
  vents: [[0.062, 0.3, 0.02, 0.005], [0.062, -0.25, 0.02, 0.005]],  // slots in the crown: [across, along (rad from the top, + forward), length, width]
  segments: { near: [64, 22], far: [20, 9] },
  mask: {
    radius: 0.0046, segments: { near: [28, 6], far: [10, 3] },
    // a bar: [height, how far its middle stands ahead of centre, half width at the flaps, how far ahead of centre it meets them]
    brow: [0.036, 0.163, 0.078, 0.128],                     // every mask: the bar seated on the brow of the shell
    '2bar': [[-0.04, 0.182, 0.094, 0.1], [-0.1, 0.168, 0.09, 0.088]],
    '3bar': [[-0.032, 0.182, 0.094, 0.102], [-0.068, 0.181, 0.094, 0.096], [-0.104, 0.166, 0.09, 0.088]],
    cage: [[-0.028, 0.182, 0.094, 0.102], [-0.056, 0.183, 0.094, 0.098], [-0.082, 0.177, 0.093, 0.092], [-0.108, 0.163, 0.09, 0.086]],
    // uprights, as metres across from the middle; each runs from the first bar under the eyes to the bottom bar
    uprights: { '2bar': [0], '3bar': [0], cage: [0, -0.036, 0.036] },
    round: 0.86,                                             // how square the bars turn the corner (1: a half ellipse)
  },
  strap: { cup: [0.038, 0.03, 0.026], under: 0.004, ahead: 0.016, tilt: -0.35, width: 0.013, snaps: [[-0.05, 1.0, 0.012], [-0.088, 0.92, -0.006]] },
  visor: { inset: 0.006, az: 0.92 },
  finish: { matte: { roughness: 0.62, metalness: 0, clearcoat: 0 }, gloss: { roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 },
            metallic: { roughness: 0.22, metalness: 0.65, clearcoat: 1, clearcoatRoughness: 0.1 } },
  visorTint: { clear: ['#dfe8ee', 0.18, 0], smoke: ['#20242a', 0.72, 0.1], mirror: ['#b8c4d0', 0.85, 0.9] },
};

/** The polar angle (0 top) at which the shell of radii R is at height y. */
export function helmetPolAt(R, y) { return y >= 0 ? Math.acos(Math.min(1, y / R[1])) : Math.PI / 2 * (1 + Math.min(1, -y / HELMET.below.depth)); }

/** The lower edge's height at azimuth az. */
export function helmetEdgeAt(az) {
  const a = Math.abs(((az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); const E = HELMET.edge;
  for (let k = 1; k < E.length; k++) if (a <= E[k][0]) { const t = (a - E[k - 1][0]) / (E[k][0] - E[k - 1][0]); const s = t * t * (3 - 2 * t); return E[k - 1][1] + (E[k][1] - E[k - 1][1]) * s; }
  return E[E.length - 1][1];
}
/** Radii of the shell (outer) for a head fit. */
export function helmetRadii(fit) { const [w, h, d] = fit.size, P = HELMET.pad; return [w / 2 + P[0], h * 0.5 + P[1] - HELMET.lift, d / 2 + P[2]]; }

/** A point on the shell's outer surface at azimuth az (0 front, +pi/2 the left side) and polar angle pol (0 top). */
function shellPoint(R, az, pol, k = 1) {
  const B = HELMET.below, flare = 1 + 0.05 * Math.max(0, -Math.cos(az)) * Math.max(0, pol - 1.7);
  if (pol <= Math.PI / 2) { const s = Math.sin(pol); return [R[0] * s * Math.sin(az) * k, R[1] * Math.cos(pol) * k, R[2] * s * Math.cos(az) * k]; }
  const t = (pol - Math.PI / 2) / (Math.PI / 2), rad = (1 - B.taper * t * t) * k * flare;
  return [R[0] * Math.sin(az) * rad, -B.depth * t, R[2] * Math.cos(az) * rad];
}

/** A mask bar's point: u in [-1, 1] from the wearer's right flap round the front to his left. */
function barPoint(THREE, [y, front, half, side], u) {
  const a = u * Math.PI / 2, c = Math.max(0, Math.cos(a)) ** HELMET.mask.round;
  return new THREE.Vector3(half * Math.sin(a), y, side + (front - side) * c);
}

export function buildHelmet(THREE, helmet = {}, fit, detail = 'near') {
  const R = helmetRadii(fit), [nu, nv] = HELMET.segments[detail] || HELMET.segments.near, T = HELMET.thick;
  const kIn = 1 - T / Math.min(...R);
  // outer, inner and the rim between them, as one indexed grid: rows 0..nv outer (top to edge), then inner back up
  const pos = [], hel = [], idx = [];
  const rows = [];
  for (let r = 0; r <= 2 * nv + 1; r++) {
    const row = [];
    for (let c = 0; c <= nu; c++) {
      const az = (c / nu) * 2 * Math.PI - Math.PI, e = helmetPolAt(R, helmetEdgeAt(az));
      let pol, k;
      if (r <= nv) { pol = (r / nv) * e; k = 1; } else { pol = ((2 * nv + 1 - r) / nv) * e; k = kIn; }
      const p = shellPoint(R, az, Math.max(1e-4, pol), k);
      row.push(pos.length / 3); pos.push(...p); hel.push(p[0], p[1], az, r <= nv ? 0 : 1);
    }
    rows.push(row);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < nu; c++) {
    const a = rows[r][c], b = rows[r][c + 1], d = rows[r + 1][c], e = rows[r + 1][c + 1];
    idx.push(a, d, b, b, d, e);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setAttribute('hel', new THREE.Float32BufferAttribute(hel, 4));
  shell.setIndex(idx); shell.computeVertexNormals();
  // the mask: a bar seated on the brow, bars across the face from under the eyes to the chin, a frame down each jaw
  // flap joining their ends, and uprights down the middle
  const M = HELMET.mask, style = M[helmet.mask] && helmet.mask !== 'brow' ? helmet.mask : '3bar', [tu, tr] = M.segments[detail] || M.segments.near;
  const tube = (pts, n, r = M.radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, tr, false);
  const facePoint = (pol, az) => new THREE.Vector3(...shellPoint(R, az, pol, 1));
  const all = [M.brow, ...M[style]], bars = [];
  for (const b of all) { const pts = []; for (let k = 0; k <= 14; k++) pts.push(barPoint(THREE, b, -1 + k / 7)); bars.push(tube(pts, tu)); }
  for (const sd of [-1, 1]) bars.push(tube(all.map((b) => barPoint(THREE, b, sd)), Math.max(6, Math.round(tu / 2))));
  for (const x of M.uprights[style] || []) {
    const pts = M[style].map((b) => barPoint(THREE, b, (2 / Math.PI) * Math.asin(Math.max(-1, Math.min(1, x / b[2])))));
    if (pts.length > 1) bars.push(tube(pts, Math.max(4, Math.round(tu / 3)), M.radius * 0.9));
  }
  // the bumpers where the mask meets the shell (at the brow, each side)
  // chin strap: a cup hugging the chin (fit.chin, measured on the face), held by two flat straps each side running
  // up to snaps on the jaw guards
  const S = HELMET.strap, chin = fit.chin ? new THREE.Vector3(fit.chin[0] - fit.center[0], fit.chin[1] - fit.center[1] - HELMET.lift, fit.chin[2] - fit.center[2] - HELMET.back) : new THREE.Vector3(0, -R[1] * 1.0, R[2] * 0.6);
  const cupC = chin.clone().add(new THREE.Vector3(0, -S.under, S.ahead)), headC = new THREE.Vector3(0, chin.y * 0.4, 0);
  const cup = new THREE.SphereGeometry(1, detail === 'near' ? 16 : 8, detail === 'near' ? 10 : 5, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.18, Math.PI * 0.62);
  cup.scale(S.cup[0], S.cup[1], S.cup[2]); cup.rotateY(-Math.PI / 2); cup.rotateX(S.tilt); cup.translate(cupC.x, cupC.y, cupC.z - S.cup[2] * 0.55);
  const straps = [cup];
  for (const sd of [1, -1]) for (const [y, az, lift] of S.snaps) {
    const snap = facePoint(helmetPolAt(R, y), sd * az).multiplyScalar(0.985);
    const start = cupC.clone().add(new THREE.Vector3(sd * S.cup[0] * 0.85, lift, -S.cup[2] * 0.3));
    const mid = start.clone().lerp(snap, 0.5); mid.add(mid.clone().sub(headC).setY(0).normalize().multiplyScalar(0.012));
    straps.push(ribbon(THREE, new THREE.CatmullRomCurve3([start, mid, snap]), S.width, headC, detail === 'near' ? 12 : 5));
  }
  const strap = merge(THREE, straps);
  // trim: a dark port over each ear and two slots each side of the crown, lying just proud of the shell
  const E = HELMET.earHole, trim = [];
  const onShell = (az, pol, out) => { const p = new THREE.Vector3(...shellPoint(R, az, pol, 1)), q = new THREE.Vector3(...shellPoint(R, az, pol, 1.02)); return p.add(q.sub(p).normalize().multiplyScalar(out)); };
  const patch = (az, pol, ru, rv, n) => {   // an oval of half sizes ru (round) by rv (up) metres on the shell
    const c = onShell(az, pol, E.out), pos = [c.x, c.y, c.z], idx = [], rr = Math.hypot(R[0], R[2]) / Math.SQRT2;
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, p = onShell(az + (Math.cos(a) * ru) / (rr * Math.max(0.3, Math.sin(Math.min(pol, Math.PI / 2)))), pol - (Math.sin(a) * rv) / R[1], E.out); pos.push(p.x, p.y, p.z); idx.push(0, 1 + k, 1 + ((k + 1) % n)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const dots = detail === 'near' ? 14 : 6;
  for (const sd of [1, -1]) {
    trim.push(patch(sd * E.az, helmetPolAt(R, E.y), E.r, E.r, dots));
    if (detail === 'near') for (const [x, along, len, wid] of HELMET.vents) { const pol = Math.hypot(x / R[0], along), az = Math.atan2(sd * x / R[0], along); trim.push(patch(az, pol, wid, len, 8)); }
  }
  // the trim rides the mask's draw (one draw fewer per player): each carries its own colour
  const mask = tinted(THREE, [[merge(THREE, bars), helmet.facemask || '#ffffff'], [merge(THREE, trim), HELMET.trimColor]]);
  const parts = { shell, mask, strap };
  if (helmet.visor) {
    // a curved sheet behind the mask from the brow bar down to the first bar under the eyes
    const V = HELMET.visor, vp = [], vi = [], nu2 = 16, nv2 = 4, top = M.brow, low = M[style][0];
    const inset = (b) => [b[0], b[1] - V.inset - M.radius, b[2], b[3]];
    for (let r = 0; r <= nv2; r++) for (let c = 0; c <= nu2; c++) {
      const u = (-1 + (2 * c) / nu2) * V.az, a = barPoint(THREE, inset(top), u), b = barPoint(THREE, inset(low), u), p = a.lerp(b, r / nv2); vp.push(p.x, p.y, p.z);
    }
    for (let r = 0; r < nv2; r++) for (let c = 0; c < nu2; c++) { const a = r * (nu2 + 1) + c; vi.push(a, a + nu2 + 1, a + 1, a + 1, a + nu2 + 1, a + nu2 + 2); }
    const visor = new THREE.BufferGeometry(); visor.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); visor.setIndex(vi); visor.computeVertexNormals();
    parts.visor = visor;
  }
  return parts;
}

/** The officials' cap: a crown and a bill. */
export function buildCap(THREE, fit) {
  const [w, h, d] = fit.size;
  const crown = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); crown.scale(w / 2 + 0.012, h * 0.42, d / 2 + 0.014); crown.translate(0, h * 0.14, -0.01);
  const bill = new THREE.CylinderGeometry(1, 1, 0.006, 20, 1, false, -0.9, 1.8); bill.scale(w * 0.42, 1, d * 0.42); bill.rotateX(0.12); bill.translate(0, h * 0.16, d * 0.42);
  return { crown: crown.toNonIndexed(), bill: bill.toNonIndexed() };
}

/** A flat strap along a curve, lying on the surface round `centre` (its width across the curve, tangent to that surface). */
function ribbon(THREE, curve, width, centre, n) {
  const pos = [], idx = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = curve.getPoint(t), tan = curve.getTangent(t), out = p.clone().sub(centre).normalize(), b = new THREE.Vector3().crossVectors(tan, out).normalize().multiplyScalar(width / 2);
    pos.push(p.x + b.x, p.y + b.y, p.z + b.z, p.x - b.x, p.y - b.y, p.z - b.z);
    if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Merged geometries as one, each with its own colour in a `color` attribute (for a material with vertexColors). */
function tinted(THREE, list) {
  let n = 0; for (const [g] of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const [g, c] of list) {
    const k = new THREE.Color(c), m = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < m; i++) { col[(o + i) * 3] = k.r; col[(o + i) * 3 + 1] = k.g; col[(o + i) * 3 + 2] = k.b; }
    o += m;
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

function merge(THREE, geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/**
 * The shell's paint: stripes along the crown (by x, metres from the centre line) and decals on the sides and back
 * from the team atlas. -> { stripes: [[from, to, colour]], decals: [{ side: +1 | -1 | 0 (back), cell, at: [z, y], size }] }.
 */
export function helmetPaint(helmet, fit, cells) {
  const st = helmet.stripe || {}, cs = st.colors?.length ? st.colors : ['#ffffff'];
  const w = st.style === 'tiger' ? 0.016 : 0.013, stripes = [];
  const add = (a, b, c) => stripes.push([a * w, b * w, cs[Math.min(c, cs.length - 1)]]);
  switch (st.style) {
    case 'single': add(-0.9, 0.9, 0); break;
    case 'double': add(-1.9, -0.6, 0); add(0.6, 1.9, 0); if (cs.length > 1) add(-0.6, 0.6, 1); break;
    case 'triple': add(-2.6, -1.6, 0); add(-0.5, 0.5, cs.length > 1 ? 1 : 0); add(1.6, 2.6, 0); break;
    case 'tiger': add(-1.6, -0.8, 0); add(0.8, 1.6, 0); break;
    default: break;
  }
  const R = helmetRadii(fit), decals = [], dc = helmet.decal || {};
  if (dc.kind && dc.kind !== 'none' && cells[`decal:${dc.kind}:${dc.text || ''}`]) {
    const cell = cells[`decal:${dc.kind}:${dc.text || ''}`], size = [R[2] * 0.95, R[1] * 0.78];
    decals.push({ side: 1, cell, at: [-R[2] * 0.08, R[1] * 0.12], size }, { side: -1, cell, at: [-R[2] * 0.08, R[1] * 0.12], size });
    if (dc.placement === 'sides_back') decals.push({ side: 0, cell, at: [0, R[1] * 0.02], size: [R[0] * 0.55, R[1] * 0.4] });
  }
  return { stripes, decals, radii: R };
}

/** Atlas items for helmet decals: letters, a star, a bolt, a stripe flash, drawn with the decal colour. */
export function helmetDecalItems(helmet) {
  const dc = helmet.decal || {}; if (!dc.kind || dc.kind === 'none') return [];
  const col = dc.color || '#ffffff', text = (dc.text || '').toUpperCase();
  return [{ key: `decal:${dc.kind}:${dc.text || ''}`, w: 256, h: 192, draw(ctx, x, y, w, h, T) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    if (dc.kind === 'letters' || dc.kind === 'number') {
      ctx.font = `900 ${Math.round(h * 0.78)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const m = ctx.measureText(text).width, k = Math.min(1, (w * 0.9) / Math.max(1, m)); ctx.scale(k, 1); ctx.strokeText(text, 0, h * 0.04); ctx.fillText(text, 0, h * 0.04);
    } else if (dc.kind === 'star') {
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.2 : 0.46) * h, a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); ctx.fill();
    } else if (dc.kind === 'bolt') {
      const s = h / 2; const pts = [[-0.25, -0.95], [0.45, -0.95], [0.05, -0.15], [0.55, -0.15], [-0.35, 0.95], [-0.05, 0.1], [-0.5, 0.1]];
      ctx.beginPath(); pts.forEach(([a, b]) => ctx.lineTo(a * s * 1.2, b * s)); ctx.closePath(); ctx.stroke(); ctx.fill();
    } else if (dc.kind === 'stripe') {
      ctx.beginPath(); ctx.moveTo(-w * 0.45, h * 0.15); ctx.lineTo(w * 0.3, -h * 0.35); ctx.lineTo(w * 0.45, -h * 0.35); ctx.lineTo(-w * 0.3, h * 0.35); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
    ctx.restore();
  } }];
}
