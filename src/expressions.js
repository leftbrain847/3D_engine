// Facial expressions as morph targets: the head has no face bones, so each expression is a displacement field over the
// head's rest shape (src/face_render.js's rest space: `frest`, metres, +z forward, x mirrored), turned into a three.js
// morph target on the shaped body (relative: deltas). The skin's detail rides `frest`, so pores and hair stay put on the
// skin as it moves. The jaw opens by turning everything under the lip line about the jaw's hinge; the mouth's lining
// is darkened in the face shader (face_render.js), so an open mouth reads as a mouth.
//
//   const m = expressionMorphs(geo);               // { position: [attr x4], normal: [attr x4] } in EXPRESSIONS.names order
//   mesh.morphTargetInfluences = [smile, angry, surprise, open];
import * as THREE from 'three';

export const EXPRESSIONS = {
  names: ['smile', 'angry', 'surprise', 'open'],
  /**
   * Each expression: blobs { c: centre [x (mirrored), y, z], r: radius [x, y, z] (an ellipsoid), d: move [x (outward), y, z] (m) }.
   * A blob's weight falls smoothly from its centre to its edge.
   */
  shapes: {
    smile: [
      { c: [0.024, 1.6715, 0.150], r: [0.018, 0.016, 0.022], d: [0.0040, 0.0055, -0.0040] },  // the mouth's corners: up, out, back
      { c: [0.006, 1.6728, 0.163], r: [0.024, 0.0055, 0.014], d: [0, 0.0028, -0.0006] },   // the upper lip lifts off the teeth
      { c: [0.006, 1.6686, 0.163], r: [0.022, 0.005, 0.014], d: [0, -0.0010, -0.0004] },   // the lower lip drops a little
      { c: [0.036, 1.700, 0.135], r: [0.024, 0.022, 0.027], d: [0.0010, 0.0040, 0.0024] },    // the cheeks rise and fill
      { c: [0.031, 1.737, 0.146], r: [0.013, 0.007, 0.012], d: [0, 0.0018, 0.0005] },       // the lower lids push up (the eyes smile)
      { c: [0.050, 1.747, 0.120], r: [0.010, 0.010, 0.015], d: [0, 0.0006, 0] },            // crow's feet bunch
    ],
    angry: [
      { c: [0.012, 1.764, 0.150], r: [0.016, 0.012, 0.022], d: [-0.0030, -0.0050, 0.0016] }, // the inner brows: down and together
      { c: [0.045, 1.766, 0.130], r: [0.012, 0.010, 0.02], d: [0, 0.0008, 0] },             // the outer brows hold up
      { c: [0.031, 1.751, 0.147], r: [0.011, 0.005, 0.012], d: [0, -0.0010, 0.0003] },      // the upper lids narrow
      { c: [0.031, 1.738, 0.146], r: [0.011, 0.005, 0.012], d: [0, 0.0007, 0] },            // the lower lids tense
      { c: [0.014, 1.692, 0.150], r: [0.008, 0.008, 0.015], d: [0.0012, 0.0006, 0] },       // the nostrils flare
      { c: [0.024, 1.6715, 0.150], r: [0.015, 0.013, 0.02], d: [0, -0.0030, 0] },           // the mouth's corners turn down
      { c: [0.0, 1.6745, 0.166], r: [0.024, 0.005, 0.02], d: [0, -0.0006, -0.0006] },       // the lips press
      { c: [0.0, 1.6665, 0.165], r: [0.024, 0.005, 0.02], d: [0, 0.0007, -0.0004] },
      { c: [0.0, 1.640, 0.150], r: [0.02, 0.012, 0.03], d: [0, 0.0012, 0.0008] },           // the chin bunches
    ],
    surprise: [
      { c: [0.030, 1.768, 0.140], r: [0.036, 0.024, 0.04], d: [0, 0.0070, 0.0006] },        // the brows lift (the forehead folds over them)
      { c: [0.031, 1.752, 0.147], r: [0.013, 0.007, 0.012], d: [0, 0.0024, 0.0007] },       // the upper lids open wide
      { c: [0.031, 1.737, 0.146], r: [0.011, 0.005, 0.012], d: [0, -0.0005, 0] },           // the lower lids drop a little
    ],
  },
  /** The jaw: hinge [y, z] (m), how far it turns at full `open` (degrees), the lip line (y at the middle, rise to the corners); the slit's triangles: front of z, within x (m); a dark bag behind the mouth's lining (centre, radii, colour). */
  jaw: { hinge: [1.700, 0.045], degrees: 15, lip: [1.6707, 0.9], corner: 0.026, under: [1.585, 1.615], back: [0.045, 0.075], slit: [0.152, 0.025], bag: { centre: [0, 1.662, 0.118], radius: [0.026, 0.02, 0.03], colour: '#120606' } },
  /**
   * Teeth: an arch per jaw (half width, depth back to the last tooth, front z (rest, m)), teeth per side, the upper
   * set's gum line and edge (y), the lower set's edge and root (y) and how far it sits behind, enamel and gum colours;
   * `shade`: the light reaching them behind closed lips [0] (a closed mouth's gap never flashes white teeth), full once
   * open or smile reaches [1].
   */
  /** Closed lips: the slit's gap left (m), rest strips (m), how far from the lip line the move fades (m: full within `rim`, none past `reach`), how far behind the slit's front it reaches (m), passes (each closes what the fade left). */
  seal: { gap: 0.0003, bin: 0.001, rim: 0.0008, reach: 0.0045, back: 0.006, passes: 3 },
  teeth: { half: 0.0235, depth: 0.026, front: 0.1535, widths: [0.0086, 0.0066, 0.0076, 0.007, 0.0068, 0.0095, 0.0095], lowerK: 0.72, upper: [1.6805, 1.6668], lower: [1.6695, 1.6600], behind: 0.0016, enamel: '#f2ebdd', gum: '#b5605a', shade: [0.1, 0.25] },
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A field's move (m) at rest point p (x, y, z): the sum of its blobs. */
function fieldAt(blobs, x, y, z, out) {
  const s = Math.sign(x) || 1, X = Math.abs(x); out[0] = out[1] = out[2] = 0;
  for (const b of blobs) {
    const u = (X - b.c[0]) / b.r[0], v = (y - b.c[1]) / b.r[1], w = (z - b.c[2]) / b.r[2], d = Math.sqrt(u * u + v * v + w * w);
    if (d >= 1) continue; const k = 1 - sm(0, 1, d);
    out[0] += b.d[0] * k * s; out[1] += b.d[1] * k; out[2] += b.d[2] * k;
  }
  return out;
}

/** How much of the jaw a rest point moves with (0..1): under the lip line, in front of the ears, above the throat. */
export function jawWeight(x, y, z, J = EXPRESSIONS.jaw) {
  const X = Math.abs(x), lip = J.lip[0] + J.lip[1] * X * X;           // the lip line, curving up a little to the corners
  let w = 1 - sm(lip - 0.0006, lip + 0.0006, y);
  w *= 1 - 0.55 * sm(J.corner - 0.004, J.corner + 0.02, X);          // past the corners, the cheeks stretch (half way)
  w *= 1 - sm(0.045, 0.07, X);                                       // not the jaw's angle and the ears
  w *= sm(J.back[0], J.back[1], z) * sm(J.under[0], J.under[1], y);  // in front, and fading down into the throat
  return w;
}

/** Morph targets for a shaped body geometry with `frest` (rest positions): { position, normal } arrays of BufferAttributes. */
export function expressionMorphs(geo, E = EXPRESSIONS) {
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, n = P.count, out = { position: [], normal: [] };
  const t = [0, 0, 0], J = E.jaw, a = THREE.MathUtils.degToRad(J.degrees), ca = Math.cos(a), sa = Math.sin(a);
  for (const name of E.names) {
    const d = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = R.getX(i), y = R.getY(i), z = R.getZ(i);
      if (y < 1.55) continue;
      if (name === 'open') {
        const w = jawWeight(x, y, z, J); if (w <= 0) continue;
        // turn (y, z) about the hinge, opening downward (the chin drops and comes back a little)
        const dy = y - J.hinge[0], dz = z - J.hinge[1], ny = dy * ca - dz * sa, nz = dy * sa + dz * ca;
        d[i * 3 + 1] = (ny - dy) * w; d[i * 3 + 2] = (nz - dz) * w;
      } else {
        fieldAt(E.shapes[name], x, y, z, t); d[i * 3] = t[0]; d[i * 3 + 1] = t[1]; d[i * 3 + 2] = t[2];
      }
    }
    out.position.push(new THREE.Float32BufferAttribute(d, 3));
    // normals: the moved shape's, less the rest shape's
    const g = new THREE.BufferGeometry(), pos = new Float32Array(P.array.length);
    for (let i = 0; i < n * 3; i++) pos[i] = P.array[i] + d[i];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (geo.index) g.setIndex(geo.index); g.computeVertexNormals();
    const N0 = geo.attributes.normal, N1 = g.attributes.normal, dn = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) if (d[i] || d[i + 1] || d[i + 2]) { dn[i] = N1.array[i] - N0.array[i]; dn[i + 1] = N1.array[i + 1] - N0.array[i + 1]; dn[i + 2] = N1.array[i + 2] - N0.array[i + 2]; }
    out.normal.push(new THREE.Float32BufferAttribute(dn, 3)); g.dispose();
  }
  return out;
}

