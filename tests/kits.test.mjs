// The engine holds mechanisms; a kit supplies content. The engine starts empty, a made-up kit works on it, and src/
// names no era.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  CONTENT, useKit, clearContent, VEHICLES, INTERIOR, COLOR_TOKENS, SCHEMAS, makeVehicle, driveTo, stepVehicles, buildInterior,
  interiorFor, defaultVerbs, newSpec, validate, withDefaults, buildBuilding, fieldsOf,
} from '../src/index.js';
import * as core from '../src/core.js';
import { kit1924 } from '../kits/1924/index.js';

// words of the default (1924) kit that must not appear in the core
const ERA = /church|diner|\bpews?\b|model ?t\b|horse|1924|1920s|speakeasy|saloon|tenement|fedora|boater|cloche|bowler|oxblood|precinct|newspaper|priest|altar|\bbanks?\b|teller|city_hall|boomtown/i;

// a made-up kit with no 1924 words in it
const SPACE = {
  name: 'space',
  vehicles: {
    rover: { maxSpeed: 6, reverse: 2, accel: 2, brake: 4, coast: 0.5, wheelbase: 2, maxSteer: 0.6, turnRadius: 4, steerRate: 1.5,
      length: 3, width: 2, wheelRadius: 0.4, latAcc: 3, seatsAt: [{ side: 'left', fwd: 0 }, { side: 'right', fwd: 0 }] },
  },
  interiors: {
    kinds: {
      lab: {
        tris: 25000, windowSides: ['left'],
        layout(kit, r, room, spec, T) {
          T.counter(kit, 0, r.z0 + 0.6, 0, Math.min(3, r.x1 - r.x0 - 1));
          kit.add('metal', T.box(0.8, 1.2, 0.6, r.x1 - 0.5, 0.6, r.z0 + 0.4)); kit.solid('console', r.x1 - 0.5, r.z0 + 0.4, 0, 0.8, 0.6, 1.2);
          kit.spot('scientist', 'research', { x: r.x1 - 0.5, y: 0, z: r.z0 + 1.2 }, Math.PI);
          T.chair(kit, 'seat_0', -1, r.z0 + 2.2, Math.PI, 'sit');
        },
      },
    },
    rules: [{ words: ['science', 'research'], kind: 'lab' }],
    fallback: 'lab',
    verbs: ['research', 'sit'],
  },
  furnitureVerbs: { console: [{ id: 'operate', label: 'Operate', range: 1.2 }], chair: [{ id: 'sit', label: 'Sit', range: 1.2 }] },
  colors: { tokens: { hull: '#8a8f99', glow: '#3ad1c8' }, palettes: { goods: [0x8a8f99] } },
  schema: { building: { 'roof.color': { default: 'hull' }, 'interior.kind': { default: 'lab' } } },
};

test('the engine starts with no content, and its own defaults still validate', () => {
  assert.equal(core.useKit, useKit, 'core.js is the same engine as index.js');
  assert.deepEqual(VEHICLES.kinds, {}); assert.deepEqual(INTERIOR.kinds, []); assert.deepEqual(COLOR_TOKENS, {}); assert.deepEqual(CONTENT.kits, []);
  assert.throws(() => makeVehicle({}), /unknown vehicle kind/);
  assert.throws(() => buildInterior('shop', {}, {}, 1), /unknown interior kind/);
  assert.deepEqual(defaultVerbs().kinds(), ['person', 'door', 'ladder', 'vehicle', 'stairs']);
  assert.deepEqual(fieldsOf('building').find((f) => f.path === 'interior.kind').options, ['none']);
  for (const k of Object.keys(SCHEMAS)) assert.deepEqual(validate(newSpec(k)).errors, [], k);
  assert.equal(interiorFor({ tags: ['anything'] }).kind, null);
});

