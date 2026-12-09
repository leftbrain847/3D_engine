// Women: a female figure builds with female proportions, the macros' hands stay whole, the face's rest-space placements
// (sag, lip seal, eye sockets, the finer face) land on a female head as on a male one, and the female designs load.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { faceSpec, FACES } from '../src/faces.js';
import { femininity, FACE_RENDER } from '../src/face_render.js';
import { sealLips, EXPRESSIONS } from '../src/expressions.js';
import { eyeFits } from '../src/eye_socket.js';
import { FACE_SUBDIV } from '../src/face_subdiv.js';
import { denoiseTarget, weldedAdjacency } from '../src/morph_denoise.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { measureHead, posedPositions, HEAD_NORMS, normScore } from '../tools/head_measure.js';
import { LAB } from '../tools/lab_state.js';
import * as THREE from 'three';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let assetsP = null;
const assets = () => (assetsP ||= loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } }));
const spec = (seed, sex, age) => { const f = faceSpec(seed, { sex, age, build: 'skill' }), b = bodySpec('skill'); return { ...f, values: { ...b.values, ...f.values } }; };

/** Height, shoulder and hip widths (m) of a built figure at rest. */
function body(F) {
  F.root.updateMatrixWorld(true);
  const P = posedPositions(F.meshes.body, F.root), n = P.length / 3; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { lo = Math.min(lo, P[3 * i + 1]); hi = Math.max(hi, P[3 * i + 1]); }
  const H = hi - lo, width = (a, b) => { let w = 0; for (let i = 0; i < n; i++) { const y = (P[3 * i + 1] - lo) / H; if (y > a && y < b && Math.abs(P[3 * i]) < 0.25) w = Math.max(w, Math.abs(P[3 * i])); } return 2 * w; };
  return { H, shoulders: width(0.8, 0.82), hips: width(0.5, 0.53), P };
}

test('faceSpec as a woman: the same seed\'s face moved by FACES.sexes.female; male faces unchanged', () => {
  const m = faceSpec(7), m2 = faceSpec(7, { sex: 'male' }), f = faceSpec(7, { sex: 'female' }), X = FACES.sexes.female;
  assert.deepEqual(m2, m, 'sex male is the default face');
  assert.equal(f.sex, 'female'); assert.notEqual(f.id, m.id);
  assert.equal(f.values.gender, 1); assert.equal(f.choices.beard, 'clean'); assert.equal(f.values.stubble, 0); assert.equal(f.choices.brows, 'groomed');
  assert.ok(f.values.hairline < 0, 'a fuller, rounder hairline');
  assert.ok(f.values.brow_ridge < (m.values.brow_ridge || 0) && f.values.jaw_width < (m.values.jaw_width || 0) && f.values.upper_lip > (m.values.upper_lip || 0), 'softer brow, smaller jaw, fuller lips');
  assert.ok(!f.values.makeup_eyes && !f.values.blush, 'make-up off by default');
  for (let s = 0; s < 40; s++) { const g = faceSpec(s, { sex: 'female' }); assert.ok(g.choices.hair in X.hairOdds.straight || g.choices.hair in X.hairOdds.coily || g.choices.hair in X.hairOdds.curly, `seed ${s}: ${g.choices.hair}`); }
  // after menopause the fat moves to the waist
  assert.ok(faceSpec(7, { sex: 'female', age: 65 }).values.waist > faceSpec(7, { sex: 'female', age: 30 }).values.waist);
});

test('a female figure builds: shorter, narrower shoulders over the hips, a female head', async () => {
  const A = await assets();
  const Fm = makeFigure(A, { spec: spec(7, 'male', 30), face: spec(7, 'male', 30) }), m = body(Fm);
  const Ff = makeFigure(A, { spec: spec(7, 'female', 30), face: spec(7, 'female', 30) }), f = body(Ff);
  assert.ok(m.H - f.H > 0.08, `height ${m.H.toFixed(3)} -> ${f.H.toFixed(3)}`);
  assert.ok(f.shoulders / f.hips < 1.05 && m.shoulders / m.hips > 1.15, `shoulders/hips ${(m.shoulders / m.hips).toFixed(2)} -> ${(f.shoulders / f.hips).toFixed(2)}`);
  const hm = measureHead(m.P, A.morphs), hf = measureHead(f.P, A.morphs);
  for (const k of ['exex', 'zyzy', 'gogo', 'sme', 'ns']) assert.ok(hf[k] < hm[k], `${k} smaller on her: ${hm[k]} -> ${hf[k]}`);
  // the skeleton follows: the hips' and shoulders' joints moved with the body
  const j = (F, n) => F.root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  assert.ok(j(Ff, 'Head').y < j(Fm, 'Head').y - 0.08 && Math.abs(j(Ff, 'LeftArm').x) < Math.abs(j(Fm, 'LeftArm').x) - 0.03);
  assert.equal(femininity(spec(7, 'female')), 1); assert.equal(femininity(spec(7, 'male')), 0);
  Fm.dispose(); Ff.dispose(); A.cache.clear();
});

