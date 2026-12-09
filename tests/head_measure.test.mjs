// Head measurements: landmarks found from the morph set land in human ranges, and each proportion slider moves its
// own measurement the right way (so tools/head_fit.mjs can fit a face to a published norm).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { faceSpec } from '../src/faces.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { measureHead, posedPositions, HEAD_NORMS, MEASURES, normScore } from '../tools/head_measure.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const measure = async (values = {}) => {
  const assets = await assetsP, f = faceSpec(7), s = { ...f, values: { ...bodySpec('skill').values, ...f.values, ...values } };
  const F = makeFigure(assets, { spec: s, face: s }); F.root.updateMatrixWorld(true);
  const m = measureHead(posedPositions(F.meshes.body, F.root), assets.morphs); F.dispose(); assets.cache.clear(); return m;
};

test('a seeded face measures in human ranges (mm)', async () => {
  const m = await measure();
  const range = { ns: [40, 70], sme: [40, 95], ssto: [10, 35], enen: [25, 45], exen: [24, 40], exex: [80, 110], alal: [28, 60], chch: [40, 70], zyzy: [110, 170], gogo: [85, 150], stosl: [10, 35], nla: [50, 140], lma: [80, 180], ulp: [-5, 20], llp: [-10, 20], ear: [45, 80], earW: [22, 45], snprn: [10, 30] };
  for (const [k, [lo, hi]] of Object.entries(range)) assert.ok(m[k] >= lo && m[k] <= hi, `${k} ${m[k]} in [${lo}, ${hi}]`);
  assert.ok(m.at.me[1] < m.at.pog[1] + 0.001 && m.at.pog[2] > m.at.sm[2] - 1e-6 && m.at.me[1] < m.at.sto[1] - 0.04, 'menton under the chin, below the fold');
  assert.ok(m.at.zyL[2] > m.at.earFront[2] && m.at.sto[1] < m.at.ls[1] && m.at.sto[1] > m.at.li[1], 'zygion in front of the ear; stomion between the lips');
  assert.ok(m.at.chL[0] > 0 && m.at.chR[0] < 0 && m.at.exL[0] > m.at.enL[0], 'left is +x; outer corners outside the inner');
  assert.deepEqual(Object.keys(MEASURES).sort(), Object.keys(HEAD_NORMS.naw_m).filter((k) => k !== 'label').sort());
});

test('each proportion slider moves its own measurement', async () => {
  const base = await measure();
  for (const [id, key] of [['ear_size', 'ear'], ['nose_width', 'alal'], ['mouth_width', 'chch'], ['eye_spacing', 'enen'], ['nose_length', 'ns'], ['chin_length', 'sme'], ['head_width', 'zyzy'], ['jaw_width', 'gogo'], ['nose_depth', 'snprn']]) {
    const up = await measure({ [id]: (faceSpec(7).values[id] || 0) + 1 });
    assert.ok(up[key] > base[key] + 0.5, `${id} +1 grows ${key}: ${base[key]} -> ${up[key]}`);
  }
  assert.equal(normScore({ ns: HEAD_NORMS.naw_m.ns[0] + HEAD_NORMS.naw_m.ns[1] }, HEAD_NORMS.naw_m).z.ns, 1);
});

test('the fitted heads in designs/heads stay near their norms, and the lab offers each', async () => {
  const { LAB } = await import('../tools/lab_state.js');
  const assets = await assetsP;
  for (const h of LAB.heads.list.filter((x) => !/_f_/.test(x.id))) { // the women need the full morph set (tests/female.test.mjs)
    const d = JSON.parse(await readFile(new URL(`../designs/heads/${h.id}.json`, import.meta.url), 'utf8'));
    const F = makeFigure(assets, { spec: d.spec, face: d.spec }); F.root.updateMatrixWorld(true);
    const sc = normScore(measureHead(posedPositions(F.meshes.body, F.root), assets.morphs), HEAD_NORMS[d.normId]); F.dispose(); assets.cache.clear();
    assert.ok(sc.rms < 0.5, `${h.id} rms ${sc.rms}`);
    for (const [k, z] of Object.entries(sc.z)) assert.ok(Math.abs(z) < 1.5, `${h.id} ${k} ${z} SD`);
    const { FIT } = await import('../tools/head_fit.mjs');
    for (const k of FIT.controls) assert.ok(Math.abs(d.spec.values[k] || 0) <= (FIT.limits[k] ?? FIT.limit) + 1e-9, `${h.id} ${k} within its limit`);
  }
});

test('the ethnic face blends reshape the face without lifting or dropping the head', async () => {
  const base = await measure({ face_african: 0, face_european: 0, face_asian: 0 });
  for (const id of ['face_african', 'face_asian', 'face_european']) {
    const m = await measure({ face_african: 0, face_european: 0, face_asian: 0, [id]: 1.5 });
    for (const k of ['nasion', 'me', 'earTop']) assert.ok(Math.abs(m.at[k][1] - base.at[k][1]) < 0.02, `${id} 1.5 moves ${k} ${((m.at[k][1] - base.at[k][1]) * 1000).toFixed(1)} mm`);
  }
});
