// A player's own body from his height and weight (kits/football/bodies.js bodyOf): the spec is monotone, clamped and
// deterministic; the baked bodies read as different builds; extremes stay finite and stand on the ground; the contact
// pair's offsets scale with the two bodies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { controlValue } from '../src/character_spec.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { loadFigureAssets, makeFigure, teamCache, bodyFor } from '../src/figures.js';
import {
  footballKit, footballOutfit, DEFAULT_UNIFORM, BODY_TYPES, BODY_MEASURES, bodyOf, bodyScale, bmiOf, bodySpec,
  pairedContact, restAt, CONTACT_PAIRS,
} from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const meta = JSON.parse(await readFile(new URL('../kits/motions/football/assets/motions.json', import.meta.url), 'utf8'));
const ids = new Map(CHARACTER_CONTROLS.map((c) => [c.id, c]));

test('a typical player, or no measures, is exactly his type at scale 1', () => {
  for (const [type, t] of Object.entries(BODY_MEASURES.typical)) {
    assert.ok(BODY_TYPES[type], type);
    const b = bodyOf({ type, ...t });
    assert.deepEqual(b.spec, bodySpec(type)); assert.equal(b.scale, 1);
    assert.deepEqual(bodyOf({ type }).spec, bodySpec(type)); assert.equal(bodyOf({ type }).scale, 1);
  }
  assert.equal(bodyOf({ position: 'T' }).type, 'lineman'); assert.equal(bodyOf({ position: 'CB' }).type, 'skill');
  assert.equal(bodyOf({ position: '??' }).type, 'big'); assert.equal(bodyOf({ position: 'CB', type: 'lineman' }).type, 'lineman');
});

test('deterministic, monotone in height and weight, and every value a control in range', () => {
  assert.deepEqual(bodyOf({ heightIn: 77, weightLb: 333, position: 'G' }), bodyOf({ heightIn: 77, weightLb: 333, position: 'G' }));
  for (const position of ['T', 'TE', 'RB', 'CB', 'QB', 'K']) {
    let last = null;
    for (let h = 40; h <= 104; h += 4) { const s = bodyOf({ heightIn: h, weightLb: 240, position }).scale; if (last != null) assert.ok(s >= last, `${position} ${h}in`); last = s; }
    let prev = null;
    for (let w = 100; w <= 1100; w += 25) {
      const v = bodyOf({ heightIn: 74, weightLb: w, position }).spec.values;
      if (prev) for (const k of Object.keys(BODY_MEASURES.perBmi)) assert.ok((v[k] ?? 0) >= (prev[k] ?? 0) - 1e-9, `${position} ${w}lb ${k}`);
      for (const [k, x] of Object.entries(v)) { const c = ids.get(k); assert.ok(c, k); assert.equal(controlValue({ values: { [k]: x } }, c), x, `${k} in range`); }
      prev = v;
    }
  }
});

test('clamped: the sandbox extremes and nonsense stay inside the documented limits', () => {
  const M = BODY_MEASURES;
  for (const [h, w] of [[48, 120], [96, 600], [72, 1100], [30, 5000], [200, 10], [NaN, -1]]) for (const position of ['T', 'CB', 'RB', 'K']) {
    const b = bodyOf({ heightIn: h, weightLb: w, position });
    assert.ok(b.scale >= M.scale[0] && b.scale <= M.scale[1], `scale ${b.scale}`);
    for (const [k, v] of Object.entries(b.spec.values)) {
      assert.ok(Number.isFinite(v), k);
      const v0 = BODY_TYPES[b.type].values[k] ?? (k.startsWith('b_') ? 1 : 0);
      const [lo, hi] = k.startsWith('b_') ? M.limits.bone : (M.limits.own[k] || M.limits.morph);
      if (k in M.perBmi) assert.ok(v >= Math.min(lo, v0) - 1e-9 && v <= Math.max(hi, v0) + 1e-9, `${h}/${w} ${position} ${k}=${v}`);
    }
  }
  assert.equal(bodyScale('back', 48), 48 / 71); assert.equal(bodyScale('back', 10), M.scale[0]); assert.equal(bodyScale('lineman', 200), M.scale[1]);
  assert.ok(Math.abs(bmiOf(78, 330) - 38.13) < 0.01);
});

// the body's build at rest (metres, scaled): height, shoulder span (arm joints), waist width and depth (at Spine)
function build(a, b) {
  const g = bodyFor(a, b.spec), P = g.geos.body.attributes.position, box = new THREE.Box3().setFromBufferAttribute(P), y0 = g.joints.Spine.y;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y0) < 0.02 && Math.abs(P.getX(i)) < 0.2) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
  const k = b.scale;
  return { height: box.max.y * k, shoulders: Math.abs(g.joints.RightArm.x - g.joints.LeftArm.x) * k, waistW: (x1 - x0) * k, waistD: (z1 - z0) * k };
}

