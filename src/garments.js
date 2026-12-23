// Sewn clothes: garments cut from patterns and draped on the body by an offline cloth simulator (tools/clothes), so they
// hang, fold and crease like cloth. Each is a light mesh at three detail levels, two small maps (the hanging folds, the
// folds of a bent joint), and the shapes cloth takes at a bent elbow, a raised arm, a bent knee or hip. At runtime the pose
// itself blends those in (a few angles per figure and frame, no simulation), so a whole crowd can wear them.
//
//   const clothes = await readClothes(assets, { path: 'kits/1924/clothes/', read, texture });   // the list only (2 KB)
//   await clothes.load(['work_shirt', 'work_trousers']);                                          // their meshes and maps
//   const outfit = clothes.outfit({ key: 'hero', wear: ['work_shirt', 'work_trousers'], looks: { ... } });
//   makeFigure(assets, { spec, outfit, team });   fig.setOutfit(outfit, { team });               // like any other outfit
//
// looks: { garment: { part: { color, cloth, wear?, dirt?, pattern?, ... } } }: what each part of a garment is made of, by
// the garment's own part names (clothes.json). cloth names one of CLOTHS below.
import * as THREE from 'three';
import { bodyFor } from './figures.js';
import { CLOTHS, clothTexture, clothLayer } from './cloth_weave.js';

export const GARMENTS = {
  /** Garments with their own maps one outfit may wear (each takes two texture units), and looks (parts) it may have. */
  maxGarments: 4, maxLooks: 16,
  /** Joint angles (degrees from hanging) at which each joint shape is full: the poses the cloth was draped in (tools/clothes/rig.py). */
  full: { elbow: [22, 105], arm_fwd: [0, 70], arm_back: [0, 50], arm_out: [8, 80], knee: [8, 95], hip: [2, 80] },
  over: 1.15,                 // a joint bent past its draped pose carries its shape on by up to this much
  range: 0.3,                 // m: a joint shape's int16 range (build.py)
  /** Fitting to a body: passes that soften the body's change over the cloth; how near the skin cloth may come (m). */
  fit: { smooth: 8, clear: 0.003 },
  /** Loose hems and tails trail the body: how far (s of its speed), at most (m), spring rate (1/s2) and damping (1/s). */
  sway: { lag: 0.05, max: 0.07, k: 120, damp: 9, maxDt: 1 / 20 },
  shade: { ao: 0.85, inside: 0.45 },
};

const SIDES = ['Left', 'Right'], UPS = 'elbow arm_fwd arm_back arm_out knee hip'.split(' ');
const clamp01 = (x) => Math.min(1, Math.max(0, x)), DEG = 180 / Math.PI;

/** Read the list of garments (clothes.json). o: { path: its folder, read: async (path) -> ArrayBuffer, texture: async (path) -> THREE.Texture | null }. */
export async function readClothes(assets, o) {
  const path = o.path.replace(/\/?$/, '/'), doc = JSON.parse(new TextDecoder().decode(await o.read(`${path}clothes.json`)));
  return new Clothes(assets, doc, { ...o, path });
}

