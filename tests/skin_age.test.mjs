// The aging face on its anatomy (src/skin_age.js): a young face is untouched, the ligaments hold, the fat deflates and
// swells where it should and the slid tissue piles above the held lines, no triangle turns over, the old hand-placed
// sag still bakes behind the switch, and the solve keeps to its time budget on the real close-up face.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { ANATOMY, agingField, applyAging, ageFace, fatAt, holdAt, areaKept, pathOf } from '../src/skin_age.js';
import { applySag, sagAmount, SAG, foldAt } from '../src/skin_sag.js';
import { bakeFace, FACE_RENDER } from '../src/face_render.js';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let assetsP = null, youngP = null;
const realAssets = () => (assetsP ||= loadFigureAssets({ body: footballKit.figures.body, read, textures: false }));
const face = (age) => ({ ...faceSpec(11), age });
/** The close-up body baked young (nothing aged): the base every test ages. */
const youngBody = () => (youngP ||= realAssets().then((a) => bakeFace(a, face(24), face(24)).body));
const clone = (g) => { const c = g.clone(); c.setIndex(g.index); return c; };
/** The front-most vertex nearest a rest point (x, y) on the face. */
function at(geo, x, y) {
  const R = geo.attributes.frest; let best = -1, bd = Infinity;
  for (let i = 0; i < R.count; i++) { if (R.getZ(i) < 0.06) continue; const d = Math.hypot(R.getX(i) - x, R.getY(i) - y) - R.getZ(i) * 1e-3; if (d < bd) { bd = d; best = i; } }
  return best;
}
const len3 = (A, i) => Math.hypot(A[3 * i], A[3 * i + 1], A[3 * i + 2]);

test('a young face is untouched, and the old hand-placed sag still bakes behind the switch', async () => {
  const assets = await realAssets();
  assert.equal(sagAmount(face(25)), 0);
  const was = ANATOMY.model;
  try {
    const a = bakeFace(assets, face(25), face(25)).body; ANATOMY.model = 'sag'; const s = bakeFace(assets, face(25), face(25)).body;
    assert.deepEqual(Array.from(a.attributes.position.array), Array.from(s.attributes.position.array), 'young: both models leave the face alone');
    const g = clone(await youngBody()), f = agingField(g, 0);
    assert.ok(f.move.every((v) => v === 0), 'no move at amount 0');
    // the switch: model 'sag' bakes skin_sag.js's field exactly
    const g1 = clone(await youngBody()), g2 = clone(await youngBody());
    ageFace(g1, face(70)); applySag(g2, sagAmount(face(70)));
    assert.deepEqual(Array.from(g1.attributes.position.array), Array.from(g2.attributes.position.array), 'model sag = applySag');
  } finally { ANATOMY.model = was; }
  // a game figure's head (no close-up bake) keeps the cheap hand-placed field
  assert.equal(ANATOMY.far, 'sag');
});

test('the ligaments hold: skin at the zygomatic ligament, the nose and the lids barely slides while the loose cheek drops', async () => {
  const g = await youngBody(), { debug: D } = agingField(g, 1), slide = (x, y) => len3(D.slide, D.id[at(g, x, y)]);
  const free = slide(0.038, 1.690);
  assert.ok(free > 0.003, `the loose cheek slides down (${(free * 1000).toFixed(1)} mm)`);
  for (const [n, x, y] of [['zygomatic ligament', 0.058, 1.713], ['nose', 0.0, 1.705], ['lids', 0.0309, 1.742], ['lips', 0.01, 1.672]]) {
    const s = slide(x, y); assert.ok(s < 0.25 * free, `${n} holds (${(s * 1000).toFixed(2)} mm vs ${(free * 1000).toFixed(1)})`);
  }
  // both sides alike
  const i = at(g, 0.038, 1.690), j = at(g, -0.038, 1.690), { move } = agingField(g, 1);
  assert.ok(Math.abs(move[3 * i] + move[3 * j]) < 2e-4 && Math.abs(move[3 * i + 1] - move[3 * j + 1]) < 2e-4, 'mirrored');
  assert.ok(holdAt(0.058, 1.713) > 30 && holdAt(0.038, 1.690) < 2, 'the hold field: firm at the ligament, plain on the cheek');
});