test('a made-up kit registers and builds with no 1924 words involved', () => {
  assert.doesNotMatch(JSON.stringify(SPACE), ERA);
  useKit(SPACE);
  // vehicles: the first kind is the default; it drives
  const v = makeVehicle({ id: 'r1' }); assert.equal(v.type, 'rover');
  driveTo(v, 0, 20); for (let i = 0; i < 300; i++) stepVehicles([v], 1 / 30, {});
  assert.ok(v.z > 5, `rover drove (z = ${v.z})`);
  // interiors: the layout gets the toolkit; spots, furniture, windows, budget
  const room = buildInterior('lab', { w: 7, d: 8, h: 3 }, {}, 5);
  assert.deepEqual(room.spots.map((s) => s.name).sort(), ['scientist', 'seat_0']);
  assert.ok(room.furniture.some((f) => f.kind === 'console') && room.furniture.some((f) => f.kind === 'counter'));
  assert.equal(INTERIOR.tris.lab, 25000); assert.deepEqual(INTERIOR.verbs, ['research', 'sit']);
  assert.ok(room.group.getObjectByName('windows'), 'the left wall has windows');
  room.dispose();
  assert.deepEqual(interiorFor({ name: 'Research Station' }), { kind: 'lab' });
  assert.deepEqual(interiorFor({ name: 'nowhere' }), { kind: 'lab' });
  // furniture verbs from the kit
  const verbs = defaultVerbs();
  assert.deepEqual(verbs.menuFor({ id: 1 }, { kind: 'console' }).map((x) => x.id), ['operate']);
  assert.deepEqual(verbs.kinds(), ['person', 'door', 'ladder', 'vehicle', 'console', 'chair', 'stairs']);
  // colours and schema patches
  assert.equal(COLOR_TOKENS.hull, '#8a8f99');
  const spec = withDefaults({ kind: 'building', id: 'outpost' });
  assert.equal(spec.roof.color, 'hull'); assert.equal(spec.interior.kind, 'lab');
  assert.deepEqual(validate(spec).errors, []);
  assert.deepEqual(fieldsOf('building').find((f) => f.path === 'interior.kind').options, ['none', 'lab']);
  assert.match(validate({ ...spec, trim: 'oxblood' }).errors[0].message, /hull, glow/);
  const b = buildBuilding(spec, {}, 1); assert.equal(b.interior.kind, 'lab');
  assert.ok(buildInterior(b.interior.kind, b.interior.spec, {}, 1).spots.length > 0);
  b.dispose();
  // nothing of the default kit crept in
  assert.doesNotMatch(JSON.stringify({ v: VEHICLES.kinds, i: INTERIOR.kinds, c: COLOR_TOKENS, s: SCHEMAS, verbs: verbs.kinds() }), ERA);
});

test('buildInterior and defaultVerbs take kinds as options without registering them', () => {
  clearContent();
  const room = buildInterior('lab', { w: 6, d: 6, h: 3 }, {}, 1, { kinds: SPACE.interiors.kinds });
  assert.ok(room.spots.length > 0); assert.deepEqual(INTERIOR.kinds, []);
  assert.deepEqual(defaultVerbs({ furniture: SPACE.furnitureVerbs }).menuFor({ id: 1 }, { kind: 'console' }).map((x) => x.id), ['operate']);
  assert.deepEqual(interiorFor({ tags: ['science'] }, { rules: SPACE.interiors.rules }), { kind: 'lab' });
});

test('the 1924 kit is opt-in: useKit(kit1924) gives its content', () => {
  clearContent(); useKit(kit1924);
  assert.deepEqual(Object.keys(VEHICLES.kinds), ['car', 'truck', 'cart']);
  assert.equal(withDefaults({ kind: 'building' }).trim, 'cream');
  clearContent();
});

test('src/ names no era and imports no kit', () => {
  const dir = new URL('../src/', import.meta.url), hits = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => { const m = line.match(ERA) || line.match(/from '\.\.\/kits\//); if (m) hits.push(`${f}:${i + 1}: ${m[0]}`); });
  }
  assert.deepEqual(hits, []);
});
