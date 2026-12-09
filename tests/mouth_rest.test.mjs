// The resting mouth on all ten looks (src/looks.js), baked as the close-up lab bakes them (face_render.js bakeFace):
// - no dark band under the lower lip: the face shader's mouth lining (face_lips.js mouthLining) paints none of the skin
//   the camera sees past the closed lips' line (it painted the lower lip's down-facing underside and the mentolabial
//   fold near black, triangle by triangle: a jagged stripe);
// - not pursed: in profile the line where the lips meet sits behind the lower lip's front (the aged upper lip's drape
//   hung its edge over the lower lip: a beak), and the white-norm looks' lips sit behind Ricketts' E-line;
// - not pursed in profile either: the upper lip leads the lower by ~2 mm, not 6-8 (the aged looks' chins sat ~16 mm
//   behind the lips, so the mouth stood out in a snout), and the white-norm looks' soft chins stand out of the profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, skinMaterial } from '../src/figures.js';
import { bakeFace, faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { mouthLining, lipsGlsl } from '../src/face_lips.js';
import { seamAttribute } from '../src/expressions.js';
import { LOOKS } from '../src/looks.js';
import { footballKit } from '../kits/football/index.js';

/**
 * band: the lining a visible face triangle under the lower lip (rest |x| under `width` m) may take past `from` (m, rest)
 * below the lip line. recess: the least (m) the
 * lower lip's front stands ahead of the lips' meeting at the middle. eline: Ricketts' adult norms, lips to the nose-tip
 * to chin line (mm, + ahead): upper -4 ± 2, lower -2 ± 2 (Ricketts 1968, Am J Orthod 54:272; they retrude with age),
 * for the looks fitted to a white norm (the only population those numbers are for); allowed up to the mean + `sd` sds.
 * Looks `old` years or more use the same line's norms at ~61 (Garib et al. 2021, J Appl Oral Sci 29:e20210199: 21
 * white Brazilians with normal occlusion followed from 17.6 to 61.3 years; upper -7.4 ± 3.3, lower -4.8 ± 2.8 mm).
 * lead: how far (mm, rest z) the upper lip's front stands ahead of the lower's, on all ten looks: [least, most]. Both
 * norms put the upper lip ~2 mm further behind the E-line than the lower (Ricketts 2; Garib 2.6 at 61), and Legan and
 * Burstone's ~1 mm ahead of the subnasale-to-chin line (3 ± 1 against 2 ± 1, tools/head_measure.js), so in a near
 * vertical profile the upper lip leads by ~1-3 mm; the band's width is a judgment (the lower-lip-forward black and
 * East Asian norms included), not a published sd.
 * chin: the soft chin (the most forward point 25-70 mm under the lips' line) stands out of the profile: it lies at least
 * `chin` m inside that window (a chin that only recedes from the lower lip has its "most forward point" at the
 * window's top), for the white-norm looks.
 */
const MOUTH_REST = { width: 0.021, band: 0.05, from: FACE_RENDER.mouthClosed.shelf[3], recess: 0.0002, lead: [-1, 4], chin: 0.002,
  eline: { upper: [-4, 2], lower: [-2, 2], old: 55, aged: { upper: [-7.4, 3.3], lower: [-4.8, 2.8] }, sd: 2, norms: ['naw_m', 'naw_f'] } };

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const lookSpec = async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url))).spec;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** The shaped face's front surface z at (x, y) (m): the most forward hit straight along -z, over triangles `tris`. */
function frontZ(P, tris, x, y) {
  let best = -Infinity;
  for (const [a, b, c] of tris) {
    const ax = P.getX(a), ay = P.getY(a), bx = P.getX(b), by = P.getY(b), cx = P.getX(c), cy = P.getY(c);
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-14) continue;
    const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    best = Math.max(best, u * P.getZ(a) + v * P.getZ(b) + w * P.getZ(c));
  }
  return best;
}

const baked = (async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false }), out = [];
  for (const L of LOOKS) { const spec = await lookSpec(L.id); out.push({ L, g: bakeFace(assets, spec, spec).body }); }
  return out;
})();

