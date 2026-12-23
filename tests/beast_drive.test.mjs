// A sim's units on a herd (src/beast_drive.js), with a made-up beast and a made-up thrower.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBeasts } from '../src/beast_rig.js';
import { driveBeasts } from '../src/beast_drive.js';

const draw = (pen) => pen.board('body:team', '#fff', 0, 1, 0, 1, 1, 2), joints = [{ name: 'body', parent: null, at: [0, 0, 0] }], pose = () => {};
const ox = { name: 'ox', radius: 2, joints, draw, pose, acts: { graze: { seconds: 3, loop: true }, trot: { seconds: 1, loop: true }, butt: { seconds: 1.6 }, drop: { seconds: 2 } } };
const thrower = { name: 'thrower', radius: 2, joints, draw, pose, acts: { ready: { seconds: 1, loop: true }, shot: { seconds: 5 }, wind: { seconds: 6 }, roll: { seconds: 1, loop: true }, beat: { seconds: 2, loop: true } } };
const MOVES = { ox: { idle: 'graze', walk: 'trot', attack: { act: 'butt', hit: 0.6 }, fall: 'drop' }, thrower: { idle: 'ready', walk: 'roll', shoot: { act: 'shot', hit: 1, reload: 'wind', after: 3 }, attack: { act: 'beat', hit: 1.5, loop: true } } };
const setup = () => { const herd = createBeasts([ox, thrower], { cap: 6 }), d = driveBeasts(herd, MOVES); return { herd, d, frame: (dt, put) => { d.begin(dt); put(); d.end(); herd.update(0); } }; };

test('a blow lands in the clip exactly when the sim says', () => {
  const { d, frame } = setup(); frame(0.1, () => d.put(3, 'ox', 0, 0, 0, 0, 0, 'attack', 1.25, 2.5, 0.5)); const b = d.of(3); assert.equal(b.action, 'butt'); assert.ok(Math.abs(b.t - 0.6) < 1e-6);
  frame(0.1, () => d.put(3, 'ox', 0, 0, 0, 0, 0, 'attack', 0.2, 2.5, 0.5)); assert.equal(b.action, 'graze', 'waits for its moment'); frame(0.1, () => d.put(3, 'ox', 0, 0, 0, 0, 0, 'flinch', 0, 1)); assert.equal(b.action, 'graze', 'an unknown act changes nothing');
  frame(0.1, () => d.put(1, 'thrower', 0, 0, 0, 0, 0, 'attack', 1.5, 3, 0.5)); assert.ok(Math.abs(d.of(1).t - 1.5) < 1e-6);
});

test('units that go are let go, and a reused place starts someone new', () => {
  const { herd, d, frame } = setup(); frame(0.1, () => { d.put(0, 'ox', 0, 0, 0, 0, 0, 'walk'); d.put(1, 'ox', 1, 5, 0, 0, 0, 'fall', 0); }); assert.equal(herd.live.length, 2); const fallen = d.of(1);
  frame(0.1, () => d.put(1, 'ox', 1, 9, 0, 0, 0, 'idle')); assert.equal(herd.live.length, 1); assert.notEqual(d.of(1), fallen); assert.equal(d.of(0), null);
  frame(0.1, () => { for (let i = 0; i < 9; i++) d.put(i, 'ox', 0, i, 0, 0, 0, 'idle'); }); assert.equal(herd.live.length, 6, 'a full field drops nobody and throws nothing'); assert.equal(d.put(8, 'nobody', 0, 0, 0, 0, 0, 'idle'), null);
});

test('a thrower stands ready, shoots on time, loads, and shoots again', () => {
  const { d, frame } = setup(), P = 9, at = 0.4, seen = []; let shotAt = null;
  for (let i = 0; i < 270; i++) { const t = (i / 10) % P; frame(0.1, () => d.put(0, 'thrower', 0, 0, 0, 0, 0, 'shoot', t, P, at)); const b = d.of(0); if (seen.at(-1) !== b.action) seen.push(b.action); if (b.action === 'shot' && Math.abs(b.t - 1) < 0.051 && shotAt === null) shotAt = t; }
  assert.ok(Math.abs(shotAt - P * at) < 0.11, `lets go at ${shotAt}`); assert.deepEqual(seen, ['ready', 'shot', 'wind', 'ready', 'shot', 'wind', 'ready', 'shot', 'wind']);
});

test('with nobody left to shoot at it still finishes loading, and can roll away unloaded', () => {
  const { d, frame } = setup(); for (let t = 3; t < 7; t += 0.1) frame(0.1, () => d.put(0, 'thrower', 0, 0, 0, 0, 0, 'shoot', t, 9, 0.4)); frame(0.1, () => d.put(0, 'thrower', 0, 0, 0, 0, 0, 'walk')); assert.equal(d.of(0).action, 'roll');
  frame(0.1, () => d.put(0, 'thrower', 0, 0, 0, 0, 0, 'idle')); assert.equal(d.of(0).action, 'wind'); for (let i = 0; i < 60; i++) frame(0.1, () => d.put(0, 'thrower', 0, 0, 0, 0, 0, 'idle')); assert.equal(d.of(0).action, 'ready');
});