/** Add the expression morphs to a geometry (relative), and to meshes riding it whose vertices follow `follow[i]` (a vertex). */
export function addExpressions(geo) {
  const m = expressionMorphs(geo); if (geo.index) geo.setAttribute('fseam', seamAttribute(geo));
  geo.morphAttributes.position = m.position; geo.morphAttributes.normal = m.normal; geo.morphTargetsRelative = true;
  return m;
}

/** Morphs for a rigid mesh whose vertices each follow one body vertex (lashes): the same deltas, no normal change. */
export function followMorphs(geo, follow, m) {
  geo.morphAttributes.position = m.position.map((a) => {
    const d = new Float32Array(follow.length * 3);
    for (let i = 0; i < follow.length; i++) { const j = follow[i]; d[i * 3] = a.getX(j); d[i * 3 + 1] = a.getY(j); d[i * 3 + 2] = a.getZ(j); }
    return new THREE.Float32BufferAttribute(d, 3);
  });
  geo.morphTargetsRelative = true;
}

/** Expression weights for a named look (the lab's demos). talk: a phase (s) for the mouth's movement. */
export function expressionWeights(look, t = 0) {
  const W = { smile: 0, angry: 0, surprise: 0, open: 0 };
  if (look === 'smile') W.smile = 1;
  else if (look === 'grin') { W.smile = 1; W.open = 0.25; }
  else if (look === 'angry') { W.angry = 1; }
  else if (look === 'surprised') { W.surprise = 1; W.open = 0.55; }
  else if (look === 'talking') { // syllables: the jaw opens and closes 4-5 times a second, unevenly
    const s = Math.max(0, Math.sin(t * 9.1) * 0.6 + Math.sin(t * 14.3 + 1.1) * 0.35 + 0.15);
    W.open = Math.min(0.55, s * 0.6); W.smile = 0.15 + 0.1 * Math.sin(t * 1.7);
  }
  return EXPRESSIONS.names.map((n) => W[n]);
}

