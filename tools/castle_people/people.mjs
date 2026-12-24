// The bake in memory: meshes for the four kinds at three levels, every clip posed on the engine's rig, the flag's cloth
// worked out frame by frame, ambient occlusion, and the two files' contents. bake.mjs writes them.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { readFigureAssets } from '../../src/figures.js';
import { createPoser } from '../../src/motion_author.js';
import { rigMetrics } from '../../src/gaits.js';
import { CASTLE_PEOPLE as C } from '../../kits/castle/soldiers/people/config.js';
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { createMesh, sword, shield, V3 } from '../castle_soldiers/gear.js';
import { body, fist, crown } from '../castle_soldiers/body.mjs';
import { occlusion } from '../castle_soldiers/ao.mjs';
import { hat } from '../castle_soldiers/gear.js';
import { normals, place, sag } from '../castle_soldiers/army.mjs';
import { townBody } from './body.mjs';
import { mallet, sack, timber, greatHelm, cloak, knife, scabbard, pole, flag } from './gear.mjs';
import { clips as makeClips, ACTIONS } from './poses.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = async (p) => { const b = readFileSync(new URL(p, ROOT)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const v3 = (a) => new THREE.Vector3(...a);
export const KINDS = { worker: { height: 1.95, radius: 0.32 }, woman: { height: 1.9, radius: 0.34 }, captain: { height: 2.9, radius: 0.43 }, banner: { height: 4.9, radius: 0.43 } };
export const BONES = [...C.bones, ...C.gear];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
/** How far in front of the fist the shield's middle sits; where the load rides from the left shoulder. */
const SHIELD_OUT = 0.075, SHIELD_SIDE = 0.13, LOAD_AT = [0.015, 0.14, 0.02];

/** One kind's mesh at one level, gear and all. Gear verts are in their own bone's space. */
export function personMesh(J, kind, level) {
  const m = createMesh();
  if (kind === 'worker' || kind === 'woman') {
    townBody(m, J, B, level, kind);
    const props = m.verts.length;
    if (kind === 'worker') { mallet(m, level, B.prop_r); timber(m, level, B.prop_l); } else { mallet(m, Math.max(1, level), B.prop_r); sack(m, level, B.prop_l); }
    for (const v of m.verts.slice(props)) v.p = V3.mul(v.p, C.propScale);
    if (kind === 'worker') knife(m, level, B.Hips);
    return m;
  }
  body(m, J, B, level, kind === 'captain' ? 'sword' : 'spear');
  const c = crown(J);
  if (kind === 'captain') {
    greatHelm(m, level, B.Head, c.top, c.z, B.Spine1); cloak(m, B, level); sword(m, level, B.prop_r);
    const from = m.verts.length; shield(m, level, B.prop_l, 'cross'); for (let i = from; i < m.verts.length; i++) { m.verts[i].p[2] += SHIELD_OUT; m.verts[i].p[0] += SHIELD_SIDE; }
  } else {
    hat(m, level, 'kettle', B.Head, c.top, c.z); scabbard(m, level, B.Hips); pole(m, level, B.pole); flag(m, level, [B.pole, B.flag1, B.flag2, B.flag3]);
  }
  // an officer stands over his men: everything of him, and (in the bake) all he does, the same amount larger
  for (const v of m.verts) v.p = V3.mul(v.p, C.officerScale);
  return m;
}

