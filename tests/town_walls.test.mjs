// Town walls (spec `walls`): perimeter walls with gates and retaining walls, validated, planned, blocking the walk grid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';
import { planTown, TOWN_PLAN } from '../src/town_plan.js';
import { validate } from '../src/specs.js';
import { buildTown } from '../src/towns.js';
import { walkGrid, findPath, townWalkable } from '../src/town_walk.js';

useKit(kit1924);

const dir = new URL('../kits/1924/presets/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', dir)));
const load = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
const LIB = Object.fromEntries(index.building.map((n) => { const s = load(n); return [s.id, s]; }));

// a road along z 4..5 running off both ends of a 12 x 10 grid; a wall across it at x 9 with a gate on the road
const base = (walls) => ({
  kind: 'town', id: 'wall_town', grid: { cell: 3, w: 12, h: 10 },
  roads: [{ id: 'main', surface: 'dirt', width: 2, points: [[0, 4], [11, 4]] }],
  lots: [{ id: 'field', x: 0, z: 0, w: 8, d: 4, use: 'park' }],
  ...(walls ? { walls } : {}),
});
const across = (gates) => [{ id: 'east_wall', kind: 'perimeter', points: [[9, 0], [9, 9]], height: 3, gates }];

test('old specs plan exactly as before walls existed (no walls key, same bytes)', () => {
  const was = { main_street: '18382585b48fca8593b7f55281a612cde53562838a89478848f0fd32158e8b5a', crossroads: '30870b1f8d1c0989737e9611e2075ee054a233631158d468426a20c34403725e' };
  for (const [n, h] of Object.entries(was)) {
    const p = planTown(load(n), { library: LIB });
    assert.equal(createHash('sha256').update(JSON.stringify(p)).digest('hex'), h, n);
    assert.equal('walls' in p, false);
  }
  assert.equal('walls' in planTown(base([])), false, 'an empty list adds nothing');
});

test('walls validate: kind, points, height, gates on the wall, gate width, off-grid, through a building', () => {
  assert.deepEqual(validate(base(across([{ at: [9, 4], width: 5 }]))).errors, []);
  const errs = (walls, extra = {}) => validate({ ...base(walls), ...extra }).errors.map((e) => `${e.path}: ${e.message}`).join('\n');
  assert.match(errs([{ kind: 'moat', points: [[9, 0], [9, 9]] }]), /walls\.0\.kind: .*isn't one of the choices: perimeter, retaining/);
  assert.match(errs([{ kind: 'perimeter', points: [[9, 0]] }]), /walls\.0\.points: .*two or more/);
  assert.match(errs([{ kind: 'perimeter', points: [[9, 0], [9, 9]], height: 40 }]), /walls\.0\.height: .*use 0\.5 to 8 m/);
  assert.match(errs(across([{ at: [3, 3], width: 4 }])), /walls\.0\.gates\.0\.at: .*isn't on the wall/);
  assert.match(errs(across([{ at: [9, 4], width: 99 }])), /walls\.0\.gates\.0\.width: .*use 1 to 12 m/);
  assert.match(errs([{ kind: 'retaining', points: [[9, 0], [9, 14]] }]), /walls\.0\.points: .*off the edge/);
  assert.match(errs('nope'), /walls: Walls should be a list/);
  const hut = { kind: 'building', id: 'hut', footprint: { w: 7, d: 7 }, floors: 1, facade: { bays: 2, storefront: false, door_bay: 1, awning: { on: false } }, interior: { kind: 'home' } };
  const p = planTown({ ...base([{ kind: 'retaining', points: [[0, 1], [11, 1]] }]), lots: [{ id: 'hut_lot', x: 3, z: 0, w: 3, d: 3, use: 'building', building: hut, facing: 'south' }] });
  assert.ok(p.issues.some((i) => /runs through lot "hut_lot"/.test(i.message) && i.lot === 'hut_lot'));
});

test('planTown emits walls cut at their gates, with defaults per kind', () => {
  const p = planTown(base([...across([{ at: [9, 4], width: 4 }]), { kind: 'retaining', points: [[0, 9], [8, 9]] }]));
  assert.equal(p.issues.length, 0);
  const [w, r] = p.walls;
  assert.equal(w.kind, 'perimeter'); assert.equal(w.thickness, TOWN_PLAN.wall.thickness.perimeter);
  assert.equal(w.segments.length, 2, 'the gate splits the wall');
  assert.equal(w.gates[0].x, 28.5); assert.equal(w.gates[0].z, 13.5);
  assert.ok(Math.abs(w.segments[0].z1 - (13.5 - 2)) < 1e-9 && Math.abs(w.segments[1].z0 - (13.5 + 2)) < 1e-9);
  assert.equal(r.id, 'wall_2'); assert.equal(r.height, TOWN_PLAN.wall.height.retaining); assert.equal(r.segments.length, 1); assert.deepEqual(r.gates, []);
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p, 'plain JSON');
});

test('walls block the walk grid; a gate lets people through, no gate walls them off', () => {
  const from = { x: 3, z: 13.5 }, to = { x: 34.5, z: 13.5 };
  const open = walkGrid(planTown(base()));
  assert.ok(findPath(open, from, to), 'no wall: the road goes through');
  const shut = walkGrid(planTown(base(across([]))));
  assert.ok(!townWalkable(shut, 28.5, 13.5), 'the wall stands on the road');
  assert.equal(findPath(shut, from, to), null);
  const gated = walkGrid(planTown(base(across([{ at: [9, 4], width: 4 }]))));
  assert.ok(townWalkable(gated, 28.5, 13.5), 'the gate is open');
  assert.ok(!townWalkable(gated, 28.5, 10.5) && !townWalkable(gated, 28.5, 17.5), 'the wall beside the gate is not');
  const p = findPath(gated, from, to);
  assert.ok(p, 'through the gate');
});

test('buildTown draws walls as one merged mesh per kind', () => {
  const town = buildTown(base([...across([{ at: [9, 4], width: 4 }]), { kind: 'retaining', points: [[0, 9], [8, 9]] }]), {}, 1, { device: 'phone' });
  const names = []; town.group.traverse((o) => names.push(o.name));
  assert.ok(names.includes('town_wall_perimeter') && names.includes('town_wall_retaining'));
  const plain = buildTown(base(), {}, 1, { device: 'phone' }), none = []; plain.group.traverse((o) => none.push(o.name));
  assert.ok(!none.some((n) => /^town_wall_(perimeter|retaining)$/.test(n)));
  town.dispose(); plain.dispose();
});
