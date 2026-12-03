// Planted feet and lean: the pure decisions (stance by the clips' contact windows or by height, lock and release,
// blends, the ground, lean math) and the layers on a dressed player (a planted toe holds still on a circle and on the
// captured walk, jog and run, the hand-keyed stance plants, the body leans into the turn, no toe goes through the
// ground, layers switch off by detail level or per figure). SHOW_COST=1 prints the per-figure cost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { MOTION } from '../src/motion_state.js';
import { createFoot, inContact, inWindow, windowContact, trackGround, stepFoot, footTarget, createLean, leanTarget, stepLean } from '../src/motion_layers.js';
import { AUTHOR } from '../src/motion_author.js';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { footballKit, footballMotionTable, footballOutfit, bodySpec, DEFAULT_UNIFORM } from '../kits/football/index.js';

const P = MOTION.plant, L = MOTION.lean, dt = 1 / 60;

test('stance: low and still is contact; a planted foot holds up to heightOff (hysteresis); fast vertical motion is not', () => {
  assert.equal(inContact(0.01, 0, false, P), true);
  assert.equal(inContact(P.heightOn + 0.005, 0, false, P), false);
  assert.equal(inContact(P.heightOn + 0.005, 0, true, P), true, 'a planted foot stays planted between on and off');
  assert.equal(inContact(P.heightOff + 0.005, 0, true, P), false);
  assert.equal(inContact(0.01, P.vyMax * 1.2, false, P), false, 'a foot coming down fast has not landed yet');
});

test('ground height: follows the toe down at once, rises no faster than groundRise', () => {
  const f = createFoot();
  assert.equal(trackGround(f, 0.08, dt, P), 0); assert.equal(trackGround(f, 0.07, dt, P), 0); assert.equal(f.ground, 0.07);
  const h = trackGround(f, 0.4, 1, P); assert.ok(Math.abs(f.ground - (0.07 + P.groundRise)) < 1e-12); assert.ok(Math.abs(h - (0.4 - 0.07 - P.groundRise)) < 1e-12);
});

test('lock: plants where the toe landed, holds while the animated toe drifts, blends in and out, lets go on lift', () => {
  const f = createFoot();
  let t = stepFoot(f, { toe: [1, 0.08, 2], height: 0, vy: 0, floor: 0.07 }, dt, P);
  assert.equal(f.reason, 'plant'); assert.deepEqual(t.at, [1, 0.08, 2]); assert.ok(Math.abs(t.weight - dt / P.blendIn) < 1e-12);
  for (let k = 0; k < 5; k++) t = stepFoot(f, { toe: [1, 0.08, 2 + 0.02 * k], height: 0.005, vy: 0, floor: 0.07 }, dt, P);
  assert.equal(t.weight, 1); assert.deepEqual(t.at, [1, 0.08, 2], 'the lock holds');
  assert.deepEqual(footTarget([1, 0.08, 2.1], t), [1, 0.08, 2], 'fully locked: the toe goes to the lock');
  t = stepFoot(f, { toe: [1, 0.2, 2.15], height: 0.12, vy: 0.5 }, dt, P);
  assert.equal(f.reason, 'lift'); assert.equal(f.planted, false); assert.ok(Math.abs(t.weight - (1 - dt / P.blendOut)) < 1e-12, 'blends out');
  const mid = footTarget([1, 0.2, 2.15], t); assert.ok(mid[2] > 2 && mid[2] < 2.15, 'half way while blending out');
  for (let k = 0; k < 20; k++) t = stepFoot(f, { toe: [1, 0.3, 2.3], height: 0.2, vy: 0 }, dt, P);
  assert.equal(t.weight, 0); assert.equal(t.at, null);
});

test('lock: lets go when dragged past maxSlip and stays free until the step lifts; a teleport drops it at once', () => {
  const f = createFoot();
  stepFoot(f, { toe: [0, 0.08, 0], height: 0, vy: 0 }, dt, P);
  stepFoot(f, { toe: [0, 0.08, P.maxSlip + 0.01], height: 0, vy: 0 }, dt, P);
  assert.equal(f.reason, 'slip'); assert.equal(f.planted, false);
  stepFoot(f, { toe: [0, 0.08, P.maxSlip + 0.02], height: 0, vy: 0 }, dt, P);
  assert.equal(f.planted, false, 'no re-plant in the same step');
  stepFoot(f, { toe: [0, 0.3, 0.5], height: 0.2, vy: 1 }, dt, P);
  stepFoot(f, { toe: [0, 0.08, 0.9], height: 0, vy: 0 }, dt, P);
  assert.equal(f.planted, true, 'the next step plants');
  const t = stepFoot(f, { toe: [5, 0.08, 5], height: 0, vy: 0, jump: true }, dt, P);
  assert.equal(f.reason, 'jump'); assert.equal(t.weight, 0);
});

