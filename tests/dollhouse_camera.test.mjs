// The dollhouse camera: orbit maths, limits, bounds, follow, easing, save state, walls-up tilt, and the gestures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOLLHOUSE, createDollhouseRig, createDollhouseGestures, dollhouseKeys, lotWallCuts } from '../src/index.js';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('the camera sits on the orbit sphere round the focus and eases toward its goal', () => {
  const rig = createDollhouseRig();
  rig.setFocus(5, 4, true);
  const { pos, look } = rig.update(1 / 60);
  assert.deepEqual(look, { x: 5, y: 0, z: 4 });
  const d = Math.hypot(pos.x - 5, pos.y, pos.z - 4);
  assert.ok(near(d, DOLLHOUSE.dist.start, 1e-9));
  assert.ok(near(Math.asin(pos.y / d), DOLLHOUSE.pitch.start, 1e-9));
  assert.deepEqual(rig.eye, pos);
  rig.setFocus(15, 4);
  const a = rig.update(1 / 60).look.x;
  assert.ok(a > 5 && a < 15, 'glides, not jumps');
  for (let i = 0; i < 300; i++) rig.update(1 / 60);
  assert.ok(near(rig.cur.x, 15, 1e-3));
  // yaw eases the short way round
  rig.setView({ yaw: Math.PI - 0.1 }); rig.snap(); rig.update(0); rig.setView({ yaw: -Math.PI + 0.1 }); rig.update(0.05);
  assert.ok(Math.abs(Math.cos(rig.cur.yaw) + 1) < 0.02, `went the long way: ${rig.cur.yaw}`);
});

test('zoom, tilt and bounds keep to their limits; pan moves the ground with the finger', () => {
  const rig = createDollhouseRig();
  rig.zoom(1000); assert.equal(rig.goal.dist, DOLLHOUSE.dist.max);
  rig.zoom(1e-6); assert.equal(rig.goal.dist, DOLLHOUSE.dist.min);
  rig.tilt(10); assert.equal(rig.goal.pitch, DOLLHOUSE.pitch.max);
  rig.setBounds({ minX: 0, maxX: 10, minZ: 0, maxZ: 8 });
  rig.setFocus(50, -3); assert.deepEqual([rig.goal.x, rig.goal.z], [10, 0]);
  // looking down -z (yaw 0): dragging the finger right moves the focus left (the ground follows the finger)
  const r2 = createDollhouseRig(); r2.setView({ yaw: 0 }); r2.setFocus(0, 0, true);
  r2.pan(100, 0); assert.ok(r2.goal.x < 0 && near(r2.goal.z, 0));
  r2.pan(0, 100); assert.ok(r2.goal.z < 0, 'dragging down pulls the far ground nearer');
});

test('walls up keep the camera above the walls; the cut modes free the tilt', () => {
  const rig = createDollhouseRig();
  rig.setWalls('cutaway'); rig.tilt(-10); assert.equal(rig.goal.pitch, DOLLHOUSE.pitch.min);
  rig.setWalls('up'); assert.equal(rig.goal.pitch, DOLLHOUSE.wallsUp.pitch); assert.equal(rig.walls, 'up');
  rig.tilt(-10); assert.equal(rig.goal.pitch, DOLLHOUSE.wallsUp.pitch);
  rig.setWalls('down'); rig.tilt(-10); assert.equal(rig.goal.pitch, DOLLHOUSE.pitch.min);
  // rig.eye drives lotWallCuts: a wall between the camera and a room drops
  rig.setView({ yaw: 0 }); rig.setFocus(2, 2, true); rig.update(0);
  const walls = [{ id: 'south', x0: 0, z0: 4, x1: 4, z1: 4 }, { id: 'north', x0: 4, z0: 0, x1: 0, z1: 0 }];
  const sides = { south: { a: -1, b: 0 }, north: { a: -1, b: 0 } };
  const cuts = lotWallCuts(walls, sides, rig.eye, 'cutaway');
  assert.equal(cuts.south, true); assert.equal(cuts.north, false);
});

