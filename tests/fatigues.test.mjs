// Fatigues (kits/1924/uniforms.js): the hero's and the prisoner's, worn through fig.setOutfit; camo on the trousers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure, FIGURES } from '../src/figures.js';
import { garmentMaterial } from '../src/gear.js';
import { tailoredOutfit } from '../src/tailored.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { uniforms } from '../kits/1924/uniforms.js';
import { fatiguesOutfit } from '../src/casual_outfit.js';
import { TAILORED } from '../src/tailored.js';
const FATIGUES = uniforms.fatigues;

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });

test('fatigues and prisoner: camo trousers, the prisoner worn', async () => {
  const f = fatiguesOutfit(FATIGUES.fatigues), p = fatiguesOutfit(FATIGUES.prisoner);
  const camo = (o) => o.material.slots.find((s) => s?.pattern === 'camo');
  assert.ok(camo(f) && camo(p));
  assert.equal(camo(f).color2, FATIGUES.fatigues.camo);
  assert.notEqual(p.material.slots[0].color, f.material.slots[0].color, 'the prisoner\'s shirt is faded');
  assert.notEqual(p.key, f.key);
  assert.equal(garmentMaterial(f.material).userData.garmentUniforms?.gPat?.value?.[1]?.x ?? 3, 3);
  assert.deepEqual(TAILORED.trousers.bloused, (await import('../src/casual_outfit.js')).FATIGUE_LEGS, 'the privates\' exact trouser leg');
});

test('a figure swaps uniform -> fatigues -> prisoner', async () => {
  const a = await assetsP, fig = makeFigure(a, { spec: bodySpec('base'), outfit: tailoredOutfit(uniforms.cuts.field) });
  for (const n of ['fatigues', 'prisoner']) {
    fig.setOutfit(fatiguesOutfit(FATIGUES[n]));
    const g = fig.meshes[`${FIGURES.levels.phone[0]}_gear`]; assert.ok(g?.parent && g.geometry.index.count > 0, n);
    assert.equal(fig.pieces[0].length, 0);
  }
  fig.dispose();
});
