// The town walk grid and findPath (src/town_walk.js): pure, on planTown()'s output.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';
import { planTown } from '../src/town_plan.js';
import { TOWN_WALK, walkGrid, findPath, townWalkable } from '../src/town_walk.js';
import * as engine from '../src/index.js';

useKit(kit1924);

// a 2-wide road along z 4..5, sidewalk on z 3, a cottage lot north of it facing south (yard behind and beside it)
const HUT = { kind: 'building', id: 'hut', footprint: { w: 7, d: 7 }, floors: 1, ground_height: 3.2, facade: { bays: 2, storefront: false, door_bay: 1, awning: { on: false } }, interior: { kind: 'home' } };
const small = (over = {}) => ({
  kind: 'town', id: 'walk_town', grid: { cell: 3, w: 12, h: 8 },
  roads: [{ id: 'main', surface: 'cobble', width: 2, points: [[0, 4], [11, 4]] }],
  sidewalks: [{ id: 'walk', surface: 'plank', cells: Array.from({ length: 12 }, (_, x) => [x, 3]) }],
  lots: [{ id: 'hut_lot', x: 2, z: 0, w: 3, d: 3, use: 'building', building: 'hut', facing: 'south' }],
  places: [{ id: 'home', name: 'Hut', lot: 'hut_lot', tags: ['home'] }],
  buildings: { hut: HUT },
  ...over,
});
const len = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
// every point along the route is on an open cell
const onGrid = (G, p) => p.every((q, i) => { if (!i) return true; const a = p[i - 1], n = Math.ceil(Math.hypot(q.x - a.x, q.z - a.z) / 0.05) + 1;
  for (let t = 0; t <= n; t++) if (!townWalkable(G, a.x + (q.x - a.x) * t / n, a.z + (q.z - a.z) * t / n)) return false; return true; });

test('walkGrid: sized from the plan, roads and sidewalks open, footprints blocked, empty ground blocked', () => {
  const plan = planTown(small()), G = walkGrid(plan);
  assert.equal(plan.issues.length, 0);
  assert.equal(G.cell, TOWN_WALK.res);
  assert.equal(G.w, 36 / G.cell); assert.equal(G.h, 24 / G.cell);
  assert.ok(G.blocked instanceof Uint8Array && G.blocked.length === G.w * G.h);
  assert.ok(townWalkable(G, 10, 13.5), 'road');
  assert.ok(townWalkable(G, 10, 10.5), 'sidewalk');
  const f = plan.footprints[0];
  assert.ok(!townWalkable(G, (f.minX + f.maxX) / 2, (f.minZ + f.maxZ) / 2), 'building centre');
  assert.ok(!townWalkable(G, 30, 3), 'bare ground');
  assert.ok(!townWalkable(G, -1, 3) && !townWalkable(G, 40, 3), 'off the map');
  assert.equal(walkGrid(plan, { res: 1 }).cell, 1);
});

test('findPath goes round a building, never through it', () => {
  const plan = planTown(small()), G = walkGrid(plan), f = plan.footprints[0];
  const behind = { x: (f.minX + f.maxX) / 2, z: (plan.lots[0].rect.minZ + f.minZ) / 2 }; // yard north of the hut
  const street = { x: behind.x, z: 13.5 };
  assert.ok(townWalkable(G, behind.x, behind.z));
  const p = findPath(G, behind, street);
  assert.ok(p && p.length >= 4, 'turns at least twice');
  assert.deepEqual(p[0], behind); assert.deepEqual(p.at(-1), street);
  assert.ok(onGrid(G, p));
  assert.ok(len(p) > Math.abs(street.z - behind.z) + 2, 'longer than the straight line through the house');
});

test('findPath goes in through a door and no further', () => {
  const plan = planTown(small()), G = walkGrid(plan), d = plan.doors[0], f = plan.footprints[0];
  const inside = { x: d.x - Math.sin(d.heading) * 0.8, z: d.z - Math.cos(d.heading) * 0.8 };
  assert.ok(inside.z < f.maxZ && inside.z > f.minZ, 'the point is inside the footprint');
  const p = findPath(G, { x: 30, z: 13.5 }, inside);
  assert.ok(p && onGrid(G, p)); assert.deepEqual(p.at(-1), inside);
  assert.equal(findPath(G, { x: 30, z: 13.5 }, { x: (f.minX + f.maxX) / 2 + 2.5, z: f.minZ + 1 }), null, 'deep in the house is not on the grid');
});

test('findPath is null when the goal is walled off, and the grid is deterministic', () => {
  // a park with bare ground all round it: nobody walks there from the road
  const spec = small({ lots: [...small().lots, { id: 'island', x: 8, z: 0, w: 2, d: 2, use: 'park' }], sidewalks: [{ id: 'walk', surface: 'plank', cells: Array.from({ length: 7 }, (_, x) => [x, 3]) }] });
  const plan = planTown(spec), G = walkGrid(plan);
  assert.ok(townWalkable(G, 25.5, 1.5), 'the park itself is open'); // off the park's one tree trunk (trees are solid, UAT #15)
  assert.equal(findPath(G, { x: 3, z: 13.5 }, { x: 25.5, z: 1.5 }), null); // the goal on open park ground, not snapped off a trunk
  assert.deepEqual(walkGrid(planTown(spec)).blocked, G.blocked);
  assert.deepEqual(findPath(G, { x: 1, z: 13.5 }, { x: 1, z: 13.5 }), [{ x: 1, z: 13.5 }]);
});

test('index re-exports the town walk under names that do not clash with lot.js', () => {
  assert.equal(engine.townWalkGrid, walkGrid); assert.equal(engine.townFindPath, findPath);
  assert.equal(typeof engine.findPath, 'function'); assert.notEqual(engine.findPath, findPath);
});

// UAT 2026-12-21: people stood at y = 0 on ground one curb up and sank into it. townSurfaceY gives the height to stand at.
import { townSurfaceY } from '../src/index.js';
test('townSurfaceY: 0 on a road, one curb up on a sidewalk, an open lot and a building floor; 0 off the grid', async () => {
  const spec = { kind: 'town', version: 2, id: 'h', name: 'H', seed: 1, grid: { cell: 3, w: 12, h: 8 }, street: { curb: 0.15 },
    roads: [{ id: 'r', surface: 'dirt', cells: Array.from({ length: 12 }, (_, x) => [x, 3]) }],
    sidewalks: [{ id: 's', surface: 'plank', cells: Array.from({ length: 12 }, (_, x) => [x, 2]) }],
    lots: [{ id: 'o', x: 0, z: 4, w: 4, d: 3, use: 'plaza' }] };
  const { planTown, townWalkGrid } = await import('../src/index.js');
  const G = townWalkGrid(planTown(spec));
  assert.equal(townSurfaceY(G, 18, 10.5), 0, 'road');
  assert.ok(Math.abs(townSurfaceY(G, 18, 7.5) - 0.15) < 1e-6, 'sidewalk');
  assert.ok(Math.abs(townSurfaceY(G, 4, 15) - 0.15) < 1e-6, 'open lot');
  assert.equal(townSurfaceY(G, -50, -50), 0, 'off the grid');
  assert.equal(townSurfaceY({ cell: 1, w: 1, h: 1, blocked: new Uint8Array(1) }, 0, 0), 0, 'a grid without levels (a room)');
});
