// Facial expressions as morph targets: the head has no face bones, so each FACS action unit (AU) is a displacement
// field over the head's rest shape (src/face_render.js's rest space: `frest`, metres, +z forward, x mirrored), turned
// into a three.js morph target on the shaped body (relative: deltas). The skin's fields come from the mimetic muscles
// (src/face_muscles.js: each AU pulls the skin toward its muscles' origins, held by the retaining ligaments, bunching
// into folds); the jaw (AU26) opens by turning everything under the lip line about the jaw's hinge. Named looks (smile,
// angry, surprised, talking...) are AU mixes. The skin's detail rides `frest`, so pores and hair stay put on the skin as
// it moves; the mouth's lining is darkened in the face shader (face_render.js), so an open mouth reads as a mouth.
//
//   const m = expressionMorphs(geo);               // { position: [attr], normal: [attr] } in EXPRESSIONS.names (AU) order
//   mesh.morphTargetInfluences = expressionWeights('smile');
import * as THREE from 'three';
import { FACE_MUSCLES, muscleFrame, auDisplacement, auWeights, talkWeights } from './face_muscles.js';

export const EXPRESSIONS = {
  /** The morphs, in order: FACS action units (face_muscles.js FACE_MUSCLES.aus). */
  names: FACE_MUSCLES.aus,
  /** The jaw: its AU; hinge [y, z] (m), how far it turns at full AU26 (degrees), the lip line (y at the middle, rise to the corners); the slit's triangles: front of z, within x (m); a dark bag behind the mouth's lining (centre, radii, colour). */
  jaw: { au: 'AU26', hinge: [1.700, 0.045], degrees: 15, lip: [1.6707, 0.9], corner: 0.026, under: [1.585, 1.615], back: [0.045, 0.075], slit: [0.152, 0.025], bag: { centre: [0, 1.662, 0.118], radius: [0.026, 0.02, 0.03], colour: '#120606' } },
  /** AUs whose pull bares the teeth (the teeth light up with them as with the jaw), and the AU the face shader's smile folds follow. */
  bare: ['AU10', 'AU12', 'AU16', 'AU20'], smile: 'AU12',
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

/** How much of the jaw a rest point moves with (0..1): under the lip line, in front of the ears, above the throat. */
export function jawWeight(x, y, z, J = EXPRESSIONS.jaw) {
  const X = Math.abs(x), lip = J.lip[0] + J.lip[1] * X * X;           // the lip line, curving up a little to the corners
  let w = 1 - sm(lip - 0.0006, lip + 0.0006, y);
  w *= 1 - 0.55 * sm(J.corner - 0.004, J.corner + 0.02, X);          // past the corners, the cheeks stretch (half way)
  w *= 1 - sm(0.045, 0.07, X);                                       // not the jaw's angle and the ears
  w *= sm(J.back[0], J.back[1], z) * sm(J.under[0], J.under[1], y);  // in front, and fading down into the throat
  return w;
}

/** The jaw's move (its AU at full) on every vertex: (y, z) turned about the hinge, opening downward, × jawWeight. */
function jawDisplacement(geo, J) {
  const R = geo.attributes.frest || geo.attributes.position, n = R.count, d = new Float32Array(n * 3);
  const a = THREE.MathUtils.degToRad(J.degrees), ca = Math.cos(a), sa = Math.sin(a);
  for (let i = 0; i < n; i++) {
    const x = R.getX(i), y = R.getY(i), z = R.getZ(i); if (y < 1.55) continue;
    const w = jawWeight(x, y, z, J); if (w <= 0) continue;
    const dy = y - J.hinge[0], dz = z - J.hinge[1], ny = dy * ca - dz * sa, nz = dy * sa + dz * ca; // the chin drops and comes back a little
    d[i * 3 + 1] = (ny - dy) * w; d[i * 3 + 2] = (nz - dz) * w;
  }
  return d;
}

/**
 * Morph targets for a shaped body geometry with `frest` (rest positions): { position, normal } arrays of
 * BufferAttributes in E.names order. Normals: the moved shape's area-weighted vertex normals less the rest shape's,
 * recomputed only over the triangles each morph moves.
 */
export function expressionMorphs(geo, E = EXPRESSIONS, M = FACE_MUSCLES) {
  const P = geo.attributes.position, n = P.count, out = { position: [], normal: [] }, F = muscleFrame(geo, M);
  const I = geo.index ? geo.index.array : null, p = P.array, nf = I ? I.length : n;
  const addCross = (a, b, c, d, o, k) => { // the face's (unnormalised) normal, × k, onto its three vertices
    const ax = p[a * 3] + (d ? d[a * 3] : 0), ay = p[a * 3 + 1] + (d ? d[a * 3 + 1] : 0), az = p[a * 3 + 2] + (d ? d[a * 3 + 2] : 0);
    const e1x = p[b * 3] + (d ? d[b * 3] : 0) - ax, e1y = p[b * 3 + 1] + (d ? d[b * 3 + 1] : 0) - ay, e1z = p[b * 3 + 2] + (d ? d[b * 3 + 2] : 0) - az;
    const e2x = p[c * 3] + (d ? d[c * 3] : 0) - ax, e2y = p[c * 3 + 1] + (d ? d[c * 3 + 1] : 0) - ay, e2z = p[c * 3 + 2] + (d ? d[c * 3 + 2] : 0) - az;
    const nx = k * (e1y * e2z - e1z * e2y), ny = k * (e1z * e2x - e1x * e2z), nz = k * (e1x * e2y - e1y * e2x);
    o[a * 3] += nx; o[a * 3 + 1] += ny; o[a * 3 + 2] += nz; o[b * 3] += nx; o[b * 3 + 1] += ny; o[b * 3 + 2] += nz; o[c * 3] += nx; o[c * 3 + 1] += ny; o[c * 3 + 2] += nz;
  };
  const S0 = new Float32Array(n * 3), R = geo.attributes.frest || P, head = [];
  for (let f = 0; f < nf; f += 3) {
    const a = I ? I[f] : f, b = I ? I[f + 1] : f + 1, c = I ? I[f + 2] : f + 2; addCross(a, b, c, null, S0, 1);
    if (R.getY(a) > 1.54 || R.getY(b) > 1.54 || R.getY(c) > 1.54) head.push(a, b, c); // only the head's triangles can move
  }
  for (const name of E.names) {
    const d = name === E.jaw.au ? jawDisplacement(geo, E.jaw) : auDisplacement(F, name, M);
    out.position.push(new THREE.Float32BufferAttribute(d, 3));
    const S1 = new Float32Array(n * 3), touched = new Uint8Array(n), moved = (v) => d[v * 3] !== 0 || d[v * 3 + 1] !== 0 || d[v * 3 + 2] !== 0;
    for (let f = 0; f < head.length; f += 3) {
      const a = head[f], b = head[f + 1], c = head[f + 2];
      if (!(moved(a) || moved(b) || moved(c))) continue;
      addCross(a, b, c, d, S1, 1); addCross(a, b, c, null, S1, -1); touched[a] = touched[b] = touched[c] = 1;
    }
    const dn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      if (!touched[i]) continue; const k = i * 3, ax = S0[k], ay = S0[k + 1], az = S0[k + 2], l0 = Math.hypot(ax, ay, az) || 1;
      const bx = ax + S1[k], by = ay + S1[k + 1], bz = az + S1[k + 2], l1 = Math.hypot(bx, by, bz) || 1;
      dn[k] = bx / l1 - ax / l0; dn[k + 1] = by / l1 - ay / l0; dn[k + 2] = bz / l1 - az / l0;
    }
    out.normal.push(new THREE.Float32BufferAttribute(dn, 3));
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

/**
 * Morph weights (EXPRESSIONS.names order) for a named look (face_muscles.js FACE_MUSCLES.mixes: smile, grin, angry,
 * surprised, sad, disgust, open), 'talking' (t: seconds; the jaw and lips move), or an object of looks and AUs
 * ({ smile: 0.5, AU4: 1 }).
 */
export function expressionWeights(look, t = 0) {
  const W = look === 'talking' ? talkWeights(t) : look && typeof look === 'object' ? auWeights(look) : auWeights({ [look]: 1 });
  return EXPRESSIONS.names.map((n) => W[n] || 0);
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
  // morphs in EXPRESSIONS.names order: only the jaw's AU moves the lower set (about the jaw's hinge, from its rest place)
  const a = THREE.MathUtils.degToRad(J.degrees), ca = Math.cos(a), sa = Math.sin(a);
  g.morphAttributes.position = EXPRESSIONS.names.map((name) => {
    const d = new Float32Array(pos.length);
    if (name === J.au) for (let i = 0; i < lowerV.length; i++) if (lowerV[i]) {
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
