import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLadder, climb, stepClimbers, climbPhase, ladderEnds, LADDER } from '../src/ladders.js';
import { makeAgent, goTo, step } from '../src/nav.js';

const DT = 1 / 30;
const street = { level: 0, minX: -20, maxX: 20, minZ: -20, maxZ: 1.9, y: 0 };
const roof = { level: 1, minX: -5, maxX: 5, minZ: 2.4, maxZ: 10, y: 6 };
const lad = () => makeLadder({ x: 0, z: 1.8, base: 0, top: 6, facing: 0, topBounds: roof });

test('a climb reaches the top, changes level and bounds, and climbs back down', () => {
  const l = lad(), a = makeAgent({ x: 0.4, z: 1 }), other = makeAgent({ x: 5, z: 0 });
  assert.ok(climb(a, l)); assert.equal(a.climb.dir, 'up');
  const phases = [];
  let done = [];
  for (let t = 0; t < 15 && !done.length; t += DT) { step([a, other], DT, [street, roof]); done = stepClimbers([a, other], DT); phases.push(climbPhase(a)?.t ?? 1); }
  assert.deepEqual(done, [a]);
  assert.equal(a.level, 1); assert.equal(a.y, 6); assert.equal(a.bounds, roof);
  const { landing } = ladderEnds(l); assert.ok(Math.abs(a.z - landing.z) < 1e-9, 'stepped off onto the roof');
  assert.ok(phases.every((p, i) => i === 0 || p >= phases[i - 1]), 'phase only moves forward');
  // walking on the roof stays on the roof
  goTo(a, 0, 40); for (let t = 0; t < 10; t += DT) step([a], DT, [street, roof]);
  assert.equal(a.z, roof.maxZ); assert.equal(a.y, 6);
  // back to the top and down
  goTo(a, landing.x, landing.z); for (let t = 0; t < 10; t += DT) step([a], DT, [street, roof]);
  assert.ok(climb(a, l)); assert.equal(a.climb.dir, 'down');
  for (let t = 0; t < 15 && a.climb; t += DT) stepClimbers([a], DT);
  assert.equal(a.climb, null); assert.equal(a.level, 0); assert.equal(a.y, 0); assert.equal(a.bounds, null);
  assert.ok(Math.hypot(a.x - l.x, a.z - l.z) < 1e-9, 'at the foot');
});

test('climb phase: stages and height for animation; too far away or busy means no climb', () => {
  const l = lad(), a = makeAgent({ x: 0, z: 1.5 });
  assert.equal(climbPhase(a), null);
  climb(a, l); assert.equal(climbPhase(a).stage, 'mount');
  for (let t = 0; t < LADDER.mount + 3 / LADDER.up; t += DT) stepClimbers([a], DT);
  const p = climbPhase(a); assert.equal(p.stage, 'climb'); assert.ok(p.height > 0.4 && p.height < 0.6, `halfway: ${p.height}`);
  assert.ok(p.rung >= 0 && p.rung < 1);
  assert.equal(climb(a, l), null, 'already climbing');
  assert.equal(climb(makeAgent({ x: 9, z: 9 }), l), null, 'too far from the foot');
});

test('nav leaves climbers alone, and others on the street ignore them', () => {
  const l = lad(), a = makeAgent({ x: 0, z: 1.8 }), b = makeAgent({ x: 0, z: 0 }); goTo(b, 0, 1.9);
  climb(a, l); for (let t = 0; t < 3; t += DT) { step([a, b], DT, street); stepClimbers([a], DT); }
  assert.ok(Math.hypot(b.x, b.z - 1.9) < 0.3, 'walked to the ladder foot without being pushed by the climber');
  assert.equal(a.x, 0);
});