test('follow tracks a moving target until a pan lets go; state round-trips for saves', () => {
  const rig = createDollhouseRig(); let p = { x: 1, z: 1 };
  rig.follow(() => p); rig.update(0.1); assert.equal(rig.goal.x, 1);
  p = { x: 3, z: 2 }; rig.update(0.1); assert.deepEqual([rig.goal.x, rig.goal.z], [3, 2]); assert.ok(rig.following);
  rig.pan(10, 0); assert.ok(!rig.following);
  const s = rig.state, r2 = createDollhouseRig(); r2.state = s; r2.update(0.016);
  assert.deepEqual(r2.state, s); assert.ok(near(r2.cur.x, s.x));
  // the createRig()-style surface
  r2.pinchStart(100); r2.pinchMove(200); assert.ok(near(r2.goal.dist, Math.max(DOLLHOUSE.dist.min, s.dist / 2)));
});

test('gestures: tap, long press, pan, rotate, two-finger pinch and twist, wheel', () => {
  const rig = createDollhouseRig(), g = createDollhouseGestures(rig);
  g.down({ id: 1, x: 10, y: 10, pointerType: 'touch' }, 0); g.move({ id: 1, x: 12, y: 11 });
  assert.equal(g.up({ id: 1, x: 12, y: 11 }, 100), 'tap');
  g.down({ id: 1, x: 10, y: 10, pointerType: 'touch' }, 0); assert.equal(g.up({ id: 1, x: 10, y: 10 }, 900), 'long');
  rig.setFocus(0, 0, true); rig.setView({ yaw: 0 });
  g.down({ id: 1, x: 0, y: 0, pointerType: 'mouse', button: 0 }, 0); g.move({ id: 1, x: 80, y: 0 });
  assert.equal(g.up({ id: 1, x: 80, y: 0 }, 50), null); assert.ok(rig.goal.x < 0, 'left drag pans');
  const yaw = rig.goal.yaw, pitch = rig.goal.pitch;
  g.down({ id: 1, x: 0, y: 0, pointerType: 'mouse', button: 2 }, 0); g.move({ id: 1, x: 60, y: 30 }); g.up({ id: 1, x: 60, y: 30 });
  assert.ok(rig.goal.yaw < yaw && rig.goal.pitch > pitch, 'right drag rotates and tilts');
  const d0 = rig.goal.dist, y0 = rig.goal.yaw;
  g.down({ id: 1, x: 100, y: 100, pointerType: 'touch' }, 0); g.down({ id: 2, x: 200, y: 100, pointerType: 'touch' }, 0);
  g.move({ id: 2, x: 300, y: 100 }); assert.ok(near(rig.goal.dist, d0 / 2), 'fingers apart zoom in');
  g.move({ id: 2, x: 100, y: 300 }); assert.ok(near(rig.goal.yaw, y0 - Math.PI / 2, 1e-9), 'twist rotates');
  assert.equal(g.up({ id: 2, x: 100, y: 300 }), null); assert.equal(g.up({ id: 1, x: 100, y: 100 }), null);
  const d1 = rig.goal.dist; g.wheel(100); assert.ok(rig.goal.dist > d1);
});

test('keys pan, rotate and zoom at config rates', () => {
  const rig = createDollhouseRig(); rig.setFocus(0, 0, true); rig.setView({ yaw: 0 });
  const d = rig.goal.dist;
  dollhouseKeys(rig, new Set(['forward']), 0.1); assert.ok(near(rig.goal.z, -DOLLHOUSE.keys.pan * d * 0.1));
  dollhouseKeys(rig, new Set(['rotL']), 0.5); assert.ok(near(rig.goal.yaw, DOLLHOUSE.keys.rotate * 0.5));
  dollhouseKeys(rig, new Set(['in']), 0.5); assert.ok(rig.goal.dist < d);
  dollhouseKeys(rig, new Set(), 1); // nothing held: nothing moves
});
