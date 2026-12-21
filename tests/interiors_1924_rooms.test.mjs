// The five 1924 rooms added for Undercover: tribunal, jail_cell, kitchen, dining, balcony. Each builds at every test
// size within the phone budget, has the pieces and spots it promises, and the older kinds are unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924);
import { buildInterior, interiorFor, INTERIOR } from '../src/interiors.js';

const NEW = {
  tribunal: { furniture: ['judge_bench', 'witness_box', 'table', 'dock', 'rail', 'bench'], verbs: ['sit', 'stand', 'work'] },
  jail_cell: { furniture: ['bars', 'cot', 'bucket'], verbs: ['sleep', 'stand'] },
  kitchen: { furniture: ['stove', 'counter', 'table', 'chair'], verbs: ['work', 'sit'] },
  dining: { furniture: ['table', 'chair', 'sideboard'], verbs: ['sit', 'serve'] },
  balcony: { furniture: ['railing', 'bushes', 'table', 'chair'], verbs: ['sit', 'stand'] },
};
const SIZES = [{ w: 8, d: 10, h: 3.4 }, { w: 4, d: 4, h: 2.6 }, { w: 14, d: 22, h: 6 }, { w: 6, d: 12, h: 3, floors: 2 }];

test('the five rooms are registered after the older kinds, which keep their order', () => {
  assert.deepEqual(INTERIOR.kinds.slice(0, 7), ['shop', 'diner', 'bar', 'office', 'home', 'church', 'workshop']);
  for (const k of Object.keys(NEW)) assert.ok(INTERIOR.kinds.includes(k), k);
});

test('each new room builds at every size within the phone budget', () => {
  for (const kind of Object.keys(NEW)) for (const s of SIZES) {
    const r = buildInterior(kind, { ...s, device: 'phone' }, {}, 5);
    assert.ok(r.stats.tris <= INTERIOR.budget.phone.tris, `${kind} ${s.w}x${s.d} ${r.stats.tris} tris`);
    assert.ok(r.stats.tris <= INTERIOR.tris[kind], `${kind} kind budget`);
    assert.ok(r.lights.filter((l) => l.light).length <= INTERIOR.budget.phone.lights);
    r.dispose();
  }
});

test('at a typical size each new room has its pieces and the spots its people need', () => {
  for (const [kind, want] of Object.entries(NEW)) {
    const r = buildInterior(kind, { w: 8, d: 10, h: 3.4 }, {}, 11), have = new Set(r.furniture.map((f) => f.kind)), verbs = new Set(r.spots.map((s) => s.verb));
    for (const f of want.furniture) assert.ok(have.has(f), `${kind} has a ${f}`);
    for (const v of want.verbs) assert.ok(verbs.has(v), `${kind} has a ${v} spot`);
  }
  const jail = buildInterior('jail_cell', { w: 8, d: 10, h: 3.4 }, {}, 11);
  assert.ok(jail.spots.some((s) => s.name === 'guard') && jail.spots.some((s) => s.name.startsWith('cot_')), 'a guard and a prisoner');
  const court = buildInterior('tribunal', { w: 8, d: 10, h: 3.4 }, {}, 11);
  for (const n of ['judge', 'accused', 'witness']) assert.ok(court.spots.some((s) => s.name === n), `tribunal ${n}`);
  assert.ok(court.group.getObjectByName('kit_glass') == null, 'no glass pieces in the courtroom');
  assert.ok(buildInterior('dining', { w: 8, d: 10, h: 3.4 }, {}, 11).group.getObjectByName('kit_glass'), 'wine glasses on the dining table');
});

test('interiorFor finds the new rooms; older words keep their kinds', () => {
  assert.equal(interiorFor({ props: ['jail'] }).kind, 'jail_cell');
  assert.equal(interiorFor({ props: ['tribunal'] }).kind, 'tribunal');
  assert.equal(interiorFor({ props: ['kitchen'] }).kind, 'kitchen');
  assert.equal(interiorFor({ props: ['dining'] }).kind, 'dining');
  assert.equal(interiorFor({ props: ['balcony'] }).kind, 'balcony');
  assert.deepEqual(interiorFor({ props: ['courthouse'] }), { kind: 'office', variant: 'city_hall' });
  assert.deepEqual(interiorFor({ props: ['police'] }), { kind: 'office', variant: 'precinct' });
  assert.equal(interiorFor({ props: ['home'] }).kind, 'home');
});
