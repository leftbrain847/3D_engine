// The lancer's bake, in memory: meshes at three levels, every clip posed (horse from its GLB, rider on the engine's rig),
// the skinning transforms, ambient occlusion and the two files' contents. bake.mjs writes them.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { readFigureAssets } from '../../src/figures.js';
import { createPoser } from '../../src/motion_author.js';
import { createMesh, spear, shield, hat, loft, ring, V3 } from '../castle_soldiers/gear.js';
import { body, fist, crown } from '../castle_soldiers/body.mjs';
import { occlusion } from '../castle_soldiers/ao.mjs';
import { normals } from '../castle_soldiers/army.mjs';
import { CASTLE_CAVALRY as C } from '../../kits/castle/soldiers/cavalry/config.js';
import { ACTIONS, clips as makeClips, fallHorse, fallRider } from './poses.js';
import { gallopFrame, step } from './gallop.mjs';
import { readHorse, weld, decimate, addHide, addTack, farHorse, mould } from './horse.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = async (p) => { const b = readFileSync(new URL(p, ROOT)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const v3 = (a) => new THREE.Vector3(...a);
const D2R = Math.PI / 180;
export const BONES = [...C.horseBones, ...C.riderBones, ...C.gear];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const SHIELD_OUT = 0.075;
export const KIND = { height: 2.6, radius: 0.55 };
const HOOVES = ['fhoof_L', 'fhoof_R', 'hhoof_L', 'hhoof_R'];
const euler = ([p, y, r]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p * D2R, y * D2R, r * D2R, 'YXZ'));
const basis = (y, z) => { const Y = v3(y).normalize(), Z = v3(z).addScaledVector(Y, -v3(z).dot(Y)).normalize(), X = Y.clone().cross(Z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };

/** A flat strap through points, each wholly on its own bone: [[p, bone], ...], `across` its width's direction. */
function strap(m, pts, width, across) {
  const ids = pts.map(([p, bone]) => [-0.5, 0.5].map((s) => m.verts.push({ p: [p[0] + across[0] * s * width, p[1] + across[1] * s * width, p[2] + across[2] * s * width], n: [Math.sign(p[0]) || 1, 0, 0], b: [bone, bone], w: 1, tone: C.tone.strap }) - 1));
  for (let i = 0; i + 1 < ids.length; i++) { const [a, b] = ids[i], [c, d] = ids[i + 1]; m.tris.push([a, c, d], [a, d, b], [a, d, c], [a, b, d]); }
}

/** Near only: the reins from the bit along the neck to the bridle hand (its own bone, to let go in a fall), and the
 *  stirrups on their leathers, hung from the saddle to the rider's feet. */
function tackle(m, J, level) {
  if (level) return;
  const hand = fist(J, 'Left');
  for (const s of [-1, 1]) {
    strap(m, [[[0.095 * s, 1.415, 1.285], B.head], [[0.2 * s, 1.56, 0.74], B.neck3], [hand, B.rein]], 0.045, [0, 1, 0]);
    const foot = J[`${s > 0 ? 'Left' : 'Right'}Foot`];
    const low = [foot[0], foot[1] - 0.085, foot[2] + 0.06], iron = B[`iron_${s > 0 ? 'l' : 'r'}`];
    strap(m, [[[low[0] + 0.02 * s, low[1] + 0.55, low[2] - 0.08], iron], [[low[0] + 0.085 * s, low[1] + 0.14, low[2]], iron], [[low[0] + 0.085 * s, low[1], low[2]], iron]], 0.05, [0, 0, 1]);
    strap(m, [[[low[0] + 0.09 * s, low[1], low[2]], iron], [[low[0] - 0.09 * s, low[1], low[2]], iron]], 0.09, [0, 0, 1]);
  }
}

/** A small flag under the lance's point: two faces. */
function pennon(m, level) {
  if (level === 2) return;
  for (const s of [-1, 1]) {
    const v = (p) => m.verts.push({ p, n: [s, 0, 0], b: [B.prop_r, B.prop_r], w: 1, tone: C.tone.pennon }) - 1;
    const a = v([0.004 * s, 1.34, 0]), b = v([0.004 * s, 1.08, 0]), c = v([0.004 * s, 1.2, -0.42]);
    m.tris.push(s > 0 ? [a, c, b] : [a, b, c]);
  }
}

/** The whole lancer at one level. */
export function lancerMesh(horse, J, level) {
  const m = createMesh(), full = horse.shaped[0];
  if (level === 2) {
    const at = Object.fromEntries(Object.keys(horse.rest).map((n) => [n, new THREE.Vector3().setFromMatrixPosition(horse.rest[n]).toArray()]));
    farHorse(m, at, B);
  } else {
    addTack(m, full, B, level);
  }
  horse.riderFrom = m.verts.length;
  body(m, J, B, level, 'spear');
  const c = crown(J);
  hat(m, level, 'cone', B.Head, c.top, c.z);
  horse.gearFrom = m.verts.length;
  tackle(m, J, level);
  const lance = m.verts.length;
  if (level === 2) loft(m, [ring([0, -0.98, 0], [0, 1, 0], 0.112, 0.112, { tone: C.tone.pennon, skin: [[B.prop_r, 1]] }), ring([0, 1.75, 0], [0, 1, 0], 0.068, 0.068, { tone: C.tone.pennon, skin: [[B.prop_r, 1]] })], 3, { cap: [false, false] });
  else {
    spear(m, level, B.prop_r);
    for (let i = lance; i < m.verts.length; i++) { m.verts[i].p[0] *= C.lance[level]; m.verts[i].p[2] *= C.lance[level]; }
  }
  pennon(m, level);
  const from = m.verts.length; shield(m, level, B.prop_l);
  for (let i = from; i < m.verts.length; i++) { m.verts[i].p = m.verts[i].p.map((x) => x * C.shield); m.verts[i].p[2] += SHIELD_OUT; }
  // toy colours: the man and his gear near the full team colour, like the coat under him
  for (let i = horse.riderFrom; i < m.verts.length; i++) m.verts[i].tone = Math.round(m.verts[i].tone + (255 - Math.min(255, m.verts[i].tone)) * C.lift);
  for (let i = horse.riderFrom; i < horse.gearFrom; i++) if (m.verts[i].b[0] === B.Hips) m.verts[i].tone = C.seatTone;
  if (level === 2) return m;
  // the hide takes what the cap leaves (never more than asked), so a richer soldier body cannot push a level over; it
  // goes in first, ahead of the rider, so the ranges above stay true
  const hide = createMesh();
  addHide(hide, horse.hide(level, Math.min(C.hide[level], C.triCaps[level] - C.spare[level] - m.tris.length)), B);
  const n = hide.verts.length;
  horse.riderFrom += n; horse.gearFrom += n;
  return { hideCount: n, verts: [...hide.verts, ...m.verts], tris: [...hide.tris, ...m.tris.map((t) => t.map((i) => i + n))] };
}

export function place(v, frame, out = new THREE.Vector3()) {
  const one = (bone) => { const t = frame[bone]; return v3(v.p).multiplyScalar(t.s).applyQuaternion(t.q).add(t.p); };
  out.copy(one(v.b[0]));
  if (v.b[1] !== v.b[0] && v.w < 1) out.multiplyScalar(v.w).add(one(v.b[1]).multiplyScalar(1 - v.w));
  return out;
}

export async function bakeCavalry() {
  const assets = await readFigureAssets({ body: C.body, read, textures: false });
  const poser = createPoser(assets.skeleton), J = poser.neutralJoints();
  const bindQ = {}, bindP = {};
  for (const n of C.riderBones) { const b = poser.bones[n]; bindQ[n] = b.getWorldQuaternion(new THREE.Quaternion()); bindP[n] = b.getWorldPosition(new THREE.Vector3()); }
  const horse = await readHorse(new URL(C.horse.glb, ROOT));
  const welded = weld(horse.mesh(C.horse.mesh));
  horse.shaped = [mould(welded, horse.rest), mould(welded, horse.rest, C.mould.farther)];
  const cost = (v) => C.protect[v.w.reduce((a, b) => (b[1] > a[1] ? b : a))[0]] ?? 1;
  horse.hide = (level, target) => decimate(horse.shaped[level], target, cost);
  const meshes = [0, 1, 2].map((l) => lancerMesh(horse, J, l));
  const near = meshes[0];
  lancerMesh(horse, J, 0); // leaves riderFrom / gearFrom at the near level's
  const horseVerts = near.verts.slice(0, horse.riderFrom), riderVerts = near.verts.slice(horse.riderFrom, horse.gearFrom);

  const joints = Object.fromEntries(Object.entries(horse.rest).map(([n, m]) => [n, new THREE.Vector3().setFromMatrixPosition(m)]));
  const inv = Object.fromEntries(Object.entries(horse.rest).map(([n, m]) => [n, m.clone().invert()]));
  const pelvisRest = new THREE.Vector3().setFromMatrixPosition(horse.rest.pelvis);
  const seatBind = new THREE.Vector3().setFromMatrixPosition(horse.rest.back).add(v3(C.seat.at));
  const fists = { R: v3(fist(J, 'Right')), L: v3(fist(J, 'Left')) };

  /** The horse's skinning transforms; `move` is laid over the whole horse (shift, roll, pitch). */
  function horseFrame(gait, t, turns, move = {}) {
    const world = horse.pose(gait, t, (n) => (turns[n] ? euler(turns[n]) : null));
    const all = new THREE.Matrix4();
    if (move.roll || move.pitch) { // about a line near the ground under the flank it lands on
      const pivot = new THREE.Vector3(Math.sign(move.roll || 1) * -0.12, 0.55, 0);
      all.makeTranslation(pivot.x, pivot.y, pivot.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler((move.pitch ?? 0) * D2R, 0, (move.roll ?? 0) * D2R, 'ZXY')))).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    }
    const shift = v3(move.shift ?? [0, 0, 0]);
    return C.horseBones.map((n) => {
      const m = all.clone().multiply(world[n]).multiply(inv[n]), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      m.decompose(p, q, s);
      // the trunk moves over planted legs: the upper body shifts fully, each joint below a share of it
      const share = /hoof|pastern/.test(n) ? 0 : /cannon/.test(n) ? 0.2 : /radius|tibia/.test(n) ? 0.6 : 1;
      p.addScaledVector(shift, share);
      return { q, p, s: 1 };
    });
  }

  const lowest = (verts, f, p = new THREE.Vector3()) => { let low = Infinity; for (const v of verts) low = Math.min(low, place(v, f, p).y); return low; };

  /** The rider posed by channels in the world; returns his bones' transforms and fists. */
  function riderFrame(ch) {
    poser.pose(ch);
    const f = [];
    for (const n of C.riderBones) { const b = poser.bones[n], q = b.getWorldQuaternion(new THREE.Quaternion()).multiply(bindQ[n].clone().invert()); f[B[n]] = { q, p: b.getWorldPosition(new THREE.Vector3()).sub(bindP[n].clone().applyQuaternion(q)), s: 1 }; }
    return f;
  }
  function grip(f, side, name, axis, k) {
    const t = f[B[name]], wrist = bindP[name].clone().applyQuaternion(t.q).add(t.p), now = new THREE.Vector3(0, 0, 1).applyQuaternion(t.q);
    t.q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, axis.clone().normalize()), k));
    t.p.copy(wrist).sub(bindP[name].clone().applyQuaternion(t.q));
    return fists[side].clone().applyQuaternion(t.q).add(t.p);
  }

  /** Channels of a rider in the saddle: seat at `hip`, legs round the barrel into the stirrups. */
  function saddle(r, hip) {
    const [sx, sy, sz] = C.stirrup, at = (o) => [hip.x + o[0], hip.y + o[1], hip.z + o[2]];
    const [p, b, c] = r.lean, hips = at(r.hips);
    return { hips, pelvis: [p, r.twist * 0.2, 0], back: [b, r.twist * 0.4, 0], spine: [0, r.twist * 0.2, 0], chest: [c, r.twist * 0.2, 0],
      neck: [r.look[0] * 0.4, -r.twist * 0.4 + r.look[1] * 0.5, 0], head: [r.look[0] * 0.6 - (p + b) * 0.3, -r.twist * 0.4 + r.look[1] * 0.5, 0],
      footL: at([sx, -sy + 0.078, sz - 0.04]), footR: at([-sx, -sy + 0.078, sz - 0.04]), soleL: [10, 14, 1], soleR: [10, -14, 1],
      legL: [58, 34, 16], legR: [58, 34, 16], kneeL: 68, kneeR: 68, legs: 1, gripL: 1, gripR: 1,
      handL: [hips[0] + r.handL[0], hips[1] + r.handL[1], hips[2] + r.handL[2]], handR: [hips[0] + r.handR[0], hips[1] + r.handR[1], hips[2] + r.handR[2]],
      poleL: [0.8, -0.7, -0.3], poleR: r.poleR };
  }
  const bit = v3([0, 1.415, 1.285]);
  const seatOf = (hf) => seatBind.clone().applyQuaternion(hf[B.back].q).add(hf[B.back].p);

  function gearOf(f, wpn, shdUp, shd, drop, lay) {
    const wd = v3(wpn).normalize(), up = v3(shdUp).normalize();
    const R = grip(f, 'R', 'RightHand', wd, 1 - drop), L = grip(f, 'L', 'LeftHand', up, 1 - drop);
    const mixT = (from, q, to, toQ) => ({ p: from.clone().lerp(to, drop), q: q.clone().slerp(toQ, drop), s: 1 });
    f[B.prop_r] = mixT(R, basis(wd.toArray(), Math.abs(wd.x) > 0.8 ? [0, 0, 1] : [1, 0, 0]), lay.lance, basis([0.14, 0, 1], [1, 0, 0]));
    f[B.prop_l] = mixT(L, basis(up.toArray(), shd), lay.shield, basis([0.3, 0, 1], [0, 1, 0]));
    f[B.prop_l].p.y -= drop * SHIELD_OUT * 0.5;
  }

  const defs = makeClips(horse), frames = [], table = {}, planted = {};
  const hoofVerts = HOOVES.map((n) => horseVerts.filter((v) => v.b[0] === B[n] && v.p[1] < 0.09));

  /** One frame of a ridden clip. */
  function ridden(d, t) {
    // standing is made here from the stand clip's first pose (its own 8 s does not loop in ours)
    const run = d.gait === 'gallop';
    const hf = run ? gallopFrame(joints, t / d.duration) : horseFrame(d.gait, d.gait === 'stand' ? 0 : t, d.horse(t), { shift: d.shift?.(t), pitch: d.pitch?.(t) });
    // the hooves set the height: the engine's clips plant them, folding bones must not sink them
    const low = Math.min(...hoofVerts.map((h) => lowest(h, hf)));
    const dy = run ? 0 : -low; // the gallop is made standing on the ground, and floats
    for (const x of hf) x.p.y += dy;
    const r = d.rider(t), hip = seatOf(hf).add(new THREE.Vector3(0, C.seat.hips, 0));
    const f = riderFrame(saddle(r, hip));
    hf.forEach((x, i) => { f[i] = x; });
    gearOf(f, r.wpn, r.shdUp, r.shd, 0, { lance: new THREE.Vector3(), shield: new THREE.Vector3() });
    f[B.rein] = f[B.LeftHand];
    f[B.iron_l] = f[B.LeftFoot]; f[B.iron_r] = f[B.RightFoot];
    return f;
  }

  function falling(kind, t) {
    const w = fallHorse(kind, t);
    const hf = horseFrame('stand', 0, w.turns, { roll: w.roll, pitch: w.pitch });
    // the carcass rests on the ground, never in it
    const low = lowest(horseVerts, hf), k = Math.min(1, t / 0.5);
    const dy = Math.max(-low, 0) + (low > 0 ? -(low - C.rest) * k : 0);
    for (const x of hf) x.p.y += dy;
    const stand = ridden(defs.hold, 0);
    const from = seatOf(stand.slice(0, C.horseBones.length)).add(new THREE.Vector3(0, C.seat.hips, 0));
    const ch = fallRider(kind, t, from.toArray());
    const f = riderFrame(ch);
    hf.forEach((x, i) => { f[i] = x; });
    const off = Math.min(1, Math.max(0, (t - 0.12) / 0.7));
    const lay = kind === 'fall_thrown'
      ? { lance: new THREE.Vector3(-1.72, 0.072, 0.3), shield: new THREE.Vector3(-0.42, 0.03, 1.35) }
      : { lance: new THREE.Vector3(-2.45, 0.072, -0.4), shield: new THREE.Vector3(-1.75, 0.03, 0.95) };
    gearOf(f, [-0.3, 1, 0.3], [0, 1, 0.2], [0.85, 0, 0.5], off * off * (3 - 2 * off), lay);
    for (const i of [B.prop_r, B.prop_l]) f[i].p.y += Math.sin(Math.PI * off) * 0.25;
    // he lets go: the reins' free end drops back along the horse's jaw
    const held = f[B.LeftHand], loose = Math.min(1, t / 0.45), hand = fists.L, slack = bit.clone().applyQuaternion(f[B.head].q).add(f[B.head].p).sub(hand);
    f[B.rein] = { q: held.q.clone().slerp(new THREE.Quaternion(), loose), p: held.p.clone().lerp(slack, loose), s: 1 };
    // the stirrups are lost under the fallen horse
    for (const bone of ['iron_l', 'iron_r']) f[B[bone]] = { q: new THREE.Quaternion(), p: v3([0, 0.05, 0]), s: t < 0.2 ? 1 : 0 };
    if (t < 0.2) { f[B.iron_l] = f[B.LeftFoot]; f[B.iron_r] = f[B.RightFoot]; }
    // the man lies on the ground, never in it
    const rl = lowest(riderVerts, f), lie = Math.min(1, Math.max(0, (t - 0.6) / 0.4));
    const ry = lie * (C.rest - rl) + (1 - lie) * Math.max(0, -rl - 0.02);
    for (const n of C.riderBones) f[B[n]].p.y += ry;
    return f;
  }

  for (const name of Object.values(ACTIONS).flat()) {
    const d = defs[name], duration = d ? d.duration : C.seconds.fall, loop = !!d?.loop;
    const n = Math.round(duration * C.fps) + (loop ? 0 : 1), start = frames.length;
    for (let k = 0; k < n; k++) {
      const t = loop ? (k * duration) / n : Math.min(duration, k / C.fps);
      const f = d ? ridden(d, t) : falling(name, t);
      f.forEach((x, i) => { const a = k ? frames[start + k - 1][i].q : null; if (a ? a.dot(x.q) < 0 : x.q.w < 0) x.q.set(-x.q.x, -x.q.y, -x.q.z, -x.q.w); });
      frames.push(f);
    }
    const speed = d?.speed ? +((d.speed * d.duration) / (n / C.fps)).toFixed(3) : 0;
    table[name] = { start, frames: n, loop, speed, events: d?.strike != null ? { strike: d.strike } : {} };
    // which hooves the engine's own horse has on the ground, frame by frame (from its joints, before any folding)
    if (d?.gait === 'gallop') planted[name] = Array.from({ length: n }, (_, k) => HOOVES.map((h) => (step(k / n, C.gallop.start[h]).down ? 1 : 0)));
    else if (d && d.gait !== 'stand') planted[name] = Array.from({ length: n }, (_, k) => {
      const w = horse.pose(d.gait, (k * duration) / n);
      return HOOVES.map((h) => (new THREE.Vector3().setFromMatrixPosition(w[h]).y - new THREE.Vector3().setFromMatrixPosition(horse.rest[h]).y < 0.012 ? 1 : 0));
    });
  }

  // ---- shade, standing on guard. Normals: the hide keeps the horse's own; the rest is worked out from the faces
  const guard = frames[table.hold.start];
  const shade = meshes.map((m) => {
    const made = normals(m), nrm = m.verts.map((v, i) => v.n ?? made[i]);
    const pos = m.verts.map((v) => place(v, guard).toArray());
    const out = m.verts.map((v, i) => V3.norm(V3.sub(place({ p: V3.add(v.p, V3.mul(nrm[i], 0.01)), b: v.b, w: v.w }, guard).toArray(), pos[i])));
    const ao = occlusion(pos, out, m.tris, C.ao);
    // the hide's shade is evened over its neighbours, so no patch of it reads as a flat plane
    for (let pass = 0; pass < 2; pass++) {
      const sum = ao.map(() => 0), count = ao.map(() => 0);
      for (const t of m.tris) for (const i of t) for (const j of t) { sum[i] += ao[j]; count[i]++; }
      for (let i = 0; i < (m.hideCount ?? 0); i++) if (count[i]) ao[i] = sum[i] / count[i];
    }
    return { nrm, ao };
  });
  const anchors = { seat: seatBind.toArray(), hips: J.Hips, hipLift: C.seat.hips };
  return { meshes, shade, frames, table, planted, anchors, pelvisRest, ...pack(meshes, shade, frames, table, { anchors, planted }) };
}