test('a 6\'6" 330 lb tackle, a 6\'4" 250 lb tight end and a 5\'9" 180 lb corner are clearly different bodies', async () => {
  const a = await assetsP;
  const T = build(a, bodyOf({ heightIn: 78, weightLb: 330, position: 'T' })), E = build(a, bodyOf({ heightIn: 76, weightLb: 250, position: 'TE' })), C = build(a, bodyOf({ heightIn: 69, weightLb: 180, position: 'CB' }));
  const f = (o) => Object.entries(o).map(([n, v]) => `${n} ${v.toFixed(3)}`).join(', ');
  const why = `T ${f(T)} | TE ${f(E)} | CB ${f(C)}`;
  assert.ok(T.height > E.height + 0.03 && E.height > C.height + 0.1, why);
  assert.ok(T.shoulders > E.shoulders * 1.05 && E.shoulders > C.shoulders * 1.1, why);
  for (const k of ['waistW', 'waistD']) assert.ok(T[k] > E[k] * 1.1 && E[k] > C[k] * 1.1, `${k}: ${why}`);
  // the same type at two weights: the heavier is thicker; the same weight at two heights: the taller is taller
  const light = build(a, bodyOf({ heightIn: 74, weightLb: 200, position: 'RB' })), heavy = build(a, bodyOf({ heightIn: 74, weightLb: 280, position: 'RB' }));
  assert.ok(heavy.waistD > light.waistD * 1.12 && heavy.waistW > light.waistW * 1.06 && heavy.shoulders > light.shoulders * 1.03, `200 ${f(light)} | 280 ${f(heavy)}`);
  const tall = build(a, bodyOf({ heightIn: 80, weightLb: 230, position: 'RB' }));
  assert.ok(tall.height > light.height * 1.06);
});

test('extreme bodies dress, stay finite and stand on the ground', async () => {
  const a = await assetsP;
  for (const [h, w, position] of [[48, 120, 'RB'], [96, 600, 'DT'], [72, 1100, 'DT']]) {
    const b = bodyOf({ heightIn: h, weightLb: w, position });
    const f = makeFigure(a, { spec: b.spec, outfit: footballOutfit(DEFAULT_UNIFORM, { number: 99 }), team: teamCache() });
    const box = new THREE.Box3();
    for (const m of f.levels[0]) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    for (const v of [...box.min.toArray(), ...box.max.toArray(), f.ground]) assert.ok(Number.isFinite(v), `${h}/${w}`);
    assert.ok(f.ground >= 0 && f.ground < 0.1, `${h}/${w} ground ${f.ground}`);
    f.dispose();
  }
});

test('contact pairs scale with the two bodies; unscaled they are as before', () => {
  const a = { x: 0, z: 1, heading: Math.PI }, b = { x: 0, z: 0, heading: 0 };
  const base = pairedContact('tackle', a, b, { meta });
  assert.deepEqual(pairedContact('tackle', a, b, { meta, scale: { a: 1, b: 1 } }).a, base.a);
  assert.equal(base.align, CONTACT_PAIRS[base.pair].align);
  const big = pairedContact('tackle', a, b, { meta, scale: { a: 1.2, b: 1.0 } });
  const dist = (pc) => Math.hypot(pc.a.x - pc.b.x, pc.a.z - pc.b.z);
  assert.ok(Math.abs(dist(big) - dist(base) * 1.1) < 1e-9, 'offset by the mean scale');
  // the rest spot under the hips scales with that body
  const side = pairedContact('tackle', a, b, { meta, angle: Math.PI / 2 }), tall = pairedContact('tackle', a, b, { meta, angle: Math.PI / 2, scale: { a: 1, b: 1.3 } });
  const off = (pc) => { const r = restAt(pc, 'b', meta), root = restAt(pc, 'b'); return Math.hypot(r.x - root.x, r.z - root.z); };
  assert.ok(off(side) > 0.2 && Math.abs(off(tall) - off(side) * 1.3) < 1e-9, `${off(side)} ${off(tall)}`);
  // a block's winner swaps the roles: the scales follow the players
  const sw = pairedContact('block', a, b, { meta, winner: 'b', scale: { a: 0.8, b: 1.2 } });
  assert.deepEqual(sw.scale, { a: 1.2, b: 0.8 });
  // a carried body's own travel scales with him
  const br0 = pairedContact('broken', a, b, { meta }), br1 = pairedContact('broken', a, b, { meta, scale: { a: 1, b: 1.25 } });
  if (br0.travel.b) assert.ok(Math.abs(br1.travel.b.path.at(-1)[1] - br0.travel.b.path.at(-1)[1] * 1.25) < 1e-9);
});