/**
 * The closed mouth's slit: triangles that bridge the lip line near the lips' front (one corner moves with the jaw, another
 * doesn't). Hidden while the lips touch, they stretch as the jaw opens; the face shader draws them as the mouth's dark
 * (attribute `fseam`: 1 on their vertices), which also gives the closed lips their darker line.
 */
export function seamAttribute(geo, J = EXPRESSIONS.jaw) {
  const R = geo.attributes.frest || geo.attributes.position, I = geo.index.array, seam = new Float32Array(R.count);
  const w = (i) => jawWeight(R.getX(i), R.getY(i), R.getZ(i), J);
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2];
    const z = (R.getZ(a) + R.getZ(b) + R.getZ(c)) / 3, y = (R.getY(a) + R.getY(b) + R.getY(c)) / 3, x = Math.abs(R.getX(a) + R.getX(b) + R.getX(c)) / 3;
    if (z < J.slit[0] || x > J.slit[1] || Math.abs(y - J.lip[0]) > 0.006) continue;
    const wa = w(a), wb = w(b), wc = w(c);
    if (Math.max(wa, wb, wc) - Math.min(wa, wb, wc) > 0.5) seam[a] = seam[b] = seam[c] = 1;
  }
  return new THREE.BufferAttribute(seam, 1);
}

/**
 * Closed lips meet: a head mesh's lips often rest a little apart (a dark slit the mouth's width). Per strip across the
 * mouth (`bin` m of rest x), the gap between the slit's upper and lower rims (the seam's vertices, shaped positions) is
 * closed to `gap` (m): each lip moves half the way, fully at its rim and fading over `reach` (m of rest height) away
 * from the lip line. Baked into the shape before the expression morphs (relative), so open, smile and talk still part
 * them. -> the largest move (m).
 */