/** Where separate lofts meet at a shoulder or an elbow their normals are shared out, so the joint reads as one piece. */
const SOFT = { joints: ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'], reach: 0.12, near: 0.055 };
function soften(m, J, nrm) {
  const at = m.verts.map((v, i) => i).filter((i) => m.verts[i].b[0] < C.bones.length && SOFT.joints.some((j) => Math.hypot(...V3.sub(m.verts[i].p, J[j])) < SOFT.reach));
  const out = [...nrm];
  for (const i of at) {
    let sum = [0, 0, 0];
    for (const j of at) { const d = Math.hypot(...V3.sub(m.verts[i].p, m.verts[j].p)); if (d < SOFT.near && V3.dot(nrm[i], nrm[j]) > 0) sum = V3.add(sum, V3.mul(nrm[j], 1 - d / SOFT.near)); }
    out[i] = V3.norm(sum);
  }
  return out;
}
/** How far a flag's normals lean up, so that the cloth is bright from either side and not only toward the sun. */
const FLAG_UP = 2.6;

const basis = (y, z) => { const Y = v3(y).normalize(), Z = v3(z).addScaledVector(Y, -v3(z).dot(Y)).normalize(), X = Y.clone().cross(Z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };

/** The flag's three moving columns, from where the pole's piece stands: each column is carried on from the last, back and
 *  down by the wind and rippled to the sides; its up stays the pole's, so the cloth never leaves the pole. */
function cloth(piece, ch, lie) {
  const F = C.flag, U = new THREE.Vector3(0, 1, 0).applyQuaternion(piece.q), mid = F.top - 0.02 - F.height / 2, L = F.length / 3;
  const wind = ch.wind ?? 0.2, phase = ch.phase ?? 0, size = (ch.wave ?? 1) * (1 - lie);
  // downwind: behind him, square to the pole; on the ground, off to the side
  // (a little down as well, so a pole levelled straight ahead still has somewhere for its cloth to hang)
  const back = new THREE.Vector3(lie, -0.3 * (1 - lie), -1 + lie); back.addScaledVector(U, -back.dot(U)).normalize();
  const side = new THREE.Vector3().crossVectors(U, back).normalize();
  // levelled, the pole takes the cloth with it: it streams back toward the butt and rises, instead of hanging
  const tilt = (1 - Math.max(0, U.y)) * (1 - lie);
  const trail = U.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.75, 0)).normalize();
  // the pole is round: roll it so that its own -z is downwind, and the hoist's cloth (which rides on it) agrees with the rest
  piece.q.copy(basis(U.toArray(), back.clone().negate().toArray()));
  let at = new THREE.Vector3(0, mid, 0).applyQuaternion(piece.q).add(piece.p);
  const down = F.sag * (1 - wind) ** 1.3 * (1 - lie);
  return [1, 2, 3].map((k) => {
    const yaw = F.ripple * size * (0.45 + 0.2 * k) * Math.sin(phase - (k * F.waves * Math.PI) / 3);
    const flat = back.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(side, Math.sin(yaw));
    const way = flat.clone().lerp(trail, Math.min(1, tilt * 1.6)).normalize();
    flat.copy(way).addScaledVector(U, -way.dot(U)).normalize();
    const drop = Math.min(0.95, down * (0.7 + 0.2 * k)) * (1 - Math.min(1, tilt * 1.6));
    at = at.clone().addScaledVector(way, L * Math.sqrt(1 - drop * drop));
    at.y -= L * drop;
    at.y = Math.max(0.03 + (Math.abs(U.y) * F.height) / 2 + F.floor * (1 - lie), at.y); // never under the ground, nor near it while he stands
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(U, flat.clone().negate()), U, flat.clone().negate()));
    return { q, p: at.clone().sub(new THREE.Vector3(0, mid, -k * L).applyQuaternion(q)), s: piece.s };
  });
}

