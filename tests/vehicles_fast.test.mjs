// The prepared-obstacle, scratch-box stepVehicles must match the old one exactly, and pick up edited obstacles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import * as NEW from '../src/vehicles.js';
import * as OLD from './ref/vehicles_v0_1.js';
import { step } from '../src/nav.js';
import { scene, rng } from './vehicle_scene.mjs';

const snap = (list) => list.map((v) => [v.x, v.z, v.heading, v.speed, v.steer, v.blocked, v.mode]);

for (const [seed, nv, nb] of [[1, 10, 200], [2, 40, 200], [3, 25, 60]]) {
  test(`stepVehicles matches the old one bit for bit: seed ${seed}, ${nv} vehicles, ${nb} buildings`, () => {
    const a = scene(NEW, seed, nv, nb), b = scene(OLD, seed, nv, nb);
    let blocked = 0;
    for (let s = 0; s < 450; s++) {
      a.traffic.update(a.list); b.traffic.update(b.list);
      const ra = NEW.stepVehicles(a.list, 1 / 30, a.world), rb = OLD.stepVehicles(b.list, 1 / 30, b.world);
      assert.deepEqual(ra.map((v) => v.id), rb.map((v) => v.id), `arrivals differ at step ${s}`);
      assert.deepEqual(snap(a.list), snap(b.list), `vehicles differ at step ${s}`);
      if (s % 10 === 0) { step(a.world.agents, 1 / 3); step(b.world.agents, 1 / 3); }
      blocked += a.list.filter((v) => v.blocked).length;
    }
    assert.ok(blocked > 0, 'the scene exercises refused moves');
  });
}

test('clearAhead matches the old one from many poses', () => {
  const a = scene(NEW, 5, 20, 200), b = scene(OLD, 5, 20, 200), r = rng(9);
  for (let i = 0; i < 400; i++) {
    const x = r() * 200, z = r() * 200, h = r() * 6.28, dir = r() < 0.5 ? 1 : -1;
    const va = NEW.makeVehicle({ x, z, heading: h, kind: 'truck' }), vb = OLD.makeVehicle({ x, z, heading: h, kind: 'truck' });
    assert.equal(NEW.clearAhead(va, dir, a.world, a.list), OLD.clearAhead(vb, dir, b.world, b.list));
  }
});

test('prepareObstacles is cached per array and picks up edits, additions and removals', () => {
  const obstacles = [{ minX: 0, maxX: 4, minZ: 20, maxZ: 24 }];
  const P = NEW.prepareObstacles(obstacles); assert.equal(NEW.prepareObstacles(obstacles), P, 'same array, same prepared object');
  const v = NEW.makeVehicle({ x: 2, z: 0 }), world = { obstacles };
  const before = NEW.clearAhead(v, 1, world); assert.ok(before < 20 && before > 15, `wall ahead at ${before}`);
  obstacles[0].minZ = 10; obstacles[0].maxZ = 12; // moved in place
  assert.ok(NEW.clearAhead(v, 1, world) < 9, 'an edited rect is seen');
  obstacles.length = 0; assert.equal(NEW.clearAhead(v, 1, world), NEW.VEHICLES.look, 'a removed rect is gone');
  obstacles.push({ minX: 1, maxX: 3, minZ: 6, maxZ: 7 }); assert.ok(NEW.clearAhead(v, 1, world) < 5, 'an added rect is seen');
});

test('a huge rect (bigger than the grid filing limit) still blocks', () => {
  const big = { minX: -5000, maxX: 5000, minZ: 30, maxZ: 40 };
  const v = NEW.makeVehicle({ x: 1234, z: 0 }), o = OLD.makeVehicle({ x: 1234, z: 0 });
  assert.equal(NEW.clearAhead(v, 1, { obstacles: [big] }), OLD.clearAhead(o, 1, { obstacles: [big] }));
  assert.ok(NEW.clearAhead(v, 1, { obstacles: [big] }) < NEW.VEHICLES.look);
});
