// The towers, gatehouse, keep and banners: triangle budgets per level of detail, sound geometry, the same every time, built in steps, damage that changes the shape, and
// footprints inside their stated size.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { builtTo } from '../kits/castle/index.js';
import { TOWERS, castleTower, castleBanner } from '../kits/castle/towers.js';
import { GATEHOUSE, castleGatehouse } from '../kits/castle/gatehouse.js';
import { castleKeep } from '../kits/castle/keep.js';

const deps = { shapePen }, LEVELS = [0, 1, 2], DAMAGE = [0, 1, 2], tris = (g) => g.index.count / 3;
// max: triangles per level; half: how far the piece may reach in x and z (roofs, stairs and fallen stones included); top: how high
const PIECES = {
  watch: { make: (o) => castleTower(THREE, deps, { kind: 'watch', ...o }), max: [2200, 700, 100], half: [2.8, 2.8], top: 11 },
  round: { make: (o) => castleTower(THREE, deps, { kind: 'round', ...o }), max: [5000, 1500, 220], half: [7, 7], top: 21 },
  square: { make: (o) => castleTower(THREE, deps, { kind: 'square', ...o }), max: [5200, 1500, 220], half: [6.5, 6.5], top: 20 },
  keep1: { make: (o) => castleKeep(THREE, deps, { size: 1, ...o }), max: [9000, 3000, 450], half: [7.6, 10.5], top: 23 },
  keep2: { make: (o) => castleKeep(THREE, deps, { size: 2, ...o }), max: [24000, 8000, 1200], half: [14, 14], top: 45 },
};
const parts = (g) => [g.frame, g.bridge.geometry, g.portcullis.geometry];

function sound(g, name) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  assert.ok(P.array.every(Number.isFinite) && g.attributes.uv.array.every(Number.isFinite), `${name}: NaN`);
  for (let i = 0; i < I.length; i += 3) {
    a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); n.set(0, 0, 0); for (let k = 0; k < 3; k++) n.add(m.fromBufferAttribute(N, I[i + k]));
    assert.ok(b.cross(c).dot(n) > 0, `${name}: triangle ${i / 3} is inside out`);
  }
}

