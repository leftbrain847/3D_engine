// Castle walls: the ring splits with no gaps, every piece stays inside its triangle budget and footprint, faces out, and damage and build order show.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { builtTo } from '../kits/castle/index.js';
import { WALLS, ringLayout, pathLayout, castleWall, castleCorner, castleGate } from '../kits/castle/walls.js';

const deps = { shapePen }, KINDS = ['stakes', 'palisade', 'stone'];
const BUDGET = { stone: [3500, 900, 140], palisade: [4000, 1200, 200], stakes: [2400, 800, 200] }; // stakes: raised when the fence became a defence (thick stakes, a second row, a bank)
const tris = (g) => g.index.count / 3;
const all = (kind, level, damage) => { const g = castleGate(THREE, deps, { kind, level, damage }); return [castleWall(THREE, deps, { kind, length: 20, level, damage }), castleCorner(THREE, deps, { kind, level, damage }), g.frame, ...g.leaves.map((l) => l.geometry)]; };

function sound(g, what) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array; assert.ok(P.array.every(Number.isFinite) && g.attributes.uv.array.every(Number.isFinite), `${what}: NaN`);
  let bad = 0; const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < I.length; i += 3) { m.set(0, 0, 0); for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(P, I[i + k]); m.add(n.fromBufferAttribute(N, I[i + k])); } if (v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(m) <= 0) bad++; }
  assert.equal(bad, 0, `${what}: ${bad} triangles inside out`);
}

