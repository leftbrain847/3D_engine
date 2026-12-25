// Football players: the uniform spec (validation in plain words, defaults), body types over the engine's character
// controls, the shipped body and morph set, gear shells over it (clipped hems, skin weights, covered skin dropped),
// prints and the phone budget for a full field (22 players and 7 officials).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { controlValue } from '../src/character_spec.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { loadFigureAssets, makeFigure, teamCache, bodyFor, gearFor, FIGURES } from '../src/figures.js';
import { GEAR, garmentShell, gearContext, restJoints, pickLod, mergeShells, BLOCK_DIGITS, bodyProfile, bodyMeasures } from '../src/gear.js';
import {
  footballKit, footballOutfit, footballPrints, footballAtlas, validateUniform, validatePlayer, withUniformDefaults, DEFAULT_UNIFORM,
  BODY_TYPES, POSITION_BODY, BODY_MORPH_CONTROLS, bodySpec, bodyOf, stripeBands, OUTFIT,
} from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });

test('uniform: the default is valid, missing fields fill in, mistakes come back in plain words', () => {
  assert.deepEqual(validateUniform(DEFAULT_UNIFORM), { ok: true, errors: [] });
  assert.equal(validateUniform({}).ok, true);
  const u = withUniformDefaults({ helmet: { shell: '#ff0000' } });
  assert.equal(u.helmet.shell, '#ff0000'); assert.equal(u.helmet.facemask, DEFAULT_UNIFORM.helmet.facemask); assert.equal(u.jersey.body, DEFAULT_UNIFORM.jersey.body);
  const bad = validateUniform({ helmet: { shell: 'red', finish: 'chrome', stripe: { style: 'zigzag', colors: ['#fff'] } }, jersey: { sleeveStripes: { count: 9 }, number: { font: 'comic' } }, hat: 1 });
  const paths = bad.errors.map((e) => e.path);
  for (const p of ['helmet.shell', 'helmet.finish', 'helmet.stripe.style', 'helmet.stripe.colors.0', 'jersey.sleeveStripes.count', 'jersey.number.font', 'hat']) assert.ok(paths.includes(p), p);
  assert.match(bad.errors.find((e) => e.path === 'helmet.finish').message, /"matte", "gloss", "metallic"/);
  assert.equal(validateUniform({ gloves: null, undershirt: null, visor: null }).ok, true);
  assert.equal(validatePlayer({ number: 100 }).ok, false); assert.equal(validatePlayer({ number: 7, name: 'Reyes' }).ok, true);
  assert.deepEqual(stripeBands('double', 2).map((b) => b[2]), [0, 0, 1]); assert.deepEqual(stripeBands('none'), []);
});

test('body types are character specs over existing controls, in range, and every position has one', () => {
  const ids = new Map(CHARACTER_CONTROLS.map((c) => [c.id, c]));
  for (const [name, t] of Object.entries(BODY_TYPES)) for (const [k, v] of Object.entries(t.values)) {
    const c = ids.get(k); assert.ok(c, `${name}: ${k} is a control`); assert.equal(controlValue({ values: { [k]: v } }, c), v, `${name}.${k} in range`);
  }
  for (const [p, t] of Object.entries(POSITION_BODY)) assert.ok(BODY_TYPES[t], `${p} -> ${t}`);
  for (const c of BODY_MORPH_CONTROLS) assert.equal(ids.get(c)?.kind, 'morph', c);
  assert.equal(bodySpec('lineman', { height: 0 }).values.height, 0);
});

test('the body asset: one rig, three detail levels and eyes, a morph set for the body-type controls, metres', async () => {
  const a = await assetsP;
  assert.deepEqual(Object.keys(a.meshes).sort(), ['body', 'body_lod1', 'body_lod2', 'eyes']);
  const tris = (n) => a.meshes[n].geometry.index.count / 3;
  assert.ok(tris('body') > tris('body_lod1') * 2 && tris('body_lod1') > tris('body_lod2') * 4, 'each level is much lighter');
  const box = new THREE.Box3().setFromBufferAttribute(a.meshes.body.geometry.attributes.position);
  assert.ok(box.max.y > 1.8 && box.max.y < 1.95 && box.min.y > -0.03 && box.min.y < 0.03, `stands ${box.min.y.toFixed(3)}..${box.max.y.toFixed(3)} m`);
  const ids = new Map(CHARACTER_CONTROLS.map((c) => [c.id, c]));
  for (const c of BODY_MORPH_CONTROLS) for (const t of [...ids.get(c).pos, ...ids.get(c).neg]) assert.ok(a.morphs.meshes.body.targets.has(t), t);
  // the rest joints sit where the skin around them is: the hips a little over half way up
  assert.ok(Math.abs(a.joints.Hips.y / box.max.y - 0.54) < 0.04, `hips at ${a.joints.Hips.y}`);
});