class Clothes {
  constructor(assets, doc, o) { this.assets = assets; this.doc = doc; this.o = o; this.loaded = new Map(); this.base = new Map(); }
  get names() { return Object.keys(this.doc.garments); }
  has(name) { return this.loaded.has(name); }
  /** Load garments (meshes and maps) not loaded yet; the same promise for the same garment. */
  load(names) {
    return Promise.all(names.map((n) => {
      if (!this.loaded.has(n)) this.loaded.set(n, this.fetch(n).then((g) => { this.loaded.set(n, g); return g; }, (e) => { this.loaded.delete(n); throw e; }));
      return this.loaded.get(n);
    })).then(() => this);
  }
  async fetch(n) {
    const head = this.doc.garments[n]; if (!head) throw new Error(`no garment ${n}`);
    const tex = this.o.texture || (() => null), [bin, a, b] = await Promise.all([this.o.read(`${this.o.path}${n}.bin`), tex(`${this.o.path}${n}_a.webp`), tex(`${this.o.path}${n}_b.webp`)]);
    for (const t of [a, b]) if (t) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; }
    return { name: n, head, bin: bin instanceof ArrayBuffer ? bin : bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), a, b };
  }
  garment(n) { const g = this.loaded.get(n); if (!g || g.then) throw new Error(`garment ${n} is not loaded: await clothes.load(['${n}'])`); return g; }
  /** The average body's rest skin at a detail level: what the clothes were draped on. */
  baseOf(count) {
    if (!this.base.size) for (const g of Object.values(bodyFor(this.assets, { kind: 'character', values: {} }).geos)) this.base.set(g.attributes.position.count, g.attributes.position.array);
    return this.base.get(count);
  }
  /**
   * An outfit for makeFigure / fig.setOutfit. d: { key, wear: [garment names], looks: { garment: { part: look } }, headwear,
   * pieces, atlas, prints (as any outfit's), extra: more gear.js garments } -> the outfit.
   */
  outfit(d) {
    if (d.wear.length > GARMENTS.maxGarments) throw new Error(`${d.key}: ${d.wear.length} garments; an outfit holds ${GARMENTS.maxGarments}`);
    const looks = [], wear = d.wear.map((n, k) => {
      const g = this.garment(n), own = d.looks?.[n] || {}, from = looks.length;
      for (const part of g.head.parts) looks.push({ color: '#8a8a8a', cloth: 'cotton', ...(part === 'collar' ? { inside: 1 } : {}), ...(own[part] || own[g.head.parts[0]] || {}) });
      return { g, from, tex: k };
    });
    if (looks.length > GARMENTS.maxLooks) throw new Error(`${d.key}: ${looks.length} looks; an outfit holds ${GARMENTS.maxLooks}`);
    return {
      key: `sewn|${d.wear.join('+')}`, // the cloth's shape: looks are the material's
      garments: wear.map((w) => ({ name: w.g.name, slot: w.from, cut: (geo, ctx) => this.fit(w, geo), hides: (count) => hiddenOf(w.g, count) })),
      material: { make: (o) => sewnMaterial({ wear, looks, ...o }) },
      headwear: d.headwear || 'none', fitsHead: d.fitsHead, pieces: d.pieces, atlas: d.atlas, prints: d.prints, wear: d.wear, looks,
    };
  }
  /** One garment over a body's skin (any shape): moved as the skin under it moved from the average body, softened, kept off the skin. */
  fit({ g, from, tex }, geo) {
    const nb = geo.attributes.position.count, k = g.head.lods.findIndex((l) => l.nb === nb); if (k < 0) throw new Error(`${g.name}: no detail level for a body of ${nb} points`);
    const L = g.head.lods[k], n = L.nv, A = (T, key, w) => new T(g.bin, L[key], n * w), q = A(Uint16Array, 'pos', 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), nq = A(Int8Array, 'nrm', 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { P[i * 3 + c] = L.lo[c] + (q[i * 3 + c] / 65535) * L.span[c]; N[i * 3 + c] = nq[i * 4 + c] / 127; }
    const tri = new Uint16Array(g.bin, L.tri, L.nt * 3), base = this.baseOf(nb), body = geo.attributes.position.array;
    if (base !== body) fitTo(P, N, tri, A(Uint16Array, 'bind', 3), A(Uint8Array, 'bary', 3), base, body, geo.attributes.normal, L);
    const uq = A(Uint16Array, 'uv', 2), uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) uv[i] = (uq[i] - 8192) / 16384;
    const sq = A(Int16Array, 'shape', 9), sl = A(Uint8Array, 'slot', 6), pq = A(Uint8Array, 'part', 2), part = new Uint8Array(n * 4), out = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) { part[i * 4] = from + pq[i * 2]; part[i * 4 + 1] = tex; part[i * 4 + 2] = pq[i * 2 + 1]; }
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(A(Uint8Array, 'si', 4)), 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(A(Uint8Array, 'sw', 4).slice(), 4, true));
    out.setAttribute('gtan', new THREE.BufferAttribute(A(Int8Array, 'tan', 4).slice(), 4, true)); out.setAttribute('gpart', new THREE.BufferAttribute(part, 4));
    for (let s = 0; s < 3; s++) { // a joint shape: its offset, and which joint (whole part) and how much of its folds (fraction) in w
      const a = new Int16Array(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) a[i * 4 + c] = sq[i * 9 + s * 3 + c]; a[i * 4 + 3] = Math.round(((sl[i * 6 + s * 2] + (sl[i * 6 + s * 2 + 1] / 255) * 0.96 + 0.02) / 16) * 32767); }
      out.setAttribute(`gshape${s}`, new THREE.BufferAttribute(a, 4, true));
    }
    out.setIndex(new THREE.BufferAttribute(tri.slice(), 1)); out.userData.garment = g.name; return out;
  }
}