test('lock: a foot landing while the last lock blends out lands where it is shown; nothing goes below the floor', () => {
  const f = createFoot();
  for (let k = 0; k < 5; k++) stepFoot(f, { toe: [0, 0.08, 0], height: 0, vy: 0 }, dt, P);
  stepFoot(f, { toe: [0, 0.2, 0.2], height: 0.2, vy: 0 }, dt, P); // lift: weight 1 - dt/blendOut
  const w = f.weight; stepFoot(f, { toe: [0, 0.08, 0.3], height: 0, vy: 0, floor: 0.07 }, dt, P);
  assert.equal(f.reason, 'plant'); assert.ok(Math.abs(f.at[2] - 0.3 * (1 - w)) < 1e-12, `lands at the shown spot ${f.at[2]}`);
  const g = createFoot(); stepFoot(g, { toe: [0, 0.02, 0], height: 0, vy: 0, floor: 0.07 }, dt, P);
  assert.equal(g.at[1], 0.07, 'the lock sits on the floor');
  assert.equal(footTarget([0, 0.01, 0], { at: null, weight: 0 }, 0.07)[1], 0.07, 'a free foot is lifted out of the ground');
});

test('contact windows: a window across a loop\'s seam, the leg clips voting by weight, upper-body clips left out, none -> null', () => {
  assert.equal(inWindow(0.95, [0.9, 0.1]), true); assert.equal(inWindow(0.05, [0.9, 0.1]), true); assert.equal(inWindow(0.5, [0.9, 0.1]), false);
  assert.equal(inWindow(0.2, [0.1, 0.3]), true); assert.equal(inWindow(0.35, [0.1, 0.3]), false);
  const clips = { a: { duration: 1, loop: true, contact: { left: [[0, 0.3]], right: [[0.5, 0.8]] } }, b: { duration: 2, loop: true, contact: { left: [[0.1, 0.4]], right: [[0.6, 0.9]] } },
    once: { duration: 1, loop: false, contact: { left: [[0, 1]], right: [[0.5, 1]] } }, bare: { duration: 1, loop: true } };
  assert.equal(windowContact([{ clip: 'a', time: 0.2, weight: 1, mask: 'all' }], clips, 'left', P), true);
  assert.equal(windowContact([{ clip: 'a', time: 1.2, weight: 1, mask: 'all' }], clips, 'left', P), true, 'a loop wraps its time');
  assert.equal(windowContact([{ clip: 'a', time: 0.2, weight: 1, mask: 'all' }], clips, 'right', P), false);
  // a at 0.35 (left up) and b at 0.7 of 2 s (0.35: left down): the heavier decides
  assert.equal(windowContact([{ clip: 'a', time: 0.35, weight: 0.7, mask: 'all' }, { clip: 'b', time: 0.7, weight: 0.3, mask: 'all' }], clips, 'left', P), false);
  assert.equal(windowContact([{ clip: 'a', time: 0.35, weight: 0.3, mask: 'all' }, { clip: 'b', time: 0.7, weight: 0.7, mask: 'all' }], clips, 'left', P), true);
  assert.equal(windowContact([{ clip: 'once', time: 5, weight: 1, mask: 'all' }], clips, 'right', P), true, 'a finished one-shot holds its last frame');
  assert.equal(windowContact([{ clip: 'a', time: 0.6, weight: 1, mask: 'lower' }, { clip: 'once', time: 0, weight: 1, mask: 'upper' }], clips, 'left', P), false, 'an upper-body clip has no say');
  assert.equal(windowContact([{ clip: 'bare', time: 0.2, weight: 1, mask: 'all' }], clips, 'left', P), null, 'no windows: the height test decides');
  assert.equal(windowContact([{ clip: 'bare', time: 0.2, weight: 0.6, mask: 'all' }, { clip: 'a', time: 0.2, weight: 0.4, mask: 'all' }], clips, 'left', { ...P, windows: 0.5 }), null, 'too little of the weight has windows');
  assert.equal(windowContact([], clips, 'left', P), null);
});