test('body types shape the body: a lineman is heavier and taller than a receiver, the same spec gives the same mesh', async () => {
  const a = await assetsP;
  // the trunk's depth (|x| < 15 cm: no hands, whose fingers reach furthest forward) and the whole body's width and height
  const size = (t) => { const P = bodyFor(a, bodySpec(t)).geos.body.attributes.position, s = new THREE.Box3().setFromBufferAttribute(P).getSize(new THREE.Vector3()); let z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.15 && P.getY(i) > 0.9 && P.getY(i) < 1.5) { z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); } s.z = z1 - z0; return s; };
  const L = size('lineman'), R = size('skill');
  // (the whole box's depth once passed 1.1x only through the height macro's shredded fingertips: morph_denoise.js)
  assert.ok(L.x > R.x * 1.05 && L.z > R.z * 1.07, `lineman ${L.x.toFixed(2)} x ${L.z.toFixed(2)}, receiver ${R.x.toFixed(2)} x ${R.z.toFixed(2)}`);
  assert.ok(L.y > R.y + 0.03, 'taller');
  assert.equal(bodyFor(a, bodySpec('lineman')), bodyFor(a, bodySpec('lineman')), 'cached');
  assert.ok(bodyFor(a, bodySpec('lineman')).moves.get('Head').y > 0, 'joints move with the shape');
});

test('a garment shell is clipped exactly at its hem, skinned like the body, and pushed out by its offset', async () => {
  const a = await assetsP, geo = a.meshes.body_lod1.geometry, ctx = gearContext(restJoints(a.meshes.body_lod1));
  const boneIndex = Object.fromEntries(a.skeleton.bones.map((b, i) => [b.name, i]));
  const cut = 1.0; const band = { slot: 2, field: (p) => p.y - cut, offset: () => 0.01, coords: (p) => [0, p.y] };
  const g = garmentShell(geo, band, ctx, { boneIndex });
  const P = g.attributes.position, gp = g.attributes.gpos, W = g.attributes.skinWeight;
  let low = Infinity; for (let i = 0; i < P.count; i++) low = Math.min(low, gp.getY(i));
  assert.ok(low > cut - 0.011 && low < cut + 0.002, `hem at ${low.toFixed(4)}`);
  for (let i = 0; i < W.count; i++) { const s = W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i); assert.ok(Math.abs(s - 1) < 1e-4, `weights sum ${s}`); }
  assert.ok(g.index.count > 0 && g.attributes.gslot.getX(0) === 2);
  const m = mergeShells([g, g]); assert.equal(m.index.count, g.index.count * 2); assert.equal(m.attributes.position.count, P.count * 2);
});

test('a dressed player: gear on every level, covered skin dropped, prints for number and name, helmet on the head', async () => {
  const a = await assetsP, team = teamCache();
  const f = makeFigure(a, { spec: bodySpec('big'), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 84, name: 'Okafor' }), team, names: ['Okafor'] });
  for (const k of [0, 1, 2]) { f.setLevel(k); const c = f.cost(); assert.ok(c.tris > 1000 && c.draws <= 7, `level ${k}: ${JSON.stringify(c)}`); }
  const fullBody = a.meshes.body.geometry.index.count, shown = f.meshes.body.geometry.index.count;
  assert.ok(shown < fullBody * 0.5, `the body keeps ${shown / 3} of ${fullBody / 3} faces under the gear`);
  const gear = gearFor(a, bodySpec('big'), footballOutfit(DEFAULT_UNIFORM));
  const slots = new Set(gear.body.gear.attributes.gslot.array); for (const s of [0, 1, 2, 3, 4, 5]) assert.ok(slots.has(s), `slot ${s}`);
  const head = f.skeleton.bones.find((b) => b.name === 'Head'); assert.ok(head.children.some((c) => c.name.startsWith('helmet')));
  const prints = footballPrints(withUniformDefaults(DEFAULT_UNIFORM), { number: 84, name: 'Okafor' }, Object.fromEntries(footballAtlas(withUniformDefaults(DEFAULT_UNIFORM), ['Okafor']).map((i) => [i.key, [0, 0, 1, 1]])), bodyFor(a, bodySpec('big')).ctx);
  assert.deepEqual(prints.map((p) => p.frame).sort(), ['aux', 'aux', 'back', 'back', 'back', 'front', 'front']);
  assert.ok(prints.length <= GEAR.maxPrints);
  // officials: a cap, no helmet; no gloves
  const ref = makeFigure(a, { spec: bodySpec('official'), outfit: footballOutfit({ headwear: 'cap', gloves: null, jersey: { pattern: 'vstripes' } }), team: teamCache() });
  assert.ok(ref.skeleton.bones.find((b) => b.name === 'Head').children.some((c) => c.name.startsWith('cap')));
});

