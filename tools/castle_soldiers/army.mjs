// The bake itself, in memory: meshes for each kind at three levels, every clip posed on the engine's rig, the skinning
// transforms, ambient occlusion, and the two files' contents. bake.mjs writes them.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { readFigureAssets } from '../../src/figures.js';
import { createPoser } from '../../src/motion_author.js';
import { rigMetrics } from '../../src/gaits.js';
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { createMesh, spear, sword, shield, bow, arrow, hat, quiver, BOW, V3 } from './gear.js';
import { clips as makeClips, ACTIONS } from './poses.js';
import { body, fist, crown } from './body.mjs';
import { occlusion } from './ao.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = async (p) => { const b = readFileSync(new URL(p, ROOT)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const v3 = (a) => new THREE.Vector3(...a);
export const KINDS = { spear: { height: 2.0, radius: 0.34 }, sword: { height: 2.0, radius: 0.34 }, archer: { height: 1.94, radius: 0.34 } };
/** How far in front of the fist the shield's middle sits. */
const SHIELD_OUT = 0.075;

export const BONES = [...CASTLE_SOLDIERS.bones, ...CASTLE_SOLDIERS.gear];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

/** One kind's mesh at one level, gear and all. Gear verts are in their own bone's space. */
export function soldierMesh(J, kind, level) {
  const m = createMesh();
  body(m, J, B, level, kind);
  const c = crown(J);
  hat(m, level, kind === 'archer' ? 'kettle' : 'cone', B.Head, c.top, c.z);
  if (kind === 'spear') spear(m, level, B.prop_r);
  if (kind === 'sword') sword(m, level, B.prop_r);
  if (kind === 'archer') { quiver(m, level, B.Spine1); bow(m, level, B.prop_l, B.string); arrow(m, level, B.arrow); }
  else { const from = m.verts.length; shield(m, level, B.prop_l, kind === 'sword' ? 'cross' : 'chevron'); for (let i = from; i < m.verts.length; i++) m.verts[i].p[2] += SHIELD_OUT; }
  return m;
}

export function normals(m) {
  const n = m.verts.map(() => [0, 0, 0]);
  for (const t of m.tris) {
    const [a, b, c] = t.map((i) => m.verts[i].p), f = V3.cross(V3.sub(b, a), V3.sub(c, a));
    for (const i of t) n[i] = V3.add(n[i], f);
  }
  // a piece cut from the engine's body brings the normals of its dense surface
  return n.map((x, i) => m.verts[i].n ?? V3.norm(x));
}