test('the whole-body macros leave the fingers whole (morph_denoise.js): no finger edge stretched past 1.6x at the 99th percentile', async () => {
  const A = await assets(), base = A.meshes.body.geometry.attributes.position;
  for (const values of [{ gender: 1 }, { age: 1 }]) {
    const F = makeFigure(A, { spec: { values } }), g = F.meshes.body.geometry, G = g.attributes.position, I = g.index.array, si = g.attributes.skinIndex;
    const fingers = new Set(F.skeleton.bones.map((b, i) => [b.name, i]).filter(([n]) => /Finger|Thumb/.test(n)).map(([, i]) => i)), r = [];
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = I[t + e], b = I[t + (e + 1) % 3]; if (!fingers.has(si.getX(a))) continue;
      const l0 = Math.hypot(base.getX(a) - base.getX(b), base.getY(a) - base.getY(b), base.getZ(a) - base.getZ(b)); if (l0 < 1e-5) continue;
      r.push(Math.hypot(G.getX(a) - G.getX(b), G.getY(a) - G.getY(b), G.getZ(a) - G.getZ(b)) / l0);
    }
    r.sort((x, y) => x - y); const p99 = r[Math.floor(0.99 * (r.length - 1))];
    assert.ok(p99 < 1.6, `${JSON.stringify(values)}: finger edges p99 ${p99.toFixed(2)}x`);
    F.dispose(); A.cache.clear();
  }
});

test('a woman\'s hand is smaller and whole (morph_denoise.js rideBones): no knuckle skin bunched, its edges scaled evenly', async () => {
  // the bug this guards: finger skin moved by its bones' joint moves alone put the whole hand's shortening into the band
  // where the finger base hands over to the fingers, edges there at 0.15x: a jagged ridge across every woman's knuckles
  const A = await assets(), base = A.meshes.body.geometry.attributes.position;
  const F = makeFigure(A, { spec: { values: { gender: 1 } } }), g = F.meshes.body.geometry, G = g.attributes.position, I = g.index.array, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const hand = new Set(F.skeleton.bones.map((b, i) => [b.name, i]).filter(([n]) => /^(Left|Right)(FingerBase|HandFinger1)$|^[LR]Thumb$/.test(n)).map(([, i]) => i)), r = [];
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = I[t + e], b = I[t + (e + 1) % 3]; if (!hand.has(si.getX(a)) || sw.getX(a) < 0.5 || !hand.has(si.getX(b))) continue;
    const l0 = Math.hypot(base.getX(a) - base.getX(b), base.getY(a) - base.getY(b), base.getZ(a) - base.getZ(b)); if (l0 < 1e-5) continue;
    r.push(Math.hypot(G.getX(a) - G.getX(b), G.getY(a) - G.getY(b), G.getZ(a) - G.getZ(b)) / l0);
  }
  r.sort((x, y) => x - y); const q = (p) => r[Math.floor(p * (r.length - 1))];
  assert.ok(r.length > 2000, `${r.length} hand edges`);
  assert.ok(q(0.5) < 0.95 && q(0.5) > 0.6, `the hand is smaller: median edge ${q(0.5).toFixed(2)}x`);
  assert.ok(q(0.005) > 0.45, `no knuckle skin bunched: 0.5th percentile ${q(0.005).toFixed(2)}x`);
  assert.ok(q(0.995) / q(0.5) < 1.8, `none stretched: 99.5th percentile ${(q(0.995) / q(0.5)).toFixed(2)}x the median`);
  F.dispose(); A.cache.clear();
});