export async function bakePeople() {
  const assets = await readFigureAssets({ body: C.body, read, textures: false });
  const poser = createPoser(assets.skeleton), J = poser.neutralJoints();
  const bindQ = {}, bindP = {};
  for (const n of C.bones) { const b = poser.bones[n]; bindQ[n] = b.getWorldQuaternion(new THREE.Quaternion()); bindP[n] = b.getWorldPosition(new THREE.Vector3()); }
  const meshes = Object.fromEntries(Object.keys(KINDS).map((k) => [k, [0, 1, 2].map((l) => personMesh(J, k, l))]));
  // the body alone, to find how low a pose reaches
  const bare = createMesh(); body(bare, J, B, 0, 'spear'); { const c = crown(J); hat(bare, 0, 'kettle', B.Head, c.top, c.z); }
  // (the officers also rest on the captain's cloak, so that it is never under the ground)
  const cloaked = createMesh(); cloak(cloaked, B, 0); { const c = crown(J); greatHelm(cloaked, 0, B.Head, c.top, c.z, B.Spine1); }
  const rests = [...bare.verts, ...cloaked.verts];
  // townsfolk share their falls, so both lie on what reaches lowest: the woman's gown
  const gown = meshes.woman[0].verts.filter((v) => v.b[0] < B.prop_r);
  const fists = { R: v3(fist(J, 'Right')), L: v3(fist(J, 'Left')) };

  /** The skinning transforms of the pose the channels ask for. */
  function frameOf(ch, officer) {
    poser.pose(ch);
    const f = [];
    for (const n of C.bones) {
      const b = poser.bones[n], q = b.getWorldQuaternion(new THREE.Quaternion()).multiply(bindQ[n].clone().invert());
      f.push({ q, p: b.getWorldPosition(new THREE.Vector3()).sub(bindP[n].clone().applyQuaternion(q)), s: 1 });
    }
    const drop = Math.min(1, Math.max(0, ch.drop ?? 0)), lie = Math.min(1, Math.max(0, ch.lie ?? 0));
    // turn a fist about its wrist so the grip (its +z in the bind pose) lies along `axis`
    const grip = (side, name, axis) => {
      const t = f[B[name]], wrist = bindP[name].clone().applyQuaternion(t.q).add(t.p), now = new THREE.Vector3(0, 0, 1).applyQuaternion(t.q);
      if (axis) {
        const turn = new THREE.Quaternion().setFromUnitVectors(now, axis.clone().normalize());
        t.q.premultiply(new THREE.Quaternion().slerp(turn, 1 - drop));
        t.p.copy(wrist).sub(bindP[name].clone().applyQuaternion(t.q));
      }
      return fists[side].clone().applyQuaternion(t.q).add(t.p);
    };
    const wd = ch.wpn && v3(ch.wpn).normalize(), up = ch.shdUp && v3(ch.shdUp).normalize(), pd = ch.pole ? v3(ch.pole).normalize() : up;
    const R = grip('R', 'RightHand', wd), L = grip('L', 'LeftHand', officer ? pd : up);
    let low = Infinity; const p = new THREE.Vector3();
    for (const v of officer ? rests : bare.verts) low = Math.min(low, place(v, f, p).y);
    const dy = lie * (CASTLE_SOLDIERS.rest - low) + (1 - lie) * Math.max(0, -low - 0.02);
    for (const t of f) t.p.y += dy;
    R.y += dy; L.y += dy;
    // the soldiers' falls leave the limbs loose: let them down, and lift him clear of anything that then goes under
    if (ch.slack !== undefined && !officer) {
      sag(f, bindP, B, Math.min(1, Math.max(0, ch.slack)), lie);
      let under = 0; for (const v of gown) under = Math.min(under, place(v, f, p).y + 0.022);
      for (const t of f) t.p.y -= under;
      R.copy(fists.R).applyQuaternion(f[B.RightHand].q).add(f[B.RightHand].p); L.copy(fists.L).applyQuaternion(f[B.LeftHand].q).add(f[B.LeftHand].p);
    }
    const hipsX = poser.bones.Hips.getWorldPosition(new THREE.Vector3());
    const gear = (from, q, to, toQ, s = 1) => ({ p: from.clone().lerp(to, drop), q: q.clone().slerp(toQ, drop), s });
    const hidden = () => ({ p: new THREE.Vector3(hipsX.x, hipsX.y, hipsX.z), q: new THREE.Quaternion(), s: 0 });
    let propR = hidden(), propL = hidden(), staff = hidden();
    if (officer) {
      const w = wd ?? new THREE.Vector3(0, 1, 0), u = up ?? new THREE.Vector3(0, 1, 0);
      const ref = Math.abs(w.x) > 0.8 ? [0, -0.6 * Math.sign(w.x), 1] : [1, 0, 0];
      propR = gear(R, basis(w.toArray(), ref), new THREE.Vector3(hipsX.x - 0.62, 0.036, hipsX.z + 0.05), basis([0.12, 0, 1], [0, 1, 0]));
      propL = gear(L, basis(u.toArray(), ch.shd ?? [0, 0, 1]), new THREE.Vector3(hipsX.x + 0.64, 0.03, hipsX.z), basis([0.3, 0, 1], [0, 1, 0]));
      propL.p.y -= drop * SHIELD_OUT * 0.5;
      const dir = pd ?? new THREE.Vector3(0, 1, 0);
      // the pole lands beside him, pointing on ahead
      staff = gear(L, basis(dir.toArray(), [0, -0.3, 1].map((x, i) => (Math.abs(dir.z) > 0.9 && i === 1 ? 1 : x))), new THREE.Vector3(hipsX.x + 0.72, 0.045, hipsX.z - 0.4), basis([0.1, 0, 1], [0, 1, 0]));
    } else {
      if ((ch.tool ?? 0) > 0.5 && wd) propR = { p: R.clone(), q: basis(wd.toArray(), [1, 0, 0]), s: 1 };
      if ((ch.load ?? 0) > 0.5) {
        const chest = f[B.Spine1].q, sh = bindP.LeftArm.clone().applyQuaternion(f[B.LeftArm].q).add(f[B.LeftArm].p);
        propL = { p: sh.add(v3(LOAD_AT).applyQuaternion(chest)), q: chest.clone(), s: 1 };
      }
    }
    f[B.prop_r] = propR; f[B.prop_l] = propL; f[B.pole] = staff;
    cloth(staff, ch, drop).forEach((x, i) => { f[B[`flag${i + 1}`]] = x; });
    if (officer) for (const t of f) t.p.multiplyScalar(C.officerScale);
    return f;
  }

  const M = rigMetrics(poser), defs = makeClips(M), frames = [], table = {};
  const officerClips = new Set([...Object.values(ACTIONS.captain), ...Object.values(ACTIONS.banner)].flat());
  for (const [name, d] of Object.entries(defs)) {
    if (!Object.values(ACTIONS).some((a) => Object.values(a).some((l) => l.includes(name)))) continue;
    const n = Math.round(d.duration * C.fps) + (d.loop ? 0 : 1), start = frames.length;
    for (let k = 0; k < n; k++) {
      const t = d.loop ? (k * d.duration) / n : Math.min(d.duration, k / C.fps);
      const f = frameOf(d.sample(t), officerClips.has(name));
      if (k) f.forEach((x, i) => { const a = frames[start + k - 1][i].q; if (a.dot(x.q) < 0) x.q.set(-x.q.x, -x.q.y, -x.q.z, -x.q.w); });
      else f.forEach((x) => { if (x.q.w < 0) x.q.set(-x.q.x, -x.q.y, -x.q.z, -x.q.w); });
      frames.push(f);
    }
    const speed = d.speed ? +((d.speed * (officerClips.has(name) ? C.officerScale : 1) * d.duration) / (n / C.fps)).toFixed(3) : 0;
    table[name] = { start, frames: n, loop: !!d.loop, speed, events: d.strike != null ? { strike: d.strike } : {} };
  }
  // ---- shade: each kind's levels standing; what hides in that pose (load, mallet) is shaded by itself
  const shade = {};
  for (const [kind, lods] of Object.entries(meshes)) {
    const guard = frames[table[ACTIONS[kind].hold[0]].start];
    shade[kind] = lods.map((m, level) => {
      const flat = level ? normals(m) : soften(m, J, normals(m));
      const flags = new Set([B.flag1, B.flag2, B.flag3]);
      const isFlag = (v) => flags.has(v.b[0]) || (v.b[0] === B.pole && (v.tone === C.tone.flag || v.tone === C.tone.device));
      const nrm = flat.map((n, i) => (isFlag(m.verts[i]) ? V3.norm(V3.add(n, [0, FLAG_UP, 0])) : n));
      const hid = (v) => guard[v.b[0]].s === 0;
      const posedPos = m.verts.map((v) => (hid(v) ? v3(v.p).add(new THREE.Vector3(3, 3, 0)).toArray() : place(v, guard).toArray()));
      const posedNrm = m.verts.map((v, i) => { if (hid(v)) return nrm[i]; const t = { p: V3.add(v.p, V3.mul(nrm[i], 0.01)), b: v.b, w: v.w }; return V3.norm(V3.sub(place(t, guard).toArray(), posedPos[i])); });
      const ao = occlusion(posedPos, posedNrm, m.tris, CASTLE_SOLDIERS.ao), far = level === 2 ? CASTLE_SOLDIERS.ao.far : 0;
      return { nrm, ao: ao.map((x, i) => { const v = m.verts[i]; return Math.max(x, far, isFlag(v) ? 1 : 0, kind === 'captain' && v.b[0] === B.prop_l ? CASTLE_SOLDIERS.ao.shield : 0); }) };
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
        v.p.forEach((x, k) => vb.setInt16(o + k * 2, i16(x / C.unit), true));
        const w = v.b[0] === v.b[1] ? 255 : u8(v.w);
        vb.setUint8(o + 6, v.b[0]); vb.setUint8(o + 7, v.b[1]);
        nrm[i].forEach((x, k) => vb.setInt8(o + 8 + k, Math.round(x * 127)));
        vb.setUint8(o + 11, w); vb.setUint8(o + 12, u8(ao[i])); vb.setUint8(o + 13, v.tone);
      });
      const index = new Uint16Array(m.tris.flat());
      kinds[kind].lods.push({ verts: { offset: push(vb.buffer), count: m.verts.length }, index: { offset: push(index.buffer), count: index.length } });
    });
  }
  const pb = new Int16Array(frames.length * BONES.length * 8);
  let o = 0;
  for (const f of frames) for (const t of f) for (const x of [t.q.x * 32767, t.q.y * 32767, t.q.z * 32767, t.q.w * 32767, t.p.x / C.unit, t.p.y / C.unit, t.p.z / C.unit, t.s * 32767]) pb[o++] = i16(x);
  const poses = { offset: push(pb.buffer) };
  const json = { v: C.version, fps: C.fps, unit: C.unit, bones: BONES, frames: frames.length, poses, clips: table, kinds };
  const bin = new Uint8Array(size); let at = 0; for (const c of chunks) { bin.set(c, at); at += c.byteLength; }
  return { json, bin };
}
