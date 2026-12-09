// Sports fields: the pure plan (field_plan.js), the gridiron and soccer styles from their kits, and the builder in node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useKit, validate, newSpec, withDefaults, SCHEMAS, fieldsOf, planField, fieldPoint, fieldUnits, buildField, FIELD_PLAN, CONTENT } from '../src/index.js';
import { footballKit } from '../kits/football/index.js';
import { soccerKit } from '../kits/soccer/index.js';

useKit(footballKit); useKit(soccerKit);
const load = (kit, n) => JSON.parse(readFileSync(new URL(`../kits/presets/${kit}/${n}.json`, import.meta.url)));
const index = (kit) => JSON.parse(readFileSync(new URL(`../kits/presets/${kit}/index.json`, import.meta.url)));
const YD = 0.9144, near = (a, b, e = 1e-4) => Math.abs(a - b) < e;
const msgs = (s, path) => validate(s).errors.filter((e) => !path || e.path === path).map((e) => e.message).join('\n');
const pro = () => load('football', 'pro_field');

test('field presets validate and plan without a DOM, as plain JSON, deterministically', () => {
  assert.equal(typeof document, 'undefined');
  for (const [kit, names] of [['football', index('football').field], ['soccer', index('soccer').field]]) for (const n of names) {
    const s = load(kit, n), before = JSON.stringify(s);
    assert.deepEqual(validate(s).errors, [], n);
    const p = planField(s);
    assert.deepEqual(p.issues, [], n);
    assert.deepEqual(JSON.parse(JSON.stringify(p)), p, `${n} plan is plain JSON`);
    assert.deepEqual(planField(JSON.parse(before)), p, `${n} deterministic`);
    assert.equal(JSON.stringify(s), before, `${n} spec not mutated`);
    assert.ok(p.marks.length <= FIELD_PLAN.max_marks, n);
  }
  assert.ok(index('football').field.length >= 3);
});

test('a pro gridiron: 100 yd plus end zones, goal lines, a line every 5, hashes 18 ft 6 in apart', () => {
  const p = planField(pro());
  assert.equal(p.style, 'gridiron'); assert.equal(p.unit, 'yd');
  assert.ok(near(p.size.length, 100 * YD) && near(p.size.width, 53.33 * YD) && near(p.size.end_zone, 10 * YD));
  assert.ok(near(p.goals[0], -50 * YD) && near(p.goals[1], 50 * YD));
  assert.ok(near(p.play.minZ, -60 * YD) && near(p.play.maxZ, 60 * YD));
  // the yard lines: one repeated shape, 19 copies 5 yd apart, centred on the 5 to the 95
  const lines = p.marks.find((m) => m.t === 'rect' && m.count === 19);
  assert.ok(lines && near(lines.step[1], 5 * YD) && near((lines.z0 + lines.z1) / 2, -45 * YD));
  // hash rows: ticks every yard starting at +-3.085 yd from the middle
  const ticks = p.marks.filter((m) => m.count === 99);
  assert.equal(ticks.length, 4, 'sideline and hash ticks on both sides');
  assert.ok(ticks.some((m) => near(m.x0, (6.17 / 2) * YD)) && ticks.some((m) => near(m.x1, -(6.17 / 2) * YD)));
  // college hashes are 40 ft apart
  const c = planField(load('football', 'college_field'));
  assert.ok(c.marks.filter((m) => m.count === 99).some((m) => near(m.x0, (13.33 / 2) * YD)));
  assert.ok(near(p.hash_width, 6.17 * YD) && near(c.hash_width, 13.33 * YD));
  // end zones painted under the lines, in their colours
  const fills = p.marks.filter((m) => m.layer === 'fill');
  assert.deepEqual(fills.map((m) => m.color), [0x14305e, 0x8c1d24]);
  assert.ok(p.marks.indexOf(fills[1]) < p.marks.findIndex((m) => m.layer === 'line'), 'fills paint first');
});

test('numbers every 10: tops to the nearer sideline, arrows to the nearer goal, none at the 50', () => {
  const p = planField(pro()), digits = p.glyphs.filter((g) => /\d/.test(g.ch)), arrows = p.glyphs.filter((g) => g.ch === '<' || g.ch === '>');
  assert.equal(digits.length, 36); assert.equal(arrows.length, 16);
  for (const g of p.glyphs) assert.equal(g.up[0], Math.sign(g.x), 'top toward the nearer sideline'); // side A at -x
  for (const g of digits) { assert.ok(near(Math.abs(g.x), (53.33 / 2 - 10) * YD), 'centred 10 yd in'); assert.ok(near(g.h, 2 * YD)); }
  for (const a of arrows) {
    const along = fieldUnits(p, a.x, a.z).along, toward = along < 50 ? -1 : 1;
    const right = a.up[0]; // a glyph's right is (-uz, ux): along z by ux
    assert.equal(a.ch === '>' ? right : -right, toward, `arrow at ${along.toFixed(1)} points to the nearer goal`);
  }
  // the "40" on side A reads 4 then 0 for a reader facing that sideline (their right is -z)
  const forty = digits.filter((g) => g.x < 0 && near(fieldUnits(p, g.x, g.z).along, 40, 2)).sort((a, b) => b.z - a.z);
  assert.deepEqual(forty.map((g) => g.ch), ['4', '0']);
  assert.equal(digits.filter((g) => near(fieldUnits(p, g.x, g.z).along, 50, 2)).map((g) => g.ch).join(''), '5050'.slice(0, 4));
  assert.ok(!arrows.some((a) => near(fieldUnits(p, a.x, a.z).along, 50, 2)), 'no arrow at the 50');
  // end-zone words read from midfield, the logo slot at the centre
  assert.deepEqual(p.texts.map((t) => [t.id, t.text, t.up[1]]), [['end_zone_a', 'HOME', -1], ['end_zone_b', 'VISITORS', 1]]);
  assert.deepEqual(p.logo, { x: 0, z: 0, size: 9 * YD, up: [1, 0] });
});

