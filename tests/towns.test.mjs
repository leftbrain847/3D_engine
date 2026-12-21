// Imports town_plan.js before specs.js on purpose: the two import each other, and either order must load.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import { readFileSync } from 'node:fs';
import { planTown, autoFace, doorOf, paintCells, eraseCells, whatIsAt, rasterPolyline, cellRects } from '../src/town_plan.js';
import { validate, withDefaults, migrate, SCHEMAS, newSpec } from '../src/specs.js';
import { buildTown, TOWN } from '../src/towns.js';
import { buildBuilding } from '../src/buildings.js';

const dir = new URL('../kits/1924/presets/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', dir)));
const load = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
const LIB = Object.fromEntries(index.building.map((n) => { const s = load(n); return [s.id, s]; }));
const TOWNS = index.town;

// a small valid town: a 2-wide road along z 4..5, sidewalk on z 3, one lot north of it with a cottage facing south
const COTTAGE = { kind: 'building', id: 'hut', footprint: { w: 7, d: 8 }, floors: 1, ground_height: 3.2, facade: { bays: 2, storefront: false, door_bay: 1, awning: { on: false } }, interior: { kind: 'home' } };
const small = (over = {}) => ({
  kind: 'town', id: 'test_town', grid: { cell: 3, w: 12, h: 8 },
  roads: [{ id: 'main', surface: 'cobble', width: 2, points: [[0, 4], [11, 4]] }],
  sidewalks: [{ id: 'walk', surface: 'plank', cells: Array.from({ length: 12 }, (_, x) => [x, 3]) }],
  lots: [{ id: 'hut_lot', x: 2, z: 0, w: 3, d: 3, use: 'building', building: 'hut', facing: 'south' }],
  places: [{ id: 'home', name: 'Hut', lot: 'hut_lot', tags: ['home'] }],
  buildings: { hut: COTTAGE },
  ...over,
});
const msgs = (spec) => validate(spec).errors.map((e) => e.message).join('\n');

test('town presets validate and plan without a DOM; every place is reachable', () => {
  assert.equal(typeof document, 'undefined');
  assert.ok(TOWNS.length >= 2);
  for (const n of TOWNS) {
    const s = load(n), v = validate(s, { library: LIB });
    assert.deepEqual(v.errors, [], n);
    const p = planTown(s, { library: LIB });
    assert.equal(p.issues.length, 0, n);
    assert.ok(p.lots.length >= 8, `${n} has about 8 or more lots`);
    assert.ok(p.places.length >= 5 && p.places.every((pl) => pl.lot), n);
    assert.equal(p.road_pieces, 1, n);
    assert.ok(p.doors.length >= 5 && p.doors.every((d) => d.onto), n);
    assert.ok(p.footprints.length === p.doors.length && p.walkable.length > 5 && p.graph.nodes.length && p.graph.edges.length, n);
    assert.deepEqual(JSON.parse(JSON.stringify(p)), p, `${n} plan is plain JSON`);
  }
  assert.equal(load('main_street').lots.length, 9); assert.equal(load('crossroads').lots.length, 14);
});

test('planTown is deterministic and pure', () => {
  for (const n of TOWNS) {
    const s = load(n), before = JSON.stringify(s);
    assert.deepEqual(planTown(s, { library: LIB }), planTown(JSON.parse(before), { library: LIB }), n);
    assert.equal(JSON.stringify(s), before, `${n} spec not mutated`);
  }
  assert.doesNotThrow(() => planTown({ kind: 'town', roads: 'nope', lots: [null, 5, { id: 'x' }] }));
});

