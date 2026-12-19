// Lazy detail levels (figures.js): gearLevel builds one level's gear and equals gearFor's entry; a lazyLevels figure
// builds a level (gear, body index, pieces) only when it is first shown; setLevel(k, { build: false }) builds nothing;
// a figure built all at once and a lazy one shown at every level end up the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure, teamCache, gearFor, gearLevel, fitFor, FIGURES } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodySpec } from '../kits/football/index.js';
import { casualOutfit } from '../src/casual_outfit.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const load = () => loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const assetsP = load();
const LEVELS = FIGURES.levels.phone;
const outfit = () => footballOutfit(DEFAULT_UNIFORM, { number: 7, name: 'Reyes' });
const sameArray = (a, b, what) => { assert.equal(a.length, b.length, `${what} length`); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(`${what}[${i}]: ${a[i]} vs ${b[i]}`); };

test('gearLevel, built alone and out of order on fresh assets, equals gearFor value for value at every level', async () => {
  const [a, b] = await Promise.all([load(), assetsP]); // a: its own cache, nothing built yet
  const spec = bodySpec('big'), o = outfit();
  const one = [...LEVELS].reverse().map((n) => [n, gearLevel(a, spec, o, n)]); // far level first, as a phone game would
  const all = gearFor(b, spec, o);
  for (const [n, lv] of one) {
    const ref = all[n]; assert.ok(lv && ref, n);
    assert.deepEqual(Object.keys(lv.gear.attributes).sort(), Object.keys(ref.gear.attributes).sort(), `${n} attributes`);
    for (const k of Object.keys(ref.gear.attributes)) sameArray(lv.gear.attributes[k].array, ref.gear.attributes[k].array, `${n}.${k}`);
    sameArray(lv.gear.index.array, ref.gear.index.array, `${n} gear index`);
    sameArray(lv.bodyIndex.array, ref.bodyIndex.array, `${n} body index`);
    assert.equal(!!lv.pins, !!ref.pins, `${n} pins`);
  }
  assert.deepEqual(fitFor(a, spec), all.fit, 'fitFor is gearFor.fit');
  assert.equal(gearLevel(b, spec, o, LEVELS[2]), all[LEVELS[2]], 'gearFor fills its levels from gearLevel (one cache)');
  assert.equal(gearLevel(a, spec, o, 'no_such_mesh'), null);
});

test('a lazyLevels figure shown at level 2 has only level 2 gear and pieces until it is shown at level 0', async () => {
  const a = await assetsP, grounds = [];
  const f = makeFigure(a, { spec: bodySpec('lineman'), outfit: outfit(), team: teamCache(), names: ['Reyes'], level: 2, lazyLevels: true, onGround: (g) => grounds.push(g) });
  assert.equal(f.level, 2);
  assert.ok(f.meshes[`${LEVELS[2]}_gear`], 'level 2 gear built');
  for (const k of [0, 1]) { assert.equal(f.meshes[`${LEVELS[k]}_gear`], undefined, `no level ${k} gear`); assert.equal(f.pieces[k].length, 0, `no level ${k} pieces`); assert.equal(f.hasLevel(k), false); }
  assert.ok(f.pieces[2].length > 0, 'level 2 pieces (the helmet)'); assert.ok(f.hasLevel(2));
  assert.ok(f.ground > 0, 'ground from the first level built'); assert.equal(grounds.length, 0, 'onGround is not called while makeFigure runs');
  const skin0 = f.meshes[LEVELS[0]].geometry.index.count;
  assert.equal(f.setLevel(0), true);
  assert.ok(f.meshes[`${LEVELS[0]}_gear`] && f.pieces[0].length > 0 && f.hasLevel(0), 'level 0 built on first show');
  assert.ok(f.meshes[LEVELS[0]].geometry.index.count < skin0, 'level 0 body index hides the skin under the gear');
  assert.ok(f.levels[0].includes(f.meshes[`${LEVELS[0]}_gear`]) && f.meshes[`${LEVELS[0]}_gear`].visible && !f.meshes[`${LEVELS[2]}_gear`].visible);
  assert.ok(grounds.every((g) => g === f.ground) && (grounds.length === 0 || grounds.at(-1) === f.ground), 'onGround reports the new ground');
  assert.equal(f.meshes[`${LEVELS[1]}_gear`], undefined, 'level 1 still not built');
});

