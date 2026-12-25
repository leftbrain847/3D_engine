// The football work set (kits/football/motion/work.js): every clip bakes, passes the motion checker, stays in joint
// limits, and every action names clips and follow-ups that exist. The baked motions.gltf set is untouched by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFigureAssets } from '../src/figures.js';
import { readMotionLibrary } from '../src/motion.js';
import { bakeInto } from '../src/motion_bake.js';
import { keyedClip, mirrorKeyed, limitsOf, isAngleChannel, keyTracks, createPoser, footContacts } from '../src/motion_author.js';
import { createMotionChecker } from '../src/motion_check.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { withFootballWork, FOOTBALL_WORK, WORK_CLIP_NAMES } from '../kits/football/motion/work.js';
import { BASE_POSE, OVERLAP, HOLD } from '../kits/football/motion/keys.js';
import { RUN_WORK, RUN_LOOPS } from '../kits/football/motion/work_run.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const base = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const lib = withFootballWork(base, assets.skeleton, { bakeInto, keyedClip, mirrorKeyed });

test('adds its clips and actions, and leaves the library it was given alone', () => {
  for (const n of WORK_CLIP_NAMES) { assert.ok(lib.clips[n], n); assert.equal(base.clips[n], undefined, `${n} would replace a baked clip`); }
  assert.equal(new Set(WORK_CLIP_NAMES).size, WORK_CLIP_NAMES.length);
  for (const [n, a] of Object.entries(FOOTBALL_WORK.actions)) {
    assert.equal(base.table.actions[n], undefined, `${n} would replace a football action`);
    for (const c of [a.clip, ...(a.blend || [])].filter(Boolean)) assert.ok(lib.clips[c], `${n}: clip ${c}`);
    for (const x of [a.next, a.upper].filter(Boolean)) assert.ok(lib.table.actions[x], `${n}: ${x}`);
  }
});

test('every authored angle is inside its joint limits', () => {
  for (const k of FOOTBALL_WORK.keyed) for (const [ch, tr] of Object.entries(keyTracks(k.keys, { ...BASE_POSE, ...k.base }))) {
    const lim = isAngleChannel(ch) && limitsOf(ch); if (!lim) continue;
    for (const v of tr.v) v.forEach((x, i) => { if (lim[i]) assert.ok(x >= lim[i][0] && x <= lim[i][1], `${k.name} ${ch}[${i}] = ${x}`); });
  }
});

test('every clip passes the motion checker', () => {
  const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry });
  for (const n of WORK_CLIP_NAMES) assert.deepEqual(ck.check(lib.clips[n], lib.table.clips[n]).fails, [], n);
});

// run work
const runKeys = (n) => FOOTBALL_WORK.keyed.find((k) => k.name === n);
const sampled = (n, t) => keyedClip(n === 'plant_r' ? mirrorKeyed(runKeys('plant_l'), 'plant_r') : runKeys(n), { base: BASE_POSE }).sample(t);

test('plant_l breaks to his left off a right foot planted wide, and plant_r is its mirror', () => {
  const k = runKeys('plant_l');
  const load = sampled('plant_l', 0.19), stride = sampled('plant_l', 0.43);
  assert.ok(load.footR[0] <= -0.4, `outside foot ${load.footR[0]}`);
  assert.ok(load.hips[1] < 0.8, `hips ${load.hips[1]}`);
  assert.ok(load.pelvis[2] < 0 && load.back[2] < 0, 'leans to his left');
  assert.ok(stride.hips[0] > 0.1 && stride.hips[0] > load.hips[0] + 0.2, 'the hips travel left');
  for (let t = 0; t <= k.duration; t += 0.05) {
    const l = sampled('plant_l', t), r = sampled('plant_r', t);
    assert.ok(Math.abs(l.hips[0] + r.hips[0]) < 1e-9 && Math.abs(l.footR[0] + r.footL[0]) < 1e-9, `mirror at ${t.toFixed(2)}`);
  }
});

test('brake drops the hips low and behind the planted feet', () => {
  const ch = sampled('brake', 0.35);
  assert.ok(ch.hips[1] < 0.84, `hips ${ch.hips[1]}`);
  assert.ok(ch.hips[2] < (ch.footL[2] + ch.footR[2]) / 2 - 0.2, `hips ${ch.hips[2]} behind the feet`);
});

test('chop_feet and ready hold a low base', () => {
  const chop = FOOTBALL_WORK.loops.find((c) => c.name === 'chop_feet');
  for (let k = 0; k < 20; k++) {
    assert.ok(chop.sample((k / 20) * chop.duration).hips[1] < 0.9);
    assert.ok(sampled('ready', (k / 20) * 1.6).hips[1] < 0.9);
  }
});

