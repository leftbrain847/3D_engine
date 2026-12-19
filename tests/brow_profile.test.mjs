// The brow stands ahead of the nose's root in profile (a nasion dip), on women too: the female profile's softer brow
// ridge (faces.js FACES.sexes.female) used to sink the glabella to the nasion's plane (-1.2 to +1.5 mm on the stock
// women: a forehead running straight into the nose). Its `nose_greek` shift sets the root back with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { faceSpec, FACES } from '../src/faces.js';
import { footballKit } from '../kits/football/index.js';
import { measureHead, posedPositions, browDepth } from '../tools/head_measure.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const depth = async (spec) => {
  const assets = await assetsP, F = makeFigure(assets, { spec, face: spec }); F.root.updateMatrixWorld(true);
  const P = posedPositions(F.meshes.body, F.root), d = browDepth(P, measureHead(P, assets.morphs)); F.dispose(); assets.cache.clear(); return d;
};
const look = async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url), 'utf8')).spec;

test('every stock look has a nasion dip: women 2.5-5 mm behind the glabella, men 4-8 mm', async () => {
  for (const id of ['f_afro_24', 'f_bun_47', 'f_bun_61', 'f_long_28', 'f_wavy_38']) { const d = await depth(await look(id)); assert.ok(d >= 2.5 && d <= 5, `${id} ${d} mm`); }
  for (const id of ['m_crew_55', 'm_fade_45', 'm_mustache_70', 'm_office_34', 'm_textured_29']) { const d = await depth(await look(id)); assert.ok(d >= 4 && d <= 8, `${id} ${d} mm`); }
});

test('the female profile sets the nose\'s root back: without its shift the stock women lose the dip', async () => {
  const k = FACES.sexes.female.face.nose_greek;
  assert.ok(k < 0);
  assert.ok(Math.abs(faceSpec(3, { sex: 'female' }).values.nose_greek - (faceSpec(3).values.nose_greek || 0) - k) < 0.02, 'a seeded woman gets the shift');
  for (const id of ['f_long_28', 'f_wavy_38']) {
    const s = await look(id), flat = { ...s, values: { ...s.values, nose_greek: s.values.nose_greek - k } };
    const [d, d0] = [await depth(s), await depth(flat)];
    assert.ok(d0 < 2 && d > d0 + 1.5, `${id}: ${d0} -> ${d} mm`);
  }
});
