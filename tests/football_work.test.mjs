// The football work set (kits/football/motion/work.js): every clip bakes, passes the motion checker, stays in joint
// limits, and every action names clips and follow-ups that exist. The baked motions.gltf set is untouched by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFigureAssets } from '../src/figures.js';
import { readMotionLibrary } from '../src/motion.js';
import { bakeInto } from '../src/motion_bake.js';
import { keyedClip, mirrorKeyed, limitsOf, isAngleChannel, keyTracks } from '../src/motion_author.js';
import { createMotionChecker } from '../src/motion_check.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { withFootballWork, FOOTBALL_WORK, WORK_CLIP_NAMES } from '../kits/football/motion/work.js';
import { BASE_POSE } from '../kits/football/motion/keys.js';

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

// ---- ball work ----
import { createPoser } from '../src/motion_author.js';
import { BALL_WORK, BALL_ACTIONS } from '../kits/football/motion/work_ball.js';
import { OVERLAP } from '../kits/football/motion/keys.js';

const poser = createPoser(assets.skeleton);
const ballDef = (name) => { const k = BALL_WORK.find((c) => c.name === name || c.mirror === name); return keyedClip(k.name === name ? k : mirrorKeyed(k, name), { base: BASE_POSE, lag: OVERLAP }); };
/** Where a bone is (body space) t seconds into a ball clip. */
const boneAt = (name, t, bone) => { poser.pose(ballDef(name).sample(t)); return poser.bones[bone].getWorldPosition(poser.bones[bone].position.clone()).clone(); };
const THROWS = ['throw_set', 'throw_back', 'throw_run_arms', 'throw_across_arms', 'throw_open_arms'];
const releaseOf = (name) => BALL_ACTIONS[name].events.release * ballDef(name).duration;

test('every throw lets go early, the right hand above the shoulder and still coming forward', () => {
  for (const n of THROWS) {
    const t = releaseOf(n);
    assert.ok(t >= 0.1 && t < 0.15, `${n} releases at ${t}`);
    const hand = boneAt(n, t, 'RightHand'), shoulder = boneAt(n, t, 'RightArm'), before = boneAt(n, t - 1 / 60, 'RightHand');
    assert.ok(hand.y > shoulder.y, `${n}: hand ${hand.y} under the shoulder ${shoulder.y}`);
    assert.ok(hand.z > before.z, `${n}: hand going back`);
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