test('every piece keeps its triangle budget, is sound, and stands within its size, at every level and damage', () => {
  for (const [name, p] of Object.entries(PIECES)) for (const damage of DAMAGE) for (const level of LEVELS) {
    const g = p.make({ level, damage, seed: 3 }), id = `${name} level ${level} damage ${damage}`, box = g.boundingBox;
    assert.ok(tris(g) <= p.max[level], `${id}: ${tris(g)} > ${p.max[level]}`); sound(g, id);
    assert.ok(Math.max(-box.min.x, box.max.x) <= p.half[0] && Math.max(-box.min.z, box.max.z) <= p.half[1] && box.max.y <= p.top && box.min.y >= -1.7, `${id}: ${JSON.stringify(box)}`);
  }
});
test('gatehouse: all parts together keep the budget, the bridge is the size asked, the passage is open', () => {
  for (const damage of DAMAGE) for (const level of LEVELS) {
    const g = castleGatehouse(THREE, deps, { level, damage, seed: 2 }), n = parts(g).reduce((t, q) => t + tris(q), 0), id = `gate level ${level} damage ${damage}`;
    assert.ok(n <= [12000, 3800, 600][level], `${id}: ${n}`); parts(g).forEach((q, i) => sound(q, `${id} part ${i}`));
    const b = g.bridge.geometry.boundingBox; assert.ok(b.max.z <= GATEHOUSE.bridge.length + 0.3 && b.max.x - b.min.x < GATEHOUSE.bridge.width + 0.3); assert.equal(g.chains.length, 2); assert.ok(g.bridge.up < g.bridge.down && g.portcullis.lift > 3);
    // nothing of the frame stands in the way of a soldier (2.25 m) walking through
    const P = g.frame.attributes.position, I = g.frame.index.array, way = new THREE.Box3(new THREE.Vector3(-1.6, 0.2, -1.2), new THREE.Vector3(1.6, 2.6, 0.85)), tri = new THREE.Triangle();
    for (let i = 0; i < I.length; i += 3) { tri.a.fromBufferAttribute(P, I[i]); tri.b.fromBufferAttribute(P, I[i + 1]); tri.c.fromBufferAttribute(P, I[i + 2]); assert.ok(!way.intersectsTriangle(tri), `${id}: the passage is blocked`); }
  }
});
test('the same options give the same geometry, another seed another', () => {
  for (const [name, p] of Object.entries(PIECES)) { const a = p.make({ damage: 1, seed: 5 }), b = p.make({ damage: 1, seed: 5 }); assert.deepEqual(a.attributes.position.array, b.attributes.position.array, name); assert.deepEqual(a.index.array, b.index.array, name); }
  const q = () => parts(castleGatehouse(THREE, deps, { damage: 2, seed: 4 })).map((g) => g.attributes.position.array); assert.deepEqual(q(), q());
  assert.notDeepEqual(PIECES.round.make({ seed: 1 }).attributes.paint.array, PIECES.round.make({ seed: 2 }).attributes.paint.array);
});
test('each whole piece is built in 5 to 8 steps, from the ground up', () => {
  const all = [...Object.entries(PIECES).map(([n, p]) => [n, p.make({})]), ['gate', castleGatehouse(THREE, deps).frame]];
  for (const [name, g] of all) {
    const S = g.userData.steps, P = g.attributes.position; assert.ok(S.length >= 5 && S.length <= 8, `${name}: ${S.length} steps`); assert.ok(S.every((v, i) => v > (S[i - 1] ?? 0)), name);
    let top = -9; for (let i = 0; i < S[0]; i++) top = Math.max(top, P.getY(g.index.array[i])); assert.ok(top < 2.5, `${name}: the first step reaches ${top}`);
    assert.equal(builtTo(g, 0).drawRange.count, 0); assert.equal(builtTo(g, 1).drawRange.count, g.index.count);
  }
});
test('damage changes the shape, and a broken tower or keep stands lower', () => {
  for (const [name, p] of Object.entries(PIECES)) { const g = DAMAGE.map((damage) => p.make({ damage, level: 1, seed: 3 })); assert.notDeepEqual(g[0].attributes.position.array, g[1].attributes.position.array, name); assert.ok(g[2].boundingBox.max.y < g[0].boundingBox.max.y - 2, `${name}: ${g[2].boundingBox.max.y}`); }
  const h = DAMAGE.map((damage) => castleGatehouse(THREE, deps, { damage }).frame.attributes.position.count); assert.equal(new Set(h).size, 3);
});
test('posts stand on the piece and face outwards; named points are there', () => {
  for (const [name, p] of Object.entries(PIECES)) { const u = p.make({}).userData; assert.ok(u.posts.length >= 4, name); for (const q of u.posts) assert.ok([q.x, q.y, q.z, q.ry].every(Number.isFinite) && q.y > 3, name); assert.equal(u.marks.flag.length, 3); }
  for (const q of PIECES.round.make({}).userData.posts) assert.ok(Math.sin(q.ry) * q.x + Math.cos(q.ry) * q.z > 0);
  const open = castleTower(THREE, deps, { kind: 'round', roof: false }).userData.posts; assert.ok(open.length >= 6 && open[0].y === TOWERS.round.h);
  const k = PIECES.keep2.make({}).userData.marks; assert.equal(k.door.length, 3); assert.ok(k.banners.length >= 3);
});
test('banners: a pole and a finely divided cloth with its length', () => {
  for (const kind of ['pole', 'wall']) { const n = LEVELS.map((level) => { const b = castleBanner(THREE, deps, { kind, level, seed: 2 }); sound(b.pole, kind); sound(b.cloth, kind); assert.ok(b.cloth.userData.length > 1); return tris(b.cloth); }); assert.ok(n[0] >= 100 && n[0] > n[1] && n[1] > n[2], `${kind}: ${n}`); }
});
