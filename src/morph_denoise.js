// Morph targets back to smooth shapes after 8-bit packing. A morph set stores each target's moves as int8 steps of
// scale / 127 (gear.js readMorphSet), and leaves out vertices that move less than the set's min_delta. For targets
// that move a lot somewhere (the whole-body macros: gender, age, height; a long limb) one step is 1-3 mm, as long as
// a finger's or an eyelid's edges, so each vertex lands up to half a step off its neighbours: fingers shred and a
// close-up face goes lumpy. The true move of a vertex is known to lie within half a step of its stored one (and
// under min_delta where it was left out), so smoothing the moves over the mesh, then holding each one inside that
// box, removes the noise and keeps every real feature bigger than a step.
//
//   denoiseMorphs(set, meshes)    // after readMorphSet / mergeMorphSets, before attachMorphs (figures.js does this)
//
// The fingers need more: the whole-body targets (gender, age, height, proportions, the torso and limb lengths) move
// neighbouring finger vertices up to 20x their edge apart on the shipped body (its fingers are not MakeHuman's rest
// fingers), so a woman's or an old man's hand shreds. There each vertex rides its bones instead: its move is the
// target's joint moves for the finger bones, blended by its skin weights (the hand keeps the target's length and
// place, a finger's own shape change is lost). `ride` names those bones.

export const MORPH_DENOISE = {
  /** Targets whose step (m) is at least this are smoothed; finer ones are left as stored. */
  step: 0.0002,
  /** Smoothing passes (each one moves a vertex `rate` of the way to its neighbours' mean, then back into its box). */
  passes: 10, rate: 0.6,
  /** Vertices closer than this (m, rest) are one (copies along uv seams move alike). */
  weld: 1e-5,
  /** Moves under this (m) after smoothing are dropped again (keeps the targets sparse). */
  keep: 2e-5,
  /** Bones whose skin takes the target's joint moves in place of its vertex moves (a regex over bone names). */
  ride: '^(Left|Right)(FingerBase|HandFinger1)$|^[LR]Thumb$',
};

/**
 * Finger skin rides its bones (MORPH_DENOISE.ride): for every target with joint moves for those bones, each vertex
 * skinned to them moves by their joint moves (blended by its weights on them) instead of the target's own move, in
 * proportion to that weight. meshes: { name: skinned mesh }. Changes the set in place; -> targets changed.
 */
export function rideBones(set, meshes, D = MORPH_DENOISE) {
  const re = new RegExp(D.ride); let done = 0;
  for (const [name, m] of Object.entries(set.meshes)) {
    const mesh = meshes[name], geo = mesh?.geometry, si = geo?.attributes.skinIndex, sw = geo?.attributes.skinWeight;
    if (!si || !sw || geo.attributes.position.count !== m.count) continue;
    const bones = mesh.skeleton.bones.map((b) => b.name), rides = bones.map((b) => re.test(b)), get = ['getX', 'getY', 'getZ', 'getW'];
    const verts = []; for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (rides[si[get[k]](i)] && sw[get[k]](i) > 0) { verts.push(i); break; }
    if (!verts.length) continue;
    for (const [tn, t] of m.targets) {
      const J = set.joints[tn]; if (!J || !bones.some((b, i) => rides[i] && J[b])) continue;
      const dense = new Map(); for (let k = 0; k < t.idx.length; k++) dense.set(t.idx[k], [t.d[3 * k], t.d[3 * k + 1], t.d[3 * k + 2]]);
      for (const i of verts) {
        let wf = 0; const jm = [0, 0, 0];
        for (let k = 0; k < 4; k++) { const b = si[get[k]](i), w = sw[get[k]](i); if (!rides[b] || !w) continue; wf += w; const v = J[bones[b]] || [0, 0, 0]; for (let a = 0; a < 3; a++) jm[a] += w * v[a]; }
        const d = dense.get(i) || [0, 0, 0]; for (let a = 0; a < 3; a++) d[a] = (1 - wf) * d[a] + jm[a]; dense.set(i, d);
      }
      const idx = [...dense.keys()].sort((a, b) => a - b), d = new Float32Array(idx.length * 3); idx.forEach((i, k) => d.set(dense.get(i), 3 * k));
      m.targets.set(tn, { ...t, idx: (m.count > 65535 ? Uint32Array : Uint16Array).from(idx), d }); done++;
    }
  }
  return done;
}