test('each validator fires on a crafted bad spec, in plain words, with where to look', () => {
  assert.deepEqual(validate(small()).errors, []);
  // lot overlaps a road / sidewalk / another lot
  let s = small({ lots: [...small().lots, { id: 'bad', x: 6, z: 2, w: 2, d: 3, use: 'yard' }] });
  let e = validate(s).errors;
  assert.ok(e.some((x) => /overlaps the road at \(6, 4\)/.test(x.message) && x.lot === 'bad' && x.cells.length >= 2), msgs(s));
  assert.ok(e.some((x) => /overlaps the sidewalk/.test(x.message)), msgs(s));
  s = small({ lots: [...small().lots, { id: 'other', x: 4, z: 0, w: 2, d: 2, use: 'park' }] });
  assert.match(msgs(s), /Lots "hut_lot" and "other" overlap at \(4, 0\)/);
  // building doesn't fit its lot
  s = small(); s.lots[0] = { ...s.lots[0], w: 2 };
  assert.match(msgs(s), /Hut|hut/); assert.match(msgs(s), /doesn't fit lot "hut_lot", which is 6 m across.*at least 3 × 3 cells/);
  // door doesn't face a road or sidewalk
  s = small(); s.lots[0] = { ...s.lots[0], facing: 'north' };
  e = validate(s).errors;
  assert.ok(e.some((x) => /opens onto the edge of the map/.test(x.message) && x.path === 'lots.0.facing'), msgs(s));
  s = small({ lots: [{ ...small().lots[0], facing: 'east', x: 1 }] });
  assert.match(msgs(s), /opens onto bare ground at \(4, 2\), not a road or sidewalk/);
  // a place has no reachable door (the door is fine for the validator only if a street is there; here: an island lot)
  s = small({ lots: [...small().lots, { id: 'island', x: 9, z: 0, w: 2, d: 2, use: 'park' }], places: [{ id: 'park', name: 'Lonely Park', lot: 'island' }], sidewalks: [{ id: 'walk', cells: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]] }] });
  assert.match(msgs(s), /Nobody can reach Lonely Park \(on lot "island"\): the lot doesn't touch a road/);
  s = small({ roads: [] });
  assert.match(msgs(s), /Nobody can reach Hut .*the town has no road yet/);
  // unconnected road pieces
  s = small({ roads: [...small().roads, { id: 'stub', surface: 'dirt', cells: [[10, 0], [11, 0]] }] });
  e = validate(s).errors.filter((x) => /isn't connected to the main road/.test(x.message));
  assert.equal(e.length, 1); assert.deepEqual(e[0].cells, [[10, 0], [11, 0]]); assert.match(e[0].message, /2 cells from \(10, 0\), road "stub"/);
  // list items: unknown refs, bad uses, duplicate ids, off-grid cells, building spec errors
  assert.match(msgs(small({ lots: [{ ...small().lots[0], building: 'castle' }] })), /uses building "castle", which isn't in this town's buildings or the library/);
  assert.match(msgs(small({ lots: [{ ...small().lots[0], use: 'zoo' }] })), /use "zoo", which isn't one of the choices/);
  assert.match(msgs(small({ places: [{ id: 'main', name: 'X', lot: 'hut_lot' }] })), /Two things in this town are called "main"/);
  assert.match(msgs(small({ roads: [{ id: 'main', cells: [[0, 4], [30, 4]] }] })), /goes off the edge of the 12 × 8 grid at \(30, 4\)/);
  assert.match(msgs(small({ buildings: { hut: { ...COTTAGE, floors: 20 } } })), /The building on lot "hut_lot": Floors is 20/);
  assert.match(msgs(small({ places: [{ id: 'p', name: 'Ghost', lot: 'nowhere' }] })), /lot "nowhere", which isn't in this town/);
  assert.match(msgs({ ...small(), rods: [] }), /Did you mean "roads"/);
});

test('door/road adjacency: the plan door matches buildBuilding, and opens onto the street', () => {
  for (const s of [...Object.values(LIB), COTTAGE]) {
    const a = doorOf(s), b = buildBuilding(s, {}, 1, { device: 'phone' }).door;
    assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9 && Math.abs(a.heading - b.heading) < 1e-9, s.id);
  }
  const p = planTown(small());
  const d = p.doors[0];
  assert.equal(d.onto, 'sidewalk'); assert.deepEqual(d.cell, [Math.floor(d.x / 3), 3]);
  assert.ok(Math.abs(d.heading - 0) < 1e-9, 'faces south (+z)');
  assert.ok(d.outside.z > d.z, 'outside is in front of the door');
  // without the sidewalk the cottage (3 cells deep, on z 0..2) opens onto bare ground at z = 3; with a road there, road
  const noWalk = planTown(small({ sidewalks: [], roads: [{ id: 'main', surface: 'cobble', width: 2, points: [[0, 3], [11, 3]] }] }));
  assert.equal(noWalk.doors[0].onto, 'road');
  // a footprint is an obstacle inside its lot; the yard around it is walkable
  const fp = p.footprints[0], lot = p.lots[0].rect;
  assert.ok(fp.minX >= lot.minX && fp.maxX <= lot.maxX && fp.minZ >= lot.minZ && fp.maxZ <= lot.maxZ);
  assert.ok(Math.abs(fp.maxZ - lot.maxZ) < 1e-9, 'front wall on the lot front with no setback');
  assert.ok(p.walkable.some((w) => w.kind === 'yard' && w.lot === 'hut_lot'));
});

test('autoFace turns buildings toward their nearest road and fixes door issues', () => {
  const bad = small({ lots: [{ ...small().lots[0], facing: 'north' }] });
  assert.ok(validate(bad).errors.length);
  const fixed = autoFace(bad);
  assert.equal(fixed.lots[0].facing, 'south'); assert.deepEqual(validate(fixed).errors, []);
  assert.equal(bad.lots[0].facing, 'north', 'pure');
  // a lot east of a north-south road faces west
  const ns = small({ roads: [{ id: 'main', width: 2, points: [[0, 0], [0, 7]] }], sidewalks: [], lots: [{ ...small().lots[0], x: 2, z: 2, facing: 'east' }] });
  assert.equal(autoFace(ns).lots[0].facing, 'west');
  // only the lots asked for
  assert.equal(autoFace(ns, { lots: ['none'] }).lots[0].facing, 'east');
  for (const n of TOWNS) { const s = load(n); assert.deepEqual(autoFace(s, { library: LIB }).lots.map((l) => l.facing), s.lots.map((l) => l.facing), `${n} already faces its roads`); }
});

test('editing helpers: paint, erase, what is at a cell; polylines become cells when cut', () => {
  let s = small();
  s = paintCells(s, 'road', [[11, 0], [11, 1], [11, 2]], 'dirt');
  assert.deepEqual(whatIsAt(s, 11, 1), { kind: 'road', id: 'dirt_road_1', index: 1 });
  assert.match(msgs(s), /isn't connected/, 'sidewalk at (11, 3) separates it');
  s = paintCells(s, 'road', [[11, 3]], 'dirt');
  assert.deepEqual(validate(s).errors, []);
  assert.equal(whatIsAt(s, 11, 3).kind, 'road');
  s = eraseCells(s, [[5, 4]]);
  assert.ok(Array.isArray(s.roads[0].cells) && !s.roads[0].points && s.roads[0].cells.length === 23);
  assert.equal(whatIsAt(s, 3, 1).kind, 'lot');
  s = eraseCells(s, [[3, 1]]);
  assert.equal(s.lots.length, 0); assert.equal(s.places.length, 0, 'places on an erased lot go too');
  assert.equal(rasterPolyline([[0, 0], [3, 3]]).length, 7, 'diagonals stay 4-connected');
  assert.deepEqual(cellRects([[0, 0], [1, 0], [0, 1], [1, 1], [3, 1]]), [{ x: 0, z: 0, w: 2, d: 2 }, { x: 3, z: 1, w: 1, d: 1 }]);
});

test('town schema: defaults validate, the v1 stub migrates, lists default empty', () => {
  const s = withDefaults({ kind: 'town' });
  assert.deepEqual(s.roads, []); assert.deepEqual(s.buildings, {}); assert.equal(s.grid.cell, 3);
  assert.deepEqual(validate(s).errors, []);
  const old = migrate({ kind: 'town', version: 1, id: 'old', layout: { pattern: 'grid', blocks_x: 4, blocks_z: 3, block_size: 60, street_width: 12 } });
  assert.equal(old.version, SCHEMAS.town.version); assert.equal(old.layout, undefined); assert.equal(old.extra.layout_v1.blocks_x, 4);
  assert.deepEqual(validate(old).errors, []);
  assert.equal(newSpec('town').street.surface, 'dirt');
});

test('buildTown: instancing repeated buildings, boxes past the LOD distance, the phone triangle budget', () => {
  for (const n of TOWNS) {
    const s = load(n), t = buildTown(s, {}, null, { device: 'phone', library: LIB });
    assert.ok(t.stats.tris <= TOWN.budget.phone.tris, `${n}: ${t.stats.tris} tris on a phone`);
    assert.equal(t.stats.buildings, s.lots.filter((l) => l.use === 'building').length, n);
    assert.ok(t.stats.templates < t.stats.buildings, `${n} shares templates`);
    assert.equal(t.stats.boxed, 0, `${n} all in full from its centre`);
    assert.ok(t.group.getObjectByName('town_buildings').children.every((o) => o.isInstancedMesh));
    assert.ok(t.signs.length >= 1);
    t.dispose();
  }
  const cross = buildTown(load('crossroads'), {}, null, { device: 'phone', library: LIB });
  const cottages = cross.group.getObjectByName('town_buildings').children.find((o) => o.name === 'cottage_walls');
  assert.equal(cottages.count, 7, 'seven cottages, one draw for their walls');
  // far away: everything a box
  const far = cross.update({ x: -2000, z: -2000 });
  assert.equal(far.boxed, far.buildings); assert.ok(far.tris < cross.stats.full_tris);
  // a tiny budget forces boxes even up close
  const keep = TOWN.budget.phone.tris; TOWN.budget.phone.tris = 4000;
  try { const tight = buildTown(load('main_street'), {}, null, { device: 'phone', library: LIB }); assert.ok(tight.stats.boxed > 0 && tight.stats.tris <= 4000); } finally { TOWN.budget.phone.tris = keep; }
  // same seed, same town
  const a = buildTown(load('main_street'), {}, 5, { device: 'phone', library: LIB }), b = buildTown(load('main_street'), {}, 5, { device: 'phone', library: LIB });
  assert.deepEqual(a.stats, b.stats); assert.deepEqual(a.signs, b.signs);
});

test('town LOD culls by instance count: shown instances first, im.count set, bounding spheres valid', async () => {
  const THREE = await import('three');
  const t = buildTown(load('crossroads'), {}, null, { device: 'phone', library: LIB });
  const meshes = t.group.getObjectByName('town_buildings').children, boxes = t.group.getObjectByName('town_lod_boxes');
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), q = new THREE.Quaternion();
  const check = (label) => {
    const shownBoxes = t.placements.filter((p) => !p.detailed);
    assert.equal(boxes.count, shownBoxes.length, `${label}: one box per boxed building`);
    for (let i = 0; i < boxes.count; i++) {
      boxes.getMatrixAt(i, m); m.decompose(pos, q, scl);
      assert.ok(Math.abs(pos.x - shownBoxes[i].x) < 1e-4 && Math.abs(pos.z - shownBoxes[i].z) < 1e-4, `${label}: box ${i} sits on its building`);
      assert.ok(scl.x > 0 && scl.y > 0, `${label}: no zero-scale box among the shown`);
      if (boxes.boundingSphere.radius >= 0) assert.ok(boxes.boundingSphere.distanceToPoint(pos) <= 1e-3, `${label}: box inside the bounding sphere`);
    }
    if (!boxes.count) assert.ok(boxes.boundingSphere.isEmpty(), `${label}: no boxes, empty sphere`);
    let drawn = 0;
    for (const im of meshes) {
      const tmpl = t.placements.filter((p) => p.template.meshes.some((e) => e.im === im));
      const per = im.instanceMatrix.count / tmpl.length, shown = tmpl.filter((p) => p.detailed);
      assert.equal(im.count, shown.length * per, `${label}: ${im.name} draws only its detailed buildings`);
      for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); m.decompose(pos, q, scl); assert.ok(scl.x > 1e-6, `${label}: ${im.name} ${i} not hidden by scale`); }
      if (im.count) assert.ok(!im.boundingSphere.isEmpty()); else assert.ok(im.boundingSphere.isEmpty());
      drawn += im.count;
    }
    return drawn;
  };
  assert.ok(check('centre') > 0); assert.equal(boxes.count, 0);
  t.update({ x: -2000, z: -2000 }); assert.equal(check('far'), 0, 'far away nothing detailed is drawn');
  // in between: aim the LOD edge through the town so some buildings are near and some far
  const xs = t.placements.map((p) => p.x), mid = { x: Math.min(...xs) - TOWN.budget.phone.lod_distance + (Math.max(...xs) - Math.min(...xs)) / 2, z: t.plan.center.z };
  const st = t.update(mid); assert.ok(st.detailed > 0 && st.boxed > 0, `mixed: ${st.detailed} full, ${st.boxed} boxed`); check('mixed');
  t.dispose();
});

