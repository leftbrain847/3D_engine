import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStick, stickCurve, stickToWorld, STICK } from '../src/stick.js';
import { makeAgent, steer, steerSpeed, step, clipFor, goTo, NAV } from '../src/nav.js';
import { createRig } from '../src/camera.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('stick: dead zone reads 0, the rim reads 1, past the rim clamps, the curve is gentle near the middle', () => {
  assert.equal(stickCurve(0), 0);
  assert.equal(stickCurve(STICK.deadZone * 0.99), 0);
  assert.equal(stickCurve(1), 1);
  assert.equal(stickCurve(3), 1);
  const mid = 0.5, lin = (mid - STICK.deadZone) / (1 - STICK.deadZone);
  assert.ok(stickCurve(mid) < lin, 'curve > 1 sits below linear in the middle');
  for (let r = 0; r < 1; r += 0.05) assert.ok(stickCurve(r + 0.05) >= stickCurve(r), 'monotonic');
  assert.equal(stickCurve(0.5, { deadZone: 0, curve: 1 }), 0.5);
});

test('stick: start, move, value and end', () => {
  const s = createStick({ radius: 50, deadZone: 0.1, curve: 1, follow: false });
  assert.deepEqual(s.value(), { x: 0, y: 0, mag: 0, active: false });
  s.start(100, 200);
  s.move(103, 200); assert.equal(s.value().mag, 0, 'inside the dead zone'); assert.equal(s.value().active, true);
  s.move(100, 150); { const v = s.value(); assert.ok(near(v.mag, 1)); assert.ok(near(v.y, 1)); assert.ok(near(v.x, 0)); } // screen up = +y
  s.move(150, 200); { const v = s.value(); assert.ok(near(v.x, 1)); assert.ok(near(v.y, 0)); }
  s.move(100, 400); { const v = s.value(); assert.ok(near(v.mag, 1)); assert.ok(near(v.y, -1)); assert.ok(s.view().ky <= 250 + 1e-9, 'knob drawn inside the rim'); }
  s.move(100, 228); { const v = s.value(); assert.ok(near(v.mag, (28 / 50 - 0.1) / 0.9)); }
  s.end(); assert.deepEqual(s.value(), { x: 0, y: 0, mag: 0, active: false });
});

test('stick: with follow the base slides after the thumb, so reversing answers at once', () => {
  const s = createStick({ radius: 50, follow: true });
  s.start(0, 0); s.move(200, 0);
  const v = s.view(); assert.equal(v.bx, 150); assert.equal(v.kx, 200);
  s.move(100, 0); assert.ok(s.value().x < 0, 'pulling back from a long drag points the other way');
});

test('stickToWorld: up walks away from the camera, right goes to its right', () => {
  const up = stickToWorld({ x: 0, y: 1, mag: 1 }, 0); // camera looks along +z
  assert.ok(near(up.x, 0) && near(up.z, 1)); assert.equal(up.speed, 1); assert.ok(near(up.heading, 0));
  const right = stickToWorld({ x: 0.5, y: 0, mag: 0.5 }, 0); // looking along +z, screen right is -x
  assert.ok(near(right.x, -1) && near(right.z, 0)); assert.equal(right.speed, 0.5);
  const turned = stickToWorld({ x: 0, y: 1, mag: 1 }, Math.PI / 2); // camera looks along +x
  assert.ok(near(turned.x, 1) && near(turned.z, 0, 1e-12));
  const none = stickToWorld({ x: 0, y: 0, mag: 0 }, 1); assert.equal(none.speed, 0); assert.equal(none.heading, null);
});

const run = (agents, seconds, input, bounds) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 30) { if (input) input(); step(agents, 1 / 30, bounds); } };

test('steer: walks the way the stick points, turning at the turn rate', () => {
  const a = makeAgent({ x: 0, z: 0, heading: 0 });
  run([a], 2, () => steer(a, 1, 0, 0.6)); // +x, walking
  assert.ok(a.x > 1.5 && Math.abs(a.z) < 0.5, `went +x: ${a.x.toFixed(2)}, ${a.z.toFixed(2)}`);
  assert.ok(near(a.heading, Math.PI / 2, 1e-6)); assert.equal(clipFor(a), 'walk');
  const b = makeAgent({ heading: 0 }); steer(b, -1, 0, 1); step([b], 1 / 30);
  assert.ok(near(Math.abs(b.heading), NAV.turnRate / 30, 1e-9), 'turned no more than turnRate * dt');
});