/** A welded vertex adjacency for a geometry: { id (vertex -> welded id), count, start, nbr (CSR) }. Cached on the geometry. */
export function weldedAdjacency(geo, D = MORPH_DENOISE) {
  if (geo.userData.weldAdj) return geo.userData.weldAdj;
  const P = geo.attributes.position, n = P.count, id = new Int32Array(n), seen = new Map(), q = 1 / D.weld; let count = 0;
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P.getX(i) * q)},${Math.round(P.getY(i) * q)},${Math.round(P.getZ(i) * q)}`;
    let w = seen.get(k); if (w === undefined) seen.set(k, w = count++); id[i] = w;
  }
  const sets = Array.from({ length: count }, () => new Set()), I = geo.index ? geo.index.array : null, T = I ? I.length : n;
  for (let t = 0; t < T; t += 3) for (let e = 0; e < 3; e++) {
    const a = id[I ? I[t + e] : t + e], b = id[I ? I[t + (e + 1) % 3] : t + (e + 1) % 3]; if (a !== b) { sets[a].add(b); sets[b].add(a); }
  }
  const start = new Int32Array(count + 1); for (let w = 0; w < count; w++) start[w + 1] = start[w] + sets[w].size;
  const nbr = new Int32Array(start[count]); for (let w = 0; w < count; w++) nbr.set([...sets[w]], start[w]);
  return (geo.userData.weldAdj = { id, count, start, nbr });
}

/**
 * Smooth one target's moves inside their quantization box. t: { idx, d, step } (sparse, metres); adj: weldedAdjacency;
 * n: the mesh's vertex count; minDelta: the set's cut for left-out vertices. -> a new { idx, d, step }.
 */
export function denoiseTarget(t, adj, n, minDelta = 0, D = MORPH_DENOISE) {
  const W = adj.count, d = new Float64Array(W * 3), cnt = new Uint16Array(W), lo = new Float64Array(W * 3), hi = new Float64Array(W * 3);
  for (let k = 0; k < t.idx.length; k++) { const w = adj.id[t.idx[k]]; cnt[w]++; for (let a = 0; a < 3; a++) d[3 * w + a] += t.d[3 * k + a]; }
  const h = t.step / 2;
  for (let w = 0; w < W; w++) for (let a = 0; a < 3; a++) {
    if (cnt[w]) { d[3 * w + a] /= cnt[w]; lo[3 * w + a] = d[3 * w + a] - h; hi[3 * w + a] = d[3 * w + a] + h; } else { lo[3 * w + a] = -minDelta; hi[3 * w + a] = minDelta; }
  }
  const nx = new Float64Array(W * 3);
  for (let p = 0; p < D.passes; p++) {
    for (let w = 0; w < W; w++) {
      const s = adj.start[w], e = adj.start[w + 1];
      for (let a = 0; a < 3; a++) {
        const v = d[3 * w + a]; let m = 0; for (let j = s; j < e; j++) m += d[3 * adj.nbr[j] + a];
        const x = e > s ? v + D.rate * (m / (e - s) - v) : v;
        nx[3 * w + a] = x < lo[3 * w + a] ? lo[3 * w + a] : x > hi[3 * w + a] ? hi[3 * w + a] : x;
      }
    }
    d.set(nx);
  }
  const idx = [], out = [];
  for (let i = 0; i < n; i++) { const w = adj.id[i], x = d[3 * w], y = d[3 * w + 1], z = d[3 * w + 2]; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > D.keep) { idx.push(i); out.push(x, y, z); } }
  const I = n > 65535 ? Uint32Array : Uint16Array;
  return { idx: I.from(idx), d: Float32Array.from(out), step: t.step, denoised: true };
}

/** Smooth every coarse target of a morph set in place, per mesh (meshes: { name: mesh with its rest geometry }). -> targets smoothed. */
export function denoiseMorphs(set, meshes, D = MORPH_DENOISE) {
  let done = 0;
  for (const [name, m] of Object.entries(set.meshes)) {
    const geo = meshes[name]?.geometry; if (!geo || geo.attributes.position.count !== m.count) continue;
    for (const [tn, t] of m.targets) {
      if (t.denoised || !(t.step >= D.step)) continue;
      m.targets.set(tn, denoiseTarget(t, weldedAdjacency(geo, D), m.count, set.minDelta || 0, D)); done++;
    }
  }
  return done;
}