test('every piece at every level and damage: sound numbers, faces outwards', () => {
  for (const kind of KINDS) for (const level of [0, 1, 2]) for (const damage of [0, 1, 2]) all(kind, level, damage).forEach((g, i) => sound(g, `${kind} piece ${i} level ${level} damage ${damage}`));
  sound(castleWall(THREE, deps, { kind: 'stone', length: 12, rise: -3 }), 'sloping wall');
});
test('a 20 m wall keeps its triangle budget, whole or damaged, and gets lighter with distance', () => {
  for (const kind of KINDS) for (const damage of [0, 1, 2]) for (const seed of [1, 2, 7]) {
    const n = [0, 1, 2].map((level) => tris(castleWall(THREE, deps, { kind, length: 20, level, damage, seed })));
    n.forEach((v, l) => assert.ok(v <= BUDGET[kind][l], `${kind} level ${l} damage ${damage} seed ${seed}: ${v} > ${BUDGET[kind][l]}`)); assert.ok(n[0] > n[1] && n[1] > n[2], `${kind} ${n}`);
  }
});
test('the same options give the same geometry, another seed another', () => {
  for (const kind of KINDS) { const f = (seed) => Array.from(castleWall(THREE, deps, { kind, length: 14, seed, damage: 1 }).attributes.position.array); assert.deepEqual(f(3), f(3)); assert.notDeepEqual(f(3), f(4)); }
});
test('build order: 5 to 8 steps, from the ground up', () => {
  for (const kind of KINDS) for (const level of [0, 1]) {
    const g = castleWall(THREE, deps, { kind, length: 20, level }), n = g.userData.steps.length; assert.ok(n >= 5 && n <= 8, `${kind} ${level}: ${n} steps`);
    const high = (done) => { builtTo(g, done); let y = -9; for (let i = 0; i < g.drawRange.count; i++) y = Math.max(y, g.attributes.position.getY(g.index.array[i])); return y; };
    assert.ok(high(1 / n) < high(1) - 0.3, `${kind}: first step already at full height`); assert.equal(builtTo(g, 1).drawRange.count, g.index.count);
  }
});
test('wall footprint, height and soldiers posts', () => {
  for (const kind of KINDS) {
    const g = castleWall(THREE, deps, { kind, length: 20 }), b = g.boundingBox, W = WALLS[kind];
    assert.ok(b.min.x > -10.3 && b.max.x < 10.3, `${kind} x ${b.min.x} ${b.max.x}`); assert.ok(b.max.y > W.height - 0.2 && b.max.y < W.height + 0.55, `${kind} top ${b.max.y}`);
    assert.ok(b.min.y <= -0.6 && b.min.z > -2.3 && b.max.z < 1.7, `${kind} ${b.min.y} ${b.min.z} ${b.max.z}`);
    const posts = g.userData.posts; if (kind === 'stakes') assert.equal(posts.length, 0); else { assert.ok(posts.length >= 6); for (const p of posts) assert.ok(Math.abs(p.y - W.walk) < 1e-9 && Math.abs(p.x) < 10); }
  }
});
test('rise shears the wall and its posts, uprights stay upright', () => {
  const a = castleWall(THREE, deps, { kind: 'stone', length: 20 }), b = castleWall(THREE, deps, { kind: 'stone', length: 20, rise: 4 }), A = a.attributes.position, B = b.attributes.position;
  for (let i = 0; i < A.count; i += 7) { assert.equal(A.getX(i), B.getX(i)); assert.ok(Math.abs(B.getY(i) - A.getY(i) - 0.2 * A.getX(i)) < 1e-4); }
  for (const p of b.userData.posts) assert.ok(Math.abs(p.y - (WALLS.stone.walk + 0.2 * p.x)) < 1e-9);
});
test('damage changes the shape; a broken wall has a way through at the ground', () => {
  for (const kind of KINDS) {
    const g = [0, 1, 2].map((damage) => castleWall(THREE, deps, { kind, length: 20, damage, seed: 2 })); assert.notEqual(g[0].index.count, g[1].index.count); assert.notEqual(g[0].index.count, g[2].index.count);
    // rays through the wall at waist height
    const through = (q) => { const mesh = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(); let run = 0, best = 0; for (let x = -9.5; x <= 9.5; x += 0.25) { ray.set(new THREE.Vector3(x, 1.0, 5), new THREE.Vector3(0, 0, -1)); run = ray.intersectObject(mesh).length ? 0 : run + 0.25; best = Math.max(best, run); } return best; };
    if (kind !== 'stakes') { assert.ok(through(g[0]) < 0.3, `${kind} whole wall has a hole`); assert.ok(through(g[2]) >= 2, `${kind} breach ${through(g[2])}`); }
    else assert.ok(through(g[2]) >= 2, `stakes breach ${through(g[2])}`);
  }
});
test('gates: two soldiers abreast pass, leaves hang on hinges and open away from the front', () => {
  for (const kind of KINDS) {
    const g = castleGate(THREE, deps, { kind }), mesh = new THREE.Mesh(g.frame, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (const x of [-1.78, -0.9, 0, 0.9, 1.78]) for (const y of [0.4, 1.7, 2.6, 3.2]) { ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); assert.equal(ray.intersectObject(mesh).length, 0, `${kind}: blocked at ${x}, ${y}`); }
    assert.equal(g.leaves.length, 2);
    for (const l of g.leaves) { const b = l.geometry.boundingBox, far = -Math.sign(l.x) > 0 ? b.max.x : b.min.x; assert.ok(Math.abs(far) > 1.7, `${kind}: leaf width ${far}`); assert.ok(-far * Math.sin(l.open) < 0, `${kind}: leaf should swing to -z`); }
  }
});
test('ring layout: sides about 20 m, pieces end to end with nothing overlapping and no gaps, gates in the middle of a side facing out', () => {
  const height = (x, z) => 0.1 * x + 0.05 * z;
  for (const [kind, r, n] of [['stone', 28, 9], ['palisade', 16, 6], ['stakes', 14, 6], ['stone', 60, 19]]) {
    const P = ringLayout({ x: 5, z: -3, r, kind, gates: [0, Math.PI], height }), corners = P.filter((p) => p.piece === 'corner'), gates = P.filter((p) => p.piece === 'gate'), runs = P.filter((p) => p.piece !== 'corner');
    assert.equal(corners.length, n); assert.equal(gates.length, 2); assert.ok(gates.some((g) => Math.abs(g.ry) < 1e-6), `a gate faces +z: ${gates.map((g) => g.ry)}`);
    for (const c of corners) { assert.ok(Math.abs(Math.hypot(c.x - 5, c.z + 3) - r) < 1e-9); assert.ok(Math.abs(c.angle - (2 * Math.PI) / n) < 1e-6); assert.ok(Math.abs(c.y - height(c.x, c.z)) < 1e-9); }
    for (const p of runs) assert.ok(Math.sin(p.ry) * (p.x - 5) + Math.cos(p.ry) * (p.z + 3) > 0, 'faces outwards');
    // every end of a run meets a corner (at its reach) or another run, at the same height
    const ends = runs.flatMap((p) => [-1, 1].map((s) => ({ x: p.x + Math.cos(p.ry) * s * p.length / 2, z: p.z - Math.sin(p.ry) * s * p.length / 2, y: p.y + s * p.rise / 2, p })));
    for (const e of ends) {
      const c = corners.find((q) => Math.abs(Math.hypot(q.x - e.x, q.z - e.z) - WALLS[kind].reach) < 1e-6), o = ends.filter((q) => q.p !== e.p && Math.hypot(q.x - e.x, q.z - e.z) < 1e-6);
      assert.equal((c ? 1 : 0) + o.length, 1, `${kind}: loose or doubled end`); assert.ok(Math.abs(e.y - (c ? c.y : o[0].y)) < 1e-6, `${kind}: step between pieces`);
    }
    const total = runs.reduce((t, p) => t + p.length, 0), side = 2 * r * Math.sin(Math.PI / n); assert.ok(Math.abs(total - n * (side - 2 * WALLS[kind].reach)) < 1e-6);
  }
  assert.equal(ringLayout({ r: 5 }).filter((p) => p.piece === 'corner').length, 6);
});
test('path layout: any polygon either way round, open or closed', () => {
  const pts = [[0, 0], [20, 0], [20, 20], [0, 20]];
  for (const points of [pts, [...pts].reverse()]) for (const p of pathLayout(points, { kind: 'stone' })) if (p.piece === 'wall') assert.ok(Math.sin(p.ry) * (p.x - 10) + Math.cos(p.ry) * (p.z - 10) > 0);
  const open = pathLayout([[0, 0], [20, 0], [20, 20]], { closed: false }); assert.equal(open.filter((p) => p.piece === 'wall').length, 2); assert.equal(open.filter((p) => p.piece === 'corner').length, 3);
});
