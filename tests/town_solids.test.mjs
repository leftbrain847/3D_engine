// Solid objects (UAT #15, 2026-12-21): what a town spec places (props, parked vehicles) and the open lots' dressing
// (stalls, monument, fences) block the walk grid by their own footprints; decoration doesn't; buildTown draws the
// dressing exactly where the grid blocks it and builds the objects that can build themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useKit, clearContent, planTown, buildTown, buildInterior, validate, townWalkGrid, townFindPath, townWalkable, CONTENT } from '../src/index.js';
import { TOWN_DRESS, townDressing, townSolids, blockSolids, inSolid, solidBounds } from '../src/town_dress.js';
import { registerObjectKinds } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';
import { propStats } from '../kits/1924/props.js';

clearContent(); useKit(kit1924);

// a 16 x 10 cell town (3 m cells): a road along z row 4, a market, a plaza and a fenced yard beside it
const spec = (extra = {}) => ({
  kind: 'town', version: 2, id: 't', name: 'T', seed: 7, grid: { cell: 3, w: 16, h: 10 },
  roads: [{ id: 'r', surface: 'dirt', cells: Array.from({ length: 16 }, (_, x) => [x, 4]) }],
  lots: [{ id: 'm', x: 7, z: 5, w: 5, d: 5, use: 'market' }, { id: 'y', x: 0, z: 0, w: 5, d: 4, use: 'yard' }, { id: 'q', x: 6, z: 0, w: 4, d: 4, use: 'plaza' }],
  ...extra,
});
const onPath = (G, path) => path.every((p) => townWalkable(G, p.x, p.z));

test('market stalls, the plaza monument and yard fences block the cells they stand on; the yard gate stays open', () => {
  const plan = planTown(spec()), G = townWalkGrid(plan), dress = townDressing(plan);
  assert.ok(G.solids.stall > 0 && G.solids.monument > 0 && G.solids.fence > 0, JSON.stringify(G.solids));
  const m = dress.find((d) => d.use === 'market');
  for (const s of m.stalls) assert.equal(townWalkable(G, s.x, s.z), false, 'a stall is solid');
  const q = dress.find((d) => d.use === 'plaza').monument;
  assert.equal(townWalkable(G, q.x, q.z), false, 'the monument is solid');
  // into the yard from the road: through a gate, never through a rail
  const path = townFindPath(G, { x: 7.5, z: 13.5 }, { x: 7.5, z: 6 });
  assert.ok(path && onPath(G, path), 'a way in through a gate');
  const rails = dress.find((d) => d.use === 'yard').fence.rails;
  for (let k = 1; k < path.length; k++) for (const rl of rails) {
    const a = path[k - 1], b = path[k];
    for (let t = 0; t <= 20; t++) assert.ok(!inSolid({ shape: 'seg', ...rl, half: TOWN_DRESS.yard.post / 2 }, a.x + (b.x - a.x) * t / 20, a.z + (b.z - a.z) * t / 20), 'the route never crosses a rail');
  }
});

test('objects: a solid prop and a parked vehicle block by their turned footprints; decoration does not', () => {
  const objects = [{ id: 'box', kind: 'stash_crate', at: [20.25, 13.5] }, { id: 'glass', kind: 'wine_glass', at: [30.25, 13.5] },
    { id: 'lorry', kind: 'truck', at: [40, 13.5], heading: Math.PI / 2 }];
  const plan = planTown(spec({ objects })), G = townWalkGrid(plan);
  assert.deepEqual(plan.issues, []);
  assert.deepEqual(plan.objects.map((o) => [o.id, o.solid]), [['box', true], ['glass', false], ['lorry', true]]);
  assert.equal(townWalkable(G, 20.25, 13.5), false, 'the crate is solid');
  assert.equal(townWalkable(G, 30.25, 13.5), true, 'a wine glass is not');
  // the truck (2 m wide, 5.6 m long) turned to face east lies along the road: blocked 2.5 m ahead of its centre, clear 4 m ahead
  assert.equal(townWalkable(G, 42.5, 13.5), false); assert.equal(townWalkable(G, 44, 13.5), true);
  // a route along the road goes round them
  const p = townFindPath(G, { x: 2, z: 13.5 }, { x: 46, z: 13.5 });
  assert.ok(p && onPath(G, p) && p.length > 2);
});

test('objects are checked in plain words: unknown kind, off the town, inside a building', () => {
  const errs = (objects, extra = {}) => validate(spec({ objects, ...extra })).errors.map((e) => `${e.path}: ${e.message}`).join('\n');
  assert.match(errs([{ kind: 'unicorn', at: [3, 3] }]), /objects\.0\.kind: .*no kit has registered/);
  assert.match(errs([{ kind: 'stash_crate', at: [99, 3] }]), /objects\.0\.at: .*off the 48 × 30 m town/);
  assert.match(errs([{ kind: 'stash_crate' }]), /objects\.0\.at: .*needs at/);
  const lots = [...spec().lots, { id: 'shop', x: 12, z: 5, w: 4, d: 4, use: 'building', building: { kind: 'building', id: 's', footprint: { w: 8, d: 8 }, floors: 1 }, facing: 'north' }];
  const f = planTown(spec({ lots })).footprints[0], mid = [(f.minX + f.maxX) / 2, (f.minZ + f.maxZ) / 2];
  assert.match(errs([{ kind: 'stash_crate', at: mid }], { lots }), /objects\.0\.at: .*inside the building/);
});

