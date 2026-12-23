import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MARKET, marketStalls } from '../kits/street_1924/market.js';
import { TOWN_DRESS } from '../src/town_dress.js';

const S = [{ x: 3, z: 2, heading: 0, roof: 0.2 }, { x: 8, z: 2, heading: Math.PI, roof: 0.7 }, { x: 3, z: 9, heading: 0, roof: 0.9 }, { x: 8, z: 9, heading: Math.PI, roof: 0.4 }];
test('market: four stalls are two draws, under 60,000 triangles, the same every time', () => {
  const m = marketStalls(THREE, { mergeGeometries }, S, { y: 0.1 }), n = marketStalls(THREE, { mergeGeometries }, S, { y: 0.1 }); assert.equal(m.group.children.length, 2); assert.ok(m.triangles < 60000, `${m.triangles}`);
  for (const i of [0, 1]) assert.deepEqual(m.group.children[i].geometry.attributes.position.array.slice(0, 3000), n.group.children[i].geometry.attributes.position.array.slice(0, 3000));
});
test('market: the counter keeps the plain stall\'s footprint and no numbers are broken', () => {
  const T = TOWN_DRESS.market.stall; assert.deepEqual([MARKET.w, MARKET.d], [T.w, T.d]); const m = marketStalls(THREE, { mergeGeometries }, [{ x: 0, z: 0, heading: 0, roof: 0 }]), b = new THREE.Box3().setFromObject(m.group.children[0]); assert.ok(b.max.x - b.min.x < T.w + 0.1 && b.max.z - b.min.z < T.d + 0.12, JSON.stringify(b)); assert.ok(b.min.y >= -0.001);
  for (const c of m.group.children) assert.ok(c.geometry.attributes.position.array.every(Number.isFinite));
});