export function sealLips(geo, J = EXPRESSIONS.jaw, L = EXPRESSIONS.seal) {
  let most = 0; for (let k = 0; k < L.passes; k++) most = Math.max(most, sealPass(geo, J, L)); return most;
}
function sealPass(geo, J, L) {
  if (!geo.index) return 0;
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, N = geo.attributes.normal, n = R.count;
  const seam = seamAttribute(geo, J).array, nb = Math.ceil(J.slit[1] / L.bin) + 1;
  const up = new Float32Array(nb).fill(Infinity), lo = new Float32Array(nb).fill(-Infinity);
  for (let i = 0; i < n; i++) {
    if (!seam[i]) continue; const b = Math.min(nb - 1, Math.floor(Math.abs(R.getX(i)) / L.bin)), y = P.getY(i);
    if (jawWeight(R.getX(i), R.getY(i), R.getZ(i), J) > 0.5) lo[b] = Math.max(lo[b], y); else up[b] = Math.min(up[b], y);
  }
  const half = Array.from({ length: nb }, (_, b) => (Number.isFinite(up[b]) && Number.isFinite(lo[b]) ? Math.max(0, up[b] - lo[b] - L.gap) / 2 : NaN));
  for (let b = 0; b < nb; b++) if (Number.isNaN(half[b])) { // a strip with no rim of its own: between its neighbours'
    let a = b - 1, c = b + 1; while (a >= 0 && Number.isNaN(half[a])) a--; while (c < nb && Number.isNaN(half[c])) c++;
    const ha = a >= 0 ? half[a] : NaN, hc = c < nb ? half[c] : NaN;
    half[b] = Number.isNaN(ha) ? (Number.isNaN(hc) ? 0 : hc) : Number.isNaN(hc) ? ha : ha + (hc - ha) * (b - a) / (c - a);
  }
  const halfAt = (X) => { const f = X / L.bin - 0.5, b = Math.max(0, Math.min(nb - 1, Math.floor(f))), t = Math.max(0, Math.min(1, f - b)); return half[b] * (1 - t) + half[Math.min(nb - 1, b + 1)] * t; };
  const before = new THREE.BufferGeometry(); before.setAttribute('position', P.clone()); before.setIndex(geo.index); before.computeVertexNormals();
  let most = 0;
  for (let i = 0; i < n; i++) {
    const x = R.getX(i), y = R.getY(i), z = R.getZ(i), X = Math.abs(x); if (z < J.slit[0] - L.back || X > J.slit[1] + L.bin) continue;
    const line = J.lip[0] + J.lip[1] * X * X, d = Math.abs(y - line); if (d > L.reach) continue;
    const h = halfAt(X) * (1 - sm(L.rim, L.reach, d)) * (1 - sm(J.slit[1] - L.bin, J.slit[1] + L.bin, X)); if (!h) continue;
    const dir = jawWeight(x, y, z, J) > 0.5 ? 1 : -1; P.setY(i, P.getY(i) + dir * h); most = Math.max(most, h);
  }
  if (!most) { before.dispose(); return 0; }
  P.needsUpdate = true;
  if (N) { // normals: the moved shape's, less the old shape's
    const after = new THREE.BufferGeometry(); after.setAttribute('position', P); after.setIndex(geo.index); after.computeVertexNormals();
    const A = after.attributes.normal.array, B = before.attributes.normal.array, a = N.array;
    for (let i = 0; i < a.length; i += 3) { const dx = A[i] - B[i], dy = A[i + 1] - B[i + 1], dz = A[i + 2] - B[i + 2]; if (dx || dy || dz) { a[i] += dx; a[i + 1] += dy; a[i + 2] += dz; const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; } }
    N.needsUpdate = true; after.deleteAttribute('position'); after.dispose();
  }
  before.dispose(); return most;
}

/** A dark bag inside the mouth (hidden behind the lips' lining until the jaw opens): the head's inside never shows. */
export function mouthBag(geo, J = EXPRESSIONS.jaw) {
  // placed on the shaped head: moved as the lips' middle moved from the rest shape
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position; let best = -1, bd = Infinity;
  for (let i = 0; i < R.count; i++) { const d = Math.hypot(R.getX(i), R.getY(i) - J.lip[0], R.getZ(i) - 0.165); if (d < bd) { bd = d; best = i; } }
  const off = best < 0 ? [0, 0, 0] : [P.getX(best) - R.getX(best), P.getY(best) - R.getY(best), P.getZ(best) - R.getZ(best)];
  const B = J.bag, g = new THREE.SphereGeometry(1, 16, 12); g.scale(...B.radius); g.translate(B.centre[0] + off[0], B.centre[1] + off[1], B.centre[2] + off[2]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(B.colour) })); m.name = 'mouth';
  return m;
}

/** The teeth's light by the mouth's opening and smile (EXPRESSIONS.teeth.shade): in shadow behind closed lips. */
export function shadeTeeth(mesh, open, smile, T = EXPRESSIONS.teeth) {
  const k = Math.min(1, Math.max(open || 0, smile || 0) / T.shade[1]); mesh.material.color.setScalar(T.shade[0] + (1 - T.shade[0]) * k);
}

