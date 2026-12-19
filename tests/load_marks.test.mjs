// Load-time marks (src/load_marks.js): off costs nothing and records nothing; on, spans sum by name (sync and async),
// close at ready with the uncovered time as `wait`, and the short line lists the biggest top-level spans.
// Also the beard's tufts (src/beard_strands.js beardTufts), whose grid search was sped up for load time: the nearest
// centre each child gets is the one a brute-force search finds, and the dart throwing keeps centres `spacing` apart.
// And the morph denoise (src/morph_denoise.js denoiseTarget), which now passes over the reached rings only: the same
// result, bit for bit, as passes over every vertex.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOAD_MARKS, timed, addSpan, loadBreakdown, clearLoadMarks, closeBreakdown, breakdownLine } from '../src/load_marks.js';
import { beardTufts, BEARD_STRANDS } from '../src/beard_strands.js';

test('load marks: off records nothing, on sums spans by name (sync and async)', async () => {
  clearLoadMarks(); LOAD_MARKS.on = false;
  assert.equal(timed('x', () => 7), 7);
  assert.deepEqual(loadBreakdown(), {});
  LOAD_MARKS.on = true;
  try {
    addSpan('a', 0, 10); addSpan('a', 5, 10); addSpan('b.step', 0, 3);
    assert.equal(await timed('c', async () => 'ok'), 'ok');
    const b = loadBreakdown();
    assert.equal(b.a, 15); assert.equal(b['b.step'], 3); assert.ok(b.c >= 0);
  } finally { LOAD_MARKS.on = false; clearLoadMarks(); }
});

test('load marks: closing at ready adds wait (uncovered top-level time) and the line skips steps', () => {
  const b = closeBreakdown({ assets: 2000, figure: 3000, 'figure.bake': 1500, groom: 500 }, 6000);
  assert.equal(b.wait, 500); assert.equal(b.ready, 6000);
  assert.equal(breakdownLine(b, 3), 'figure 3000 · assets 2000 · groom 500');
});

test('beardTufts: each child pulls to its nearest centre within reach, centres stay spacing apart', () => {
  let s = 12345; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  // a curved 4 cm × 4 cm patch of guide roots, two triangles per quad
  const N = 9, roots = [], tris = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) roots.push({ p: [x * 0.005, 1.6 + y * 0.005, 0.1 - 0.4 * (x * 0.005 - 0.02) ** 2] });
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const a = y * N + x; tris.push([a, a + 1, a + N], [a + 1, a + N + 1, a + N]); }
  const tArea = [], ar = 0.005 * 0.005 / 2; let tTot = 0; for (let t = 0; t < tris.length; t++) tArea.push(tTot += ar);
  const n = 400, aG = new Uint32Array(n * 3), aB = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const t = tris[Math.floor(rnd() * tris.length)]; aG.set(t, i * 3); let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; } aB[i * 4] = u; aB[i * 4 + 1] = w; }
  const { data, centres } = beardTufts(roots, tris, tArea, tTot, aG, aB, n, 0, rnd);
  const T = BEARD_STRANDS.tufts, sp = T.spacing, d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  assert.ok(centres.length > 20, `centres: ${centres.length}`);
  for (let a = 0; a < centres.length; a++) for (let b = a + 1; b < centres.length; b++) assert.ok(d2(centres[a], centres[b]) >= sp * sp - 1e-12);
  let pulled = 0;
  for (let i = 0; i < n; i++) {
    const bw = [aB[i * 4], aB[i * 4 + 1], 1 - aB[i * 4] - aB[i * 4 + 1]], g = [aG[i * 3], aG[i * 3 + 1], aG[i * 3 + 2]];
    const p = [0, 1, 2].map((c) => bw[0] * roots[g[0]].p[c] + bw[1] * roots[g[1]].p[c] + bw[2] * roots[g[2]].p[c]);
    let best = -1, bd = (T.reach * sp) ** 2; centres.forEach((c, k) => { const d = d2(c, p); if (d < bd) { bd = d; best = k; } });
    assert.equal(data[i * 4 + 3], best + 1, `child ${i}`);
    if (best >= 0) pulled++;
  }
  assert.ok(pulled > n * 0.9);
});

test('denoiseTarget: the passes over the reached rings only give what passes over every vertex give', async () => {
  const THREE = await import('three');
  const { denoiseTarget, weldedAdjacency, MORPH_DENOISE: D } = await import('../src/morph_denoise.js');
  const geo = new THREE.PlaneGeometry(1, 1, 40, 40), n = geo.attributes.position.count, adj = weldedAdjacency(geo, D), md = 0.0004;
  // a sparse quantized move on a patch (step 1 mm), some vertices left out of the set
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const idx = [], d = [];
  for (let i = 0; i < n; i++) { const x = i % 41, y = (i / 41) | 0; if (x > 8 && x < 20 && y > 10 && y < 25 && rnd() < 0.9) { idx.push(i); d.push(Math.round(rnd() * 4) * 0.001, 0.001, -Math.round(rnd() * 3) * 0.001); } }
  const t = { idx: Uint16Array.from(idx), d: Float32Array.from(d), step: 0.001 };
  // the reference: every pass over every welded vertex (the code before the speed-up)
  const ref = () => {
    const W = adj.count, dd = new Float64Array(W * 3), cnt = new Uint16Array(W), lo = new Float64Array(W * 3), hi = new Float64Array(W * 3);
    for (let k = 0; k < t.idx.length; k++) { const w = adj.id[t.idx[k]]; cnt[w]++; for (let a = 0; a < 3; a++) dd[3 * w + a] += t.d[3 * k + a]; }
    for (let w = 0; w < W; w++) for (let a = 0; a < 3; a++) { if (cnt[w]) { dd[3 * w + a] /= cnt[w]; lo[3 * w + a] = dd[3 * w + a] - t.step / 2; hi[3 * w + a] = dd[3 * w + a] + t.step / 2; } else { lo[3 * w + a] = -md; hi[3 * w + a] = md; } }
    const nx = new Float64Array(W * 3);
    for (let p = 0; p < D.passes; p++) {
      for (let w = 0; w < W; w++) { const a0 = adj.start[w], e = adj.start[w + 1]; for (let a = 0; a < 3; a++) { const v = dd[3 * w + a]; let m = 0; for (let j = a0; j < e; j++) m += dd[3 * adj.nbr[j] + a]; const x = e > a0 ? v + D.rate * (m / (e - a0) - v) : v; nx[3 * w + a] = x < lo[3 * w + a] ? lo[3 * w + a] : x > hi[3 * w + a] ? hi[3 * w + a] : x; } }
      dd.set(nx);
    }
    const oi = [], od = [];
    for (let i = 0; i < n; i++) { const w = adj.id[i], x = dd[3 * w], y = dd[3 * w + 1], z = dd[3 * w + 2]; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > D.keep) { oi.push(i); od.push(x, y, z); } }
    return { idx: oi, d: Float32Array.from(od) };
  };
  const got = denoiseTarget(t, adj, n, md, D), want = ref();
  assert.ok(want.idx.length > idx.length, 'the smoothing spreads past the moved vertices');
  assert.deepEqual([...got.idx], want.idx);
  assert.deepEqual([...got.d], [...want.d]);
});
