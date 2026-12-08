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
import { BEARD_STRANDS, buildBeardGroom, beardStyle, beardDensity, beardCurl, beardGrowth, beardEdge, edgeLength, beardClump, beardColor } from '../src/beard_strands.js';
import { FACE_RENDER } from '../src/face_config.js';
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

// ---- beards that read as hair: growth pattern, soft edges, coils, see-through short beards, the phone's budget ----
const meanBy = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

test('beard growth follows the face: down on the cheeks and chin, down and out on the moustache, back under the jaw', async () => {
  const A = FACE_RENDER.at, f = BEARDS[1], g = buildBeardGroom(await bodyOf(f), f), groups = { lip: [], chin: [], cheek: [], under: [] };
  for (const r of g.roots) {
    const [x, y, z] = r.q, d = beardGrowth(r.q, r.n);
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-6 && Math.abs(d[0] * r.n[0] + d[1] * r.n[1] + d[2] * r.n[2]) < 1e-6, 'a unit direction along the skin');
    if (r.n[1] < -0.6) groups.under.push(d);
    else if (z > 0.13 && r.n[2] > 0.3 && y > A.mouth[1] + 0.009 && y < A.noseBase[1] - 0.003 && Math.abs(x) > 0.008 && Math.abs(x) < 0.03) groups.lip.push([d[0] * Math.sign(x), d[1]]);
    else if (z > 0.12 && y < A.chin[1] + 0.02 && Math.abs(x) < 0.02 && r.n[1] > -0.3) groups.chin.push(d);
    else if (Math.abs(x) > 0.05 && y > 1.66 && Math.abs(r.n[1]) < 0.4) groups.cheek.push(d);
  }
  for (const [k, v] of Object.entries(groups)) assert.ok(v.length >= 3, `${k}: ${v.length} roots`);
  assert.ok(groups.lip.every(([out, dy]) => out > 0.2 && dy < -0.3), 'moustache: down and out from the philtrum');
  assert.ok(groups.chin.every((d) => d[1] < -0.35) && meanBy(groups.chin.map((d) => d[1])) < -0.8, 'chin: down (turning back toward the neck where it curves under)');
  assert.ok(groups.cheek.every((d) => d[1] < -0.3) && groups.cheek.filter((d) => d[1] < -0.6).length > groups.cheek.length * 0.95, 'cheeks and jaw: down (back toward the neck at the jaw angle)');
  assert.ok(meanBy(groups.under.map((d) => d[2])) < -0.6, 'under the jaw: back toward the neck');
});

test('the beard edge thins smoothly into stubble: density and hair length fall without a step, edge hairs shorter', async () => {
  const f = BEARDS[1], bd = beardStyle(f);
  // up the cheek across the cheek line, and down past the neckline: 0.25 mm steps
  for (const [x, z, y0, y1] of [[0.06, 0.1, 1.68, 1.74], [0.035, 0.12, 1.6, 1.7]]) {
    let prev = null, maxStep = 0, nonzero = 0;
    for (let y = y0; y <= y1; y += 0.00025) { const d = beardDensity(x, y, z, f); if (prev != null) maxStep = Math.max(maxStep, Math.abs(d - prev)); prev = d; nonzero += d > 0; }
    assert.ok(nonzero > 4 && maxStep < 0.08, `a density step of ${maxStep.toFixed(3)} at x ${x}`);
  }
  assert.ok(edgeLength(0) < 0.5 && edgeLength(1) === 1 && edgeLength(0.3) > edgeLength(0.1), 'edge hairs shorter');
  const g = buildBeardGroom(await bodyOf(f), f), edge = [], core = [];
  for (let i = 0; i < g.strands.count; i++) { const q = rootOf(g, i), e = beardEdge(q[0], q[1], q[2], bd); if (e < 0.3) edge.push(g.strands.aB[i * 4 + 3]); else if (e > 0.8) core.push(g.strands.aB[i * 4 + 3]); }
  assert.ok(edge.length > 50 && meanBy(edge) < meanBy(core) * 0.8, `edge length share ${meanBy(edge).toFixed(2)} vs core ${meanBy(core).toFixed(2)}`);
});