function pack(meshes, shade, frames, table, extra) {
  const chunks = []; let size = 0;
  const push = (buf) => { const offset = size; chunks.push(new Uint8Array(buf)); size += buf.byteLength; const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); size += pad; } return offset; };
  const i16 = (x) => Math.max(-32767, Math.min(32767, Math.round(x))), u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  const lods = meshes.map((m, level) => {
    const vb = new DataView(new ArrayBuffer(m.verts.length * 16)), { nrm, ao } = shade[level];
    m.verts.forEach((v, i) => {
      const o = i * 16;
      v.p.forEach((x, k) => vb.setInt16(o + k * 2, i16(x / C.unit), true));
      vb.setUint8(o + 6, v.b[0]); vb.setUint8(o + 7, v.b[1]);
      nrm[i].forEach((x, k) => vb.setInt8(o + 8 + k, Math.round(x * 127)));
      vb.setUint8(o + 11, v.b[0] === v.b[1] ? 255 : Math.max(1, u8(v.w))); vb.setUint8(o + 12, u8(ao[i])); vb.setUint8(o + 13, v.tone);
    });
    const index = new Uint16Array(m.tris.flat());
    return { verts: { offset: push(vb.buffer), count: m.verts.length }, index: { offset: push(index.buffer), count: index.length } };
  });
  const pb = new Int16Array(frames.length * BONES.length * 8);
  let o = 0;
  for (const f of frames) for (let b = 0; b < BONES.length; b++) { const t = f[b]; for (const x of [t.q.x * 32767, t.q.y * 32767, t.q.z * 32767, t.q.w * 32767, t.p.x / C.unit, t.p.y / C.unit, t.p.z / C.unit, t.s * 32767]) pb[o++] = i16(x); }
  const poses = { offset: push(pb.buffer) };
  const json = { v: C.version, fps: C.fps, unit: C.unit, bones: BONES, frames: frames.length, poses, clips: table, kinds: { cavalry: { ...KIND, lods, actions: ACTIONS } }, ...extra };
  const bin = new Uint8Array(size); let at = 0; for (const c of chunks) { bin.set(c, at); at += c.byteLength; }
  return { json, bin };
}