test('volume: the deep fat deflates, the bag swells, and the slid tissue piles above the held lines (kept, not made)', async () => {
  const g = await youngBody(), { move, debug: D } = agingField(g, 1);
  const out = (x, y) => { const i = at(g, x, y), w = D.id[i]; return move[3 * i] * D.nrm[3 * w] + move[3 * i + 1] * D.nrm[3 * w + 1] + move[3 * i + 2] * D.nrm[3 * w + 2]; };
  assert.ok(fatAt(0.026, 1.706)[1] < -0.002, 'the deep medial cheek fat deflates');
  assert.ok(out(0.061, 1.773) < -0.001, `the temple hollows (${(out(0.061, 1.773) * 1000).toFixed(1)} mm)`);
  assert.ok(out(0.030, 1.7368) > 0.0008, `the lower lid's bag swells (${(out(0.030, 1.7368) * 1000).toFixed(1)} mm)`);
  // the pile: tissue stopped above the nose-to-mouth line thickens, and the lip side below it does not
  const pile = (x, y) => D.pile[D.id[at(g, x, y)]];
  let above = -Infinity; for (let d = 0.002; d < 0.010; d += 0.001) above = Math.max(above, pile(0.026 + d * 0.92, 1.684 + d * 0.38));
  assert.ok(above > 0.001, `the cheek piles over the nasolabial line (${(above * 1000).toFixed(1)} mm)`);
  // the jowl hangs past the mandibular ligament's end, the chin in front of it is held
  const drop = (x, y) => -move[3 * at(g, x, y) + 1];
  assert.ok(drop(0.046, 1.640) > 2 * drop(0.008, 1.640), `the jowl drops (${(drop(0.046, 1.640) * 1000).toFixed(1)} mm) past the held chin (${(drop(0.008, 1.640) * 1000).toFixed(1)})`);
  // incompressible: what piles up comes from where it thinned (the pile's net volume is small next to its size)
  let net = 0, abs = 0; for (let w = 0; w < D.pile.length; w++) { net += D.pile[w]; abs += Math.abs(D.pile[w]); }
  assert.ok(Math.abs(net) < 0.5 * abs, `the pile mostly moves tissue (${(net / abs).toFixed(2)})`);
});

test('the mouth\'s corner ages smooth: the slid cheek does not pile into a lump beside it (at 61)', async () => {
  // the modiolus keeps the pile off (`still`), the nose-to-mouth adhesion ends above and out from the corner and the
  // marionette line starts at it; before, ~4.2 mm piled within 8 mm of the corner at 61 and read as a crumpled mouth
  const g = await youngBody(), { move } = agingField(g, sagAmount(face(61))), R = g.attributes.frest, N = g.attributes.normal, L = FACE_RENDER.lips;
  let most = 0;
  for (let i = 0; i < R.count; i++) {
    if (R.getZ(i) < 0.1 || Math.hypot(Math.abs(R.getX(i)) - L.corner, R.getY(i) - FACE_RENDER.at.mouth[1]) > 0.008) continue;
    most = Math.max(most, move[3 * i] * N.getX(i) + move[3 * i + 1] * N.getY(i) + move[3 * i + 2] * N.getZ(i));
  }
  assert.ok(most < 0.003, `swelling by the corner ${(most * 1000).toFixed(1)} mm`);
  const mod = ANATOMY.ligaments.find((l) => /modiolus/.test(l.note)); assert.ok(mod.still >= 0.5, 'the modiolus keeps its pile off');
});

test('no triangle turns over or collapses, at 67 and at full age', async () => {
  const g = await youngBody(), P = g.attributes.position, I = g.index.array, pos = Float64Array.from(P.array);
  for (const age of [67, 95]) {
    const { move, stats } = agingField(g, sagAmount(face(age))); let worst = Infinity, flipped = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2]; if (!(move[3 * a] || move[3 * a + 1] || move[3 * b + 1] || move[3 * c + 1])) continue;
      const k = areaKept(pos, move, a, b, c); worst = Math.min(worst, k); if (k <= 0) flipped++;
    }
    assert.equal(flipped, 0, `age ${age}: inverted triangles`);
    assert.ok(worst > 0.1, `age ${age}: every triangle keeps a tenth of its area (${worst.toFixed(2)})`);
    assert.equal(stats.squashed, 0, 'the guard left nothing squashed');
  }
});