/** Where separate lofts meet at a shoulder or an elbow, their normals are shared out, so the joint reads as one piece. */
const SOFT = { joints: ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'], reach: 0.12, near: 0.055 };
function soft(m, J, nrm) {
  const at = m.verts.map((v, i) => i).filter((i) => SOFT.joints.some((j) => Math.hypot(...V3.sub(m.verts[i].p, J[j])) < SOFT.reach) && m.verts[i].b[0] < CASTLE_SOLDIERS.bones.length);
  const out = [...nrm];
  for (const i of at) {
    let sum = [0, 0, 0];
    for (const j of at) { const d = Math.hypot(...V3.sub(m.verts[i].p, m.verts[j].p)); if (d < SOFT.near && V3.dot(nrm[i], nrm[j]) > 0) sum = V3.add(sum, V3.mul(nrm[j], 1 - d / SOFT.near)); }
    out[i] = V3.norm(sum);
  }
  return out;
}

/** Where a vertex goes under a frame's transforms (arrays of { q, p, s } a bone). */
export function place(v, frame, out = new THREE.Vector3()) {
  const one = (bone) => { const t = frame[bone]; return v3(v.p).multiplyScalar(t.s).applyQuaternion(t.q).add(t.p); };
  out.copy(one(v.b[0]));
  if (v.b[1] !== v.b[0] && v.w < 1) out.multiplyScalar(v.w).add(one(v.b[1]).multiplyScalar(1 - v.w));
  return out;
}

const basis = (y, z) => { const Y = v3(y).normalize(), Z = v3(z).addScaledVector(Y, -v3(z).dot(Y)).normalize(), X = Y.clone().cross(Z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };

export async function bakeArmy() {
  const assets = await readFigureAssets({ body: CASTLE_SOLDIERS.body, read, textures: false });
  const poser = createPoser(assets.skeleton), J = poser.neutralJoints();
  const bindQ = {}, bindP = {};
  for (const n of CASTLE_SOLDIERS.bones) { const b = poser.bones[n]; bindQ[n] = b.getWorldQuaternion(new THREE.Quaternion()); bindP[n] = b.getWorldPosition(new THREE.Vector3()); }
  const meshes = Object.fromEntries(Object.keys(KINDS).map((k) => [k, [0, 1, 2].map((l) => soldierMesh(J, k, l))]));
  // the body alone, to find how low a pose reaches
  const bare = createMesh(); body(bare, J, B, 0, 'spear'); { const c = crown(J); hat(bare, 0, 'kettle', B.Head, c.top, c.z); }
  const bareBow = createMesh(); body(bareBow, J, B, 0, 'archer'); { const c = crown(J); hat(bareBow, 0, 'kettle', B.Head, c.top, c.z); quiver(bareBow, 0, B.Spine1); }
  const fists = { R: v3(fist(J, 'Right')), L: v3(fist(J, 'Left')) };

  /** The skinning transforms of the pose the channels ask for. */
  function frameOf(ch) {
    poser.pose(ch);
    const f = [];
    for (const n of CASTLE_SOLDIERS.bones) {
      const b = poser.bones[n], q = b.getWorldQuaternion(new THREE.Quaternion()).multiply(bindQ[n].clone().invert());
      f.push({ q, p: b.getWorldPosition(new THREE.Vector3()).sub(bindP[n].clone().applyQuaternion(q)), s: 1 });
    }
    const drop = Math.min(1, Math.max(0, ch.drop ?? 0));
    // turn a fist about its wrist so the grip (its +z in the bind pose) lies along `axis`; an empty hand hangs as posed
    const grip = (side, name, axis) => {
      const t = f[B[name]], wrist = bindP[name].clone().applyQuaternion(t.q).add(t.p), now = new THREE.Vector3(0, 0, 1).applyQuaternion(t.q);
      const turn = new THREE.Quaternion().setFromUnitVectors(now, axis.clone().normalize());
      t.q.premultiply(new THREE.Quaternion().slerp(turn, 1 - drop));
      t.p.copy(wrist).sub(bindP[name].clone().applyQuaternion(t.q));
      return fists[side].clone().applyQuaternion(t.q).add(t.p);
    };
    const wd = v3(ch.wpn).normalize(), up = v3(ch.shdUp).normalize();
    const R = grip('R', 'RightHand', wd), L = grip('L', 'LeftHand', up);
    // the body rests on the ground when lying, and never sinks into it
    let low = Infinity; const p = new THREE.Vector3();
    for (const v of (ch.bow ? bareBow : bare).verts) low = Math.min(low, place(v, f, p).y);
    const lie = ch.lie ?? 0, dy = lie * (CASTLE_SOLDIERS.rest - low) + (1 - lie) * Math.max(0, -low - 0.02);
    for (const t of f) t.p.y += dy;
    R.y += dy; L.y += dy;
    const hipsX = poser.bones.Hips.getWorldPosition(new THREE.Vector3());
    const gear = (from, q, to, toQ) => ({ p: from.clone().lerp(to, drop), q: q.clone().slerp(toQ, drop), s: 1 });
    // the weapon's roll: its thickness to the side, so the edge leads a stroke in front of him
    const ref = Math.abs(wd.x) > 0.8 ? [0, -0.6 * Math.sign(wd.x), 1] : [1, 0, 0];
    // where each lies once dropped: from the hips, and the way it points
    const fallen = (lay, y) => [new THREE.Vector3(hipsX.x + lay[0], y, hipsX.z + lay[1]), [Math.sin((lay[2] * Math.PI) / 180), 0, Math.cos((lay[2] * Math.PI) / 180)]];
    const [atR, toR] = fallen(ch.lay ?? [-0.62, 0.05, 7], 0.036), [atL, toL] = fallen(ch.layL ?? [0.64, 0, 17], 0.03);
    const propR = gear(R, basis(wd.toArray(), ref), atR, basis(toR, [0, 1, 0]));
    const propL = gear(L, basis(up.toArray(), ch.shd), atL, basis(toL, ch.bow ? [toL[2], 0, -toL[0]] : [0, 1, 0]));
    // a flat shield or bow lies just on the ground (its own offset is along its face)
    if (!ch.bow) propL.p.y -= drop * SHIELD_OUT * 0.5;
    f[B.prop_r] = propR; f[B.prop_l] = propL;
    // the string's middle follows the drawing hand, and the arrow sits on it
    const rest = new THREE.Vector3(0, 0, BOW.nock), pull = R.clone().sub(propL.p).applyQuaternion(propL.q.clone().invert());
    const nock = rest.clone().lerp(pull, Math.min(1, Math.max(0, ch.draw ?? 0)));
    f[B.string] = { q: propL.q.clone(), p: propL.p.clone().add(nock.clone().sub(rest).applyQuaternion(propL.q)), s: 1 };
    const at = nock.clone().applyQuaternion(propL.q).add(propL.p), to = new THREE.Vector3(0, 0.02, 0.02).applyQuaternion(propL.q).add(propL.p).sub(at).normalize();
    // or an arrow is carried in the drawing hand, held a third of the way along
    if ((ch.inhand ?? 0) > 0.5) { f[B.arrow] = { q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), wd), p: R.clone().addScaledVector(wd, -0.36), s: 1 }; return f; }
    f[B.arrow] = { q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to), p: at, s: (ch.nocked ?? 0) > 0.5 ? 1 : 0 };
    return f;
  }

  const defs = makeClips(rigMetrics(poser)), frames = [], table = {};
  for (const [name, d] of Object.entries(defs)) {
    const n = Math.round(d.duration * CASTLE_SOLDIERS.fps) + (d.loop ? 0 : 1), start = frames.length;
    for (let k = 0; k < n; k++) {
      const t = d.loop ? (k * d.duration) / n : Math.min(d.duration, k / CASTLE_SOLDIERS.fps);
      const ch = d.sample(t);
      const f = frameOf(ch);
      // one hemisphere from frame to frame, so a game may blend them straight
      if (k) f.forEach((x, i) => { const a = frames[start + k - 1][i].q; if (a.dot(x.q) < 0) x.q.set(-x.q.x, -x.q.y, -x.q.z, -x.q.w); });
      else f.forEach((x) => { if (x.q.w < 0) x.q.set(-x.q.x, -x.q.y, -x.q.z, -x.q.w); });
      frames.push(f);
    }
    // a loop's clock is stretched to whole frames, so its ground speed is what those frames show
    const speed = d.speed ? +((d.speed * d.duration) / (n / CASTLE_SOLDIERS.fps)).toFixed(3) : 0;
    table[name] = { start, frames: n, loop: !!d.loop, speed, events: d.strike != null ? { strike: d.strike } : {} };
  }

  // ---- shade: each kind's levels, standing on guard
  const shade = {};
  for (const [kind, lods] of Object.entries(meshes)) {
    const guard = frames[table[ACTIONS[kind].hold[0]].start];
    shade[kind] = lods.map((m, level) => {
      const nrm = level ? normals(m) : soft(m, J, normals(m));
      const pos = m.verts.map((v) => place(v, guard).toArray());
      const posed = m.verts.map((v, i) => { const t = { p: V3.add(v.p, V3.mul(nrm[i], 0.01)), b: v.b, w: v.w }; return V3.norm(V3.sub(place(t, guard).toArray(), pos[i])); });
      const ao = occlusion(pos, posed, m.tris, CASTLE_SOLDIERS.ao), far = level === 2 ? CASTLE_SOLDIERS.ao.far : 0;
      return { nrm, ao: ao.map((x, i) => Math.max(x, far, m.verts[i].b[0] === B.prop_l && kind !== 'archer' ? CASTLE_SOLDIERS.ao.shield : 0)) };
    });
  }
  return { meshes, shade, frames, table, J, ...pack(meshes, shade, frames, table) };
}

