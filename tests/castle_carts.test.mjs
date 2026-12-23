// The town's carts: within their triangle budgets with wheels on, sound geometry, wheels that sit on the ground and roll about their own middle, damage that shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { CARTS, castleCart } from '../kits/castle/carts.js';

const LOADS = Object.keys(CARTS.loads), BUDGET = [2200, 650, 110];
const cart = (load, level = 0, damage = 0, seed = 3) => castleCart(THREE, { shapePen }, { load, level, damage, seed });
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const each = (fn) => { for (const load of LOADS) for (const level of [0, 1, 2]) for (const damage of [0, 1, 2]) fn(cart(load, level, damage), `${load} level ${level} damage ${damage}`, load, level, damage); };

test('carts: the loads of the town, each inside its budget with its wheels on', () => {
  assert.deepEqual(LOADS, ['yurt', 'tent', 'granary', 'goods', 'siege', 'empty']);
  each((c, name, load, level) => { const n = (c.body.index.count + c.wheels.length * c.wheel.index.count) / 3; assert.ok(n <= BUDGET[level], `${name}: ${n}`); assert.equal(c.body.userData.steps.length, 1); });
});
test('carts: sound numbers and every triangle faces outwards', () => {
  each((c, name) => {
    for (const g of [c.body, c.wheel]) {
      const P = g.attributes.position, N = g.attributes.normal, I = g.index.array; assert.ok(P.array.every(Number.isFinite) && g.attributes.uv.array.every(Number.isFinite), name);
      for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, I[i + k])), f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), m = new THREE.Vector3(); for (const k of [0, 1, 2]) m.add(new THREE.Vector3().fromBufferAttribute(N, I[i + k])); assert.ok(f.dot(m) > 0, `${name}: triangle ${i / 3} is inside out`); }
    }
  });
});
test('carts: the same options give the same cart, another seed another', () => {
  for (const load of LOADS) assert.deepEqual(cart(load).body.attributes.position.array, cart(load).body.attributes.position.array, load);
  assert.notDeepEqual(cart('granary', 0, 0, 3).body.attributes.position.array, cart('granary', 0, 0, 9).body.attributes.position.array);
});
test('carts: within their footprint, wheels on the ground, pullers between the shafts', () => {
  each((c, name, load, level, damage) => {
    const C = CARTS.loads[load], b = box(c.body), w = box(c.wheel), slack = damage ? 0.65 : 0.05;
    assert.ok(Math.abs(w.min.y + C.r) < 0.09 && Math.abs(w.max.y - C.r) < 0.09 && Math.abs(w.min.z + w.max.z) < 0.09 && w.max.x < 0.3, `${name}: wheel centred on its axle`);
    if (damage === 2) { assert.equal(c.wheels.length, 0); assert.ok(b.min.y > -0.35 && b.max.x < 6 && b.min.z > -4.5, `${name}: ${JSON.stringify(b)}`); return; }
    assert.equal(c.wheels.length, C.axles.length * 2); for (const p of c.wheels) { assert.equal(p.y, C.r); assert.ok(Math.abs(p.x) + w.max.x <= C.width / 2 + 0.05, name); }
    assert.ok(b.min.y > -0.05 && b.max.y <= C.height + slack, `${name}: height ${b.min.y} ${b.max.y}`);
    assert.ok(Math.max(-b.min.x, b.max.x) <= C.width / 2 + slack + 0.2 && Math.max(-b.min.z, b.max.z) <= C.length / 2 + slack, `${name}: ${JSON.stringify(b)}`);
    assert.ok(c.hitch[2] > c.shaft.z0 && c.hitch[2] < c.shaft.z1 && c.hitch[1] === 0);
  });
});
test('carts: damage changes the shape, a wreck lies lower and spills to one side', () => {
  for (const load of LOADS) for (const level of [0, 1]) { const [a, b, c] = [0, 1, 2].map((d) => cart(load, level, d)); assert.notDeepEqual(a.body.attributes.position.array, b.body.attributes.position.array, load); assert.ok(box(c.body).max.x > box(a.body).max.x + 1, `${load}: spilled`); }
  assert.ok(box(cart('yurt', 0, 2).body).max.y < box(cart('yurt').body).max.y);
  assert.throws(() => cart('gold'), /no cart load 'gold'/);
});
