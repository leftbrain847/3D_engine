// Beard strands (src/beard_strands.js) and the scalp's baby hairs (src/hair_strands.js babyDensity): beards grow
// strands on the scalp's GPU path with a real hair count, thinning at the edge, coiled on coily hair, within the
// device budget, close up only; the hairline thins through sparse, short, fine baby hairs in front of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { bakeFace, hairMeshes } from '../src/face_render.js';
import { HAIR_STRANDS, buildGroom, strandLod, prefixCoverage, strandVertices, strandEdgeY, scalpDensity, babyDensity } from '../src/hair_strands.js';
import { BEARD_STRANDS, buildBeardGroom, beardStyle, beardDensity, beardCurl } from '../src/beard_strands.js';
import { footballKit, bodySpec } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const bearded = (seed, beard, values = {}, hair = 'crew') => { const f = faceSpec(seed); return { ...f, age: 35, choices: { ...f.choices, hair, beard }, values: { ...f.values, beard_length: 0.4, beard_density: 0.8, hair_grey: 0, ...values } }; };
const BEARDS = [bearded(31, 'short', { hair_curl: 0.35, hair_wave: 0.5 }), bearded(32, 'full', { hair_curl: 0 }), bearded(33, 'goatee', { hair_curl: 1, beard_density: 0.5 }), bearded(34, 'mustache', { hair_curl: 0.2 })];

let assets = null; const bodies = new Map();
const bodyOf = async (face) => {
  assets ||= await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  if (!bodies.has(face)) bodies.set(face, bakeFace(assets, bodySpec('skill'), face, { detail: false }).body);
  return bodies.get(face);
};
const rootOf = (g, i) => { const { aG, aB } = g.strands, w = [aB[i * 4], aB[i * 4 + 1], 1 - aB[i * 4] - aB[i * 4 + 1]]; return [0, 1, 2].map((c) => w.reduce((s, wk, k) => s + wk * g.roots[aG[i * 3 + k]].q[c], 0)); };

test('beard styles: short, full, goatee and moustache grow strands; clean and stubble none (the skin paints them)', async () => {
  for (const f of BEARDS) { assert.ok(beardStyle(f), f.choices.beard); const g = buildBeardGroom(await bodyOf(f), f); assert.ok(g && g.strands.count > 500, `${f.choices.beard}: ${g?.strands.count}`); }
  assert.equal(beardStyle(bearded(1, 'clean')), null); assert.equal(beardStyle(bearded(1, 'stubble')), null);
});

test('beard hair count is the real density (hairs/m²) over the beard, deterministic, and the moustache far fewer than a full beard', async () => {
  const [short, full, , mo] = await Promise.all(BEARDS.map(async (f) => buildBeardGroom(await bodyOf(f), f, { device: 'desktop' })));
  for (const g of [short, full, mo]) assert.ok(g.natural > 0 && Math.abs(g.represent * g.strands.count - g.natural) < 1e-6 * g.natural + 1);
  // a full beard covers ~1-5 dm² of face and neck at ~66/cm²: thousands to ~20 thousand hairs (Kumar et al.; the area a guess)
  assert.ok(full.natural > 4000 && full.natural < 45000, `full beard: ${full.natural} hairs`);
  assert.ok(mo.natural < full.natural / 4, `moustache ${mo.natural} vs full ${full.natural}`);
  const again = buildBeardGroom(await bodyOf(BEARDS[0]), BEARDS[0]); assert.deepEqual(again.strands.aB, short.strands.aB);
});

test('beard density thins toward the edge: roots in the outer band are sparser than inside', async () => {
  const f = BEARDS[1], g = buildBeardGroom(await bodyOf(f), f); let edge = 0, core = 0;
  for (let i = 0; i < g.strands.count; i++) { const q = rootOf(g, i), d = beardDensity(q[0], q[1], q[2], f); assert.ok(d > 0, 'a beard hair where the density is 0'); if (d < 0.35) edge++; else core++; }
  assert.ok(edge > 0 && edge < core * 0.5, `edge ${edge} vs core ${core}`);
  assert.ok(beardDensity(0, 1.9, 0.1, f) === 0, 'none on the forehead');
});