test('the backpedal run takes its speed in a longer stride, and the set steps keep both hands up', () => {
  const quick = lib.table.clips.backpedal_quick, slow = lib.table.clips.backpedal;
  assert.equal(quick.speed, 4.2);
  assert.ok(quick.speed * quick.duration > slow.speed * slow.duration, 'longer stride');
  for (const n of ['set_slide_left', 'set_slide_right', 'set_step_up']) assert.equal(FOOTBALL_WORK.actions[n].ik.hand, 'both', n);

// ---- ball work ----
});

import { BALL_WORK, BALL_LOOPS, BALL_ACTIONS } from '../kits/football/motion/work_ball.js';

const poser = createPoser(assets.skeleton);
const ballDef = (name) => { const k = BALL_WORK.find((c) => c.name === name || c.mirror === name); return keyedClip(k.name === name ? k : mirrorKeyed(k, name), { base: BASE_POSE, lag: OVERLAP }); };
/** Where a bone is (body space) t seconds into a ball clip. */
const boneAt = (name, t, bone) => { poser.pose(ballDef(name).sample(t)); return poser.bones[bone].getWorldPosition(poser.bones[bone].position.clone()).clone(); };
const THROWS = ['throw_set', 'throw_back', 'throw_run_arms', 'throw_across_arms', 'throw_open_arms'];
const releaseOf = (name) => BALL_ACTIONS[name].events.release * ballDef(name).duration;

test('every throw lets go at the hand\'s best speed forward, early, above the shoulder and going more forward than down', () => {
  for (const n of THROWS) {
    const t = releaseOf(n), h = 1 / 120;
    assert.ok(t >= 0.1 && t < 0.15, `${n} releases at ${t}`);
    const speed = (at) => boneAt(n, at + h, 'RightHand').sub(boneAt(n, at - h, 'RightHand')).divideScalar(2 * h);
    let peak = 0; for (let u = h; u <= 0.25; u += 1 / 60) peak = Math.max(peak, speed(u).z);
    const v = speed(t), over = boneAt(n, t, 'RightHand').y - boneAt(n, t, 'RightArm').y;
    assert.ok(v.z >= 0.8 * peak, `${n}: ${v.z} m/s forward at release, peak ${peak}`);
    assert.ok(v.z > -v.y, `${n}: ${-v.y} m/s down, ${v.z} forward`);
    assert.ok(over >= 0.05, `${n}: hand ${over} m over the shoulder`);
  }
});

test('every catch ends with the ball in the left arm, where carry holds it', () => {
  for (const n of ['toe_tap_l', 'toe_tap_r', 'catch_turn_l', 'catch_turn_r']) {
    assert.equal(BALL_ACTIONS[n].next, 'carry', n);
    const end = ballDef(n).duration, hand = boneAt(n, end, 'LeftHand');
    const off = Math.hypot(hand.x - HOLD.tuckL[0], hand.y - HOLD.tuckL[1], hand.z - HOLD.tuckL[2]);
    assert.ok(off <= 0.15, `${n}: left hand ${off} m off the tuck`);
  }
});

test('off the back foot his hips are behind where a set throw has them', () => {
  assert.ok(boneAt('throw_back', releaseOf('throw_back'), 'Hips').z < boneAt('throw_set', releaseOf('throw_set'), 'Hips').z - 0.1);
});

test('the toe tap reaches out over the sideline, outside his own feet, and its mirror does the same the other way', () => {
  for (const [name, side] of [['toe_tap_l', 1], ['toe_tap_r', -1]]) {
    const t = BALL_ACTIONS[name].events.secure * ballDef(name).duration;
    const feet = ['LeftToeBase', 'RightToeBase'].map((b) => side * boneAt(name, t, b).x);
    for (const h of ['LeftHand', 'RightHand']) assert.ok(side * boneAt(name, t, h).x > Math.max(0, ...feet), `${name}: ${h} not outside his feet`);
  }
});

test('the toe tap is a full stretch at helmet height and brings him back under his own root', () => {
  for (const [name, side] of [['toe_tap_l', 1], ['toe_tap_r', -1]]) {
    const t = BALL_ACTIONS[name].events.secure * ballDef(name).duration, head = boneAt(name, t, 'Head');
    for (const h of ['LeftHand', 'RightHand']) { const p = boneAt(name, t, h); assert.ok(p.y > head.y && side * p.x > 0.5, `${name}: ${h} at ${p.x}, ${p.y}`); }
    const end = boneAt(name, ballDef(name).duration, 'Hips');
    assert.ok(Math.hypot(end.x, end.z) <= 0.1, `${name} ends ${Math.hypot(end.x, end.z)} m off the root`);
  }
});

