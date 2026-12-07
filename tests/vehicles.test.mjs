import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import {
  makeVehicle, driveTo, driveInput, park, stepVehicles, makeTraffic, board, alight, aboard, wheelSpin, steerAngle,
  vehicleBox, boxOverlap, turnRadius, specOf, laneAt, laneProject, VEHICLES,
} from '../src/vehicles.js';
import { makeAgent } from '../src/nav.js';

const DT = 1 / 30;
const run = (list, seconds, world = {}, each = null) => { const out = []; for (let t = 0; t < seconds; t += DT) { out.push(...stepVehicles(list, DT, world)); each?.(); } return out; };
const rectBox = (r) => ({ cx: (r.minX + r.maxX) / 2, cz: (r.minZ + r.maxZ) / 2, ux: 0, uz: 1, hl: (r.maxZ - r.minZ) / 2, hw: (r.maxX - r.minX) / 2 });

test('kinds carry 1920s settings; turning radius comes from wheelbase and steer limits', () => {
  const k = VEHICLES.kinds;
  assert.ok(k.car.maxSpeed > k.truck.maxSpeed && k.truck.maxSpeed > k.cart.maxSpeed);
  for (const kind of ['car', 'truck', 'cart']) assert.ok(Math.abs(turnRadius(k[kind]) - k[kind].turnRadius) < 1e-9 || turnRadius(k[kind]) > k[kind].turnRadius);
  const v = makeVehicle({ kind: 'truck' }); assert.equal(v.kind, 'vehicle'); assert.equal(v.type, 'truck'); assert.equal(v.seats, 1);
  assert.equal(makeVehicle({ seats: 1 }).seats, 1);
  assert.throws(() => makeVehicle({ kind: 'zeppelin' }), /unknown/);
});

test('driveTo arrives and stops: ahead, off to the side, and behind', () => {
  for (const [x, z] of [[20, 60], [6, 3], [0, -15], [-30, -10]]) {
    const v = makeVehicle({ x: 0, z: 0 }); driveTo(v, x, z);
    const arrived = run([v], 40);
    assert.ok(arrived.includes(v), `reached (${x}, ${z})`);
    assert.ok(Math.hypot(v.x - x, v.z - z) < VEHICLES.arrive + 0.6, `stopped near (${x}, ${z}): at ${v.x.toFixed(1)}, ${v.z.toFixed(1)}`);
    assert.equal(v.speed, 0); assert.equal(v.mode, 'idle');
  }
});

test('top speed holds per kind; manual throttle, brake and reverse work', () => {
  const car = makeVehicle({ x: 0 }), cart = makeVehicle({ x: 20, kind: 'cart' });
  driveInput(car, 1, 0); driveInput(cart, 1, 0); run([car, cart], 20);
  assert.ok(Math.abs(car.speed - 15) < 1e-6 && Math.abs(cart.speed - 4) < 1e-6, `${car.speed} ${cart.speed}`);
  driveInput(car, -1, 0); run([car], 4); assert.ok(car.speed < 0, 'brakes to a stop, then reverses');
  park(car); run([car], 3); assert.equal(car.speed, 0);
  driveInput(car, 0.5, 1); run([car], 2); assert.ok(steerAngle(car) < 0, 'steer right turns the wheels right (heading falls)');
});

test('a car stops for a pedestrian in its path and goes again when clear', () => {
  const v = makeVehicle({ x: 0, z: 0 }), p = makeAgent({ x: 0, z: 40, fixed: true }); driveTo(v, 0, 90);
  const world = { agents: [p] };
  run([v], 15, world);
  const front = v.z + specOf(v).length / 2;
  assert.equal(v.speed, 0, 'stopped'); assert.ok(front < 40 - VEHICLES.person, `front bumper ${front.toFixed(2)} short of the pedestrian`);
  assert.ok(front > 30, 'but got close');
  p.x = 8; // they step onto the sidewalk
  assert.ok(run([v], 20, world).includes(v), 'drives on and arrives');
});

