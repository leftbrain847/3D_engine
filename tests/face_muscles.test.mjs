// Expressions from the facial muscles (src/face_muscles.js): named looks as AU mixes, talking over time, and on a real
// face each AU moving the skin the way its muscles pull it, held by the ligaments, with the folds the pulls make.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FACE_MUSCLES, auWeights, talkWeights, anchorKeep, muscleFrame, auDisplacement } from '../src/face_muscles.js';
import { expressionMorphs, EXPRESSIONS } from '../src/expressions.js';
import { lipBorder } from '../src/face_lips.js';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit, bodySpec } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
// one near-level face (the close-up bake) shared by the tests below, without its own morphs (they're baked here)
const faced = (async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const fig = makeFigure(assets, { spec: bodySpec('skill'), face: faceSpec(7), faceDetail: true, team: teamCache(), expressions: false });
  const g = fig.meshes.body.geometry; return { fig, g, F: muscleFrame(g) };
})();

/** The front-most vertex near rest (X, y) on the figure's left (+x): its index. */
function at(g, X, y, tol = 0.0012) {
  const R = g.attributes.frest; let best = -1, bz = -Infinity;
  for (let i = 0; i < R.count; i++) if (R.getX(i) >= 0 && Math.abs(R.getX(i) - X) < tol && Math.abs(R.getY(i) - y) < tol && R.getZ(i) > bz) { bz = R.getZ(i); best = i; }
  assert.ok(best >= 0, `a vertex near (${X}, ${y})`); return best;
}
const move = (d, i) => [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]];
const along = (d, g, i) => { const N = g.attributes.normal; return d[i * 3] * N.getX(i) + d[i * 3 + 1] * N.getY(i) + d[i * 3 + 2] * N.getZ(i); };

test('named looks are FACS mixes; AUs pass through by name; weights stay in 0..1', () => {
  const s = auWeights({ smile: 1 }); assert.ok(s.AU12 === 1 && s.AU6 > 0.5, 'a smile: lip corners up and cheeks raised (AU6 + AU12)');
  const a = auWeights({ angry: 1 }); for (const au of ['AU4', 'AU5', 'AU7', 'AU23']) assert.ok(a[au] > 0.4, `anger has ${au}`);
  const u = auWeights({ surprised: 1 }); for (const au of ['AU1', 'AU2', 'AU5', 'AU26']) assert.ok(u[au] > 0.4, `surprise has ${au}`);
  assert.equal(auWeights({ AU9: 0.4 }).AU9, 0.4); assert.equal(auWeights({ smile: 1, AU12: 1 }).AU12, 1, 'clamped');
  assert.equal(auWeights({ open: 0.5 })[EXPRESSIONS.jaw.au], 0.5, 'the old name for the jaw still works');
  assert.deepEqual(Object.keys(auWeights({})), FACE_MUSCLES.aus);
  for (const m of FACE_MUSCLES.muscles) assert.ok(FACE_MUSCLES.aus.includes(m.au), `${m.name}: a baked AU`);
});

test('talking moves the jaw and the lips, unevenly, over time', () => {
  const seen = { AU26: new Set(), AU25: new Set(), AU18: new Set(), AU22: new Set(), AU20: new Set() };
  for (let t = 0; t < 3; t += 0.05) { const w = talkWeights(t); for (const k of Object.keys(seen)) seen[k].add(w[k].toFixed(2)); for (const v of Object.values(w)) assert.ok(v >= 0 && v <= 1); }
  for (const [k, s] of Object.entries(seen)) assert.ok(s.size > 5, `${k} changes while talking`);
});

test('the retaining ligaments hold the skin: full hold on the zygomatic ligament, none far from any', () => {
  const Z = FACE_MUSCLES.anchors.find((a) => a.id === 'zygomatic');
  assert.ok(anchorKeep(Z.patch[0], Z.patch[1]) < 1 - 0.9 * Z.k * FACE_MUSCLES.kMove, 'held at the zygomatic ligament');
  assert.equal(anchorKeep(0.0, 1.80), 1, 'the forehead is free');
});

test('AU12 (zygomaticus major) pulls the mouth corner up and out; the cheek rolls over the nose-to-mouth line', async () => {
  const { g, F } = await faced, d = auDisplacement(F, 'AU12');
  const c = move(d, at(g, 0.028, 1.6715)); assert.ok(c[1] > 0.004 && c[0] > 0.002, `corner up and out (mm): ${c.map((v) => (v * 1000).toFixed(1))}`);
  const mid = move(d, at(g, 0.0, 1.676)); assert.ok(Math.hypot(...mid) < 0.0015, 'the lip middle barely moves');
  // across the fold at y 1.69: the rim just lateral of the line stands out above the line itself
  const G = FACE_MUSCLES.gates.nl, y = 1.69, [a, b] = G.line.findIndex((p) => p[1] < y) > 0 ? [G.line[G.line.findIndex((p) => p[1] < y) - 1], G.line[G.line.findIndex((p) => p[1] < y)]] : G.line;
  const lineX = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
  const rim = along(d, g, at(g, lineX + G.roll.at, y)), line = along(d, g, at(g, lineX, y));
  assert.ok(rim > 0.001 && rim - line > 0.0008, `fold: rim ${(rim * 1000).toFixed(2)} mm, line ${(line * 1000).toFixed(2)} mm`);
});

