import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import { createVerbs, defaultVerbs } from '../src/verbs.js';
import { makeVehicle, board } from '../src/vehicles.js';
import { makeLadder } from '../src/ladders.js';

test('the menu offers only the verbs that apply right now', () => {
  const v = defaultVerbs(), me = { id: 1 };
  assert.deepEqual(v.menuFor(me, { kind: 'door', locked: false }).map((x) => x.id), ['enter']);
  assert.deepEqual(v.menuFor(me, { kind: 'door', locked: true }).map((x) => x.id), ['knock']);
  assert.deepEqual(v.menuFor(me, { kind: 'vehicle' }).map((x) => x.id), ['drive']);
  assert.deepEqual(v.menuFor(me, { kind: 'ladder' }).map((x) => x.id), ['climb']);
});

test('an explorer (no one controlled) only gets the solo verbs', () => {
  const v = defaultVerbs();
  assert.deepEqual(v.menuFor(null, { kind: 'person' }).map((x) => x.id), ['look', 'follow']);
  assert.deepEqual(v.menuFor(null, { kind: 'door' }), []);
});

test('verbs out of reach are marked far, so the game walks there first', () => {
  const v = defaultVerbs();
  const talk = v.menuFor({ id: 1 }, { kind: 'person' }, { distance: 9 }).find((x) => x.id === 'talk');
  assert.equal(talk.far, true);
  assert.equal(v.menuFor({ id: 1 }, { kind: 'person' }, { distance: 1 }).find((x) => x.id === 'talk').far, false);
});

test('a game adds its own kinds and verbs', () => {
  const v = createVerbs().define('stall', [{ id: 'buy', label: 'Buy', when: (a, s) => a.cash >= s.price }]);
  assert.equal(v.menuFor({ cash: 5 }, { kind: 'stall', price: 3 }).length, 1);
  assert.equal(v.menuFor({ cash: 1 }, { kind: 'stall', price: 3 }).length, 0);
});

test('drive, ride, get out and climb carry the data the game needs', () => {
  const v = defaultVerbs(), me = { id: 'me' }, car = makeVehicle({ id: 'c' });
  assert.deepEqual(v.menuFor(me, car).find((x) => x.id === 'drive').data, { seat: 0, side: 'left', role: 'driver' });
  board(car, 'pal', true);
  const menu = v.menuFor(me, car);
  assert.deepEqual(menu.map((x) => x.id), ['ride']); assert.deepEqual(menu[0].data, { seat: 1, side: 'right', role: 'passenger' });
  board(car, me);
  assert.deepEqual(v.menuFor(me, car).map((x) => [x.id, x.data]), [['get_out', { side: 'right' }]]);
  assert.equal(v.menuFor({ id: 1 }, { kind: 'vehicle', driver: 'x', seats: 0 }).length, 0, 'no free seat, no ride');
  const lad = makeLadder({ x: 0, z: 0, top: 5, topBounds: { level: 1, minX: 0, maxX: 1, minZ: 0, maxZ: 1 } });
  assert.deepEqual(v.menuFor({ level: 0 }, lad)[0].data, { dir: 'up', from: { x: 0, z: 0 } });
  assert.equal(v.menuFor({ level: 1 }, lad)[0].data.dir, 'down');
  assert.equal(v.menuFor({ id: 1 }, { kind: 'person' })[0].data, null, 'verbs without data say null');
});