test('a car never drives into a pedestrian who steps out beside it, nor a vehicle', () => {
  const v = makeVehicle({ x: 0, z: 0 }), w = makeVehicle({ x: 3, z: 12, heading: -Math.PI / 2 }), p = makeAgent({ x: 1.3, z: 4 });
  driveInput(v, 1, -0.6); // swing left toward the person and the parked car
  run([v, w], 6, { agents: [p] }, () => {
    assert.ok(!boxOverlap(vehicleBox(v), vehicleBox(w)));
    const b = vehicleBox(v), dx = p.x - b.cx, dz = p.z - b.cz;
    assert.ok(!(Math.abs(dx * b.ux + dz * b.uz) < b.hl + VEHICLES.person && Math.abs(-dx * b.uz + dz * b.ux) < b.hw + VEHICLES.person));
  });
});

test('obstacles are never entered, whatever the driving', () => {
  const rects = [{ minX: -6, maxX: 6, minZ: 25, maxZ: 35 }, { minX: 10, maxX: 14, minZ: -5, maxZ: 40 }];
  const bounds = { minX: -30, maxX: 30, minZ: -30, maxZ: 60 };
  let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let trial = 0; trial < 12; trial++) {
    const v = makeVehicle({ x: -8 + rand() * 14, z: rand() * 10, heading: rand() * 6.28, kind: ['car', 'truck', 'cart'][trial % 3] });
    for (let leg = 0; leg < 6; leg++) {
      if (leg % 2) driveInput(v, rand() * 2 - 0.6, rand() * 2 - 1); else driveTo(v, -25 + rand() * 50, -25 + rand() * 80);
      run([v], 6, { obstacles: rects, bounds }, () => {
        for (const r of rects) assert.ok(!boxOverlap(vehicleBox(v), rectBox(r)), `trial ${trial} inside a building`);
        assert.ok(v.x > bounds.minX && v.x < bounds.maxX && v.z > bounds.minZ && v.z < bounds.maxZ);
      });
    }
  }
});

test('traffic queues behind a stopped vehicle instead of overlapping', () => {
  const tr = makeTraffic([{ points: [[0, 0], [0, 200]], twoWay: false }]);
  const block = makeVehicle({ x: 0, z: 80 }); // broken down in the lane
  const cars = [0, 8, 16, 24].map((s, i) => tr.add(makeVehicle({ id: i, kind: i === 2 ? 'truck' : 'car' }), 0, s));
  const all = [block, ...cars];
  for (let t = 0; t < 60; t += DT) {
    tr.update(all); stepVehicles(all, DT);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(!boxOverlap(vehicleBox(all[i]), vehicleBox(all[j])), 'overlap');
  }
  const order = [...cars].sort((a, b) => b.z - a.z);
  assert.deepEqual(order.map((c) => c.id), [3, 2, 1, 0], 'nobody overtook');
  let ahead = block;
  for (const c of order) {
    const gap = (ahead.z - specOf(ahead).length / 2) - (c.z + specOf(c).length / 2);
    assert.ok(c.speed === 0 && gap > 0.5 && gap < 6, `queued with a ${gap.toFixed(2)} m gap`); ahead = c;
  }
});

test('traffic keeps right on a two-way loop and keeps flowing without collisions', () => {
  const ring = [[-40, -40], [40, -40], [40, 40], [-40, 40]];
  const tr = makeTraffic([{ points: ring, loop: true }]);
  assert.equal(tr.lanes.length, 2);
  // lane 0 drives +x along the bottom edge (z = -40); right of travel is +z, so it runs 1.6 m inside the ring
  const [l0, l1] = tr.lanes, at = (l, x, z) => laneAt(l, laneProject(l, x, z));
  assert.ok(Math.abs(at(l0, 0, -40).z - -38.4) < 1e-6 && Math.abs(at(l0, 0, -40).heading - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(at(l1, 0, -40).z - -41.6) < 1e-6, 'the other way keeps right too: outside');
  assert.ok(Math.abs(l0.pts[0].x - -38.4) < 1e-6 && Math.abs(l0.pts[0].z - -38.4) < 1e-6, 'corners stay 1.6 m off both edges');
  const cars = []; for (let i = 0; i < 10; i++) cars.push(tr.add(makeVehicle({ id: i }), i % 2, (i >> 1) * 25));
  const start = cars.map((c) => ({ x: c.x, z: c.z }));
  let moved = 0;
  for (let t = 0; t < 90; t += DT) {
    tr.update(cars); stepVehicles(cars, DT);
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) assert.ok(!boxOverlap(vehicleBox(cars[i]), vehicleBox(cars[j])), 'overlap');
  }
  for (let i = 0; i < cars.length; i++) moved += Math.hypot(cars[i].x - start[i].x, cars[i].z - start[i].z) > 1 || cars[i].speed > 3 ? 1 : 0;
  assert.equal(moved, cars.length, 'everyone is still driving');
});