test('town LOD waits for the focus to move past TOWN.lod.refocus, unless forced', () => {
  const t = buildTown(load('crossroads'), {}, null, { device: 'phone', library: LIB });
  const im = t.group.getObjectByName('town_buildings').children[0], boxes = t.group.getObjectByName('town_lod_boxes');
  const c = t.plan.center, s0 = t.stats, v0 = boxes.instanceMatrix.version;
  assert.equal(t.update({ x: c.x + TOWN.lod.refocus * 0.5, z: c.z }), s0, 'a small move keeps the last pass');
  const far = t.update({ x: -2000, z: -2000 }); assert.notEqual(far, s0); assert.equal(far.boxed, far.buildings);
  assert.ok(boxes.instanceMatrix.version > v0, 'boxes rewritten when the set changed');
  const v1 = boxes.instanceMatrix.version, iv = im.instanceMatrix.version;
  t.update({ x: -3000, z: -2000 }); assert.equal(boxes.instanceMatrix.version, v1, 'same set, no rewrite'); assert.equal(im.instanceMatrix.version, iv);
  const forced = t.update({ x: -3000 + 0.1, z: -2000 }, true); assert.notEqual(forced, far, 'force redoes the pass');
  t.dispose();
});

test('town dispose frees every geometry and every InstancedMesh', () => {
  const t = buildTown(load('crossroads'), {}, null, { device: 'phone', library: LIB });
  const geos = new Set(), ims = new Set(), fired = new Set();
  t.group.traverse((o) => { if (o.geometry) geos.add(o.geometry); if (o.isInstancedMesh) ims.add(o); });
  for (const x of [...geos, ...ims]) x.addEventListener('dispose', () => fired.add(x));
  t.dispose();
  assert.ok(ims.size > 5);
  assert.equal([...geos].filter((g) => !fired.has(g)).length, 0, 'every geometry disposed');
  assert.equal([...ims].filter((m) => !fired.has(m)).length, 0, 'every InstancedMesh disposed');
});

