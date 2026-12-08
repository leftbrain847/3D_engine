// Strain and drag folds (gear.js gfold, casual_outfit.js fold hooks): tension where the cloth is pulled over a high
// point (a bust, a belly, the shoulders) with cloth hanging off it, drape below, bunching at the waistband, the knee
// and the trouser break; nothing where the cloth just lies on flat skin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, bodyFor, gearFor } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const spec = (g, w) => ({ kind: 'character', values: { weight: w, gender: g } });

// the garment's points as { x, y, z, f: [tension, cos 2 x the ridges' angle, sag] } for one slot
function cloth(a, s, slot) {
  const body = bodyFor(a, s), G = gearFor(a, s, casualOutfit()).body.gear, P = G.attributes.position, F = G.attributes.gfold, S = G.attributes.gslot, out = [];
  for (let i = 0; i < P.count; i++) if (Math.round(S.getX(i)) === slot) out.push({ x: P.getX(i), y: P.getY(i), z: P.getZ(i), f: [F.getX(i), F.getY(i), F.getZ(i)] });
  return { pts: out, J: body.joints, body };
}
const mean = (pts, k) => (pts.length ? pts.reduce((s, p) => s + p.f[k], 0) / pts.length : NaN);
// the cloth over the skin's furthest-forward point among `sel` (a bust's or a belly's apex)
const atApex = (pts, body, sel) => {
  const P = body.geos.body.attributes.position; let s = null;
  for (let i = 0; i < P.count; i++) { const v = { x: P.getX(i), y: P.getY(i), z: P.getZ(i) }; if (sel(v) && (!s || v.z > s.z)) s = v; }
  return pts.filter((p) => Math.abs(p.y - s.y) < 0.015 && Math.abs(p.x - s.x) < 0.02 && p.z > s.z - 0.005);
};

test('shirt: tension at the bust and belly apex, drape below it, pull over the shoulders, bunching at the waistband', async () => {
  const a = await assetsP;
  // a heavy woman: the bust's apex (the furthest-forward cloth off the middle at bust height)
  { const { pts, J, body } = cloth(a, spec(1, 1.2), CASUAL.slots.shirt);
    const apex = atApex(pts, body, (p) => Math.abs(p.y - J.Spine1.y + 0.06) < 0.06 && p.x > 0.04 && p.x < 0.14);
    assert.ok(mean(apex, 0) > 0.4, `heavy woman: tension at the bust apex (${mean(apex, 0).toFixed(2)})`);
    const flat = pts.filter((p) => Math.abs(p.y - J.Spine1.y - 0.08) < 0.02 && Math.abs(p.x) < 0.03 && p.z > 0); // the upper chest, under the collar
    assert.ok(mean(flat, 0) < mean(apex, 0) - 0.2, `less on the flat upper chest (${mean(flat, 0).toFixed(2)})`);
    const side = pts.filter((p) => Math.abs(p.y - (J.Hips.y + CASUAL.jeans.waistAboveHip)) < 0.015 && Math.abs(p.z - J.Hips.z) < 0.04);
    assert.ok(mean(side, 2) > 0.05, `the shirt bunches where it meets the waistband (${mean(side, 2).toFixed(2)})`);
    const chest = pts.filter((p) => Math.abs(p.y - J.Spine1.y) < 0.03);
    assert.ok(mean(chest, 2) < mean(side, 2) / 4, `no bunching over the chest (${mean(chest, 2).toFixed(2)})`);
  }
  // a heavy man: the belly's apex, and the cloth hanging under it drapes (ridges running down)
  { const { pts, J, body } = cloth(a, spec(0, 1.2), CASUAL.slots.shirt), thin = cloth(a, spec(0, -0.6), CASUAL.slots.shirt);
    const sel = (J0) => (p) => p.y > J0.Hips.y + 0.02 && p.y < J0.Spine1.y - 0.08 && Math.abs(p.x) < 0.05;
    const apex = atApex(pts, body, sel(J));
    assert.ok(mean(apex, 0) > 0.4, `heavy man: tension at the belly apex (${mean(apex, 0).toFixed(2)})`);
    // pulled across the belly (ridges round it) on the heavy man; a thin man's flat front stays plain
    assert.ok(mean(apex, 1) > 0, `heavy man: the belly's ridges run round it (cos 2a ${mean(apex, 1).toFixed(2)})`);
    const flat = thin.pts.filter((p) => Math.abs(p.y - thin.J.Hips.y - 0.1) < 0.015 && Math.abs(p.x) < 0.03 && p.z > 0);
    // (the shader's tension family is f0 x (1 + cos 2a) / 2; soft vertical drape may hang there)
    const pull = flat.reduce((q, p) => q + p.f[0] * (1 + p.f[1]) / 2, 0) / flat.length;
    assert.ok(pull < 0.15, `thin man: no pull across his flat front (${pull.toFixed(2)})`);
    const hem = pts.filter((p) => p.y < J.Hips.y - 0.02 && p.z > J.Hips.z + 0.1 && Math.abs(p.x) < 0.06);
    assert.ok(hem.length && mean(hem, 0) > 0.2, `the cloth hanging under the belly drapes (${mean(hem, 0).toFixed(2)})`);
    assert.ok(hem.every((p) => p.f[0] < 0.05 || p.f[1] < -0.4), 'its ridges run down the cloth');
    const sh = pts.filter((p) => p.y > J.LeftArm.y && Math.abs(p.x - J.LeftArm.x * 0.6) < 0.03);
    assert.ok(mean(sh, 0) > 0.2, `the shirt pulls over the shoulders (${mean(sh, 0).toFixed(2)})`);
  }
});

test('jeans: bunching at the back of the knee and the break over the shoe, whiskers at the crotch, none mid-thigh', async () => {
  const a = await assetsP;
  for (const g of [0, 1]) {
    const { pts, J, body } = cloth(a, spec(g, 0), CASUAL.slots.jeans), tag = g ? 'woman' : 'man';
    const kneeBack = pts.filter((p) => p.x > 0 && Math.abs(p.y - J.LeftLeg.y) < 0.02 && p.z < J.LeftLeg.z);
    const thigh = pts.filter((p) => p.x > 0 && Math.abs(p.y - (J.LeftUpLeg.y + J.LeftLeg.y) / 2) < 0.02);
    const ankle = (J.LeftFoot.y + J.RightFoot.y) / 2, brk = pts.filter((p) => p.y > ankle + 0.03 && p.y < ankle + 0.06);
    const crotch = body.measures.crotch, wh = pts.filter((p) => p.z > J.Hips.z + 0.04 && p.y > crotch + 0.02 && p.y < crotch + 0.06 && Math.abs(p.x) > 0.05 && Math.abs(p.x) < 0.1);
    assert.ok(mean(kneeBack, 2) > 0.4, `${tag}: the back of the knee bunches (${mean(kneeBack, 2).toFixed(2)})`);
    assert.ok(mean(thigh, 2) < 0.05 && mean(thigh, 0) < 0.05, `${tag}: mid-thigh is plain (${mean(thigh, 2).toFixed(2)})`);
    assert.ok(mean(brk, 2) > 0.4, `${tag}: the break over the shoe (${mean(brk, 2).toFixed(2)})`);
    assert.ok(mean(wh, 0) > 0.2, `${tag}: whiskers at the crotch (${mean(wh, 0).toFixed(2)})`);
  }
});