test('the bake: normals follow, the crease attribute is set, and the solve keeps to its time budget (600 ms)', async () => {
  const g = clone(await youngBody()), n0 = Float32Array.from(g.attributes.normal.array);
  applyAging(g, sagAmount(face(67)));
  assert.ok(g.attributes.ffold && g.attributes.ffold.count === g.attributes.position.count, 'ffold for the shader');
  let creased = 0; for (const v of g.attributes.ffold.array) if (v > 0.3) creased++; assert.ok(creased > 50, `some creases (${creased})`);
  let turned = 0; for (let i = 0; i < n0.length; i++) if (g.attributes.normal.array[i] !== n0[i]) turned++; assert.ok(turned > 1000, 'normals follow the shape');
  // the budget: CPU time of the warm solve (median of 3; CPU time, so other processes running alongside don't count)
  const base = await youngBody(), a = sagAmount(face(67)), ms = [];
  agingField(base, a);
  for (let k = 0; k < 3; k++) { const c = process.cpuUsage(), t0 = performance.now(); agingField(base, a); const u = process.cpuUsage(c); ms.push(Math.min((u.user + u.system) / 1000, performance.now() - t0)); }
  ms.sort((p, q) => p - q);
  // 600 ms (was 450, J's OK 2026-12-21): warm it's about 210-320 ms locally, but shared CI runners measured 453 and 481 ms on
  // unchanged code, so 450 failed at random. 600 still catches a solve that gets twice as slow on CI runners.
  assert.ok(ms[1] < 600, `aging solve ${ms[1].toFixed(0)} ms`);
});

// the under-eye bag: a crescent along the lid, not a diamond. Straight lines meeting at a kink (the tear trough and
// orbicularis retaining ligaments as two segments, a straight fold) and a crease shade filling the broad hollow under
// the bag drew a dark rhombus there on the older looks.
const turnDeg = (P) => { let worst = 0; for (let i = 2; i < P.length; i++) { const a = Math.atan2(P[i - 1][1] - P[i - 2][1], P[i - 1][0] - P[i - 2][0]), b = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]); worst = Math.max(worst, Math.abs(((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI); } return worst; };
test('the bag under the eye is a crescent: the lid-cheek junction is one smooth curve, the bag curves with the lid, no crease shade fills the hollow', async () => {
  const box = (x, y) => x > 0.01 && x < 0.05 && y > 1.72 && y < 1.742; // under the eye, above the cheek (rest m, x mirrored)
  const lines = ANATOMY.ligaments.filter((L) => L.a && (box(...L.a) || box(...L.b)));
  assert.deepEqual(lines.map((L) => L.note), [], 'no straight ligament segments under the eye (they meet at a corner)');
  const J = ANATOMY.ligaments.find((L) => L.arc && box(L.arc.c[0], L.arc.c[1] - L.arc.r[1]));
  assert.ok(J, 'the lid-cheek junction is a curved ligament');
  const P = pathOf(J), step = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
  assert.ok(turnDeg(P) < 8 && step < 0.001, `no corner along it: at most ${turnDeg(P).toFixed(1)}° per ${(step * 1000).toFixed(2)} mm step`);
  const low = P.reduce((m, p) => (p[1] < m[1] ? p : m)), rise = Math.min(P[0][1], P[P.length - 1][1]) - low[1];
  assert.ok(rise > 0.003 && Math.abs(low[0] - 0.031) < 0.004, `a crescent: lowest under the pupil, both ends ${(rise * 1000).toFixed(1)} mm higher`);
  // the bag's fat curves with the lid (its middle line rises toward both corners)
  const bag = ANATOMY.fat.find((f) => /lower lid fat/.test(f.note)); assert.ok(bag.bend > 10, 'the bag\'s fat is a crescent');
  // the far faces' drawn bag (FACE_RENDER folds' shade, the hand-placed sag's fold) curves too: its middle sags under the chord
  const sagBag = SAG.folds.find((F) => F.up), out = [0, 0, 0, 0], mid = [(sagBag.a[0] + sagBag.b[0]) / 2, (sagBag.a[1] + sagBag.b[1]) / 2];
  assert.ok(sagBag.bend > 0.002 && FACE_RENDER.folds.find((F) => F.up && F.a[1] < 1.74).bend > 0.002, 'both drawn bags bend');
  foldAt(sagBag, mid[0], mid[1] + 0.002, 1, out); const onChord = out[3]; out.fill(0); foldAt(sagBag, mid[0], mid[1] - sagBag.bend + 0.002, 1, out);
  assert.ok(Math.abs(out[3] - onChord) > 1e-5, 'the fold\'s rim follows its curve, not the chord');
  // on the baked face at 61 (f_bun_61's age): the broad hollow under the bag casts no crease shade (only folds do)
  const g = await youngBody(), { crease } = agingField(g, sagAmount(face(61))), R = g.attributes.frest, v = [];
  for (let i = 0; i < R.count; i++) { const x = R.getX(i), y = R.getY(i); if (x > 0.018 && x < 0.04 && y > 1.712 && y < 1.728 && R.getZ(i) > 0.1) v.push(crease[i]); }
  v.sort((p, q) => p - q); const med = v[v.length >> 1];
  assert.ok(v.length > 50 && med < 0.1, `the hollow's median crease shade ${med.toFixed(3)} (a fold's shade is 0.3 and more)`);
});