test('setLevel(k, { build: false }) builds nothing and keeps the current level', async () => {
  const a = await assetsP;
  const f = makeFigure(a, { spec: bodySpec('skill'), outfit: outfit(), team: teamCache(), names: ['Reyes'], level: 2, lazyLevels: true });
  const names = Object.keys(f.meshes).join(','), pieces = f.pieces.map((p) => p.length).join(','), ground = f.ground;
  assert.equal(f.setLevel(0, { build: false }), false);
  assert.equal(f.level, 2); assert.equal(Object.keys(f.meshes).join(','), names); assert.equal(f.pieces.map((p) => p.length).join(','), pieces); assert.equal(f.ground, ground);
  assert.equal(f.setLevel(2, { build: false }), true, 'a built level shows');
  f.setLevel(1); assert.equal(f.setLevel(1, { build: false }), true); assert.equal(f.level, 1);
  f.root.position.set(0, 0, 0); f.root.updateMatrixWorld(true);
  assert.equal(f.update({ x: 0.5, y: 1.7, z: 0.5, distanceTo: (p) => Math.hypot(p.x - 0.5, p.y - 1.7, p.z - 0.5) }, { build: false }), false, 'update can refuse to build too');
  assert.equal(f.hasLevel(0), false);
  const bare = makeFigure(a, { spec: bodySpec('skill'), level: 2, lazyLevels: true });
  assert.equal(bare.hasLevel(0), true, 'nothing to build without an outfit'); assert.equal(bare.setLevel(0, { build: false }), true);
});

test('a figure without lazyLevels matches a lazy one shown at every level: same meshes, levels, pieces and ground', async () => {
  const a = await assetsP, spec = bodySpec('big'), o = outfit();
  const eager = makeFigure(a, { spec, outfit: o, team: teamCache(), names: ['Reyes'] });
  const lazy = makeFigure(a, { spec, outfit: o, team: teamCache(), names: ['Reyes'], lazyLevels: true, level: 2 });
  for (const k of [1, 0]) lazy.setLevel(k);
  assert.deepEqual(Object.keys(lazy.meshes).sort(), Object.keys(eager.meshes).sort());
  for (const [n, m] of Object.entries(eager.meshes)) {
    assert.equal(lazy.meshes[n].geometry.index?.count, m.geometry.index?.count, `${n} index`);
    if (/_gear$/.test(n)) assert.equal(lazy.meshes[n].geometry, m.geometry, `${n} shares the cached gear`);
  }
  eager.levels.forEach((L, k) => assert.deepEqual(lazy.levels[k].map((m) => m.name), L.map((m) => m.name), `level ${k}`));
  eager.pieces.forEach((P, k) => assert.deepEqual(lazy.pieces[k].map((g) => g.name), P.map((g) => g.name), `pieces ${k}`));
  assert.equal(lazy.ground, eager.ground, 'ground over every level');
  assert.ok(eager.hasLevel(0) && eager.hasLevel(1) && eager.hasLevel(2));
});

test('loose cloth works when level 0 is built lazily', async () => {
  const a = await assetsP;
  const f = makeFigure(a, { spec: bodySpec('skill'), outfit: casualOutfit(), team: teamCache(), level: 2, lazyLevels: true });
  assert.equal(f.stepCloth(1 / 60), null, 'no cloth before level 0 exists');
  f.setLevel(0); f.root.updateMatrixWorld(true);
  const sim = f.stepCloth(1 / 60); assert.ok(sim, 'cloth sim once level 0 is built');
  for (let k = 0; k < 10; k++) { f.root.position.x += 0.03; f.root.updateMatrixWorld(true); f.stepCloth(1 / 60); }
  const off = Object.values(f.meshes).find((m) => m.geometry.attributes.clothOff)?.geometry.attributes.clothOff; assert.ok(off);
  let moved = 0; for (let i = 0; i < off.count; i++) if (Math.hypot(off.getX(i), off.getY(i), off.getZ(i)) > 1e-3) moved++;
  assert.ok(moved > 0, 'free cloth swings');
});