/** Teeth: two arches inside the mouth (rest space, moved with the shaped lips like the bag); the lower set opens with the jaw. */
export function teethMesh(geo, J = EXPRESSIONS.jaw, T = EXPRESSIONS.teeth) {
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position; let best = -1, bd = Infinity;
  for (let i = 0; i < R.count; i++) { const d = Math.hypot(R.getX(i), R.getY(i) - J.lip[0], R.getZ(i) - 0.165); if (d < bd) { bd = d; best = i; } }
  const off = best < 0 ? [0, 0, 0] : [P.getX(best) - R.getX(best), P.getY(best) - R.getY(best), P.getZ(best) - R.getZ(best)];
  const pos = [], col = [], idx = [], lowerV = [], en = new THREE.Color(T.enamel), gum = new THREE.Color(T.gum);
  const arch = (t, back) => [T.half * Math.sin(t * Math.PI / 2), T.front - back - T.depth * (1 - Math.cos(t * Math.PI / 2))];
  // the arch's arc length, sampled, so the teeth sit by their real widths from the middle out
  const AS = 200, arcT = [0], arcL = [0];
  for (let k = 1; k <= AS; k++) { const t = k / AS, [x0, z0] = arch((k - 1) / AS, 0), [x1, z1] = arch(t, 0); arcT.push(t); arcL.push(arcL[k - 1] + Math.hypot(x1 - x0, z1 - z0)); }
  const tAt = (L) => { let k = 1; while (k < AS && arcL[k] < L) k++; const f = (L - arcL[k - 1]) / Math.max(1e-9, arcL[k] - arcL[k - 1]); return Math.min(1, arcT[k - 1] + f / AS); };
  for (const lower of [false, true]) {
    const back = lower ? T.behind : 0, [yTop, yBot] = lower ? T.lower : T.upper, S = 6;
    for (const sd of [-1, 1]) {
      let L0 = 0;
      for (const [ti, w0] of T.widths.entries()) {
        const w = w0 * (lower ? T.lowerK : 1) * (lower && ti > 2 ? 1.25 : 1), L1 = L0 + w, t0 = tAt(L0), t1 = tAt(L1); L0 = L1;
        if (t0 >= 1) break;
        const shade = 1 - 0.6 * Math.min(1, ti / 6), len = (1 - 0.06 * ti) * (yTop - yBot) * (ti === 1 ? 0.9 : 1);
        const edgeY = lower ? yTop : yTop - len, rootY = lower ? yTop - len : yTop, base = pos.length / 3;
        for (let i = 0; i <= S; i++) for (let j = 0; j <= 2; j++) {
          const u = i / S, t = t0 + (t1 - t0) * u, [ax, z0] = arch(t, back), v = j / 2;
          const y = rootY + (edgeY - rootY) * v; // v: 0 at the root, 1 at the biting edge
          const z = z0 + 0.0007 * Math.sin(u * Math.PI) * (1 - 0.4 * v);
          pos.push(sd * ax + off[0], y + off[1], z + off[2]);
          const gap = Math.pow(Math.sin(u * Math.PI), 0.3), c = en.clone().multiplyScalar(shade * (0.72 + 0.28 * gap));
          if (v > 0.99) c.lerp(new THREE.Color('#b9bcc0').multiplyScalar(shade), 0.25); // the biting edge: thin, a little translucent
          if (v < 0.01) c.lerp(gum.clone().multiplyScalar(shade), 0.5);
          col.push(c.r, c.g, c.b); lowerV.push(lower ? 1 : 0);
        }
        for (let i = 0; i < S; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j, b = a + 3; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // morphs in EXPRESSIONS.names order: only `open` moves the lower set (about the jaw's hinge, from its rest place)
  const a = THREE.MathUtils.degToRad(J.degrees), ca = Math.cos(a), sa = Math.sin(a);
  g.morphAttributes.position = EXPRESSIONS.names.map((name) => {
    const d = new Float32Array(pos.length);
    if (name === 'open') for (let i = 0; i < lowerV.length; i++) if (lowerV[i]) {
      const dy = pos[i * 3 + 1] - off[1] - J.hinge[0], dz = pos[i * 3 + 2] - off[2] - J.hinge[1];
      d[i * 3 + 1] = dy * ca - dz * sa - dy; d[i * 3 + 2] = dy * sa + dz * ca - dz;
    }
    return new THREE.Float32BufferAttribute(d, 3);
  });
  g.morphTargetsRelative = true;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: THREE.DoubleSide })); m.name = 'teeth'; m.updateMorphTargets();
  shadeTeeth(m, 0, 0, T);
  return m;
}