test('rideBones fits each finger bone\'s skin one affine map: an evenly scaled target comes back exact', async () => {
  const { fitBoneMaps } = await import('../src/morph_denoise.js');
  const P = new THREE.BufferAttribute(new Float32Array(Array.from({ length: 60 }, (_, i) => [Math.sin(i), Math.cos(i * 1.3), i * 0.01]).flat()), 3);
  const moves = new Map(); for (let i = 0; i < 20; i++) moves.set(i, [P.getX(i) * -0.2 + 0.01, P.getY(i) * -0.2, P.getZ(i) * -0.2 + 0.003 * ((i % 2) - 0.5)]); // 0.8x, a shift, ±1.5 mm of noise
  const M = fitBoneMaps(P, moves, new Map([[0, Array.from({ length: 20 }, (_, i) => i)]])).get(0);
  assert.ok(Math.abs(M[0] - 0.8) < 0.01 && Math.abs(M[4] - 0.8) < 0.01 && Math.abs(M[9] - 0.01) < 0.002, 'scale and shift recovered');
  assert.ok(M.rms < 0.002, `the noise is left out: rms ${M.rms}`);
});

test('readMorphSet keeps each target\'s int8 step and the set\'s min_delta (morph_denoise.js reads them); merging keeps the larger cut', async () => {
  const { readMorphSet, mergeMorphSets } = await import('../src/gear.js');
  const json = (min) => ({ targets: ['a'], min_delta: min, joints: {}, meshes: { body: { count: 2, unit: [1, 1, 1], offset: [0, 0, 0], targets: [{ n: 1, idx: 0, d: 4, scale: 0.127 }] } } });
  const bin = new ArrayBuffer(8); new Uint16Array(bin, 0, 1)[0] = 1; new Int8Array(bin, 4, 3).set([127, -127, 0]);
  const s = readMorphSet(json(0.0015), bin), t = s.meshes.body.targets.get('a');
  assert.equal(s.minDelta, 0.0015); assert.ok(Math.abs(t.step - 0.001) < 1e-12); assert.ok(Math.abs(t.d[0] - 0.127) < 1e-7 && t.idx[0] === 1);
  assert.equal(mergeMorphSets(s, readMorphSet(json(0.002), bin)).minDelta, 0.002);
});

test('denoising a coarse target keeps every move within half a step of the stored one and smooths the noise', () => {
  const g = new THREE.PlaneGeometry(1, 1, 30, 30), n = g.attributes.position.count, step = 0.004, idx = [], d = [];
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i), q = Math.round((0.05 * x + (rnd() - 0.5) * step) / step) * step; idx.push(i); d.push(q, 0, 0); }
  const t = denoiseTarget({ idx: Uint16Array.from(idx), d: Float32Array.from(d), step }, weldedAdjacency(g), n, 0);
  let err0 = 0, err1 = 0;
  for (let k = 0; k < t.idx.length; k++) { const i = t.idx[k], x = g.attributes.position.getX(i); assert.ok(Math.abs(t.d[3 * k] - d[3 * i]) <= step / 2 + 1e-6); err0 += (d[3 * i] - 0.05 * x) ** 2; err1 += (t.d[3 * k] - 0.05 * x) ** 2; }
  assert.ok(err1 < err0 * 0.5, `noise ${Math.sqrt(err0 / n).toExponential(2)} -> ${Math.sqrt(err1 / n).toExponential(2)}`);
});

