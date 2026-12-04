// Football motion: the pure state machine (cross-fades, one-shots handing over, locomotion blends phase-locked to the
// ground speed, facing, events, reach windows) and the real clip library on a dressed player (every action plays, a
// planted foot stays planted at sim speeds, a throw releases, IK reaches its target).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createMotionState, requestAction, stepMotion, blendAt, currentAction, MOTION } from '../src/motion_state.js';
import { loadMotionLibrary, createMotion, setAction, closeLoop } from '../src/motion.js';
import { loadFigureAssets, makeFigure, teamCache, glb } from '../src/figures.js';
import { footballKit, footballOutfit, bodySpec, footballMotionTable, FOOTBALL_ACTIONS, FOOTBALL_ACTION_LABELS, DEFAULT_UNIFORM } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const meta = JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'));
const table = footballMotionTable(meta);

const toy = { clips: { a: { duration: 1, speed: 0, loop: true }, w: { duration: 1, speed: 1.5, loop: true }, r: { duration: 0.6, speed: 4, loop: true }, once: { duration: 0.5, speed: 0, loop: false } },
  actions: { idle: { clip: 'a' }, move: { blend: ['w', 'r'] }, shot: { clip: 'once', once: true, next: 'idle', events: { release: 0.5 }, ik: { hand: 'right', at: [0, 1, 0.5], from: 0, to: 0.5 } } } };

test('state: a new action cross-fades in, weights always sum to 1, the old one drops out', () => {
  const st = createMotionState(toy); requestAction(st, 'idle'); stepMotion(st, 0.1);
  requestAction(st, 'move', { speed: 2, fade: 0.2 });
  for (let k = 0; k < 10; k++) {
    const { samples } = stepMotion(st, 0.05); const sum = samples.reduce((s, x) => s + x.weight, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `weights sum ${sum}`);
  }
  assert.deepEqual(st.entries.map((e) => e.name), ['move']);
  assert.throws(() => requestAction(st, 'moonwalk'), /no motion action "moonwalk"/);
});

test('state: locomotion picks clips by speed and advances by ground distance (no foot slide), keeping phase across speeds', () => {
  assert.deepEqual(blendAt(toy, ['w', 'r'], 1).mix, [['w', 1]]);
  const m = blendAt(toy, ['w', 'r'], 2.75); assert.deepEqual(m.mix.map((x) => x[0]), ['w', 'r']); assert.ok(Math.abs(m.mix[1][1] - 0.5) < 1e-9);
  const st = createMotionState(toy); requestAction(st, 'move', { speed: 4 });
  stepMotion(st, 0.15); // a cycle of 'r' is 4 m/s x 0.6 s = 2.4 m: 0.6 m is a quarter
  assert.ok(Math.abs(st.entries[0].phase - 0.25) < 1e-9);
  requestAction(st, 'move', { speed: 1.5 }); stepMotion(st, 0); assert.ok(Math.abs(st.entries[0].phase - 0.25) < 1e-9, 'a speed change keeps the phase');
});

test('state: a one-shot fires its events once, ends, hands over to next; reach ramps over its window; facing turns at the turn rate', () => {
  const st = createMotionState(toy); requestAction(st, 'shot', { heading: Math.PI / 2 });
  const evs = []; let ik = null;
  for (let k = 0; k < 8; k++) { const r = stepMotion(st, 0.1); evs.push(...r.events.map((e) => e.event)); if (k === 1) ik = r.ik; }
  assert.deepEqual(evs.filter((e) => e === 'release').length, 1); assert.ok(evs.includes('end'));
  assert.equal(currentAction(st), 'idle');
  assert.ok(ik && Math.abs(ik.weight - 0.8) < 1e-6 && ik.hand === 'right', JSON.stringify(ik));
  assert.ok(Math.abs(st.facing - Math.PI / 2) < 1e-9, 'reached the heading');
  const s2 = createMotionState(toy); requestAction(s2, 'idle', { heading: 1 }); stepMotion(s2, 0.05);
  assert.ok(Math.abs(s2.facing - MOTION.turnRate * 0.05) < 1e-9, 'turns no faster than MOTION.turnRate');
});

