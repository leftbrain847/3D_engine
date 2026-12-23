import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { HELD, heldThing } from '../kits/street_1924/held.js';
import { TABLE_ACTS } from '../src/acts_table.js';
import { KITCHEN_ACTS } from '../src/acts_kitchen.js';

test('held things: hand-sized, light, one or two draws, and the table and kitchen acts find theirs', () => {
  for (const n of Object.keys(HELD)) { const g = heldThing(THREE, shapePen(1), n), s = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); assert.ok(g.children.length <= 2, n); assert.ok(Math.max(s.x, s.y, s.z) < 0.45 && Math.max(s.x, s.y, s.z) > 0.03, `${n} ${s.toArray()}`); let t = 0; g.traverse((o) => { if (o.isMesh) t += o.geometry.index.count / 3; }); assert.ok(t < 2500, `${n} ${t}`); }
  assert.equal(heldThing(THREE, shapePen(1), 'anvil'), null); for (const a of [...TABLE_ACTS, ...KITCHEN_ACTS]) for (const s of ['left', 'right']) if (a.held?.[s]) assert.ok(HELD[a.held[s]], `${a.name}: ${a.held[s]}`);
});