test('steer: speed follows deflection; full runs, about 60% walks, a little strolls', () => {
  assert.ok(near(steerSpeed(NAV.steer.walkAt), NAV.speed.walk)); assert.ok(near(steerSpeed(1), NAV.speed.run)); assert.equal(steerSpeed(0), 0);
  const go = (s) => { const a = makeAgent(); run([a], 2, () => steer(a, 0, 1, s)); return a; };
  const stroll = go(0.2), walk = go(0.6), runner = go(1);
  assert.ok(stroll.z < walk.z && walk.z < runner.z);
  assert.ok(near(walk.speed, NAV.speed.walk, 1e-9)); assert.ok(near(runner.speed, NAV.speed.run, 1e-9));
  assert.equal(clipFor(stroll), 'walk'); assert.equal(clipFor(walk), 'walk'); assert.equal(clipFor(runner), 'run');
});

test('steer: letting go eases to a stand (no snap), then idles', () => {
  const a = makeAgent(); run([a], 1, () => steer(a, 0, 1, 1));
  const v0 = a.speed; step([a], 1 / 30);
  assert.ok(a.moving && a.speed > 0 && a.speed < v0, 'slowing, still moving one step after release');
  run([a], NAV.steer.release + 0.1);
  assert.equal(a.moving, false); assert.equal(a.speed, 0); assert.equal(clipFor(a), 'idle');
  const z = a.z; run([a], 1); assert.equal(a.z, z, 'stays put');
});

test('steer: bounds and per-level bounds hold, crowd avoidance still steers round someone', () => {
  const a = makeAgent(); run([a], 4, () => steer(a, 1, 0, 1), { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
  assert.equal(a.x, 1);
  const r = makeAgent({ level: 1, y: 6 }); run([r], 4, () => steer(r, 0, 1, 1), [{ level: 0, minX: -9, maxX: 9, minZ: -9, maxZ: 9 }, { level: 1, minX: -1, maxX: 1, minZ: -1, maxZ: 1, y: 6 }]);
  assert.equal(r.z, 1); assert.equal(r.y, 6);
  const stand = makeAgent({ x: 0, z: 3, fixed: true }), w = makeAgent();
  let minD = Infinity; for (let t = 0; t < 4; t += 1 / 30) { steer(w, 0, 1, 0.6); step([stand, w], 1 / 30); minD = Math.min(minD, Math.hypot(w.x - stand.x, w.z - stand.z)); }
  assert.ok(minD >= NAV.avoid.radius * 0.9, `closest ${minD.toFixed(2)}`); assert.ok(w.z > 4, 'got past');
  assert.deepEqual([stand.x, stand.z], [0, 3]);
});

test('steer drops a destination; goTo afterwards takes over again', () => {
  const a = makeAgent(); goTo(a, 0, 10); steer(a, 1, 0, 1); assert.equal(a.dest, null);
  run([a], 0.5, () => steer(a, 1, 0, 1)); goTo(a, a.x, a.z + 5); assert.equal(a.steerV, 0);
  run([a], 6); assert.equal(a.dest, null); assert.equal(a.moving, false);
});

test('agents that never steer get no steering fields', () => {
  const a = makeAgent(); goTo(a, 0, 3); run([a], 3);
  assert.equal('steer' in a, false); assert.equal('steerV' in a, false);
});

test('camera hold: the view keeps its world angle while the target turns', () => {
  const rig = createRig(); const t = { x: 0, y: 0, z: 0, heading: 0 };
  const p0 = rig.update(t, 1 / 30); const look0 = Math.atan2(p0.look.x - p0.pos.x, p0.look.z - p0.pos.z);
  rig.dragStart(0, 0); rig.hold(0.8); t.heading = 0.8; rig.dragMove(0, 0); rig.snap();
  const p1 = rig.update(t, 1 / 30); const look1 = Math.atan2(p1.look.x - p1.pos.x, p1.look.z - p1.pos.z);
  assert.ok(near(look0, look1, 1e-9));
});

test('ghost: walks straight through a crowd and out of bounds; the crowd moves as if it were not there', () => {
  const mk = () => [makeAgent({ x: 0, z: 2, fixed: true }), makeAgent({ x: -3, z: 4 }), makeAgent({ x: 3, z: 4 })];
  const A = mk(), B = mk(); goTo(A[1], 3, 4); goTo(A[2], -3, 4); goTo(B[1], 3, 4); goTo(B[2], -3, 4);
  const g = makeAgent({ x: 0, z: 0 }); g.ghost = true;
  const box = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  for (let t = 0; t < 4; t += 1 / 30) { steer(g, 0, 1, 1); step([g, ...A], 1 / 30, box); step(B, 1 / 30, box); }
  assert.ok(Math.abs(g.x) < 1e-9, 'never deflected sideways'); assert.ok(g.z > 10, 'out past the bounds');
  for (let i = 0; i < 3; i++) assert.deepEqual([A[i].x, A[i].z, A[i].heading], [B[i].x, B[i].z, B[i].heading], 'bit for bit the same paths');
});