test('the football table: every action names real clips (or actions), has a label, and the clips cover the motion set', () => {
  for (const [n, a] of Object.entries(FOOTBALL_ACTIONS)) {
    for (const c of [a.clip, ...(a.blend || [])].filter(Boolean)) assert.ok(table.clips[c], `${n}: clip ${c}`);
    if (a.next) assert.ok(FOOTBALL_ACTIONS[a.next], `${n}: next ${a.next}`);
    if (a.upper) assert.ok(FOOTBALL_ACTIONS[a.upper], `${n}: upper ${a.upper}`);
    assert.ok(FOOTBALL_ACTION_LABELS[n], `${n} has a label`);
  }
  for (const want of ['stance2', 'stance3', 'idle', 'jog', 'sprint', 'backpedal', 'shuffle_left', 'cut', 'qb_drop', 'throw', 'handoff', 'catch', 'catch_high', 'catch_low', 'carry',
    'juke', 'spin', 'block_engage', 'block_drive', 'pass_rush', 'tackle_wrap', 'tackle_dive', 'fall', 'get_up', 'celebrate']) assert.ok(FOOTBALL_ACTIONS[want], want);
  for (const c of ['walk', 'jog', 'sprint']) assert.ok(table.clips[c].speed > 0, `${c} has a ground speed`);
  assert.ok(table.clips.sprint.speed > table.clips.jog.speed && table.clips.jog.speed > table.clips.walk.speed);
});

// the real library on a real player
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const libP = (async () => {
  const json = JSON.parse(new TextDecoder().decode(await read(footballKit.motions.gltf)));
  const bin = await read(new URL(json.buffers[0].uri, footballKit.motions.gltf).href); delete json.buffers[0].uri;
  return loadMotionLibrary(await new GLTFLoader().parseAsync(glb(json, bin), ''), table);
})();
async function player(type = 'skill') {
  const f = makeFigure(await assetsP, { spec: bodySpec(type), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 1 }), team: teamCache() });
  return { f, m: createMotion(f, await libP) };
}
const bone = (f, n) => f.skeleton.bones.find((b) => b.name === n);

test('every clip loads (loops closed), and every action plays on a player without NaNs', async () => {
  const lib = await libP;
  for (const n of Object.keys(table.clips)) assert.ok(lib.clips[n], `clip ${n}`);
  assert.ok(Math.abs(lib.clips.jog.duration - table.clips.jog.duration) < 1e-6, 'loop closed at its period');
  const { f, m } = await player();
  for (const a of Object.keys(FOOTBALL_ACTIONS)) {
    setAction(m, a, { speed: 3, heading: 0, target: [0, 1.5, 0.5] });
    for (let k = 0; k < 10; k++) m.update(1 / 30);
    f.root.updateMatrixWorld(true);
    const p = bone(f, 'Head').getWorldPosition(new THREE.Vector3()); assert.ok(Number.isFinite(p.x + p.y + p.z), a);
  }
  assert.ok(closeLoop(new THREE.AnimationClip('x', 1, []), 2).duration === 2);
});

for (const [action, v] of [['run', 3], ['run', 6.5], ['sprint', 8]]) {
  test(`no foot sliding: ${action} at ${v} m/s, the planted foot stays put while the body moves`, async () => {
    const { f, m } = await player(); const dt = 1 / 60; setAction(m, action, { speed: v, heading: 0 });
    for (let k = 0; k < 30; k++) { m.update(dt); f.root.position.z += v * dt; }
    const foot = { LeftToeBase: [], RightToeBase: [] };
    for (let k = 0; k < 90; k++) {
      m.update(dt); f.root.position.z += v * dt; f.root.updateMatrixWorld(true);
      for (const n in foot) foot[n].push(bone(f, n).getWorldPosition(new THREE.Vector3()));
    }
    // frames where a toe is lowest (planted): its ground speed is a small part of the body's
    const slips = [];
    for (const n in foot) {
      const P = foot[n], lo = Math.min(...P.map((p) => p.y));
      for (let k = 1; k < P.length; k++) if (P[k].y < lo + 0.02 && P[k - 1].y < lo + 0.02) slips.push(Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z) / dt);
    }
    slips.sort((a, b) => a - b); const med = slips[Math.floor(slips.length / 2)];
    if (process.env.SHOW_COST) console.log(action, v, slips.length, med.toFixed(3));
    assert.ok(slips.length > 5 && med < 0.2 * v, `median planted-foot speed ${med.toFixed(2)} m/s at ${v} m/s`);
  });
}

