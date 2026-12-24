// The soldiers' face and hands, cut from the engine's own body: its real head, and its hands with their fingers closed
// by src/hands.js. Each is moulded a little past life (a toy has to read small), shaded by tone, and laid out afresh with few
// triangles over the engine's surface and joints. Built once, when this module is first loaded.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { readFigureAssets, makeFigure } from '../../src/figures.js';
import { addHands, fingerJoints, FINGERS, GRIPS, HANDS } from '../../src/hands.js';
import { createPoser } from '../../src/motion_author.js';
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { createMesh, loft, ring, V3 } from './gear.js';

const S = CASTLE_SOLDIERS.skin, T = CASTLE_SOLDIERS.tone, BIG = CASTLE_SOLDIERS.big;
const ROOT = new URL('../../', import.meta.url);
const read = async (p) => { const b = readFileSync(new URL(p, ROOT)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** 1 in the middle of an ellipse, 0 at its edge and beyond. */
const spot = (x, y, cx, cy, rx, ry) => ease(1 - Math.hypot((x - cx) / rx, (y - cy) / ry));

const assets = await readFigureAssets({ body: CASTLE_SOLDIERS.body, read, textures: false });
const poser = createPoser(assets.skeleton), J = poser.neutralJoints();
const fig = makeFigure(assets, {});
// fingers on the bare body: hands.js looks for its meshes among a dressed figure's levels, so it is handed the body alone
const hands = addHands({ skeleton: fig.skeleton, meshes: { body: fig.meshes.body } });
const mesh = fig.meshes.body, skel = mesh.skeleton, names = skel.bones.map((b) => b.name);
/** Bind space to the neutral standing pose, for what rides one bone. */
const toNeutral = (name) => poser.bones[name].matrixWorld.clone().multiply(skel.boneInverses[names.indexOf(name)]);

/** The body's triangles as welded verts { p, ws: Map(bone name -> share) }, posed as the figure stands now. */
function skinned() {
  fig.root.updateMatrixWorld(true); skel.update();
  const g = mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight;
  const ids = new Map(), verts = [], of = new Int32Array(P.count), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const key = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join();
    let at = ids.get(key);
    if (at === undefined) {
      v.fromBufferAttribute(P, i); mesh.applyBoneTransform(i, v); mesh.localToWorld(v);
      const ws = new Map();
      for (const c of ['getX', 'getY', 'getZ', 'getW']) if (W[c](i) > 0) ws.set(names[I[c](i)], (ws.get(names[I[c](i)]) ?? 0) + W[c](i));
      at = verts.push({ p: v.toArray(), ws }) - 1; ids.set(key, at);
    }
    of[i] = at;
  }
  const tris = [], index = g.index.array;
  for (let i = 0; i < index.length; i += 3) { const t = [of[index[i]], of[index[i + 1]], of[index[i + 2]]]; if (new Set(t).size === 3) tris.push(t); }
  return { verts, tris };
}
const share = (v, re) => [...v.ws].reduce((a, [n, w]) => a + (re.test(n) ? w : 0), 0);
/** The part of a mesh whose verts all pass. */
function cut(m, keep) {
  const ok = m.verts.map(keep), ids = new Map(), verts = [], tris = [];
  for (const t of m.tris) if (t.every((i) => ok[i])) tris.push(t.map((i) => { if (!ids.has(i)) ids.set(i, verts.push({ ...m.verts[i] }) - 1); return ids.get(i); }));
  return { verts, tris };
}
function normalsOf(m) {
  const n = m.verts.map(() => [0, 0, 0]);
  for (const t of m.tris) { const [a, b, c] = t.map((i) => m.verts[i].p), f = V3.cross(V3.sub(b, a), V3.sub(c, a)); for (const i of t) n[i] = V3.add(n[i], f); }
  return n.map(V3.norm);
}
/** Each vertex moved halfway to its neighbours' middle, n times. */
function smoothed(m, n) {
  const near = m.verts.map(() => new Set()); for (const t of m.tris) for (const i of t) for (const j of t) if (i !== j) near[i].add(j);
  let p = m.verts.map((v) => v.p);
  for (let k = 0; k < n; k++) p = p.map((x, i) => (near[i].size ? V3.mul(V3.add(x, V3.mul([...near[i]].reduce((a, j) => V3.add(a, p[j]), [0, 0, 0]), 1 / near[i].size)), 0.5) : x));
  return p;
}
// ---- the face: what the helm and coif leave open. h: the head's joint, its coordinates before the toy's scale
function makeHead() {
  const h = J.Head, M = toNeutral('Head'), whole = skinned();
  for (const v of whole.verts) v.p = new THREE.Vector3(...v.p).applyMatrix4(M).toArray();
  const F = S.face;
  const m = cut(whole, (v) => share(v, /^(Head|Neck)/) > 0.4 && v.p[1] - h[1] > F.below && v.p[1] - h[1] < F.above && v.p[2] - h[2] > F.back);
  const soft = smoothed(m, F.smooth), front = m.verts.map((v) => ease((v.p[2] - h[2] - 0.04) / 0.04));
  // past life: every hollow and ridge deepened from its own smoothed self, then the brow, sockets, nose and jaw pushed
  m.verts.forEach((v, i) => {
    let p = V3.add(soft[i], V3.mul(V3.sub(v.p, soft[i]), 1 + (F.gain - 1) * front[i]));
    const x = v.p[0] - h[0], y = v.p[1] - h[1], f = front[i];
    const brow = spot(x, y, 0, F.browY, 0.066, 0.015), socket = spot(Math.abs(x), y, F.eyeX, F.eyeY, 0.022, 0.015), nose = spot(x, y, 0, -0.004, 0.02, 0.03), chin = spot(x, y, 0, -0.083, 0.035, 0.022), jaw = spot(Math.abs(x), y, 0.05, -0.062, 0.035, 0.035);
    p = V3.add(p, [Math.sign(x) * F.push.jaw * jaw * f, 0, f * (F.push.brow * brow - F.push.socket * socket + F.push.nose * nose + F.push.chin * chin)]);
    v.p = p;
  });
  for (const v of m.verts) v.p = V3.mul(V3.sub(v.p, h), BIG.head);
  // the eyeballs are a mesh of their own: without them a ray would run into an empty socket
  const eyes = fig.meshes.eyes, EG = eyes.geometry, EM = toNeutral('Head'), q = new THREE.Vector3(), base = m.verts.length;
  for (let i = 0; i < EG.attributes.position.count; i++) { q.fromBufferAttribute(EG.attributes.position, i); eyes.applyBoneTransform(i, q); eyes.localToWorld(q).applyMatrix4(EM); m.verts.push({ p: V3.mul(V3.sub(q.toArray(), h), BIG.head) }); }
  for (let i = 0; i < EG.index.count; i += 3) m.tris.push([0, 1, 2].map((j) => base + EG.index.getX(i + j)));
  return S.faces.map((face) => lay(m, face));
}

/** How far out the dense head reaches from its upright middle line, at a height and a bearing (0 ahead). */
function reach(m, y, a) {
  const o = [0, y, 0], d = [Math.sin(a), 0, Math.cos(a)];
  let best = 0;
  for (const t of m.tris) {
    const [p, q, r] = t.map((i) => m.verts[i].p);
    if (Math.min(p[1], q[1], r[1]) > y || Math.max(p[1], q[1], r[1]) < y) continue;
    const e1 = V3.sub(q, p), e2 = V3.sub(r, p), h = V3.cross(d, e2), det = V3.dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const s = V3.sub(o, p), u = V3.dot(s, h) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
    const c = V3.cross(s, e1), v = V3.dot(d, c) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    best = Math.max(best, V3.dot(e2, c) / det);
  }
  return best;
}

/** The head laid out afresh as rows and columns over the dense one, a row for each feature, the same both sides: its
 *  surface is the engine's, its triangles run with the face. A quadric reduction of the dense head left holes at the eyes
 *  and mouth and slivers across the cheeks. face: { rows: heights, cols: bearings in degrees from ahead, one side } */
function lay(m, { rows, cols }) {
  const k = BIG.head, bearings = [...cols.slice(1).reverse().map((a) => -a), ...cols], verts = [], tris = [];
  const F = S.face, deg = Math.PI / 180;
  for (const [row, y] of rows.entries()) {
    let last = 0;
    const half = cols.map((a) => { const r = (reach(m, y * k, a * deg) + reach(m, y * k, -a * deg)) / 2; return (last = r || last); });
    for (const a of bearings) {
      const i = cols.indexOf(Math.abs(a)), front = Math.abs(a) < 40;
      let r = half[i] || 0.08 * k, tone = T.face;
      // the toy's forms: a heavy brow, eyes sunk under it, the nose and chin standing out
      const at = (f) => front && F.form[f] && F.form[f].y === row && F.form[f].at.includes(Math.abs(a));
      if (rows.length > 8) for (const f of Object.keys(F.form)) if (at(f)) { r += (F.form[f].push ?? 0) * k; tone = F.form[f].tone ?? tone; }
      if (rows.length <= 8 && front) tone = y > 0.005 && y < 0.03 && a ? S.shade.socket : tone;
      verts.push({ p: [r * Math.sin(a * deg), y * k, r * Math.cos(a * deg)], tone });
    }
  }
  const n = bearings.length;
  for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + 1 < n; c++) {
    const a = r * n + c, b = a + 1, d = a + n, e = d + 1;
    // the diagonals mirror about the middle
    if (c < (n - 1) / 2) tris.push([a, b, e], [a, e, d]); else tris.push([a, b, d], [b, e, d]);
  }
  const nrm = normalsOf({ verts, tris }); // lit a little from above, as a face should be, so it is not lost under a bright helm
  verts.forEach((v, i) => { v.n = V3.norm(V3.add(nrm[i], [0, F.lift, 0])); });
  return { verts, tris };
}

