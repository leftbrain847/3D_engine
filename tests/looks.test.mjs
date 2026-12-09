// The ten stock looks (src/looks.js): five men and five women, all different (faceDistance over 2 for every pair;
// two seeds of one look are about 2.9 apart), on lab bodies, with their pinned choices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, lookSpec } from '../src/looks.js';
import { faceDistance } from '../src/faces.js';
import { LAB } from '../tools/lab_state.js';

test('ten looks: five men, five women, distinct faces, pinned hair and beard, on lab bodies', () => {
  assert.equal(LOOKS.length, 10);
  assert.equal(LOOKS.filter((l) => l.sex === 'female').length, 5);
  assert.equal(new Set(LOOKS.map((l) => l.id)).size, 10);
  const specs = LOOKS.map((l) => lookSpec(l));
  specs.forEach((s, i) => {
    const L = LOOKS[i];
    assert.ok(LAB.bodies.includes(L.body), `${L.id} body`);
    assert.equal(s.age, L.age); assert.equal(s.choices.hair, L.choices.hair);
    if (L.sex === 'female') assert.equal(s.choices.beard, 'clean', `${L.id} no beard`);
    else assert.equal(s.choices.beard, L.choices.beard);
  });
  for (let i = 0; i < specs.length; i++) for (let j = i + 1; j < specs.length; j++) assert.ok(faceDistance(specs[i], specs[j]) > 2, `${LOOKS[i].id} vs ${LOOKS[j].id}`);
  assert.deepEqual(lookSpec('f_afro_24'), lookSpec('f_afro_24'), 'stable');
  assert.throws(() => lookSpec('nobody'));
});

test('each look is fitted to a published norm: designs/looks/<id>.json near it, with the look\'s pins kept', async () => {
  const { HEAD_NORMS } = await import('../tools/head_measure.js');
  const { readFile } = await import('node:fs/promises');
  for (const L of LOOKS) {
    assert.ok(HEAD_NORMS[L.norm], `${L.id} norm ${L.norm}`);
    const d = JSON.parse(await readFile(new URL(`../designs/looks/${L.id}.json`, import.meta.url), 'utf8'));
    assert.equal(d.spec.id, `look-${L.id}`); assert.equal(d.normId, L.norm);
    assert.ok(d.score.rms < 0.7, `${L.id} rms ${d.score.rms}`);
    assert.equal(d.spec.age, L.age); assert.equal(d.spec.choices.hair, L.choices.hair);
    for (const [k, v] of Object.entries(L.colors || {})) assert.equal(d.spec.colors[k], v);
  }
});

test('the lab offers only the ten looks, not the early measured heads (kept as test fixtures)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../tools/closeup_lab.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('LAB.heads.list') && !src.includes('Measured heads'), 'no measured-heads cards');
  assert.ok(src.includes('Ten looks') && src.includes('loadLook'));
});

test('each look\'s nose stands out from the face as far as its norm says: tip protrusion (sn-prn) within ±2 SD', async () => {
  const { readFile } = await import('node:fs/promises');
  const { loadFigureAssets, makeFigure } = await import('../src/figures.js');
  const { footballKit } = await import('../kits/football/index.js');
  const { measureHead, posedPositions, HEAD_NORMS } = await import('../tools/head_measure.js');
  const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
  for (const L of LOOKS) {
    const [mean, sd] = HEAD_NORMS[L.norm].snprn; // every look's norm has one (tools/head_measure.js cites each)
    const d = JSON.parse(await readFile(new URL(`../designs/looks/${L.id}.json`, import.meta.url), 'utf8'));
    const F = makeFigure(assets, { spec: d.spec, face: d.spec }); F.root.updateMatrixWorld(true);
    const m = measureHead(posedPositions(F.meshes.body, F.root), assets.morphs); F.dispose(); assets.cache.clear();
    assert.ok(Math.abs(m.snprn - mean) <= 2 * sd, `${L.id} sn-prn ${m.snprn} mm vs ${mean} ± ${sd}`);
  }
});