test('lock: the clips\' windows decide over the height test (a toe high in its window plants; a low one out of it does not)', () => {
  const f = createFoot();
  stepFoot(f, { toe: [0, 0.2, 0], height: 0.15, vy: 2, contact: true }, dt, P);
  assert.equal(f.reason, 'plant'); assert.deepEqual(f.at, [0, 0.2, 0]);
  stepFoot(f, { toe: [0, 0.08, 0.1], height: 0, vy: 0, contact: false }, dt, P);
  assert.equal(f.reason, 'lift', 'out of its window the foot lets go, however low');
  const g = createFoot(); stepFoot(g, { toe: [0, 0.08, 0], height: 0, vy: 0, contact: null }, dt, P);
  assert.equal(g.planted, true, 'null: the height test');
});

test('lean: into the turn (atan(v w / g) x side), forward with acceleration, capped both ways', () => {
  const t = leanTarget(6, 0.5, 0, L);
  assert.ok(Math.abs(t.side - Math.atan(3 / L.g) * L.side) < 1e-12 && t.side > 0, 'turning left leans left');
  assert.ok(leanTarget(6, -0.5, 0, L).side < 0, 'turning right leans right');
  assert.equal(leanTarget(9, 3, 0, L).side, L.maxSide); assert.equal(leanTarget(9, -3, 0, L).side, -L.maxSide);
  assert.equal(leanTarget(0, 3, 0, L).side, 0, 'standing still: no lean');
  assert.ok(leanTarget(3, 0, 2, L).forward > 0); assert.equal(leanTarget(3, 0, 50, L).forward, L.maxForward); assert.equal(leanTarget(3, 0, -50, L).forward, -L.maxBack);
  assert.equal(leanTarget(50, 1, 0, L).side, leanTarget(L.maxSpeed, 1, 0, L).side, 'speed capped');
});

test('lean: smoothed toward the target; turn rate from the facing (wrapping at pi), acceleration from the speed', () => {
  const l = createLean(); stepLean(l, { speed: 6, facing: 0 }, dt, L);
  assert.equal(l.side, 0);
  stepLean(l, { speed: 6, facing: 0.02 }, dt, L);
  const want = leanTarget(6, 0.02 / dt, 0, L).side, k = 1 - Math.exp(-dt / L.smooth);
  assert.ok(Math.abs(l.side - want * k) < 1e-12);
  for (let i = 0; i < 120; i++) stepLean(l, { speed: 6, facing: 0.02 * (i + 2) }, dt, L);
  assert.ok(Math.abs(l.side - want) < 1e-3, 'settles at the target');
  const w = createLean(); stepLean(w, { speed: 6, facing: Math.PI - 0.01 }, dt, L); stepLean(w, { speed: 6, facing: -Math.PI + 0.01 }, dt, L);
  assert.ok(w.side > 0 && w.side < L.maxSide, 'a left turn across pi is a small left turn');
  const a = createLean(); stepLean(a, { speed: 0, facing: 0 }, dt, L); stepLean(a, { speed: 0.1, facing: 0 }, dt, L);
  assert.ok(a.forward > 0, 'speeding up leans forward');
  const d = createLean(); stepLean(d, { speed: 6, turnRate: 1, accel: 0 }, 0, L); assert.equal(d.side, 0, 'dt 0 changes nothing');
});

// on a real player
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assetsP = readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const libP = readMotionLibrary(footballKit.motions.gltf, table, { read });
async function player(o = {}, type = 'skill') {
  const f = makeFigure(await assetsP, { spec: bodySpec(type), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 1 }), team: teamCache(), level: o.level ?? 0 });
  return { f, m: createMotion(f, await libP, o) };
}
const bone = (f, n) => f.skeleton.bones.find((b) => b.name === n);
const TOES = ['LeftToeBase', 'RightToeBase'];
/** Run a circle (radius R, speed v, turning left) for n frames; per frame the toes' world positions and planted flags. */
function circle(f, m, n, v = 6, R = 5) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (v / R) * k * dt; m.setAction('run', { speed: v, heading: a }); f.root.position.set(R * (1 - Math.cos(a)), f.ground, R * Math.sin(a)); m.update(dt);
    out.push({ toes: TOES.map((t) => bone(f, t).getWorldPosition(new THREE.Vector3())), planted: ['left', 'right'].map((s) => m.feet[s].planted && m.feet[s].weight >= 1), head: bone(f, 'Head').getWorldPosition(new THREE.Vector3()), a });
  }
  return out;
}

