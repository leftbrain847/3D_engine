// #10 auto camera v2 (src/auto_cam.js), from tomb_run's AUTO_CAM_CFG: follows the street the hero moves along (road
// axes from the town plan), eases with 0.45 s, returns 2 s after the last touch, pulls back with speed, a quick swipe
// at a crossroads snaps 90° while a slow drag lingers, and blends toward the game's focus point.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../src/auto_cam.js';
import * as engine from '../src/index.js';
import { planTown } from '../src/town_plan.js';

// a plus-shaped town: an east-west street along z = 0 and a north-south one along x = 0, crossing at the origin
const PLUS = { graph: { nodes: [{ x: -40, z: 0 }, { x: 0, z: 0 }, { x: 40, z: 0 }, { x: 0, z: -40 }, { x: 0, z: 40 }], edges: [[0, 1, 40], [1, 2, 40], [3, 1, 40], [1, 4, 40]] } };
const axes = A.roadAxes(PLUS);
const EAST = A.yawAlong(1, 0), NORTH = A.yawAlong(0, -1), SOUTH = A.yawAlong(0, 1);
const near = (a, b, eps = 0.02) => Math.abs(A.yawGap(a, b)) < eps;
const run = (cam, s, hero, opts = {}) => { let v; for (let t = 0; t < s; t += 1 / 60) v = cam.step(1 / 60, (opts.t0 ?? 0) + t * 1000, hero, axes, opts.focus ?? null); return v; };

test('exported from the engine index', () => { assert.equal(engine.createAutoCam, A.createAutoCam); assert.equal(engine.roadAxes, A.roadAxes); });

test('road axes from the town plan: straight runs and the crossing', () => {
  assert.equal(axes.segs.length, 4);
  assert.deepEqual(axes.crossings, [{ x: 0, z: 0, degree: 4 }]);
  const dir = new URL('../kits/1924/presets/', import.meta.url), load = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
  const index = load('index'), LIB = Object.fromEntries(index.building.map((n) => { const s = load(n); return [s.id, s]; }));
  const real = A.roadAxes(planTown(load('boomtown'), { library: LIB }));
  assert.ok(real.segs.length >= 2 && real.segs.every((s) => Math.abs(s.ux) === 1 || Math.abs(s.uz) === 1), 'axis-aligned runs');
  assert.ok(real.crossings.length >= 1, 'Boomtown has a crossroads or a turn');
});

test('follows the street, not the stick wobble; eases with tau 0.45 s', () => {
  const cam = A.createAutoCam({ yaw: NORTH });
  const hero = { x: -20, z: 1, vx: 3, vz: 0.9 }; // walking east along the street, stick a bit off
  const g0 = Math.abs(A.yawGap(EAST, cam.yaw));
  cam.step(0.45, 0, hero, axes);
  assert.ok(Math.abs(Math.abs(A.yawGap(EAST, cam.yaw)) / g0 - Math.exp(-1)) < 1e-6, 'one tau: e^-1 of the gap left');
  const v = run(cam, 3, hero);
  assert.ok(near(v.yaw, EAST), 'square to the street, not to the velocity');
  assert.equal(v.mode, 'auto');
  // standing still: the yaw holds
  const y = cam.yaw; run(cam, 2, { ...hero, vx: 0, vz: 0 }); assert.ok(near(cam.yaw, y, 1e-9));
});

test('auto returns 2 s after the last touch; until then the game turns the camera', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  const hero = { x: -20, z: 0, vx: 3, vz: 0 };
  cam.touch(0); cam.yaw = NORTH; // the player dragged the view
  let v = run(cam, 1.9, hero);
  assert.equal(v.mode, 'manual'); assert.ok(near(cam.yaw, NORTH, 1e-9));
  v = run(cam, 3, hero, { t0: 2000 });
  assert.equal(v.mode, 'auto'); assert.ok(near(v.yaw, EAST));
});

test('pulls back with speed: x1 at a walk, x1.45 at a sprint, eased', () => {
  assert.equal(A.pullFor(1.4), 1); assert.ok(Math.abs(A.pullFor(5.5) - 1.45) < 1e-9); assert.ok(A.pullFor(3.2) > 1 && A.pullFor(3.2) < 1.45);
  const cam = A.createAutoCam({ yaw: EAST });
  const first = cam.step(1 / 60, 0, { x: -20, z: 0, vx: 5.5, vz: 0 }, axes);
  assert.ok(first.distanceScale < 1.05, 'no jump');
  assert.ok(Math.abs(run(cam, 4, { x: -20, z: 0, vx: 5.5, vz: 0 }).distanceScale - 1.45) < 0.01);
});

test('a quick swipe at the crossroads snaps 90° to the side street; a slow drag lingers', () => {
  const hero = { x: 2, z: 0, vx: 1.4, vz: 0 };
  let cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 100, hero, axes, 0), 'snap'); // 1200 px/s to the right: turn right (east -> south)
  let v = run(cam, 2, hero, { t0: 0 });
  assert.equal(v.mode, 'snap'); assert.ok(near(v.yaw, SOUTH), `snapped to the side street (${v.yaw})`);
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(-120, 100, hero, axes, 0), 'snap');
  v = run(cam, 2, hero); assert.ok(near(v.yaw, NORTH));
  // slow: a drag that leaves the view between streets, held there until idleReturnS
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 900, hero, axes, 0), 'drag');
  cam.yaw = EAST + Math.PI / 4; v = run(cam, 1.5, hero);
  assert.equal(v.mode, 'manual'); assert.ok(near(cam.yaw, EAST + Math.PI / 4, 1e-9));
  // quick but far from any crossing: a drag, not a snap
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 100, { x: -30, z: 0, vx: 1.4, vz: 0 }, axes, 0), 'drag');
  assert.equal(A.swipeKind(20, 10), 'slow'); // too short to be a swipe
});

test('after a snap, walking down the side street hands back to street following', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  cam.swipe(120, 100, { x: 1, z: 0, vx: 1.4, vz: 0 }, axes, 0);
  const v = run(cam, 6, { x: 0, z: 15, vx: 0, vz: 3 });
  assert.equal(v.mode, 'auto'); assert.ok(near(v.yaw, SOUTH));
});

test("blends toward the game's focus point; far or missing focus is ignored", () => {
  const hero = { x: -20, z: 0, vx: 3, vz: 0 };
  const plain = run(A.createAutoCam({ yaw: EAST }), 4, hero);
  const withF = run(A.createAutoCam({ yaw: EAST }), 4, hero, { focus: { x: -10, z: 8 } });
  assert.ok(withF.look.z > plain.look.z + 3, 'look point moves toward the focus');
  assert.ok(A.yawGap(withF.yaw, EAST) !== 0 && Math.abs(A.yawGap(withF.yaw, EAST)) < Math.abs(A.yawGap(A.yawAlong(10, 8), EAST)), 'yaw between street and focus');
  const far = run(A.createAutoCam({ yaw: EAST }), 4, hero, { focus: { x: 200, z: 200 } });
  assert.ok(near(far.yaw, plain.yaw, 1e-9));
  assert.ok(plain.look.x > hero.x, 'look point leads along the street');
});