test('a full field (22 players and 7 officials) fits the phone budget at broadcast distances', async () => {
  const a = await assetsP, B = GEAR.budget.phone, home = teamCache(), away = teamCache(), refs = teamCache();
  const off = ['C', 'G', 'G', 'T', 'T', 'TE', 'WR', 'WR', 'WR', 'RB', 'QB'], def = ['DT', 'DT', 'DE', 'DE', 'LB', 'LB', 'LB', 'CB', 'CB', 'S', 'S'];
  const figs = [...off.map((p, k) => makeFigure(a, { spec: bodySpec(POSITION_BODY[p]), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 60 + k, name: `P${k}` }), team: home })),
    ...def.map((p, k) => makeFigure(a, { spec: bodySpec(POSITION_BODY[p]), outfit: footballOutfit(withUniformDefaults({ jersey: { body: '#ffffff' } }), { number: 20 + k }), team: away })),
    ...Array.from({ length: 7 }, () => makeFigure(a, { spec: bodySpec('official'), outfit: footballOutfit({ headwear: 'cap', gloves: null }), team: refs }))];
  assert.equal(figs.length, B.figures);
  // a camera behind the offence: a few players near, most in the middle distance, the deep ones and officials far
  const dist = figs.map((_, k) => (k < 3 ? 4 : k < 14 ? 12 : 30));
  let tris = 0, draws = 0;
  figs.forEach((f, k) => { f.setLevel(pickLod(dist[k], 'phone')); const c = f.cost(); tris += c.tris; draws += c.draws; });
  if (process.env.SHOW_COST) console.log(`full field: ${tris} triangles, ${draws} draws`);
  assert.ok(tris <= B.tris, `${tris} triangles over the phone budget ${B.tris}`);
  assert.ok(draws <= B.draws, `${draws} draws over ${B.draws}`);
  // the outfit material is one per team (a figure's own prints ride a clone of it, sharing its program)
  assert.ok(home.material && away.material && home.material !== away.material);
});

test('block digits cover 0-9 and the kit imports nothing from src/', async () => {
  for (let d = 0; d < 10; d++) assert.ok(BLOCK_DIGITS[d]?.length, d);
  const dir = new URL('../kits/football/', import.meta.url);
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.js'))) {
    const src = await readFile(new URL(f, dir), 'utf8');
    assert.ok(!/from\s+['"](\.\.\/)+src\//.test(src) && !/from\s+['"]three/.test(src), `${f} imports only the kit`);
  }
  assert.ok(OUTFIT.jersey.sleeve > 0 && OUTFIT.jersey.sleeve < 1);
});

test('jersey numbers: an unknown font falls back to block digits instead of throwing', () => {
  const u = withUniformDefaults(DEFAULT_UNIFORM);
  const odd = { ...u, jersey: { ...u.jersey, number: { ...u.jersey.number, font: 'stencil-2030' } } };
  const calls = { block: 0, text: 0 };
  const ctx = { save() {}, restore() {}, fillText() { calls.text++; }, strokeText() {}, measureText: () => ({ width: 10 }), translate() {}, scale() {} };
  const T = { blockGlyph: () => { calls.block++; } };
  const items = footballAtlas(odd, []);
  assert.equal(items.length, 10);
  for (const it of items) assert.doesNotThrow(() => it.draw(ctx, 0, 0, it.w, it.h, T));
  assert.equal(calls.block, 10); assert.equal(calls.text, 0);
  // a known font still draws text
  const serif = footballAtlas({ ...u, jersey: { ...u.jersey, number: { ...u.jersey.number, font: 'serif' } } }, []);
  serif[0].draw(ctx, 0, 0, 96, 160, T); assert.equal(calls.text, 1);
});

test('the garments ask for bone weights with the same few lists every time (gear.js keeps a list by the list itself)', async () => {
  const assets = await assetsP, { spec } = bodyOf({ heightIn: 76, weightLb: 290, position: 'DT' });
  const lists = new Set(), names = new Set();
  // every garment of the full kit, sewn over a real body, with each list asked for noted on the way
  const garments = footballOutfit(withUniformDefaults({}), { number: 5 }).garments.map((gm) => {
    const field = gm.field && ((p, ctx, i) => gm.field(p, { ...ctx, w: (j, bones) => { lists.add(bones); names.add(bones.join()); return ctx.w(j, bones); } }, i));
    return field ? { ...gm, field } : gm;
  });
  const body = bodyFor(assets, spec), geo = body.geos.body_lod2, boneIndex = Object.fromEntries(assets.skeleton.bones.map((b, i) => [b.name, i]));
  const ctx = { ...body.ctx, profile: bodyProfile(body.geos.body, boneIndex, FIGURES.limbs), measures: bodyMeasures(body.geos.body, body.joints, { boneIndex, arms: FIGURES.limbs }) };
  for (const gm of garments) if (!gm.loft) garmentShell(geo, gm, ctx, { boneIndex });
  assert.ok(names.size >= 4, `arms and legs asked for: ${[...names]}`);
  assert.equal(lists.size, names.size, 'one list per set of bones, not one per vertex');
  for (const l of lists) assert.ok(Object.isFrozen(l), 'shared, so never changed');
});
