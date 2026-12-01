import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVerbs, defaultVerbs } from '../src/verbs.js';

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