test('coily beards coil in wisps over open skin, not a matted block; a short beard shows the skin through it', async () => {
  const cover = (g) => { // the strands' summed drawn area (width × represent × length) over the beard's: the skin open between them is ~e^-cover
    const { aG, aB } = g.strands, W = g.P + 1; let s = 0;
    for (let i = 0; i < g.strands.count; i++) s += aB[i * 4 + 2] * aB[i * 4 + 3] * (aB[i * 4] * g.tex[aG[i * 3] * W * 4 + 3] + aB[i * 4 + 1] * g.tex[aG[i * 3 + 1] * W * 4 + 3] + (1 - aB[i * 4] - aB[i * 4 + 1]) * g.tex[aG[i * 3 + 2] * W * 4 + 3]);
    let area = 0; for (const [a, b, c] of g.tris) { const r = g.roots, e1 = r[b].p.map((x, k) => x - r[a].p[k]), e2 = r[c].p.map((x, k) => x - r[a].p[k]); area += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2; }
    return (s * g.look.width * g.represent) / area;
  };
  const coily = BEARDS[2], gc = buildBeardGroom(await bodyOf(coily), coily);
  assert.ok(gc.look.clump[3] < 1 && gc.look.clump[0] >= 0.4, 'coils turn together per wisp (ringlet < 1), gathered');
  assert.ok(gc.look.curl.radius > gc.look.curl.period / 4, 'a coil, not a wave');
  assert.ok(Math.exp(-cover(gc)) > 0.25, `coily goatee: ${(100 * Math.exp(-cover(gc))).toFixed(0)}% open`);
  const hm = hairMeshes(await bodyOf(coily), coily, { strands: 'desktop' }), shell = hm.find((m) => m.name === 'beard');
  assert.ok(shell.geometry.drawRange.count === 0 || !shell.visible, 'no shell sheet under the coils close up');
  const short = BEARDS[0], gs = buildBeardGroom(await bodyOf(short), short);
  assert.ok(Math.exp(-cover(gs)) > 0.3, `short beard: ${(100 * Math.exp(-cover(gs))).toFixed(0)}% skin open`);
  assert.deepEqual(beardClump(0, 0.005), BEARD_STRANDS.clump.straight); assert.ok(beardClump(0, 0.03)[0] >= BEARD_STRANDS.clump.long, 'long beards gather into wisps');
});

test('beard strands: count bounded by the device budget and scaled by the head on screen; phone strands never straw-wide', async () => {
  const f = BEARDS[1], gd = buildBeardGroom(await bodyOf(f), f, { device: 'desktop' }), gp = buildBeardGroom(await bodyOf(f), f, { device: 'phone' });
  assert.ok(gp.strands.count <= BEARD_STRANDS.budget.phone.strands[1] && gd.strands.count <= BEARD_STRANDS.budget.desktop.strands[1]);
  const counts = [100, 300, 500, 700, 1400].map((px) => strandLod(gp, px).count);
  assert.equal(counts[0], 0, 'a small head: the shell'); for (let i = 2; i < counts.length; i++) assert.ok(counts[i] >= counts[i - 1], `more strands as the head grows: ${counts}`);
  assert.ok(counts[1] < counts[4] && counts[4] === gp.strands.count);
  assert.ok(gp.represent > BEARD_STRANDS.maxRepresent, 'the phone draws fewer strands than hairs');
  assert.ok(gp.look.width * gp.represent <= BEARD_STRANDS.fibre.width * BEARD_STRANDS.maxRepresent * (1 + 1e-9), 'drawn no wider than maxRepresent hairs');
  if (gd.represent <= BEARD_STRANDS.maxRepresent) assert.equal(gd.look.width, BEARD_STRANDS.fibre.width, 'desktop: the true width × represent');
});

test('moustache hairs are grown (BEARD_STRANDS.styleMin), the beard tint is less on black hair, and the fibre light is the beard\'s', async () => {
  const mo = BEARDS[3], g = buildBeardGroom(await bodyOf(mo), mo);
  assert.ok(g.maxLen >= BEARD_STRANDS.styleMin.lip - 1e-9, `moustache ${g.maxLen}`);
  const tint = (hex) => { const c = beardColor({ colors: { hair_color: hex } }), h = c.clone().setStyle(hex); return Math.hypot(c.r - h.r, c.g - h.g, c.b - h.b); };
  assert.ok(tint('#141010') < tint('#a0703c') * 0.3, 'black hair grows a black beard');
  assert.equal(g.look.rough, 'beard'); assert.ok(g.look.hits > 0 && g.look.hits < 1);
});
