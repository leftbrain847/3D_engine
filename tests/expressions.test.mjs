// Expressions: the FACS action-unit morphs on the real face (src/face_muscles.js), the jaw only below the lip line,
// the lip slit marked for the shader, the named looks as AU mixes, and a figure that takes weights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXPRESSIONS, jawWeight, expressionWeights, shadeTeeth, seamAttribute, sealLips } from '../src/expressions.js';
import { faceSpec } from '../src/faces.js';
import { FACE_RENDER } from '../src/face_render.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit, bodySpec, footballOutfit, withUniformDefaults } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('the jaw moves the chin, not the upper lip or the cheeks above it', () => {
  const [lip] = EXPRESSIONS.jaw.lip;
  assert.equal(jawWeight(0, lip + 0.004, 0.163), 0, 'upper lip stays');
  assert.equal(jawWeight(0, 1.75, 0.13), 0, 'eyes stay');
  assert.ok(jawWeight(0, lip - 0.004, 0.163) > 0.5, 'lower lip moves');
  assert.ok(jawWeight(0, 1.64, 0.15) > 0.5, 'chin moves');
});

test('named looks: weights in EXPRESSIONS.names order, in range; talking moves over time', () => {
  for (const look of ['none', 'smile', 'grin', 'angry', 'surprised', 'talking', 'sad', 'disgust']) {
    const w = expressionWeights(look, 0.3); assert.equal(w.length, EXPRESSIONS.names.length);
    for (const v of w) assert.ok(v >= 0 && v <= 1, `${look} ${v}`);
  }
  assert.deepEqual(expressionWeights('none'), EXPRESSIONS.names.map(() => 0));
  const open = EXPRESSIONS.names.indexOf(EXPRESSIONS.jaw.au), seen = new Set();
  for (let t = 0; t < 2; t += 0.05) seen.add(expressionWeights('talking', t)[open].toFixed(2));
  assert.ok(seen.size > 5, 'the jaw opens and closes while talking');
});

test('a figure with a face carries the morphs, the slit and the mouth bag, and takes weights', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const fig = makeFigure(assets, { spec: bodySpec('qb'), face: faceSpec(5), outfit: footballOutfit(withUniformDefaults({ headwear: 'none' }), { number: 1 }), team: teamCache() });
  const g = fig.meshes.body.geometry;
  assert.equal(g.morphAttributes.position.length, EXPRESSIONS.names.length);
  assert.equal(g.morphAttributes.normal.length, EXPRESSIONS.names.length);
  assert.ok(g.morphTargetsRelative);
  // each morph moves something, a mm to a few cm (the jaw), and nothing far
  for (const [k, a] of g.morphAttributes.position.entries()) {
    let max = 0; for (let i = 0; i < a.array.length; i++) max = Math.max(max, Math.abs(a.array[i]));
    assert.ok(max > 0.001 && max < (EXPRESSIONS.names[k] === EXPRESSIONS.jaw.au ? 0.04 : 0.015), `${EXPRESSIONS.names[k]}: ${max}`);
  }
  const seam = g.attributes.fseam; assert.ok(seam); let n = 0; for (const v of seam.array) n += v > 0; assert.ok(n > 4 && n < 400, `${n} slit vertices`);
  assert.ok(fig.root.getObjectByName('mouth'), 'a dark mouth bag behind the lips');
  // teeth: two arches inside the mouth; only the lower set opens with the jaw
  const teeth = fig.root.getObjectByName('teeth'); assert.ok(teeth, 'teeth inside the mouth');
  const tg = teeth.geometry, TP = tg.attributes.position, open = tg.morphAttributes.position[EXPRESSIONS.names.indexOf(EXPRESSIONS.jaw.au)];
  let lowMoved = 0, highMoved = 0, ys = [];
  for (let i = 0; i < TP.count; i++) ys.push(TP.getY(i));
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (let i = 0; i < TP.count; i++) { const m = Math.hypot(open.getY(i), open.getZ(i)); if (TP.getY(i) < midY - 0.003) lowMoved = Math.max(lowMoved, m); else if (TP.getY(i) > midY + 0.003) highMoved = Math.max(highMoved, m); }
  assert.ok(lowMoved > 0.002, `the lower teeth drop with the jaw (${lowMoved})`); assert.equal(highMoved, 0, 'the upper teeth stay');
  const ix = (au) => EXPRESSIONS.names.indexOf(au), J = ix(EXPRESSIONS.jaw.au);
  fig.setExpression({ smile: 1, open: 0.5 }); // a named look and the old name for the jaw, mixed into AUs
  assert.equal(fig.meshes.body.morphTargetInfluences[ix('AU12')], 1); assert.ok(fig.meshes.body.morphTargetInfluences[ix('AU6')] > 0.3, 'a smile raises the cheeks too');
  assert.equal(fig.meshes.body.morphTargetInfluences[J], 0.5);
  assert.equal(teeth.morphTargetInfluences[J], 0.5, 'the teeth take the weights');
  assert.equal(fig.meshes.body.material.userData.faceUniforms.fOpen.value, 0.5, 'the shader knows how far the jaw is open');
  const lashes = fig.hair.find((m) => m.name === 'lashes'); if (lashes) assert.equal(lashes.morphTargetInfluences[ix('AU12')], 1);
  fig.setExpression({ AU4: 1 }); assert.equal(fig.meshes.body.morphTargetInfluences[ix('AU4')], 1, 'any AU by name'); assert.equal(fig.meshes.body.morphTargetInfluences[ix('AU12')], 0);
  const fAU = fig.meshes.body.material.userData.faceUniforms.fAU.value; assert.equal(fAU[FACE_RENDER.auCreases.aus.indexOf('AU4')], 1, "the shader draws the AU's wrinkles (glabellar lines)"); assert.equal(fAU[FACE_RENDER.auCreases.aus.indexOf('AU6')], 0);
  fig.setExpression(EXPRESSIONS.names.map(() => 0)); assert.equal(fig.meshes.body.morphTargetInfluences[ix('AU4')], 0);
  fig.dispose();
});