test('beard curl: coily hair (hair_curl 1) coils tighter than wavy, wavy than straight', () => {
  const c = (k) => beardCurl({ values: { hair_curl: k } });
  assert.ok(c(1).period < c(0.35).period && c(0.35).period < c(0).period);
  assert.ok(c(1).radius > c(0.35).radius && c(0.35).radius > c(0).radius);
  assert.ok(c(1).period < 0.004, 'a coil turns within a short beard hair');
});

test('beard strands stay within their device budgets, and an LOD prefix keeps coverage', async () => {
  for (const f of BEARDS) for (const device of ['desktop', 'phone']) {
    const g = buildBeardGroom(await bodyOf(f), f, { device }), B = BEARD_STRANDS.budget[device];
    assert.ok(g.strands.count <= B.strands[1] && strandVertices(g) <= B.vertices, `${f.choices.beard} ${device}: ${g.strands.count} strands, ${strandVertices(g)} vertices`);
    const all = prefixCoverage(g, g.strands.count);
    for (const px of [HAIR_STRANDS.lod.farPx + 1, 400, 2000]) { const l = strandLod(g, px); assert.ok(Math.abs(prefixCoverage(g, l.count, l.widen) / all - 1) <= 0.01); }
  }
});

test('hairMeshes: a beard strand draw only close up (o.strands), the shell cut to its undercoat; game figures none', async () => {
  const f = BEARDS[0], body = await bodyOf(f);
  assert.ok(!hairMeshes(body, f).some((m) => m.name === 'beard_strands'));
  const hm = hairMeshes(body, f, { strands: 'phone' }), s = hm.find((m) => m.name === 'beard_strands'), shell = hm.find((m) => m.name === 'beard');
  assert.ok(s && s.geometry.isInstancedBufferGeometry && s.geometry.instanceCount > 0 && s.customDepthMaterial);
  assert.ok(shell.geometry.drawRange.count < shell.geometry.index.count, 'the beard shell gives way to the strands');
  const F = makeFigure(assets, { spec: bodySpec('skill'), face: f, device: 'phone', level: 0, faceDetail: false });
  assert.ok(!F.hair.some((m) => m.name === 'beard_strands'), 'game figures pay nothing'); F.dispose();
});

test('baby hairs: the hairline thins over a few mm with sparse, short, fine strands in front of it', async () => {
  const f = (() => { const s = faceSpec(41); return { ...s, age: 28, choices: { ...s.choices, hair: 'textured' }, values: { ...s.values, hairline: 0, hair_thin: 0, hair_grey: 0 } }; })();
  const B = HAIR_STRANDS.baby, x = 0, z = 0.1, e = strandEdgeY(x, z, 0);
  assert.equal(babyDensity(x, e + 0.001, z, f), 0, 'none on the hair'); assert.equal(babyDensity(x, e - B.reach - 0.0005, z, f), 0, 'none past the reach');
  assert.ok(babyDensity(x, e - 0.0005, z, f) > babyDensity(x, e - B.reach * 0.8, z, f), 'denser toward the edge');
  assert.ok(babyDensity(x, e - 0.0005, z, f) < scalpDensity(x, e + 0.02, z, f) * 0.6, 'sparser than the hair');
  const g = buildGroom(await bodyOf(f), f), { aB } = g.strands; let baby = 0, main = 0, babyLen = 0, babyW = 0;
  for (let i = 0; i < g.strands.count; i++) {
    const q = rootOf(g, i), ed = strandEdgeY(q[0], q[2], 0);
    if (q[1] <= ed) { baby++; babyW += aB[i * 4 + 2]; babyLen = Math.max(babyLen, aB[i * 4 + 3]); assert.ok(babyDensity(q[0], q[1], q[2], f) > 0); } else main++;
  }
  assert.ok(baby > 50 && baby < main * 0.05, `${baby} baby hairs of ${main}`);
  assert.ok(babyW / baby < 0.7, 'baby hairs are finer');
});