test('fieldPoint and fieldUnits convert between yards and metres', () => {
  const p = planField(pro());
  assert.deepEqual(fieldPoint(p, 0), { x: 0, y: 0, z: p.goals[0] });
  assert.ok(near(fieldPoint(p, 50, 10).z, 0) && near(fieldPoint(p, 50, 10).x, 10 * YD));
  const u = fieldUnits(p, 3, 7); assert.ok(near(fieldPoint(p, u.along, u.across).x, 3) && near(fieldPoint(p, u.along, u.across).z, 7));
});

test('soccer is the same module with another style: metres, circles and arcs, no numbers', () => {
  const p = planField(load('soccer', 'pitch'));
  assert.equal(p.style, 'association'); assert.equal(p.unit_m, 1);
  assert.equal(p.size.length, 105); assert.equal(p.size.width, 68); assert.equal(p.size.end_zone, 0);
  assert.equal(p.glyphs.length, 0); assert.equal(p.texts.length, 0);
  const rings = p.marks.filter((m) => m.t === 'ring');
  assert.ok(rings.some((r) => r.r === 9.15 && r.x === 0 && r.z === 0 && r.a1 - r.a0 > 6.28), 'centre circle');
  assert.equal(rings.filter((r) => r.r === 1).length, 4, 'corner arcs');
  const arcs = rings.filter((r) => r.r === 9.15 && r.z !== 0);
  assert.equal(arcs.length, 2);
  for (const a of arcs) assert.ok(near(Math.cos((a.a1 - a.a0) / 2) * 9.15, 16.5 - 11, 1e-6), 'penalty arc meets the box');
});

test('each field check fires on a crafted bad spec, in plain words', () => {
  assert.match(msgs({ ...pro(), hashes: { width: 60 } }, 'hashes.width'), /apart, but the field is only 53.33 yd wide/);
  assert.match(msgs({ ...pro(), numbers: { ...pro().numbers, inset: 22 } }, 'numbers.inset'), /past the hash marks/);
  assert.match(msgs({ ...pro(), numbers: { ...pro().numbers, inset: 0.6 } }, 'numbers.inset'), /would cross it/);
  assert.match(msgs({ ...pro(), size: { ...pro().size, end_zone: 0 } }), /has text but the field has no end zones/);
  assert.match(msgs({ ...pro(), end_zone: { ...pro().end_zone, text_height: 12 } }, 'end_zone.text_height'), /don't fit/);
  assert.match(msgs({ ...pro(), team_area: { ...pro().team_area, depth: 20 } }, 'team_area.depth'), /turf only runs 14 yd/);
  assert.match(msgs({ ...pro(), team_area: { ...pro().team_area, from: 60 } }), /past midfield/);
  assert.match(msgs({ ...pro(), logo: { on: true, size: 58 } }, 'logo.size'), /bigger than the field/);
  assert.match(msgs({ ...pro(), markings: { style: 'curling' } }, 'markings.style'), /isn't one of the choices: plain, gridiron, association/);
  assert.match(msgs({ ...pro(), turf: { kind: 'astro' } }, 'turf.kind'), /isn't one of the choices/);
  assert.doesNotThrow(() => planField({ kind: 'field', size: 'big', lines: null, numbers: { every: -4 } }));
});

test('the core is sport-agnostic: plain style only, kits add the sports', () => {
  assert.deepEqual(Object.keys(CONTENT.fieldStyles).sort(), ['association', 'gridiron']);
  assert.ok(fieldsOf('field').find((f) => f.path === 'markings.style').options.includes('gridiron'));
  assert.equal(newSpec('field').markings.style, 'gridiron', 'the football kit makes a new field a gridiron');
  assert.equal(SCHEMAS.field.status, 'ready');
  for (const f of ['field_plan.js', 'fields.js']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /gridiron|\bnfl\b|touchdown|soccer/i, f);
  const plain = planField(withDefaults({ kind: 'field', markings: { style: 'plain' } }));
  assert.equal(plain.glyphs.length, 0); assert.ok(plain.marks.length >= 6);
});

test('buildField without a DOM: one turf quad, the marks in a data texture, dispose frees it', () => {
  const f = buildField(pro(), { device: 'phone' });
  assert.equal(f.stats.tris, 2); assert.equal(f.stats.draws, 1); assert.equal(f.stats.over, false);
  assert.equal(f.uniforms.uMarkCount.value, f.plan.marks.length);
  const data = f.uniforms.uMarks.value.image.data; // row per mark: bbox, A, B, colour
  assert.ok(near(data[4 + 1], f.plan.marks[0].z0));
  assert.equal(f.turf.material.customProgramCacheKey(), 'field_turf');
  const geos = []; f.group.traverse((o) => o.geometry && geos.push(o.geometry));
  let freed = 0; for (const g of geos) g.addEventListener('dispose', () => freed++);
  f.dispose(); assert.equal(freed, geos.length); assert.equal(f.group.children.length, 0);
});