test('blockSolids blocks at run time and returns the cells, so a moving thing can unblock them', () => {
  const G = townWalkGrid(planTown(spec())), before = G.blocked.slice();
  const cells = blockSolids(G, [{ type: 'cart', shape: 'rect', x: 24, z: 13.5, w: 1.5, d: 5, heading: Math.PI / 2 }]);
  assert.ok(cells.length > 0 && !townWalkable(G, 24, 13.5));
  for (const k of cells) G.blocked[k] = 0;
  assert.deepEqual(G.blocked, before);
  // on a room's grid (it starts at x0, z0): a crate dropped in the middle of a dining room blocks there
  const room = buildInterior('dining', { w: 8, d: 10, h: 3.4 }, {}, 3), RG = room.walk.grid;
  assert.ok(townWalkable(RG, 0, 3.4));
  const rc = blockSolids(RG, [{ type: 'crate', shape: 'rect', x: 0, z: 3.4, w: 0.8, d: 0.8, heading: 0 }]);
  assert.ok(rc.length > 0 && !townWalkable(RG, 0, 3.4) && townWalkable(RG, 1.5, 3.4));
  const b = solidBounds({ shape: 'rect', x: 0, z: 0, w: 2, d: 4, heading: Math.PI / 2 });
  assert.ok(Math.abs(b.maxX - 2) < 1e-9 && Math.abs(b.maxZ - 1) < 1e-9, 'a turned rect swaps its spans');
});

test('buildTown draws the dressing where the grid blocks it, and builds and frees the objects that can build themselves', () => {
  const objects = [{ id: 'box', kind: 'stash_crate', at: [20.25, 13.5] }, { id: 'lorry', kind: 'truck', at: [40, 13.5] }];
  const town = buildTown(spec({ objects }), {}, null, { device: 'phone' });
  const stalls = town.group.getObjectByName('town_stall'), m = new THREE.Matrix4(), p = new THREE.Vector3();
  const want = townDressing(town.plan).find((d) => d.use === 'market').stalls;
  assert.equal(stalls.count, want.length);
  for (let i = 0; i < want.length; i++) { stalls.getMatrixAt(i, m); p.setFromMatrixPosition(m); assert.ok(Math.abs(p.x - want[i].x) < 1e-4 && Math.abs(p.z - want[i].z) < 1e-4); }
  const og = town.group.getObjectByName('town_objects');
  assert.equal(og.children.length, 1, 'the crate builds itself; the truck is the game\'s to draw');
  assert.equal(og.children[0].userData.townObject, 'box');
  const live = propStats().live;
  town.dispose();
  assert.equal(propStats().live, live - 1, 'the crate went back to the prop cache');
});

test('kits register object kinds; park trees block round their trunks', () => {
  assert.equal(CONTENT.objects.stash_crate.solid, true);
  assert.equal(CONTENT.objects.wine_glass.solid, false);
  assert.throws(() => registerObjectKinds({ bad: { footprint: [0, 1] } }), /footprint/);
  assert.equal(TOWN_DRESS.solid.tree, true);
  const park = spec({ lots: [{ id: 'p', x: 0, z: 5, w: 6, d: 5, use: 'park' }] }), plan = planTown(park), G = townWalkGrid(plan);
  const trees = townDressing(plan)[0].trees;
  assert.ok(trees.length > 0 && G.solids.tree > 0);
  for (const t of trees) {
    assert.equal(townWalkable(G, t.x, t.z), false, 'a trunk is solid');
    assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => townWalkable(G, t.x + dx, t.z + dz) || trees.some((o) => o !== t && Math.hypot(o.x - t.x - dx, o.z - t.z - dz) < 1)), 'but people walk under the crown, a metre off on every side (unless another trunk is there)');
  }
  // no route threads through a trunk: sample every leg of a route across the park
  const across = townFindPath(G, { x: 0.8, z: 15.8 }, { x: 17.2, z: 29.2 });
  assert.ok(across);
  for (let k = 1; k < across.length; k++) for (let s = 0; s <= 40; s++) {
    const a = across[k - 1], b = across[k], px = a.x + (b.x - a.x) * s / 40, pz = a.z + (b.z - a.z) * s / 40;
    for (const t of trees) assert.ok(Math.hypot(px - t.x, pz - t.z) >= TOWN_DRESS.park.trunk.r * 1.25 - 0.01, 'the route clears every trunk');
  }
  // the per-type switch still turns trees off
  assert.equal(townSolids(plan, 7, { ...TOWN_DRESS, solid: { ...TOWN_DRESS.solid, tree: false } }).filter((s) => s.type === 'tree').length, 0);
});

// UAT 2026-12-21: ground nobody drew a lot for is blocked on the walk grid but looks like plain dirt. An `open` lot is
// open ground a game can use to fill it: walkable, drawn flat, and no fence, trees, stalls or monument.
test('an open lot is walkable flat ground with no dressing: nothing to walk round', () => {
  const s = spec({ lots: [{ id: 'o', x: 0, z: 0, w: 5, d: 4, use: 'open' }] }), plan = planTown(s), G = townWalkGrid(plan);
  const d = townDressing(plan).find((x) => x.lot === 'o');
  assert.ok(d && !d.trees.length && !d.stalls.length && !d.monument && !d.fence, 'no dressing');
  assert.equal(Object.values(G.solids).reduce((a, b) => a + b, 0), 0, 'no solids');
  for (const [x, z] of [[1, 1], [7, 6], [14, 11]]) assert.equal(townWalkable(G, x, z), true, `(${x}, ${z})`);
  assert.deepEqual(validate(s).errors ?? [], [], 'a valid use');
  const t = buildTown(plan, {}, 7, { device: 'phone' });
  assert.ok(t.group.children.length > 0);
});