function pack(meshes, shade, frames, table) {
  const chunks = []; let size = 0;
  const push = (buf) => { const offset = size; chunks.push(new Uint8Array(buf)); size += buf.byteLength; const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); size += pad; } return offset; };
  const i16 = (x) => Math.max(-32767, Math.min(32767, Math.round(x))), u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  const kinds = {};
  for (const [kind, lods] of Object.entries(meshes)) {
    kinds[kind] = { ...KINDS[kind], lods: [], actions: ACTIONS[kind] };
    lods.forEach((m, level) => {
      const vb = new DataView(new ArrayBuffer(m.verts.length * 16)), { nrm, ao } = shade[kind][level];
      m.verts.forEach((v, i) => {
        const o = i * 16;
        v.p.forEach((x, k) => vb.setInt16(o + k * 2, i16(x / CASTLE_SOLDIERS.unit), true));
        const w = v.b[0] === v.b[1] ? 255 : u8(v.w);
        vb.setUint8(o + 6, v.b[0]); vb.setUint8(o + 7, v.b[1]);
        nrm[i].forEach((x, k) => vb.setInt8(o + 8 + k, Math.round(x * 127)));
        vb.setUint8(o + 11, w); vb.setUint8(o + 12, u8(ao[i])); vb.setUint8(o + 13, Math.min(255, v.tone));
      });
      const index = new Uint16Array(m.tris.flat());
      kinds[kind].lods.push({ verts: { offset: push(vb.buffer), count: m.verts.length }, index: { offset: push(index.buffer), count: index.length } });
    });
  }
  const pb = new Int16Array(frames.length * BONES.length * 8);
  let o = 0;
  for (const f of frames) for (const t of f) for (const x of [t.q.x * 32767, t.q.y * 32767, t.q.z * 32767, t.q.w * 32767, t.p.x / CASTLE_SOLDIERS.unit, t.p.y / CASTLE_SOLDIERS.unit, t.p.z / CASTLE_SOLDIERS.unit, t.s * 32767]) pb[o++] = i16(x);
  const poses = { offset: push(pb.buffer) };
  const json = { v: CASTLE_SOLDIERS.version, fps: CASTLE_SOLDIERS.fps, unit: CASTLE_SOLDIERS.unit, bones: BONES, frames: frames.length, poses, clips: table, kinds };
  const bin = new Uint8Array(size); let at = 0; for (const c of chunks) { bin.set(c, at); at += c.byteLength; }
  return { json, bin };
}