test('rest-space placements land on a female head: landmarks within 3 mm of the male head\'s, lips sealed, eyes in their lids, the face split finer there', async () => {
  const A = await assets(), at = {};
  for (const sex of ['male', 'female']) {
    const f = spec(7, sex, 70), F = makeFigure(A, { spec: f, face: f, faceDetail: true }); F.root.updateMatrixWorld(true);
    const g = F.meshes.body.geometry, P = posedPositions(F.meshes.body, F.root), R = g.attributes.frest, m = measureHead(P, A.morphs), n = P.length / 3;
    const restOf = (p) => { let b = -1, bd = Infinity; for (let i = 0; i < n; i++) { const d = (P[3 * i] - p[0]) ** 2 + (P[3 * i + 1] - p[1]) ** 2 + (P[3 * i + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    at[sex] = {};
    for (const k of ['chL', 'exL', 'enL', 'sto', 'alL', 'me']) { const i = restOf(m.at[k]); at[sex][k] = [R.getX(i), R.getY(i), R.getZ(i)];
      const [[x0, x1], [y0, y1], [z0]] = FACE_SUBDIV.passes[0].box, r = at[sex][k]; assert.ok(Math.abs(r[0]) >= x0 && Math.abs(r[0]) <= x1 && r[1] >= y0 && r[1] <= y1 && r[2] >= z0, `${k} in the finer face's region`); }
    if (sex === 'female') {
      // heights only: at 70 tuckLips (face_lips.js) sets the upper lip's edge back behind the lower's front on purpose,
      // which a second seal's front term would undo
      assert.ok(sealLips(g, undefined, { ...EXPRESSIONS.seal, front: null }) < 0.0003, 'the lips already meet: a second seal moves them under 0.3 mm');
      const fits = eyeFits(g, F.meshes.eyes.geometry);
      for (const e of fits) {
        assert.ok(e.up && e.lo, 'each eye has both lids');
        const open = e.up[0] - e.lo[0]; assert.ok(open > 0.006 && open < 0.016, `opening ${(open * 1000).toFixed(1)} mm`);
        const ex = e.side > 0 ? m.at.exL : m.at.exR, en = e.side > 0 ? m.at.enL : m.at.enR;
        assert.ok(Math.abs(e.c[0] - (ex[0] + en[0]) / 2) < 0.004 && Math.abs(e.c[1] - (ex[1] + en[1]) / 2) < 0.005, 'the eyeball between its corners');
      }
    }
    F.dispose(); A.cache.clear();
  }
  for (const k of Object.keys(at.male)) {
    // the menton is the chin's lowest point: with an aged submental sag (skin_age.js) it can slide back along the chin's
    // underside, so only its height is compared
    const d = k === 'me' ? Math.abs(at.male[k][1] - at.female[k][1]) : Math.hypot(...at.male[k].map((x, i) => x - at.female[k][i]));
    // corners are single vertices (tight); the stomion lands on either lip's rim (sealed lips: ~5.6 mm apart at rest), the menton moves with the chin's shape
    assert.ok(d < (k === 'me' ? 0.006 : k === 'sto' ? 0.007 : 0.003), `${k}: rest ${(d * 1000).toFixed(1)} mm from the male head's`);
  }
  // the shared anchors (FACE_RENDER.at) sit on the measured landmarks
  assert.ok(Math.abs(at.female.sto[1] - FACE_RENDER.at.mouth[1]) < 0.012 && Math.abs(at.female.exL[1] - FACE_RENDER.at.eye[1]) < 0.006);
});

test('the lab dresses a woman: choosing her swaps no outfit, the jersey or pads for everyday clothes; female heads load dressed', () => {
  for (const o of ['none', 'jersey', 'helmet']) assert.equal(LAB.dressed[o], 'casual');
  assert.notEqual(LAB.outfits.indexOf('casual'), -1);
  for (const h of LAB.heads.list.filter((x) => /_f_/.test(x.id))) assert.equal(h.outfit, 'casual', h.id);
});

const femaleHeads = LAB.heads.list.filter((h) => /_f_/.test(h.id));
test('the female designs load, stay near their norms and the lab offers them', { skip: femaleHeads.length ? false : 'no female designs yet' }, async () => {
  const A = await assets(), heads = femaleHeads;
  assert.ok(heads.length >= 3, 'three female heads in the lab');
  const ages = new Set(), profiles = new Set();
  for (const h of heads) {
    const d = JSON.parse(await readFile(new URL(`../designs/heads/${h.id}.json`, import.meta.url), 'utf8'));
    assert.equal(d.spec.sex, 'female'); assert.equal(d.spec.values.gender, 1); assert.equal(d.spec.choices.beard, 'clean');
    ages.add(Math.round(d.spec.age / 15)); profiles.add(Object.keys(d.spec.ancestry)[0]);
    const F = makeFigure(A, { spec: d.spec, face: d.spec }); F.root.updateMatrixWorld(true);
    const sc = normScore(measureHead(posedPositions(F.meshes.body, F.root), A.morphs), HEAD_NORMS[d.normId]); F.dispose(); A.cache.clear();
    assert.ok(sc.rms < 0.7, `${h.id} rms ${sc.rms}`);
    const { FIT } = await import('../tools/head_fit.mjs');
    for (const k of FIT.controls) assert.ok(Math.abs(d.spec.values[k] || 0) <= (FIT.limits[k] ?? FIT.limit) + 1e-9, `${h.id} ${k} within its limit`);
  }
  assert.ok(ages.size >= 3 && profiles.size >= 3, 'different ages and backgrounds');
});
