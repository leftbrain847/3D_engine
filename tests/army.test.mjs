import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARMY, ARMY_ACTIONS, readArmyData, checkArmyBudget, poseMatrices, createArmyClips, armyLevel, fitArmyBudget, createArmy } from '../src/army.js';
import { synthArmy } from './army_synth.mjs';
import { assertNoAlloc } from './no_alloc.mjs';

const synth = synthArmy(), data = readArmyData(synth.json, synth.buffer);
const A = Object.fromEntries(ARMY_ACTIONS.map((n, i) => [n, i]));
const clip = (name) => data.clipsByName[name];
const near = (a, b, e = 1e-4) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('the synthetic army reads back and is inside the triangle caps', () => {
  assert.equal(data.kinds.length, 2); assert.equal(data.frames, synth.json.frames);
  assert.equal(data.kinds[0].lods[0].index.length / 3, data.kinds[0].lods[0].tris);
  assert.ok(data.kinds[0].lods[0].tris > data.kinds[0].lods[1].tris && data.kinds[0].lods[1].tris > data.kinds[0].lods[2].tris);
  checkArmyBudget(data);
  assert.throws(() => checkArmyBudget(data, { ...ARMY, triCaps: [10, 10, 10] }), /spear level 0 .* over the cap/);
  // an action a kind hasn't got falls back to hold
  assert.deepEqual(data.kinds[0].actions[A.hammer], [clip('hold').id]);
});

test('bad data says what is wrong', () => {
  const broken = (edit, want) => { const j = structuredClone(synth.json); edit(j); assert.throws(() => readArmyData(j, synth.buffer), want); };
  broken((j) => { j.v = 2; }, /unknown version 2/);
  broken((j) => { j.poses.offset = 2; }, /not 4-byte aligned/);
  broken((j) => { j.frames = 1e6; }, /past the end/);
  broken((j) => { j.clips.fall.frames = 999; }, /clip fall ends at frame/);
  broken((j) => { j.kinds.spear.actions.run = ['fly']; }, /not there: fly/);
  broken((j) => { delete j.kinds.spear.actions.hold; }, /no hold action/);
  broken((j) => { j.kinds.spear.lods.pop(); }, /needs 3 levels/);
  broken((j) => { j.kinds.spear.lods[0].verts.count = 3; }, /past its 3 vertices/);
  broken((j) => { j.bones = ['only']; }, /bone past the 1/);
  assert.throws(() => readArmyData(synth.json, synth.buffer.slice(0, 1000)), /past the end/);
});

test('pose matrices turn and move as the quaternion says', () => {
  const half = Math.round(Math.SQRT1_2 * 32767), poses = new Int16Array([0, half, 0, half, 8192, 0, 0, 32767, 0, 0, 0, 32767, 0, 8192, 0, 0]);
  const m = poseMatrices({ poses, frames: 2, bones: ['a'], unit: 1 / 8192 });
  const apply = (o, v) => [0, 1, 2].map((r) => m[o + r * 4] * v[0] + m[o + r * 4 + 1] * v[1] + m[o + r * 4 + 2] * v[2] + m[o + r * 4 + 3]);
  const want = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(0, Math.SQRT1_2, 0, Math.SQRT1_2)).add(new THREE.Vector3(1, 0, 0));
  apply(0, [0, 0, 1]).forEach((v, i) => near(v, want.getComponent(i)));
  assert.deepEqual(apply(12, [3, 4, 5]), [0, 1, 0]); // scale 0 hides: every vertex lands on the bone's place
});

test('a fallen man\'s shadow slides to where he lies', () => {
  const army = createArmy(data, { max: 4 }), cam = camera(), blob = army.group.getObjectByName('army_blobs').geometry.getAttribute('iBlob');
  const at = (actT) => { army.begin(1 / 30); army.put(0, 0, 0, 2, 0, 3, 0, A.fall, 0, actT); army.end(cam, 844); return [blob.getX(0), blob.getZ(0), blob.getW(0)]; };
  const up = at(0), down = at(5);
  near(up[0], 2); near(up[1], 3);
  assert.ok(down[1] < up[1] - 0.5, `falls backward: ${down[1]}`); assert.ok(down[2] > up[2], 'and spreads');
  army.dispose();
});