test('traffic takes a joining lane at the end of a road, or stops at a dead end', () => {
  const tr = makeTraffic([{ points: [[0, 0], [0, 40]], twoWay: false }, { points: [[0, 40], [40, 40]], twoWay: false }, { points: [[40, 40], [40, 60]], twoWay: false }]);
  assert.deepEqual(tr.lanes[0].next, [1]);
  const v = tr.add(makeVehicle(), 0, 0);
  for (let t = 0; t < 40; t += DT) { tr.update([v]); stepVehicles([v], DT); }
  assert.equal(v.traffic.lane, 2); assert.equal(v.speed, 0); assert.ok(v.z > 55 && v.z < 61, `stopped at the end, z ${v.z.toFixed(1)}`);
});

test('board and alight round trip: seats, doors, the agent hidden then placed by the door', () => {
  const v = makeVehicle({ x: 10, z: 5, heading: 0 }), me = makeAgent({ id: 'me', x: 8, z: 5 }), pal = makeAgent({ id: 'pal' });
  assert.deepEqual(board(v, me, true), { seat: 0, side: 'left', role: 'driver' });
  assert.equal(v.driver, 'me'); assert.ok(me.seated); assert.equal(board(v, me, true), null, 'already aboard');
  assert.deepEqual(board(v, 'pal'), { seat: 1, side: 'right', role: 'passenger' });
  assert.equal(board(v, 'x2').seat, 2); assert.equal(board(v, 'x3').seat, 3); assert.equal(board(v, 'x4'), null, 'full');
  assert.equal(board(makeVehicle(), 'y', true).seat, 0); assert.equal(board(v, 'z', true), null, 'someone is driving');
  driveInput(v, 1, 0); run([v], 1); assert.equal(alight(v, me), null, 'not while moving');
  park(v); run([v], 3);
  const out = alight(v, me);
  assert.equal(out.side, 'left'); assert.ok(out.x > v.x, 'heading +z, the left door is on +x');
  assert.ok(Math.abs(out.x - v.x - (specOf(v).width / 2 + VEHICLES.doorGap)) < 1e-9);
  assert.equal(v.driver, null); assert.equal(me.seated, null); assert.equal(me.x, out.x); assert.equal(me.z, out.z);
  assert.ok(aboard(v, 'pal'));
  const wall = { minX: v.x - 3, maxX: v.x - 0.9, minZ: v.z - 5, maxZ: v.z + 5 }; // right door against a wall
  const o2 = alight(v, pal, { obstacles: [wall] }); assert.equal(o2.side, 'left', 'slides across to the free side');
  assert.ok(!aboard(v, 'pal')); assert.deepEqual(v.passengers, ['x2', 'x3']);
});

test('wheel spin follows distance rolled; steer angle follows the wheel', () => {
  const v = makeVehicle(); v.speed = 2; const r = 0.5;
  const a = wheelSpin(v, 0.1, r); assert.ok(Math.abs(a - 0.4) < 1e-9);
  v.speed = -2; assert.ok(Math.abs(wheelSpin(v, 0.1, r)) < 1e-9);
  v.steer = 0.3; assert.equal(steerAngle(v), 0.3);
});

test('vehicles are deterministic: same inputs, same path', () => {
  const go = () => { const v = makeVehicle(); driveTo(v, 30, 12); run([v], 5); return [v.x, v.z, v.heading]; };
  assert.deepEqual(go(), go());
});
