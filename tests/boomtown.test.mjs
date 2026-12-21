// Boomtown (kits/1924/presets/boomtown.json): a walled 1924 boom town that plans clean and can be crossed gate to gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';
import { planTown } from '../src/town_plan.js';
import { validate } from '../src/specs.js';
import { buildTown } from '../src/towns.js';
import { walkGrid, findPath, townWalkable } from '../src/town_walk.js';

useKit(kit1924);

const dir = new URL('../kits/1924/presets/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', dir)));
const load = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
const LIB = Object.fromEntries(index.building.map((n) => { const s = load(n); return [s.id, s]; }));
const spec = load('boomtown');

test('Boomtown is listed, validates and plans with zero issues', () => {
  assert.ok(index.town.includes('boomtown'));
  assert.deepEqual(validate(spec, { library: LIB }).errors, []);
  const p = planTown(spec, { library: LIB });
  assert.deepEqual(p.issues, []);
  const uses = Object.fromEntries(p.lots.map((l) => [l.id, l.building?.ref ?? l.use]));
  for (const [lot, ref] of Object.entries({ bank_lot: 'first_national_bank', saloon_lot: 'boom_saloon', hotel_lot: 'boom_hotel', jail_lot: 'boom_jail' })) assert.equal(uses[lot], ref);
  assert.ok(p.doors.length >= 7 && p.doors.every((d) => d.onto));
  const perimeter = p.walls.filter((w) => w.kind === 'perimeter'), retaining = p.walls.filter((w) => w.kind === 'retaining');
  assert.equal(perimeter.length, 1); assert.equal(perimeter[0].gates.length, 2); assert.equal(retaining.length, 1);
});

test('Boomtown: a path runs gate to gate along main street, and the wall stands between the gates', () => {
  const p = planTown(spec, { library: LIB }), G = walkGrid(p), [a, b] = p.walls.find((w) => w.kind === 'perimeter').gates;
  for (const g of [a, b]) assert.ok(townWalkable(G, g.x, g.z), 'each gate is open');
  const path = findPath(G, { x: a.x, z: a.z }, { x: b.x, z: b.z });
  assert.ok(path && path.length >= 2);
  assert.ok(!townWalkable(G, a.x, a.z - 9) && !townWalkable(G, b.x, b.z + 9), 'the wall beside each gate blocks');
  // every building's door is reachable from the west gate
  for (const d of p.doors) assert.ok(findPath(G, { x: a.x, z: a.z }, d.outside), `door of ${d.lot}`);
});

test('Boomtown builds with its walls', () => {
  const town = buildTown(spec, {}, 1, { device: 'phone', library: LIB });
  const names = []; town.group.traverse((o) => names.push(o.name));
  assert.ok(names.includes('town_wall_perimeter') && names.includes('town_wall_retaining'));
  assert.equal(town.stats.over, false);
  town.dispose();
});