test("a smile's corner: the upper lip's outer end tapers into it (no square end above it), and it goes back with the lips", async () => {
  const { g, F } = await faced, d = auDisplacement(F, 'AU12'), c = at(g, 0.0255, 1.6713), u = at(g, 0.022, 1.6715 + lipBorder(0.022)[0]);
  const rise = d[c * 3 + 1] - d[u * 3 + 1], proud = d[c * 3 + 2] - d[u * 3 + 2];
  assert.ok(rise > 0.0028, `the corner rises ${(rise * 1000).toFixed(2)} mm more than the upper lip 3.5 mm in from it (the lip thins as it is drawn up)`);
  assert.ok(proud < 0.0015, `the corner stands ${(proud * 1000).toFixed(2)} mm proud of the upper lip beside it (the modiolus goes back toward the cheekbone)`);
  assert.ok(d[c * 3 + 2] < -0.001, 'the corner goes back');
});

test('brows: AU1 lifts the inner brow, AU2 the outer more than the inner, AU4 pulls the inner brow down and in', async () => {
  const { g, F } = await faced, inner = at(g, 0.014, 1.768, 0.004), outer = at(g, 0.040, 1.767, 0.004); // the forehead's mesh is coarse
  const a1 = auDisplacement(F, 'AU1'), a2 = auDisplacement(F, 'AU2'), a4 = auDisplacement(F, 'AU4');
  assert.ok(a1[inner * 3 + 1] > 0.003, 'AU1: inner brow up');
  assert.ok(a2[outer * 3 + 1] > 0.003 && a2[outer * 3 + 1] > 1.5 * a2[inner * 3 + 1], 'AU2: outer brow up, inner less');
  const b = at(g, 0.022, 1.770, 0.004); assert.ok(a4[b * 3 + 1] < -0.001 && a4[b * 3] < -0.0005, `AU4: brow down and toward the middle: ${move(a4, b).map((v) => (v * 1000).toFixed(1))}`);
});

test('AU6 raises the cheek and pushes the lower lid up; AU17 lifts the chin; AU15 pulls the corner down', async () => {
  const { g, F } = await faced;
  const a6 = auDisplacement(F, 'AU6'); assert.ok(a6[at(g, 0.031, 1.72) * 3 + 1] > 0.002, 'cheek up'); assert.ok(a6[at(g, 0.031, 1.7375, 0.0008) * 3 + 1] > 0.0005, 'lower lid up');
  const a17 = auDisplacement(F, 'AU17'); assert.ok(a17[at(g, 0.004, 1.638, 0.002) * 3 + 1] > 0.0015, 'chin up');
  const a15 = auDisplacement(F, 'AU15'); assert.ok(a15[at(g, 0.028, 1.6715) * 3 + 1] < -0.002, 'corner down');
});

test('copies of a vertex across uv seams move alike (no cracks), and nothing behind the face or below the neck moves', async () => {
  const { g } = await faced, m = expressionMorphs(g), R = g.attributes.frest, seen = new Map();
  for (const [k, a] of m.position.entries()) {
    seen.clear(); let mismatch = 0, far = 0;
    for (let i = 0; i < R.count; i++) {
      const key = `${Math.round(R.getX(i) * 1e6)},${Math.round(R.getY(i) * 1e6)},${Math.round(R.getZ(i) * 1e6)}`, v = [a.getX(i), a.getY(i), a.getZ(i)];
      const o = seen.get(key); if (o) { if (Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) > 1e-7) mismatch++; } else seen.set(key, v);
      if (R.getY(i) < 1.55 && Math.hypot(...v) > 0) far++;
    }
    assert.equal(mismatch, 0, `${EXPRESSIONS.names[k]}: seam copies`); assert.equal(far, 0, `${EXPRESSIONS.names[k]}: nothing below the neck`);
  }
});

test('bake time: every AU morph for the near-level face in well under a second and a half (a budget; can flake under load, rerun once)', async () => {
  const { g } = await faced; expressionMorphs(g); // warm
  const c0 = process.cpuUsage(), t0 = performance.now(); const m = expressionMorphs(g), u0 = process.cpuUsage(c0), ms = Math.min((u0.user + u0.system) / 1000, performance.now() - t0); // CPU time
  assert.equal(m.position.length, FACE_MUSCLES.aus.length); assert.ok(ms < 1500, `${ms.toFixed(0)} ms`);
});