test('on a player: running a circle, a planted toe holds still (and slides without the layer); the body leans into the turn', async () => {
  const on = await player(), off = await player({ plant: false, lean: false });
  const A = circle(on.f, on.m, 200), B = circle(off.f, off.m, 200);
  const held = [];
  for (let k = 31; k < A.length; k++) for (const i of [0, 1]) if (A[k].planted[i] && A[k - 1].planted[i]) held.push(A[k].toes[i].distanceTo(A[k - 1].toes[i]) / dt);
  held.sort((a, b) => a - b);
  if (process.env.SHOW_COST) console.log("circle: planted frames", held.length, "median planted-toe speed", held[held.length >> 1]);
  assert.ok(held.length > 40, `planted frames: ${held.length}`);
  assert.ok(held[held.length >> 1] < 0.05, `median planted-toe speed ${held[held.length >> 1]} m/s`);
  // without the layer, the same lowest frames slide (the reference the layer improves on)
  const lo = Math.min(...B.flatMap((r) => r.toes.map((p) => p.y))), slid = [];
  for (let k = 31; k < B.length; k++) for (const i of [0, 1]) if (B[k].toes[i].y < lo + 0.015 && B[k - 1].toes[i].y < lo + 0.015) slid.push(B[k].toes[i].distanceTo(B[k - 1].toes[i]) / dt);
  slid.sort((a, b) => a - b); assert.ok(slid[slid.length >> 1] > 0.2, `without planting the toe slides ${slid[slid.length >> 1]} m/s`);
  // lean: the head is inside the circle (to the runner's left) compared with no lean
  const r = A[150], q = B[150], left = new THREE.Vector3(Math.cos(r.a), 0, -Math.sin(r.a));
  const inward = r.head.clone().sub(q.head).dot(left);
  assert.ok(inward > 0.15, `head leans into the turn by ${inward.toFixed(3)} m`);
  assert.ok(Math.abs(on.m.lean.side - L.maxSide) < 0.02, `lean ${on.m.lean.side} at its cap (6 m/s on a 5 m circle)`);
  // the ground: no toe lower than the lowest the clips put it
  const floor = Math.min(...B.flatMap((x) => x.toes.map((p) => p.y)));
  for (const x of A) for (const p of x.toes) assert.ok(p.y > floor - 0.005, `toe at ${p.y} below ${floor}`);
  // nor does the lean lift a planted toe off it (the lean pivots at the ground under the body, not under each foot)
  const hy = []; for (const x of A) x.toes.forEach((p, i) => { if (x.planted[i]) hy.push(p.y - floor); }); hy.sort((a, b) => a - b); if (process.env.SHOW_COST) console.log("planted toe over ground: median", hy[hy.length >> 1].toFixed(3), "max", hy[hy.length - 1].toFixed(3));
  assert.ok(hy[hy.length >> 1] < 0.02 && hy[Math.floor(hy.length * 0.95)] < 0.04, `planted toes float: median ${hy[hy.length >> 1]}`);
});

test('on a player: a cut (a sharp heading change) keeps every bone finite and the feet on or above the ground', async () => {
  // the ground: the toe joint's own radius (AUTHOR.radius: the sole under it on the turf), and never below where the
  // clips themselves put it (the same cut without the layers)
  const cut = (p) => {
    const { f, m } = p, v = 6, ys = []; let x = 0, z = 0;
    for (let k = 0; k < 150; k++) {
      const h = k < 60 ? 0 : 1.2; m.setAction('run', { speed: v, heading: h }); x += Math.sin(m.state.facing) * v * dt; z += Math.cos(m.state.facing) * v * dt; f.root.position.set(x, f.ground, z); m.update(dt);
      for (const b of f.skeleton.bones) assert.ok(b.quaternion.toArray().every(Number.isFinite) && b.position.toArray().every(Number.isFinite), `${b.name} at frame ${k}`);
      ys.push(TOES.map((t) => bone(f, t).getWorldPosition(new THREE.Vector3()).y));
    }
    return ys;
  };
  const on = cut(await player()), off = cut(await player({ plant: false, lean: false })), floor = Math.min(...off.flat());
  on.forEach((y, k) => y.forEach((t, i) => {
    assert.ok(t >= AUTHOR.radius[TOES[i]], `frame ${k}: ${TOES[i]} at ${t.toFixed(3)} m, its sole under the turf`);
    assert.ok(t > floor - 0.005, `frame ${k}: ${TOES[i]} at ${t.toFixed(3)} m, below the clips' lowest ${floor.toFixed(3)}`);
  }));
});

/** Run straight at speed v for n frames (dt); per frame the toes and whether each is fully locked. */
function straight(f, m, n, v, action = 'run') {
  const out = []; let z = 0;
  for (let k = 0; k < n; k++) { m.setAction(action, { speed: v, heading: 0 }); z += v * dt; f.root.position.set(0, f.ground, z); m.update(dt); out.push({ toes: TOES.map((t) => bone(f, t).getWorldPosition(new THREE.Vector3())), planted: ['left', 'right'].map((s) => m.feet[s].planted && m.feet[s].weight >= 1) }); }
  return out;
}

