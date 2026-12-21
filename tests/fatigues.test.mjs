// Fatigues (kits/1924/uniforms.js cuts fatigues, prisoner): a t-shirt tucked into the privates' camo trousers, bloused
// into mid-calf boots; worn through fig.setOutfit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure, FIGURES } from '../src/figures.js';
import { tailoredOutfit, TAILORED } from '../src/tailored.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { uniforms } from '../kits/1924/uniforms.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const cut = (n) => uniforms.fatigues[n] || uniforms.cuts[n];
const wear = (n) => tailoredOutfit(cut(n), { colors: uniforms.palettes[cut(n).palette] });

test('fatigues and prisoner: camo trousers (the privates\' bloused leg), boots, the prisoner faded', () => {
  const f = wear('fatigues'), p = wear('prisoner'), S = TAILORED.slots;
  for (const o of [f, p]) {
    assert.equal(o.material.slots[S.trousers].pattern, 'camo');
    assert.ok(o.garments.some((g) => g.name === 'boots'));
    assert.ok(!o.garments.some((g) => g.name === 'boards'));
    assert.equal(o.cut.trousers, uniforms.cuts.field.trousers, 'the privates\' trousers');
  }
  assert.equal(f.material.slots[S.trousers].color2, uniforms.palettes.fatigues.accent);
  assert.notEqual(p.material.slots[S.tunic].color, f.material.slots[S.tunic].color, 'faded');
  assert.ok(TAILORED.boots.height > TAILORED.trousers.bloused.hemAboveAnkle, 'the hem tucks into the boot');
});

test('a figure swaps field uniform -> fatigues -> prisoner; the tee has short sleeves', async () => {
  const a = await assetsP, fig = makeFigure(a, { spec: bodySpec('base'), outfit: wear('field') });
  const gear = () => fig.meshes[`${FIGURES.levels.phone[0]}_gear`];
  const shirtTris = gear().geometry.index.count;
  for (const n of ['fatigues', 'prisoner']) {
    fig.setOutfit(wear(n)); assert.ok(gear()?.parent && gear().geometry.index.count > 0, n);
    assert.ok(gear().geometry.index.count < shirtTris, `${n}: less cloth than the long-sleeved field shirt`);
    assert.equal(fig.pieces[0].length, 0, 'no cap or boards');
  }
  fig.dispose();
});