// UAT 2026-12-21: the town drew flat colours. opts.uvMetres gives chosen ground slots world-metre UVs for textured materials.
test('opts.uvMetres: listed ground slots get one texture tile per N metres; the rest keep their UVs (flat colour default unchanged)', () => {
  const spec = small(), meshOf = (t, slot) => { let m = null; t.group.traverse((o) => { if (o.isMesh && o.name === `town_${slot}`) m = o; }); return m; };
  const flat = buildTown(spec, {}, 1, { device: 'phone' }), tex = buildTown(spec, {}, 1, { device: 'phone', uvMetres: { road_cobble: 4, walk_plank: 2 } });
  const road = meshOf(tex, 'road_cobble'), pos = road.geometry.attributes.position, uv = road.geometry.attributes.uv;
  assert.ok(pos.count > 0);
  for (let i = 0; i < pos.count; i++) { assert.ok(Math.abs(uv.getX(i) - pos.getX(i) / 4) < 1e-6 && Math.abs(uv.getY(i) - pos.getZ(i) / 4) < 1e-6, 'top faces: x and z over 4 m'); }
  const walk = meshOf(tex, 'walk_plank'), wp = walk.geometry.attributes.position, wuv = walk.geometry.attributes.uv;
  for (let i = 0; i < wp.count; i++) assert.ok(Number.isFinite(wuv.getX(i)) && Number.isFinite(wuv.getY(i)));
  const a = meshOf(flat, 'road_cobble').geometry.attributes.uv, b = meshOf(buildTown(spec, {}, 1, { device: 'phone', uvMetres: { walk_plank: 2 } }), 'road_cobble').geometry.attributes.uv;
  assert.deepEqual(Array.from(a.array), Array.from(b.array), 'an unlisted slot keeps its own UVs');
});
