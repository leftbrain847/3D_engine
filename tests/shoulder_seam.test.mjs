// The football jersey's shoulder seam (jersey to sleeve) stays closed: at rest on every detail level (coarse levels'
// edges don't line up, so the seam is sewn as curves: gear.js sewToCurves), and with the arms moved (the seam's two
// sides share skin weights, so the chest-riding jersey and the arm-riding sleeve can't pull apart). Smallest body and
// the 77 in / 320 lb guard. A gap: an open jersey vertex's distance to the sleeve's open edges (skinned, world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, makeFigure, teamCache, FIGURES } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, OUTFIT } from '../kits/football/index.js';
import { bodyOf } from '../kits/football/bodies.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const S = OUTFIT.slots;
const POSES = { rest: {}, armUp60: { LeftArm: [0, 0, 1, -60], RightArm: [0, 0, 1, 60] }, armFwd70: { LeftArm: [1, 0, 0, -70], RightArm: [1, 0, 0, -70] } };
// limits (m, counts) per level: before the fix the near level had 1.9-2.2 cm rest gaps and up to 5 cm posed; the coarse
// levels 13-17 seam vertices over 1 cm at rest and 15-27 posed
const LIMIT = { near: { restMax: 0.006, posedMax: 0.015 }, coarse: { restOver1cm: 3, posedOver1cm: 10 } };

function seamGaps(f, n) {
  const gm = f.meshes[`${n}_gear`], g = gm.geometry, P = g.attributes.position, sl = g.attributes.gslot, idx = g.index.array, cnt = new Map();
  for (let t = 0; t < idx.length; t += 3) for (const [i, j] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) { const k = i < j ? i * 4194304 + j : j * 4194304 + i; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const open = [...cnt].filter(([, c]) => c === 1).map(([k]) => [Math.floor(k / 4194304), k % 4194304]), slot = (i) => Math.round(sl.getX(i));
  const segS = open.filter(([i, j]) => slot(i) === S.sleeve && slot(j) === S.sleeve), jv = [...new Set(open.filter(([i, j]) => slot(i) === S.jersey && slot(j) === S.jersey).flat())];
  const gapAt = (pos) => (v) => { const p = pos(v); let best = Infinity; for (const [i, j] of segS) { const A = pos(i), B = pos(j), ab = B.map((c, k) => c - A[k]), L2 = ab.reduce((x, c) => x + c * c, 0), t = L2 ? Math.max(0, Math.min(1, ab.reduce((x, c, k) => x + c * (p[k] - A[k]), 0) / L2)) : 0; best = Math.min(best, Math.hypot(...p.map((c, k) => c - A[k] - ab[k] * t))); } return best; };
  const seam = jv.filter((v) => gapAt((i) => [P.getX(i), P.getY(i), P.getZ(i)])(v) < 0.06); // the jersey's edge along the sleeve
  const bones = Object.fromEntries(f.skeleton.bones.map((b) => [b.name, b])), rest = new Map(f.skeleton.bones.map((b) => [b, b.quaternion.clone()])), v3 = new THREE.Vector3(), out = {};
  for (const [name, rot] of Object.entries(POSES)) {
    for (const [b, q] of rest) b.quaternion.copy(q);
    for (const [bn, [x, y, z, deg]] of Object.entries(rot)) bones[bn].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z).normalize(), THREE.MathUtils.degToRad(deg)));
    f.root.updateMatrixWorld(true); f.skeleton.update();
    const cache = new Map(), pos = (i) => { if (!cache.has(i)) cache.set(i, gm.getVertexPosition(i, v3).toArray()); return cache.get(i); };
    out[name] = seam.map(gapAt(pos));
  }
  for (const [b, q] of rest) b.quaternion.copy(q);
  return out;
}

for (const [label, measures] of [['smallest (5\'8", 165 lb)', { heightIn: 68, weightLb: 165, position: 'WR' }], ['guard (77 in, 320 lb)', { heightIn: 77, weightLb: 320, position: 'G' }]]) {
  test(`shoulder seam stays closed at every detail level and arm pose: ${label}`, async () => {
    const a = await assetsP, { spec } = bodyOf(measures);
    const f = makeFigure(a, { spec, outfit: footballOutfit(DEFAULT_UNIFORM, { number: 7 }), team: teamCache(), names: [] });
    for (const [k, n] of FIGURES.levels.phone.entries()) {
      const G = seamGaps(f, n), max = (xs) => Math.max(0, ...xs), over = (xs) => xs.filter((x) => x > 0.01).length;
      assert.ok(G.rest.length > 10, `${n}: found the seam (${G.rest.length} vertices)`);
      if (k === 0) {
        assert.ok(max(G.rest) <= LIMIT.near.restMax, `${n} rest gap ${(max(G.rest) * 100).toFixed(1)} cm`);
        for (const p of ['armUp60', 'armFwd70']) assert.ok(max(G[p]) <= LIMIT.near.posedMax, `${n} ${p} gap ${(max(G[p]) * 100).toFixed(1)} cm`);
      } else {
        assert.ok(over(G.rest) <= LIMIT.coarse.restOver1cm, `${n} rest: ${over(G.rest)} seam vertices over 1 cm`);
        for (const p of ['armUp60', 'armFwd70']) assert.ok(over(G[p]) <= LIMIT.coarse.posedOver1cm, `${n} ${p}: ${over(G[p])} over 1 cm`);
      }
    }
    f.dispose();
  });
}