test('no dark band under the lower lip: the closed mouth\'s lining paints none of the visible skin past the line (ten looks)', async () => {
  const MC = FACE_RENDER.mouthClosed, y0 = FACE_RENDER.mouth[5], worst = {};
  for (const { L, g } of await baked) {
    const R = g.attributes.frest, P = g.attributes.position, I = g.index.array; let w = 0, n = 0;
    for (let t = 0; t < I.length; t += 3) {
      const ids = [I[t], I[t + 1], I[t + 2]], r = ids.map((i) => [R.getX(i), R.getY(i), R.getZ(i)]), p = ids.map((i) => [P.getX(i), P.getY(i), P.getZ(i)]);
      const q = [0, 1, 2].map((k) => (r[0][k] + r[1][k] + r[2][k]) / 3), X = Math.abs(q[0]); if (q[2] < 0.12 || X > MOUTH_REST.width || q[1] > y0) continue;
      const lineD = Math.abs(q[1] - y0 - MC.curve * X * X); if (lineD < MOUTH_REST.from) continue;
      if (unit(cross(sub(p[1], p[0]), sub(p[2], p[0])))[2] < 0.1) continue; // the shaped triangle faces the camera
      const k = mouthLining(q, unit(cross(sub(r[1], r[0]), sub(r[2], r[0]))), lineD, 1); n++;
      w = Math.max(w, k);
    }
    assert.ok(n > 50, `${L.id}: skin under the lower lip found (${n} triangles)`);
    worst[L.id] = +w.toFixed(3);
    assert.ok(w <= MOUTH_REST.band, `${L.id}: lining ${w.toFixed(2)} on visible skin ${(MOUTH_REST.from * 1000).toFixed(1)}+ mm under the line`);
  }
  console.log('worst lining under the lower lip', worst);
  // the shader uses the same formula
  assert.match(lipsGlsl(), /float fMouthLining\(vec3 q, vec3 n, float lineD, float shut\)/);
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, colors: {}, values: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  assert.ok(sh.fragmentShader.includes('fMouth = fMouthLining(q, fNrm, fLineD, fShut);'), 'the face shader takes its lining from fMouthLining');
  assert.match(m.customProgramCacheKey(), /face-42/);
});

test('not pursed: the lips meet behind the lower lip\'s front, and the white-norm looks\' lips sit behind the E-line', async () => {
  const E = MOUTH_REST.eline, rows = [];
  for (const { L, g } of await baked) {
    const R = g.attributes.frest, P = g.attributes.position, I = g.index.array, seam = seamAttribute(g).array;
    let sy = 0, ns = 0; for (let i = 0; i < R.count; i++) if (seam[i] && Math.abs(R.getX(i)) < 0.002) { sy += P.getY(i); ns++; }
    const st = sy / ns, tris = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2]; if (R.getZ(a) < 0.1) continue;
      if (Math.min(Math.abs(P.getX(a)), Math.abs(P.getX(b)), Math.abs(P.getX(c))) > 0.003 || Math.abs(P.getY(a) - st) > 0.08) continue;
      tris.push([a, b, c]);
    }
    const prof = []; for (let k = -280; k <= 280; k++) { const y = st + k * 0.00025, z = frontZ(P, tris, 0, y); if (z > -1) prof.push([y - st, z]); }
    const top = (a, b) => prof.filter(([d]) => d > a && d < b).reduce((m, p) => (p[1] > m[1] ? p : m), [0, -Infinity]);
    const zS = frontZ(P, tris, 0, st), ls = top(0.0005, 0.0105), li = top(-0.0125, -0.0005), nose = top(0.02, 0.06), chin = top(-0.07, -0.025);
    const recess = li[1] - zS, lead = (ls[1] - li[1]) * 1000;
    // how far (mm) a profile point stands ahead of the nose-tip to chin line, across the line
    const ahead = (p) => { const dy = chin[0] - nose[0], dz = chin[1] - nose[1], zLine = nose[1] + dz * (p[0] - nose[0]) / dy; return (p[1] - zLine) * Math.abs(dy) / Math.hypot(dy, dz) * 1000; };
    rows.push(`${L.id} recess ${(recess * 1000).toFixed(1)} mm, lead ${lead.toFixed(1)} mm, E-line ${ahead(ls).toFixed(1)}/${ahead(li).toFixed(1)} mm, chin at ${(chin[0] * 1000).toFixed(1)} mm`);
    assert.ok(lead >= MOUTH_REST.lead[0] && lead <= MOUTH_REST.lead[1], `${L.id}: the upper lip leads the lower by ${lead.toFixed(1)} mm (pursed past ${MOUTH_REST.lead[1]})`);
    assert.ok(recess >= MOUTH_REST.recess, `${L.id}: the lower lip's front ${(recess * 1000).toFixed(2)} mm ahead of where the lips meet (a beak: pursed)`);
    if (E.norms.includes(L.norm)) {
      const N = L.age >= E.old ? E.aged : E;
      assert.ok(chin[0] < -0.025 - MOUTH_REST.chin, `${L.id}: no soft chin stands out (the profile only recedes under the lower lip)`);
      assert.ok(ahead(ls) <= N.upper[0] + E.sd * N.upper[1], `${L.id}: upper lip ${ahead(ls).toFixed(1)} mm against the E-line`);
      assert.ok(ahead(li) <= N.lower[0] + E.sd * N.lower[1], `${L.id}: lower lip ${ahead(li).toFixed(1)} mm against the E-line`);
    }
  }
  console.log(rows.join('\n'));
});
