// Locomotion for anyone (src/locomotion.js, J's UAT #17): the shared set on a 1924 figure in the hero's fatigues.
// Shoulders stay down (the captured walk, jog and run hunch them about 5 cm; the set settles them to within 2 cm of
// the stand), planted knees never lock straight (MOTION.plant.minKnee), the stand is relaxed, and every pace blends
// by speed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { MOTION } from '../src/motion_state.js';
import { LOCOMOTION, withLocomotion, locomotionActions, settleClip } from '../src/locomotion.js';
import { tailoredOutfit } from '../src/tailored.js';
import { uniforms } from '../kits/1924/uniforms.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const lib = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const dt = 1 / 60;

function hero(withSet = true) {
  const f = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: tailoredOutfit(uniforms.fatigues.fatigues, { colors: uniforms.palettes.fatigues }), team: teamCache(), level: 0 });
  return { f, m: createMotion(f, withSet ? withLocomotion(lib, f.skeleton) : lib, { facing: false }) };
}
const bone = (f, n) => f.skeleton.bones.find((b) => b.name === n);
const wp = (f, n) => bone(f, n).getWorldPosition(new THREE.Vector3());
/** Play action at speed (moving the body to match) and measure, after a 1 s settle: shoulder joints' height in the chest's frame, knee bends (deg). */
function play({ f, m }, action, speed, frames = 180) {
  let z = 0; const shoulder = [], knee = [];
  for (let k = 0; k < frames; k++) {
    m.setAction(action, { speed, heading: 0 }); z += speed * dt; f.root.position.set(0, f.ground, z); m.update(dt); f.root.updateMatrixWorld(true);
    if (k < 60) continue;
    for (const s of ['Left', 'Right']) {
      shoulder.push(bone(f, 'Spine1').worldToLocal(wp(f, `${s}Arm`)).y);
      const H = wp(f, `${s}UpLeg`), K = wp(f, `${s}Leg`), A = wp(f, `${s}Foot`);
      knee.push(180 - THREE.MathUtils.radToDeg(H.sub(K).angleTo(A.sub(K))));
    }
  }
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  return { shoulder: med(shoulder), kneeMin: Math.min(...knee), kneeMed: med(knee) };
}

test('withLocomotion: adds the stand and the paces, replaces idle, keeps the library\'s other actions; needs the football clips', () => {
  const f = makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: tailoredOutfit(uniforms.fatigues.fatigues, {}), team: teamCache(), level: 2 });
  const L = withLocomotion(lib, f.skeleton);
  for (const a of ['stand', 'walk', 'jog', 'run', 'move', 'sprint', 'backpedal', 'idle']) assert.ok(L.table.actions[a], a);
  assert.equal(L.table.actions.idle.clip, 'loco_stand');
  assert.deepEqual(L.table.actions.move.blend, ['loco_walk', 'loco_jog', 'loco_run', 'sprint']);
  assert.ok(L.table.actions.throw, 'football actions kept');
  for (const c of ['loco_stand', 'loco_walk', 'loco_jog', 'loco_run']) { assert.ok(L.clips[c], c); assert.ok(L.table.clips[c], c); }
  assert.equal(L.table.clips.loco_jog.speed, lib.table.clips.jog.speed, 'the settled clips keep their measured speed and contact windows');
  assert.deepEqual(L.table.clips.loco_jog.contact, lib.table.clips.jog.contact);
  assert.equal(withLocomotion(lib, f.skeleton, { ...LOCOMOTION, idleIsStand: false }).table.actions.idle.clip, lib.table.actions.idle.clip);
  assert.equal(Object.keys(locomotionActions()).length, 8);
  assert.throws(() => withLocomotion({ ...lib, clips: {} }, f.skeleton), /no "walk" clip/);
});

test('settleClip: keep 0 holds the clavicles at the stand, keep 1 leaves them as captured, other bones untouched', () => {
  const q = { LeftShoulder: [0, 0, 0, 1] }, c = lib.clips.jog;
  const s0 = settleClip(c, 'x', q, 0), s1 = settleClip(c, 'y', q, 1);
  const tr = (clip, n) => clip.tracks.find((t) => t.name === n).values;
  const v0 = tr(s0, 'LeftShoulder.quaternion');
  for (let k = 0; k < v0.length; k += 4) assert.ok(Math.abs(Math.abs(v0[k + 3]) - 1) < 1e-6);
  assert.deepEqual(Array.from(tr(s1, 'LeftShoulder.quaternion')).map((x) => +x.toFixed(5)), Array.from(tr(c, 'LeftShoulder.quaternion')).map((x) => +x.toFixed(5)));
  assert.deepEqual(Array.from(tr(s0, 'LeftArm.quaternion')), Array.from(tr(c, 'LeftArm.quaternion')));
});

test('shoulders down: walking, jogging and running keep the shoulder joints within 2 cm of the stand (the raw captures hunch them 4 cm or more)', () => {
  const h = hero(), raw = hero(false);
  const stand = play(h, 'stand', 0).shoulder;
  for (const v of [1.3, 3.2, 4.6]) {
    const up = play(h, 'move', v).shoulder - stand, rawUp = play(raw, 'run', v).shoulder - stand;
    assert.ok(up < 0.02, `move ${v} m/s: shoulders ${(up * 100).toFixed(1)} cm above the stand`);
    assert.ok(rawUp > 0.04, `reference: the raw capture at ${v} m/s hunches ${(rawUp * 100).toFixed(1)} cm`);
  }
});

test('natural knees: a planted leg never locks straight (at least MOTION.plant.minKnee) from a walk to a sprint; the stand is soft, not crouched', () => {
  const h = hero();
  for (const v of [1.3, 2.2, 3.2, 4.6, 5.5, 7]) {
    const { kneeMin } = play(h, 'move', v);
    assert.ok(kneeMin >= MOTION.plant.minKnee - 0.5, `move ${v} m/s: knee straightens to ${kneeMin.toFixed(1)}°`);
  }
  const { kneeMed } = play(h, 'stand', 0);
  assert.ok(kneeMed > 4 && kneeMed < 20, `stand: knees bent ${kneeMed.toFixed(1)}°`);
});