test('loops wrap, one-shots hold, attacks go round with another variant, changes fade', () => {
  const c = createArmyClips(data, 8), dt = 1 / 30;
  const step = (action, speed = 0, actT = -1) => { c.begin(dt); c.put(0, 0, action, speed, actT); };
  step(A.run, 3);
  const run = clip('run');
  assert.equal(c.clip[0], run.id); assert.equal(c.blend[0], 1, 'a new man does not fade in');
  for (let i = 0; i < 200; i++) {
    step(A.run, 3);
    assert.ok(c.frameA[0] >= run.start && c.frameA[0] < run.start + run.frames && c.frameB[0] < run.start + run.frames);
    if (c.frameA[0] === run.start + run.frames - 1) assert.equal(c.frameB[0], run.start, 'the last frame leads back to the first');
  }
  // twice the clip's speed runs it faster, held at the top of the range
  const t0 = c.clock[0]; step(A.run, 30);
  near(((c.clock[0] - t0) + run.frames / 30) % (run.frames / 30), dt * ARMY.rate[1]);
  // a change of action blends from the frozen frame over `fade`
  const was = c.mix[0] < 0.5 ? c.frameA[0] : c.frameB[0];
  step(A.fall);
  assert.equal(c.frameA[0], was); assert.equal(c.mix[0], 0);
  step(A.fall); assert.ok(c.mix[0] > 0 && c.mix[0] < 1 && c.frameA[0] === was);
  for (let i = 0; i < 90; i++) step(A.fall);
  const fall = clip('fall');
  assert.equal(c.frameA[0], fall.start + fall.frames - 1, 'the dead stay down'); assert.equal(c.frameB[0], c.frameA[0]);
  const seen = new Set();
  for (let i = 0; i < 120; i++) { step(A.attack); seen.add(c.clip[0]); }
  assert.equal(seen.size, 2, 'both attack variants show');
  // the game's clock
  step(A.hit, 0, 0.2); near(c.clock[0], 0.2);
  step(A.hit, 0, 99); near(c.clock[0], (clip('hit').frames - 1) / 30);
  // a slot not put for a frame is a new man
  c.begin(dt); step(A.run); assert.equal(c.blend[0], 1);
});

test('march keeps step within a kind; other loops do not', () => {
  const c = createArmyClips(data, 8);
  for (let f = 0; f < 40; f++) {
    c.begin(1 / 30);
    for (let s = 0; s < 3; s++) if (s < 2 || f > 7) c.put(s, 0, A.march, 1.3, -1);
    c.put(3, 0, A.run, 3, -1); c.put(4, 0, A.run, 3, -1);
  }
  assert.equal(c.clock[0], c.clock[1]); assert.equal(c.clock[0], c.clock[2], 'a late joiner falls into step');
  assert.notEqual(c.clock[3], c.clock[4]);
});

test('levels go by height on screen with a hold band, and the budget drops the farthest first', () => {
  assert.equal(armyLevel(ARMY.nearPx), 0); assert.equal(armyLevel(ARMY.middlePx), 1); assert.equal(armyLevel(1), 2);
  assert.equal(armyLevel(ARMY.nearPx * 0.95, 0), 0); assert.equal(armyLevel(ARMY.nearPx * 0.7, 0), 1);
  const level = new Uint8Array([0, 0, 0]), order = new Uint16Array([2, 1, 0]);
  assert.equal(fitArmyBudget(level, order, 3, (i, l) => [100, 40, 8][l], 250), 240);
  assert.deepEqual([...level], [0, 0, 1]);
});

const camera = () => { const c = new THREE.PerspectiveCamera(50, 390 / 844, 0.5, 600); c.position.set(0, 22, 40); c.lookAt(0, 0, 0); return c; };
function crowd(army, n, dt = 1 / 30) {
  army.begin(dt);
  for (let i = 0; i < n; i++) army.put(i, i & 1, (i >> 1) & 1, (i % 20) - 9.5, 0, ((i / 20) | 0) - 14, 0, i % 5 === 0 ? A.attack : A.march, 1.3, -1);
}

test('600 men: within the budget, few draws, culled off screen', () => {
  const army = createArmy(data, { max: 700, sides: ['#2f6fde', '#d8432f'], scale: 1.25, trisBudget: 60_000 }), cam = camera();
  crowd(army, 600); army.end(cam, 844);
  const s = army.stats();
  assert.equal(s.units, 600); assert.equal(s.drawn + s.culled, 600); assert.ok(s.drawn > 300, `${s.drawn} drawn`);
  assert.ok(s.tris <= 60_000, `${s.tris}`); assert.ok(s.levels[1] + s.levels[0] > 0 && s.levels[2] > 0, `${s.levels}`);
  assert.ok(s.draws <= data.kinds.length * 3 + 1, `${s.draws} draws`);
  const inst = army.group.children.filter((m) => m.visible && m.name !== 'army_blobs').reduce((a, m) => a + m.geometry.instanceCount, 0);
  assert.equal(inst, s.drawn);
  assert.equal(army.group.getObjectByName('army_blobs').geometry.instanceCount, s.drawn);
  // turn the camera away: nobody is drawn
  cam.position.set(0, 22, -200); cam.lookAt(0, 0, -400); crowd(army, 600); army.end(cam, 844);
  assert.equal(army.stats().drawn, 0); assert.equal(army.stats().draws, 0);
  army.setSide(0, '#ff0000');
  assert.equal(army.prime().length, data.kinds.length * 3 + 1);
  army.dispose(); assert.equal(army.group.children.length, 0);
});

test('a frame of the army allocates nothing', async () => {
  const army = createArmy(data, { max: 64 }), cam = camera();
  cam.updateMatrixWorld();
  // two men run on the game's clock and at their own speed, as a game would have them (constants, so the test itself boxes nothing)
  const frame = (i) => {
    crowd(army, 40);
    if (i % 2) army.put(40, 0, 0, 0, 0, 0, 0, A.attack, 1.2, 0.13); else army.put(40, 0, 0, 0, 0, 0, 0, A.attack, 1.2, 0.77);
    army.put(41, 1, 1, 1, 0, 0, 0, A.run, 2.7, -1);
    army.end(cam, 844);
  };
  await assertNoAlloc(frame, 'army frame', {},
    { iters: 40000 });
});
