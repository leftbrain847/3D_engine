// The caravan view: a few draws for any number of carts, wheels that roll with the ground they cover, wrecks where carts are lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { caravanView, CARAVAN, CARTS } from '../kits/castle/index.js';

const make = (height) => caravanView(THREE, { shapePen }, { material: new THREE.MeshBasicMaterial(), height, full: { cart: 160, heart: 700 } });
const train = () => ['yurt', 'tent', 'tent', 'granary', 'house', 'trebuchet'].map((kind, i) => ({ kind, x: 0, z: -i * 7, h: 0, hp: i ? 160 : 700, heart: !i }));
const drawn = (v) => v.group.children.filter((p) => p.count);

test('caravan: six carts are ten draws or fewer, two tents share one, and every load is one the kit draws', () => {
  const v = make(), c = train(); v.update(c, 0.1); assert.ok(drawn(v).length <= 10, `${drawn(v).length}`); assert.equal(drawn(v).reduce((t, p) => t + (p.count === 2 ? 1 : 0), 0) > 0, true); for (const l of [...Object.values(CARAVAN.load), CARAVAN.other]) assert.ok(CARTS.loads[l], l);
});
test('caravan: wheels turn by the distance covered, forwards for forwards, and carts tilt with the slope', () => {
  const v = make((x, z) => z * 0.2), c = [{ kind: 'goods', x: 0, z: 0, h: 0, hp: 160 }], wheel = () => drawn(v)[1], up = (p) => { const m = new THREE.Matrix4(); p.getMatrixAt(0, m); return new THREE.Vector3(0, 1, 0).transformDirection(m); }; v.update(c, 0.1); const nose = () => { const m = new THREE.Matrix4(); drawn(v)[0].getMatrixAt(0, m); return new THREE.Vector3(0, 0, 1).transformDirection(m); }; assert.ok(nose().y > 0.15, 'nose up on a climb');
  const flat = make(), before = () => up(drawn(flat)[1]); flat.update(c, 0.1); const a = before(); c[0].z = 0.2; flat.update(c, 0.1); const b = before(); assert.ok(b.z > a.z + 0.1, 'the top of a wheel moves forwards'); assert.ok(wheel());
});
test('caravan: a cart hit looks battered, a cart lost lies wrecked for a while, and arriving leaves no wrecks', () => {
  const v = make(), c = train(); v.update(c, 0.1); c[1].hp = 20; v.update(c, 0.1); assert.equal(v.wrecks.length, 0); c.splice(1, 1); v.update(c, 0.1); assert.equal(v.wrecks.length, 1); assert.equal(v.wrecks[0].load, 'tent'); v.update(c, CARAVAN.wreckFor + 1); assert.equal(v.wrecks.length, 0); v.update([], 0.1); assert.equal(v.wrecks.length, 0); assert.equal(drawn(v).length, 0);
  assert.equal(v.look(10), 0); assert.equal(v.look(400), 2); v.update(train(), 0.1); v.dispose();
});