test('a toe tap keeps the ball between both hands until its tuck mark, and by then it is on its way down', () => {
  for (const n of ['toe_tap_l', 'toe_tap_r']) {
    const { secure, tuck } = BALL_ACTIONS[n].events, d = ballDef(n).duration, apart = (t) => boneAt(n, t, 'LeftHand').distanceTo(boneAt(n, t, 'RightHand'));
    for (let t = secure * d; t <= tuck * d; t += 1 / 60) assert.ok(apart(t) < 0.3, `${n}: hands ${apart(t)} m apart at ${t}`);
    assert.ok(boneAt(n, tuck * d, 'LeftHand').y < boneAt(n, secure * d, 'LeftHand').y - 0.3, n);
    assert.ok(apart(d) > 0.3, `${n}: the right hand comes off at the end`);
  }
});

test('sliding the pocket he stays upright, taller than a defender shuffling, with the ball in both hands', () => {
  for (const c of BALL_LOOPS) for (let k = 0; k < 12; k++) {
    const ch = c.sample((k / 12) * c.duration);
    assert.ok(ch.hips[1] > 0.82 && ch.pelvis[0] + ch.back[0] + ch.spine[0] < 12, `${c.name}: hips ${ch.hips[1]}`);
  }
  for (const n of ['qb_slide_left', 'qb_slide_right', 'qb_step_up', 'qb_roll']) assert.equal(BALL_ACTIONS[n].ik.hand, 'both', n);
});

test('off the back foot the finishing hand stays on its own side of the face', () => {
  for (let t = releaseOf('throw_back'); t <= 0.6; t += 1 / 30) assert.ok(boneAt('throw_back', t, 'RightHand').x < boneAt('throw_back', t, 'Head').x - 0.08, `at ${t}`);
});

test('the passer holds the ball between his hands, level, one on each side', () => {
  for (const [n, t] of [['qb_set', 0], ['qb_set', 0.45], ['qb_hitch', 0.2]]) {
    const l = boneAt(n, t, 'LeftHand'), r = boneAt(n, t, 'RightHand');
    assert.ok(l.x - r.x > 0.15 && l.x - r.x < 0.23 && Math.abs(l.y - r.y) < 0.03, `${n}: ${l.x - r.x} apart, ${l.y - r.y} off level`);
  }
  assert.equal(BALL_ACTIONS.qb_set.ik.width, BALL_ACTIONS.qb_hitch.ik.width);
});

test('every contact window of the run work is where footContacts finds that foot down', () => {
  const poser = createPoser(assets.skeleton);
  const keyed = RUN_WORK.flatMap((k) => (k.mirror ? [k, { ...mirrorKeyed(k, k.mirror), contact: { left: k.contact.right, right: k.contact.left } }] : [k]))
    .map((k) => ({ ...keyedClip(k, { base: BASE_POSE, lag: OVERLAP }), contact: k.contact }));
  for (const d of [...keyed, ...RUN_LOOPS]) {
    const found = footContacts(d, poser);
    for (const side of ['left', 'right']) {
      assert.equal(d.contact[side].length, found[side].length, `${d.name} ${side}: ${JSON.stringify(found[side])}`);
      d.contact[side].forEach((w, i) => w.forEach((x, e) => assert.ok(Math.abs(x - found[side][i][e]) <= 0.08, `${d.name} ${side} ${x} vs ${found[side][i][e]}`)));
    }
  }
});

test('brake settles into ready, and the carrying cuts keep the ball in the left arm on the same legs', () => {
  assert.equal(FOOTBALL_WORK.actions.brake.next, 'ready');
  assert.equal(FOOTBALL_WORK.actions.brake_carry.next, 'carry');
  const of = (n) => keyedClip(RUN_WORK.find((k) => k.name === n), { base: BASE_POSE });
  const pairs = [['brake_carry_clip', of('brake')], ['plant_l_carry_clip', of('plant_l')],
    ['plant_r_carry_clip', keyedClip(mirrorKeyed(runKeys('plant_l'), 'plant_r'), { base: BASE_POSE })]];
  for (const [name, plain] of pairs) {
    const c = of(name);
    for (let t = 0; t <= c.duration; t += 0.05) {
      const a = c.sample(t), b = plain.sample(t);
      for (const ch of ['hips', 'pelvis', 'back', 'footL', 'footR', 'soleL', 'soleR']) a[ch].forEach((x, i) => assert.ok(Math.abs(x - b[ch][i]) < 1e-9, `${name} ${ch} at ${t.toFixed(2)}`));
      assert.ok(a.handL && !a.handR, `${name}: left arm only`);
    }
    for (const t of [0, c.duration]) assert.ok(Math.hypot(...c.sample(t).handL.map((x, i) => x - HOLD.tuckL[i])) < 0.1, `${name} starts and ends by the tuck`);
  }
});