test('teeth sit in shadow behind closed lips and light up as the mouth opens or smiles', () => {
  const m = { material: { color: { v: -1, setScalar(x) { this.v = x; } } } }, T = EXPRESSIONS.teeth;
  shadeTeeth(m, 0, 0); assert.equal(m.material.color.v, T.shade[0], 'closed: dark');
  shadeTeeth(m, 0, T.shade[1]); assert.equal(m.material.color.v, 1, 'a smile shows them');
  shadeTeeth(m, 1, 0); assert.equal(m.material.color.v, 1, 'open: lit');
  shadeTeeth(m, T.shade[1] / 2, 0); assert.ok(m.material.color.v > T.shade[0] && m.material.color.v < 1, 'in between');
  shadeTeeth(m, 0, 0); assert.equal(m.material.visible, false, 'shut at rest: not drawn (no glint through the closed lips)');
  shadeTeeth(m, T.hide, 0); assert.equal(m.material.visible, true, 'drawn as soon as the jaw opens');
  shadeTeeth(m, 0, 0.3); assert.equal(m.material.visible, true, 'and with a smile');
});

test('closed lips meet: the bake seals the slit, and opening still parts the lips', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  for (const age of [25, 70]) {
    const fig = makeFigure(assets, { spec: bodySpec('qb'), face: { ...faceSpec(5), age }, team: teamCache() });
    const g = fig.meshes.body.geometry, R = g.attributes.frest, P = g.attributes.position, seam = seamAttribute(g).array, open = g.morphAttributes.position[EXPRESSIONS.names.indexOf(EXPRESSIONS.jaw.au)].array;
    // per mm strip across the mouth: the upper rim's lowest point less the lower rim's highest, closed and open
    const up = {}, lo = {}, upO = {}, loO = {};
    for (let i = 0; i < R.count; i++) if (seam[i]) {
      const b = Math.floor(Math.abs(R.getX(i)) * 1000), y = P.getY(i), yo = y + open[3 * i + 1];
      if (jawWeight(R.getX(i), R.getY(i), R.getZ(i)) > 0.5) { lo[b] = Math.max(lo[b] ?? -9, y); loO[b] = Math.max(loO[b] ?? -9, yo); } else { up[b] = Math.min(up[b] ?? 9, y); upO[b] = Math.min(upO[b] ?? 9, yo); }
    }
    const both = Object.keys(up).filter((b) => b in lo && +b < 20);
    assert.ok(both.length >= 4, 'rims across the mouth');
    for (const b of both) assert.ok(up[b] - lo[b] < EXPRESSIONS.seal.gap + 0.00025, `age ${age}, strip ${b} mm: gap ${((up[b] - lo[b]) * 1000).toFixed(2)} mm`);
    const mid = both.filter((b) => +b < 8); assert.ok(mid.every((b) => upO[b] - loO[b] > 0.004), `age ${age}: open parts the lips`);
    // the lips' fronts meet too: per mm strip (as the seal bins them), each lip's most forward point by the line at about one depth (no lit ledge under a dark slit)
    const F = EXPRESSIONS.seal.front, zu = {}, zl = {};
    for (let i = 0; i < R.count; i++) {
      const x = R.getX(i), y = R.getY(i), z = R.getZ(i), X = Math.abs(x); if (z < EXPRESSIONS.jaw.slit[0] || X > 0.018) continue;
      if (Math.abs(y - (EXPRESSIONS.jaw.lip[0] + EXPRESSIONS.jaw.lip[1] * X * X)) > F.edge) continue;
      const b = Math.floor(X * 1000), o = jawWeight(x, y, z) > 0.5 ? zl : zu; o[b] = Math.max(o[b] ?? -9, P.getZ(i));
    }
    const fronts = Object.keys(zu).filter((b) => b in zl); assert.ok(fronts.length >= 4, 'front edges across the mouth');
    for (const b of fronts) assert.ok(Math.abs(zu[b] - zl[b]) < 0.0008, `age ${age}, strip ${b} mm: the lips' fronts ${((zu[b] - zl[b]) * 1000).toFixed(2)} mm apart in depth`);
    const more = sealLips(g); assert.ok(more < 0.00025, `sealed once: next to nothing left to close (${more})`); fig.dispose?.();
  }
});