test('a throw releases once at its moment, then the player goes back to idle; a catch reaches the ball', async () => {
  const { f, m } = await player('qb'); setAction(m, 'throw', { heading: 0 });
  const evs = []; for (let k = 0; k < 90; k++) evs.push(...m.update(1 / 30).events.map((e) => e.event));
  assert.equal(evs.filter((e) => e === 'release').length, 1); assert.equal(currentAction(m.state), 'idle');
  const c = await player('skill'), target = [0.0, 1.55, 0.5]; setAction(c.m, 'catch', { heading: 0, target });
  let best = Infinity;
  for (let k = 0; k < 36; k++) {
    c.m.update(1 / 30); c.f.root.updateMatrixWorld(true);
    const h = bone(c.f, 'RightHand').getWorldPosition(new THREE.Vector3()); best = Math.min(best, h.distanceTo(new THREE.Vector3(-0.09, 1.55, 0.5)));
  }
  assert.ok(best < 0.08, `right hand came within ${best.toFixed(3)} m of the ball`);
});

test('every body type keeps its feet on the ground through a crouch (clips scaled to the body\'s hip height)', async () => {
  for (const type of ['lineman', 'skill', 'back']) {
    const { f, m } = await player(type); setAction(m, 'stance3', {});
    for (let k = 0; k < 30; k++) m.update(1 / 30);
    f.root.updateMatrixWorld(true);
    const toe = Math.min(bone(f, 'LeftToeBase').getWorldPosition(new THREE.Vector3()).y, bone(f, 'RightToeBase').getWorldPosition(new THREE.Vector3()).y);
    assert.ok(toe > -0.03 && toe < 0.08, `${type}: toes at ${toe.toFixed(3)} m in a three-point stance`);
  }
});

test('state: an upper-body one-shot over locomotion (a swim move on the run) hands the action over to next when it ends', () => {
  const t2 = { clips: { ...toy.clips }, actions: { ...toy.actions, rush: { blend: ['w', 'r'] }, arms: { clip: 'once', once: true }, swim: { blend: ['w', 'r'], upper: 'arms', next: 'rush' } } };
  const st = createMotionState(t2); requestAction(st, 'swim', { speed: 3 });
  const masks = stepMotion(st, 0.1).samples.map((s) => s.mask); assert.ok(masks.includes('upper') && masks.includes('lower'));
  for (let k = 0; k < 6; k++) stepMotion(st, 0.1);
  assert.equal(currentAction(st), 'rush');
});

test('state: a one-shot asked for every frame plays once: after it hands over, asking again keeps the next (a slide stays down)', () => {
  const st = createMotionState(toy);
  const seen = [];
  for (let k = 0; k < 30; k++) { requestAction(st, 'shot'); seen.push(currentAction(st)); stepMotion(st, 0.05); }
  // shot (0.5 s), then idle for good: never back to shot
  assert.equal(seen.findIndex((c, i) => i > 0 && c === 'shot' && seen[i - 1] === 'idle'), -1, seen.join(','));
  assert.equal(currentAction(st), 'idle');
  // restart replays it; asking for something else first, then the one-shot again, plays it again
  requestAction(st, 'shot', { restart: true }); assert.equal(currentAction(st), 'shot');
  for (let k = 0; k < 12; k++) stepMotion(st, 0.05);
  requestAction(st, 'idle'); stepMotion(st, 0.05); requestAction(st, 'shot'); assert.equal(currentAction(st), 'shot');
});

test('state: `from` starts a one-shot that far into its clip (a loop ignores it), and its next starts from the top', () => {
  const st = createMotionState(toy); requestAction(st, 'shot', { from: 0.3 });
  const s = stepMotion(st, 0.05).samples.find((x) => x.clip === 'once');
  assert.ok(Math.abs(s.time - 0.35) < 1e-9, `${s.time}`);
  const l = createMotionState(toy); requestAction(l, 'idle', { from: 0.3 });
  assert.ok(Math.abs(stepMotion(l, 0.05).samples[0].time - 0.05) < 1e-9);
  const n = createMotionState({ ...toy, actions: { ...toy.actions, idle: { clip: 'once', once: true } } }); requestAction(n, 'shot', { from: 0.45 });
  stepMotion(n, 0.1); stepMotion(n, 0.01);
  assert.equal(currentAction(n), 'idle'); assert.ok(n.entries[n.entries.length - 1].t < 0.05);
});