const hiddenBits = new WeakMap();
/** 1 per body point (at the level with `count` points) a garment hides. */
function hiddenOf(g, count) {
  let m = hiddenBits.get(g); if (!m) hiddenBits.set(g, m = new Map()); let h = m.get(count); if (h) return h;
  h = new Uint8Array(count); const L = g.head.lods.find((l) => l.nb === count); if (L) { const b = new Uint8Array(g.bin, L.hide, Math.ceil(count / 8)); for (let i = 0; i < count; i++) h[i] = (b[i >> 3] >> (i & 7)) & 1; }
  m.set(count, h); return h;
}

/** Neighbours of each point over the triangles, with points in one place (an atlas seam) as one. -> { rep, start, list } */
function links(P, tri) {
  const n = P.length / 3, seen = new Map(), rep = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`, r = seen.get(k); if (r === undefined) { seen.set(k, i); rep[i] = i; } else rep[i] = r; }
  const nb = new Map(); for (let f = 0; f < tri.length; f += 3) for (let a = 0; a < 3; a++) { const x = rep[tri[f + a]], y = rep[tri[f + ((a + 1) % 3)]]; if (x === y) continue; (nb.get(x) || nb.set(x, new Set()).get(x)).add(y); (nb.get(y) || nb.set(y, new Set()).get(y)).add(x); }
  return { rep, nb };
}
function weldNormals(P, tri, rep) {
  const N = new Float32Array(P.length);
  for (let f = 0; f < tri.length; f += 3) {
    const a = tri[f] * 3, b = tri[f + 1] * 3, c = tri[f + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [tri[f], tri[f + 1], tri[f + 2]]) { const r = rep[q] * 3; N[r] += x; N[r + 1] += y; N[r + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
function fitTo(P, N, tri, bind, bary, base, body, bodyN, L) {
  const n = P.length / 3, { rep, nb } = links(P, tri), D = new Float32Array(n * 3), cnt = new Uint16Array(n), old = weldNormals(P, tri, rep);
  for (let i = 0; i < n; i++) { const r = rep[i] * 3; cnt[rep[i]]++; for (let k = 0; k < 3; k++) { const j = bind[i * 3 + k] * 3, w = bary[i * 3 + k] / 255; for (let c = 0; c < 3; c++) D[r + c] += w * (body[j + c] - base[j + c]); } }
  for (let i = 0; i < n; i++) if (cnt[i] > 1) for (let c = 0; c < 3; c++) D[i * 3 + c] /= cnt[i];
  const own = D.slice(); let T = new Float32Array(n * 3), S = D;
  for (let p = 0; p < GARMENTS.fit.smooth; p++) { for (const [i, set] of nb) for (let c = 0; c < 3; c++) { let s = S[i * 3 + c]; for (const j of set) s += S[j * 3 + c]; T[i * 3 + c] = s / (set.size + 1); } [S, T] = [T, S]; }
  for (let i = 0; i < n; i++) {
    const r = rep[i] * 3, o = i * 3; let gap = 0, was = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 3; k++) { const j = bind[o + k], w = bary[o + k] / 255; nx += w * bodyN.getX(j); ny += w * bodyN.getY(j); nz += w * bodyN.getZ(j); }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) { const j = bind[o + k] * 3, w = bary[o + k] / 255; was += w * ((P[o] - base[j]) * nx + (P[o + 1] - base[j + 1]) * ny + (P[o + 2] - base[j + 2]) * nz); gap += w * ((P[o] + S[r] - body[j]) * nx + (P[o + 1] + S[r + 1] - body[j + 1]) * ny + (P[o + 2] + S[r + 2] - body[j + 2]) * nz); }
    const need = Math.max(0, Math.min(was, GARMENTS.fit.clear) - gap); // no nearer the skin than it was cut, or than `clear`
    P[o] += S[r] + nx * need; P[o + 1] += S[r + 1] + ny * need; P[o + 2] += S[r + 2] + nz * need;
  }
  void own; void L; const now = weldNormals(P, tri, rep);
  for (let i = 0; i < n; i++) { const r = rep[i] * 3, o = i * 3, x = N[o] + now[r] - old[r], y = N[o + 1] + now[r + 1] - old[r + 1], z = N[o + 2] + now[r + 2] - old[r + 2], l = Math.hypot(x, y, z) || 1; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }
}

// ---- the pose ------------------------------------------------------------------------------------------------------
const _v = Array.from({ length: 6 }, () => new THREE.Vector3()), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const boneMap = new WeakMap();
const bonesOf = (sk) => { let m = boneMap.get(sk); if (!m) boneMap.set(sk, m = Object.fromEntries(sk.bones.map((b) => [b.name, b]))); return m; };
const at = (b, v) => v.setFromMatrixPosition(b.matrixWorld);
const ramp = (x, [a, b]) => Math.min(GARMENTS.over, Math.max(0, (x - a) / (b - a)));
/**
 * How far each joint shape is in for a skeleton's pose now (matrices current) -> out[12]: elbow, arm forward, arm back, arm out,
 * knee, hip, left then right. Angles come from joint positions, so any motion, IK or ragdoll drives them.
 */
export function jointDrive(skeleton, out = new Float32Array(12)) {
  const B = bonesOf(skeleton), F = GARMENTS.full; if (!B.LeftArm || !B.Hips) return out;
  // the chest's and the hips' own axes: across (from the other side's joint), up (along the spine), forward
  const frame = (l, r, lo, hi, X, Y, Z) => { X.subVectors(at(l, X), at(r, Z)).normalize(); Y.subVectors(at(hi, Y), at(lo, Z)); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); };
  const [X, Y, Z, u, f, w] = _v;
  frame(B.LeftArm, B.RightArm, B.Spine, B.Neck, X, Y, Z);
  for (let s = 0; s < 2; s++) {
    const n = SIDES[s]; at(B[`${n}Arm`], w); at(B[`${n}ForeArm`], u); at(B[`${n}Hand`], f).sub(u).normalize(); u.sub(w).normalize();
    const out_ = Math.asin(Math.max(-1, Math.min(1, u.dot(X) * (s ? -1 : 1)))) * DEG, h = Math.hypot(u.dot(Y), u.dot(Z)), fw = Math.atan2(u.dot(Z), -u.dot(Y)) * DEG * clamp01(h / 0.5);
    out[s] = ramp(Math.acos(Math.max(-1, Math.min(1, u.dot(f)))) * DEG, F.elbow); out[2 + s] = ramp(Math.min(fw, 110), F.arm_fwd); out[4 + s] = ramp(-fw, F.arm_back); out[6 + s] = ramp(out_, F.arm_out);
  }
  frame(B.LeftUpLeg, B.RightUpLeg, B.Hips, B.Spine, X, Y, Z);
  for (let s = 0; s < 2; s++) {
    const n = SIDES[s]; at(B[`${n}UpLeg`], w); at(B[`${n}Leg`], u); at(B[`${n}Foot`], f).sub(u).normalize(); u.sub(w).normalize();
    out[8 + s] = ramp(Math.acos(Math.max(-1, Math.min(1, u.dot(f)))) * DEG, F.knee); out[10 + s] = ramp(Math.atan2(u.dot(Z), -u.dot(Y)) * DEG, F.hip);
  }
  return out;
}

/** The sway of loose cloth: a damped spring behind the hips' speed. st: { at, vel, lag, v, t } kept per figure. */
export function swayStep(st, p, dt, S = GARMENTS.sway) {
  if (!st.at) { st.at = p.clone(); st.lag = new THREE.Vector3(); st.v = new THREE.Vector3(); return st.lag; }
  if (!(dt > 0)) return st.lag; const h = Math.min(dt, S.maxDt);
  for (const c of ['x', 'y', 'z']) {
    const sp = (p[c] - st.at[c]) / dt, want = Math.abs(sp) > 20 ? 0 : Math.max(-S.max, Math.min(S.max, -sp * S.lag * (c === 'y' ? 0.5 : 1))); // a jump (a teleport) doesn't fling it
    st.v[c] = (st.v[c] + S.k * (want - st.lag[c]) * h) / (1 + S.damp * h); st.lag[c] = Math.max(-S.max, Math.min(S.max, st.lag[c] + st.v[c] * h)); st.at[c] = p[c];
  }
  return st.lag;
}

// ---- the shader ----------------------------------------------------------------------------------------------------
const MG = GARMENTS.maxGarments, ML = GARMENTS.maxLooks, PATTERNS = { none: 0, stripes: 1, bands: 2, check: 3, camo: 4 };
let flat = null;
/** A 1 x 1 stand-in where a map is missing: no folds, no shade. */
function flatMap() { if (!flat) { flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true; flat.userData.keep = true; } return flat; }

/** The cloth material for an outfit. One program for every sewn outfit; per figure only the joints and the sway differ (material.wearer()). */
export function sewnMaterial({ wear, looks }) {
  const v4 = (f) => Array.from({ length: ML }, (_, i) => new THREE.Vector4(...f(looks[i] || {}, CLOTHS[looks[i]?.cloth] || CLOTHS.cotton)));
  const col = (k, d) => Array.from({ length: ML }, (_, i) => new THREE.Color(looks[i]?.[k] ?? d(looks[i] || {})));
  const shared = {
    sMap: { value: Array.from({ length: MG }, (_, i) => wear[i]?.g.a || flatMap()) }, sBent: { value: Array.from({ length: MG }, (_, i) => wear[i]?.g.b || flatMap()) }, sWeave: { value: clothTexture() },
    sCol: { value: col('color', () => '#888888') }, sCol2: { value: col('color2', (l) => l.color || '#888888') }, sWorn: { value: col('worn', (l) => new THREE.Color(l.color || '#888888').lerp(new THREE.Color('#ffffff'), 0.35)) },
    sA: { value: v4((l, c) => [clothLayer(l.cloth || 'cotton'), l.weave ?? c.weave, l.relief ?? c.relief, l.rough ?? c.rough]) },          // weave: its layer, cell (m), relief, roughness
    sB: { value: v4((l, c) => [l.sheen ?? c.sheen, l.metal ?? c.metal ?? 0, l.wear ?? c.wear ?? 0.4, l.dirt ?? 0]) },                       // sheen, metalness, how much it shows wear, dirt
    sP: { value: v4((l) => [PATTERNS[l.pattern] || 0, l.patternScale ?? 0.05, l.patternWidth ?? 0.5, l.folds ?? 1]) },                      // pattern, its size (m), its share, how deep the folds read
    sIn: { value: Array.from({ length: ML }, (_, i) => looks[i]?.inside ?? GARMENTS.shade.inside) }, // how light its other side is (a turned collar shows both)
    sSide: { value: Array.from({ length: MG }, (_, i) => wear[i]?.g.head.side || 1) },
  };
  return build(shared);
}
function build(shared) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  const own = { sJoint: { value: new Float32Array(12) }, sSway: { value: new THREE.Vector3() } }, sway = {}; let last = null;
  m.wearer = () => build(shared); // another figure in the same clothes: the same program and maps, its own joints
  m.joints = own.sJoint.value;
  m.onBeforeRender = (r, scene, camera, geometry, mesh) => {
    if (!mesh.isSkinnedMesh) return; jointDrive(mesh.skeleton, own.sJoint.value);
    const now = performance.now() / 1000, hips = bonesOf(mesh.skeleton).Hips; if (!hips) return;
    const lag = swayStep(sway, at(hips, _v[0]), last == null ? 0 : now - last); last = now;
    own.sSway.value.copy(lag).transformDirection(_m.copy(mesh.matrixWorld).invert()).multiplyScalar(lag.length()); void _q;
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 gtan; attribute vec4 gpart; attribute vec4 gshape0; attribute vec4 gshape1; attribute vec4 gshape2;
uniform float sJoint[12]; uniform vec3 sSway;
varying vec2 vSuv; flat varying vec2 vSpart; varying vec4 vStan; varying float vSbent;
vec3 sShape(vec4 s, inout float bent) { float q = s.w * 16.0; int k = int(q); float d = 0.0; for (int i = 0; i < 12; i++) if (i == k) d = sJoint[i]; bent += clamp((fract(q) - 0.02) / 0.96, 0.0, 1.0) * min(d, 1.0); return s.xyz * (${GARMENTS.range.toFixed(2)} * d); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float sBentW = 0.0; transformed += sShape(gshape0, sBentW) + sShape(gshape1, sBentW) + sShape(gshape2, sBentW);
  vSuv = uv; vSpart = gpart.xy; vSbent = min(sBentW, 1.0);`)
      .replace('#include <skinnormal_vertex>', `vec3 sTan = gtan.xyz;
#include <skinnormal_vertex>
#ifdef USE_SKINNING
  sTan = vec4(skinMatrix * vec4(sTan, 0.0)).xyz;
#endif
  vStan = vec4(normalMatrix * sTan, gtan.w);`)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  transformed += sSway * (gpart.z / 255.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D sMap[${MG}]; uniform sampler2D sBent[${MG}]; uniform highp sampler2DArray sWeave; uniform float sSide[${MG}];
uniform vec3 sCol[${ML}]; uniform vec3 sCol2[${ML}]; uniform vec3 sWorn[${ML}]; uniform vec4 sA[${ML}]; uniform vec4 sB[${ML}]; uniform vec4 sP[${ML}]; uniform float sIn[${ML}];
varying vec2 vSuv; flat varying vec2 vSpart; varying vec4 vStan; varying float vSbent;
vec3 sN; float sRough; float sMetal; float sAo; float sSheen;
float sHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    int L = int(vSpart.x + 0.5), G = int(vSpart.y + 0.5); vec2 dx = dFdx(vSuv), dy = dFdy(vSuv); vec4 a = vec4(0.5, 0.5, 1.0, 1.0), b = vec4(0.5, 0.5, 0.0, 1.0); float side = 1.0;
    if (vSuv.x > -0.4) { ${Array.from({ length: MG }, (_, i) => `if (G == ${i}) { a = textureGrad(sMap[${i}], vSuv, dx, dy); b = textureGrad(sBent[${i}], vSuv, dx, dy); side = sSide[${i}]; }`).join(' else ')} }
    vec4 A = sA[L], B = sB[L], P = sP[L]; vec2 m = vSuv * side; // m: metres on the pattern, so weave, stripes and checks run with the cut
    vec2 h = a.xy * 2.0 - 1.0, j = b.xy * 2.0 - 1.0; vec2 n = mix(h, j, vSbent) * P.w;
    vec4 w = textureGrad(sWeave, vec3(m / A.y, A.x), dx * side / A.y, dy * side / A.y); vec2 wn = (w.xy * 2.0 - 1.0) * A.z;
    float z = sqrt(max(0.05, 1.0 - dot(n, n))); sN = normalize(vec3(n / z + wn, 1.0));
    vec3 c = sCol[L];
    if (P.x > 3.5) { vec2 q = m / P.y; float k1 = sNoise(q) * 0.65 + sNoise(q * 2.3) * 0.35, k2 = sNoise(q + 17.3) * 0.65 + sNoise(q * 2.3 + 9.7) * 0.35; c = mix(c, sCol2[L], smoothstep(0.55, 0.6, k1)); c = mix(c, vec3(0.03), smoothstep(0.63, 0.68, k2)); }
    else if (P.x > 0.5) { // stripes down the cloth, bands across it, or a check: edges as wide as a pixel, evened out far away
      vec2 q = m / P.y, fw = max(fwidth(q), 1e-4), t = abs(fract(q) - 0.5), k = 1.0 - smoothstep(-0.5 * fw, 0.5 * fw, t - 0.5 * P.z); k = mix(k, vec2(P.z), smoothstep(0.4, 1.0, fw));
      float s = P.x < 1.5 ? k.x : P.x < 2.5 ? k.y : (k.x + k.y) * 0.5; c = mix(c, sCol2[L], s); }
    float worn = b.z; c = mix(c, sWorn[L], clamp(worn * B.z, 0.0, 0.9)); c *= 1.0 + (w.z - 0.5) * 0.7;
    if (B.w > 0.0) { float d = smoothstep(0.35, 0.8, sNoise(m * 7.0) * 0.6 + sNoise(m * 23.0) * 0.4) * 0.55 + (1.0 - a.z) * 0.5; c = mix(c, c * vec3(0.55, 0.46, 0.36), clamp(d * B.w, 0.0, 0.85)); }
    sAo = mix(1.0, a.z, ${GARMENTS.shade.ao.toFixed(2)}); c *= mix(1.0, sAo, 0.45); if (!gl_FrontFacing) c *= sIn[L];
    diffuseColor.rgb *= c; sRough = clamp(A.w + (w.w - 0.5) * 0.35 - worn * B.z * 0.06, 0.08, 1.0); sMetal = B.y; sSheen = B.x;
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = sRough;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 T = normalize(vStan.xyz - normal * dot(vStan.xyz, normal)), Bt = cross(normal, T) * vStan.w; float f = gl_FrontFacing ? 1.0 : -1.0; normal = normalize(T * sN.x * f + Bt * sN.y + normal * sN.z); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo;')
      .replace('#include <opaque_fragment>', `{ float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight += sSheen * pow(1.0 - nv, 3.0) * (0.5 * diffuseColor.rgb + 0.04) * sAo * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02)) + 0.25); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'sewn-1';
  return m;
}
export { UPS as JOINT_SHAPES };