test('on a player: the captured walk, jog and run plant each foot for most of its stance, and a planted toe holds still', async () => {
  const meta = JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')).clips;
  for (const [clip, v] of [['walk', meta.walk.speed], ['jog', meta.jog.speed], ['run', meta.run.speed]]) {
    const { f, m } = await player(), A = straight(f, m, 240, v), held = [];
    const stance = (w) => w.reduce((s, [a, b]) => s + ((b - a + 1) % 1 || 1), 0);
    for (let k = 61; k < A.length; k++) for (const i of [0, 1]) if (A[k].planted[i] && A[k - 1].planted[i]) held.push(A[k].toes[i].distanceTo(A[k - 1].toes[i]) / dt);
    held.sort((a, b) => a - b);
    // locked for at least 70% of the frames the clip has the foot down (the lock blends in over MOTION.plant.blendIn)
    const want = 0.7 * (stance(meta[clip].contact.left) + stance(meta[clip].contact.right)) * (A.length - 61);
    if (process.env.SHOW_COST) console.log(clip, held.length, want.toFixed(0), held[Math.floor(held.length * 0.9)]);
    assert.ok(held.length > want, `${clip}: ${held.length} locked frames, want ${want.toFixed(0)}`);
    assert.ok(held[Math.floor(held.length * 0.9)] < 0.05, `${clip}: 90% of locked frames under 0.05 m/s (${held[Math.floor(held.length * 0.9)]})`);
  }
});

test('on a player: the hand-keyed stances plant both feet and hold them', async () => {
  for (const [type, action] of [['lineman', 'stance3'], ['skill', 'stance2']]) {
    const { f, m } = await player({}, type); f.root.position.set(0, f.ground, 0);
    for (let k = 0; k < 40; k++) { m.setAction(action, {}); m.update(dt); }
    assert.ok(m.feet.left.planted && m.feet.right.planted && m.feet.left.weight === 1 && m.feet.right.weight === 1, `${type} ${action}: both feet planted`);
    const before = TOES.map((t) => bone(f, t).getWorldPosition(new THREE.Vector3()));
    for (let k = 0; k < 20; k++) { m.setAction(action, {}); m.update(dt); }
    TOES.forEach((t, i) => assert.ok(bone(f, t).getWorldPosition(new THREE.Vector3()).distanceTo(before[i]) < 0.005, `${type} ${action}: ${t} holds`));
  }
});

test('on a player: layers off per figure, and by detail level (MOTION.plant.maxLevel, MOTION.lean.maxLevel)', async () => {
  const a = await player({ plant: false, lean: false }); circle(a.f, a.m, 60);
  assert.equal(a.m.feet.left.planted || a.m.feet.right.planted, false); assert.equal(a.m.lean.side, 0);
  const far = await player({ level: MOTION.plant.maxLevel + 1 }); circle(far.f, far.m, 60);
  assert.equal(far.m.feet.left.planted || far.m.feet.right.planted, false, 'no planting past maxLevel');
  assert.ok(far.m.lean.side > 0, 'lean still on at level 2');
  const near = await player(); circle(near.f, near.m, 60); near.m.layers.plant = false; near.m.update(dt);
  assert.equal(near.m.feet.left.weight + near.m.feet.right.weight, 0, 'switching off later drops the locks');
});

test('cost: the layers on 22 players stay small (SHOW_COST=1 prints ms per figure per frame)', async () => {
  const time = async (o) => {
    const ps = []; for (let i = 0; i < 22; i++) ps.push(await player(o));
    for (const p of ps) circle(p.f, p.m, 10);
    const t0 = performance.now(); for (const p of ps) circle(p.f, p.m, 60); return (performance.now() - t0) / (22 * 60);
  };
  const base = await time({ plant: false, lean: false }), all = await time({}), leanOnly = await time({ plant: false });
  if (process.env.SHOW_COST) console.log(`motion per figure per frame: ${base.toFixed(3)} ms; + lean ${(leanOnly - base).toFixed(3)} ms; + plant ${(all - leanOnly).toFixed(3)} ms`);
  // timing under a parallel test run is noisy: a loose absolute bound here, the numbers in README come from SHOW_COST=1
  assert.ok(all < 5, `layers ${all.toFixed(3)} ms per figure per frame (mixer alone ${base.toFixed(3)} ms)`);
});
