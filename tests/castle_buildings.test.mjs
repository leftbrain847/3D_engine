// The town's buildings: within their footprint and triangle budget at every level, sound and outward-facing, the same for the same seed, built in steps, changed by damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { builtTo } from '../kits/castle/index.js';
import { BUILDINGS, castleBuilding } from '../kits/castle/buildings.js';
import { buildingSite } from '../kits/castle/site.js';

const KINDS = Object.entries(BUILDINGS).filter(([, s]) => s.tier);
const make = (kind, o) => castleBuilding(THREE, { shapePen }, { kind, ...o });
const tris = (g) => g.index.count / 3, seeds = [1, 2, 3, 4, 5, 6, 7, 8], levels = [0, 1, 2], damages = [0, 1, 2];
const each = (fn) => { for (const [kind, spec] of KINDS) for (const level of levels) for (const damage of damages) for (const seed of seeds) fn(make(kind, { level, damage, seed }), { kind, spec, level, damage, seed, at: `${kind} level ${level} damage ${damage} seed ${seed}` }); };

test('buildings: inside their footprint and budget, foundations below ground', () => {
  each((g, { kind, spec, level, seed, at }) => {
    const b = g.boundingBox, e = 0.02;
    assert.ok(b.max.x <= spec.w / 2 + e && b.min.x >= -spec.w / 2 - e && b.max.z <= spec.d / 2 + e && b.min.z >= -spec.d / 2 - e && b.max.y <= spec.h + e, `${at}: ${JSON.stringify(b)}`);
    assert.ok(b.min.y <= -1.4, `${at}: foundation ${b.min.y}`);
    const P = g.attributes.position; let far = 0; for (const i of g.index.array) far = Math.max(far, Math.hypot(P.getX(i), P.getZ(i))); assert.ok(far <= spec.r + BUILDINGS.poke + e, `${at}: reaches ${far.toFixed(2)} of ${spec.r}`);
    const most = BUILDINGS.budget[kind === 'house' && !((seed >> 1) & 1) ? 'house' : spec.tier][level]; // a small house keeps the smaller budget
    assert.ok(tris(g) <= most && tris(g) > 10, `${at}: ${tris(g)} of ${most}`);
  });
});
test('buildings: sound numbers and every triangle faces out', () => {
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], m = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3();
  each((g, { at }) => {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index.array; assert.ok(P.array.every(Number.isFinite) && g.attributes.uv.array.every(Number.isFinite), at);
    for (let i = 0; i < I.length; i += 3) { m.set(0, 0, 0); for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(P, I[i + k]); m.add(n.fromBufferAttribute(N, I[i + k])); } a.subVectors(v[2], v[0]); assert.ok(n.subVectors(v[1], v[0]).cross(a).dot(m) > 0, `${at}: triangle ${i / 3} is inside out`); }
  });
});
test('buildings: the same options give the same geometry, a new seed a new one, damage changes the shape', () => {
  for (const kind of KINDS.map(([k]) => k)) for (const level of levels) {
    const g = [0, 1, 2].map((damage) => make(kind, { level, damage, seed: 3 })), again = make(kind, { level, seed: 3 });
    assert.deepEqual(g[0].attributes.position.array, again.attributes.position.array, kind); assert.deepEqual(g[0].index.array, again.index.array, kind);
    assert.notDeepEqual(g[0].attributes.position.array, g[1].attributes.position.array, `${kind} battered`); assert.notDeepEqual(g[1].attributes.position.array, g[2].attributes.position.array, `${kind} broken`);
    g[2].computeBoundingBox(); assert.ok(make(kind, { level, seed: 3 }).index.count > 0);
  }
  assert.notDeepEqual(make('house', { seed: 1 }).attributes.position.array, make('house', { seed: 2 }).attributes.position.array);
  assert.throws(() => make('chapel', {}), /no building 'chapel'/);
});
test('buildings: built from the ground up in five to eight steps, with marks for the game', () => {
  for (const [kind, spec] of KINDS) for (const level of [0, 1]) {
    const g = make(kind, { level }), S = g.userData.steps; assert.ok(S.length >= 5 && S.length <= 8, `${kind}: ${S.length} steps`);
    assert.equal(builtTo(g, 0).drawRange.count, 0); assert.ok(builtTo(g, 0.4).drawRange.count < g.index.count, kind); assert.equal(builtTo(g, 1).drawRange.count, g.index.count);
    const { door, smoke, flag } = g.userData.marks; for (const q of [door, smoke, flag]) if (q) assert.ok(q.length === 3 && q.every(Number.isFinite) && Math.abs(q[0]) <= spec.w / 2 && Math.abs(q[2]) <= spec.d / 2 && q[1] <= spec.h + 0.5, `${kind}: ${q}`);
    assert.ok(door && door[2] > 0, `${kind}: the door faces the front`);
  }
});

test('building site: scaffold and piles inside the footprint, within budget, nothing far off', () => {
  for (const [kind, spec] of KINDS) for (const seed of seeds) [250, 120, 0].forEach((most, level) => {
    const g = buildingSite(THREE, { shapePen }, { w: spec.w, d: spec.d, h: spec.h, level, seed }), n = g.index.count / 3, at = `${kind} level ${level} seed ${seed}: ${n}`;
    assert.ok(n <= most && (level === 2 || n > 40), at); assert.ok(g.attributes.position.array.every(Number.isFinite), at);
    if (level < 2) { const b = g.boundingBox; assert.ok(b.max.x <= spec.w / 2 && b.min.x >= -spec.w / 2 && b.max.z <= spec.d / 2 && b.min.z >= -spec.d / 2 && b.max.y <= spec.h, `${at} ${JSON.stringify(b)}`); }
    assert.deepEqual(g.attributes.position.array, buildingSite(THREE, { shapePen }, { w: spec.w, d: spec.d, h: spec.h, level, seed }).attributes.position.array);
  });
});