// ---- hands: fingers closed by a grip, turned about the wrist so the held shaft runs along +z (as the bake expects)
function makeHand(side, grip) {
  hands.grip('left', grip, { fade: 0 }); hands.grip('right', grip, { fade: 0 }); hands.update(0);
  const sd = side === 'Left' ? 1 : -1, restOf = (n) => new THREE.Vector3().setFromMatrixPosition(skel.boneInverses[names.indexOf(n)].clone().invert());
  const F = fingerJoints(restOf, side).frame, M = toNeutral(`${side}Hand`), wrist = J[`${side}Hand`];
  const hold = (typeof grip === 'string' ? GRIPS[grip] : grip).hold ?? S.grip.hold, size = F.size / new THREE.Vector3(...HANDS.ref.HandFinger1).distanceTo(new THREE.Vector3(...HANDS.ref.Hand));
  const inFrame = (v) => F.x.clone().multiplyScalar(v[0]).addScaledVector(F.y, v[1]).addScaledVector(F.z, v[2]);
  const R3 = new THREE.Matrix4().extractRotation(M);
  const along = inFrame(hold.along).normalize().applyMatrix4(R3), y = F.y.clone().applyMatrix4(R3);
  const centre = inFrame(hold.at).multiplyScalar(size).add(F.at).applyMatrix4(M).sub(new THREE.Vector3(...wrist));
  const turn = new THREE.Quaternion().setFromUnitVectors(along, new THREE.Vector3(0, 0, 1));
  // a mitt of this many triangles melts the fingers away, so they are lofted afresh along the posed joints of the
  // engine's hand: each finger a three-sided tube swelling at its knuckles, on a palm that runs back into the cuff
  fig.root.updateMatrixWorld(true);
  const rest = fingerJoints(restOf, side), o = hands.sides[side.toLowerCase()], m = createMesh(), one = [[0, 1]];
  const posed = (f, k) => { const b = o.bone[f][Math.min(k, 2)]; return rest[f][k].clone().applyMatrix4(skel.bones[b].matrixWorld.clone().multiply(skel.boneInverses[b])).toArray(); };
  const P = (x, y, z) => F.at.clone().addScaledVector(F.x, x).addScaledVector(F.y, y).addScaledVector(F.z, z).toArray();
  const X = F.x.toArray(), Z = F.z.toArray(), tone = T.hand;
  const chain = Object.fromEntries(FINGERS.map((f) => [f, [0, 1, 2, 3].map((k) => posed(f, k))]));
  for (const f of FINGERS) {
    const c = chain[f], r = S.radius[f];
    loft(m, c.map((p, k) => ring(p, V3.norm(V3.sub(c[Math.min(3, k + 1)], c[Math.max(0, k - 1)])), r[k], r[k], { tone: k ? tone : S.shade.groove, skin: one, side: Z })), 3, { cap: [false, true] });
  }
  const knuckles = ['index', 'middle', 'ring', 'pinky'].map((f) => chain[f][0]), mid = V3.mul(knuckles.reduce(V3.add), 0.25), across = V3.mul(V3.sub(knuckles[0], knuckles[3]), 0.5);
  const wide = V3.add(across, V3.mul(V3.norm(across), S.radius.index[0]));
  const flat = (c, u, w, t = tone) => ({ c, u, v: V3.mul(Z, w), e: 2.6, tone: t, skin: one });
  const wristAt = (y, rx, rz) => flat(P(0, y, 0), V3.mul(X, rx), rz);
  loft(m, [wristAt(-0.05, 0.03, 0.024), flat(V3.mul(V3.add(P(0, 0, 0), mid), 0.5), V3.mul(V3.norm(across), 0.046), 0.019), flat(mid, wide, 0.0135)], 6, { cap: [false, true] });
  for (const v of m.verts) {
    const q = new THREE.Vector3(...v.p).applyMatrix4(M).sub(new THREE.Vector3(...wrist));
    // the wrist bends over a few centimetres; the hand past it turns as one
    v.p = q.applyQuaternion(new THREE.Quaternion().slerp(turn, ease((q.dot(y) + 0.012) / 0.05))).multiplyScalar(BIG.hand).toArray();
  }
  const n = normalsOf(m); m.verts.forEach((v, i) => { v.n = n[i]; });
  const c = centre.applyQuaternion(turn).multiplyScalar(BIG.hand).toArray();
  const out = m;
  // how near the skin comes to the shaft's line through the grip: a shaft no thicker than this never shows through
  let clear = Infinity;
  for (const t of out.tris) {
    const p = t.map((i) => out.verts[i].p);
    for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) { const q = [0, 1, 2].map((k) => (p[0][k] * a + p[1][k] * b + p[2][k] * (4 - a - b)) / 4); if (Math.abs(q[2] - c[2]) < 0.04) clear = Math.min(clear, Math.hypot(q[0] - c[0], q[1] - c[1])); }
  }

  return { verts: out.verts, tris: out.tris, centre: c, clear };
}

export const HEADS = makeHead();
export const HAND = Object.fromEntries(['Left', 'Right'].map((side) => [side, { hold: makeHand(side, S.grip), loose: makeHand(side, 'relaxed') }]));
