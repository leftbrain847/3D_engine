// The face's colour by region and its blotchiness, against webcam measurements of 596 people (data/face_colour_regions.json:
// MCD-rPPG, Egorov et al., ACM MM 2025, doi:10.1145/3746027.3758255, CC BY 4.0): under the eyes, the upper lip, the
// nasolabial area and the jaw differ from the cheek in a* and b* by each face's own draw of the measured spread
// (FACES.skin.regions, skinRegionDraws), through tints the shader lays over soft patches (FACE_RENDER.regions,
// face_skin.js skinSites); and the blood mottles at the measured a* SD per scale (FACE_RENDER.blotch, skinBlotch),
// measured here as the analysis measured it (tools/skin_blotch.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FACES, skinTone, linToLab, skinSiteDraws, skinRegionDraws, skinRegionOffset, skinBlotchSD, REGION_NAMES } from '../src/faces.js';
import { skinSites, skinBlotch, skinAlbedoAt, skinMasksAt, regionMiddle, faceSkinMaterial, REGION_ORDER, SITE_ORDER } from '../src/face_skin.js';
import { skinMaterial } from '../src/figures.js';
import { FACE_RENDER } from '../src/face_config.js';
import { fNjs, fNe, smooth } from '../src/face_shared.js';
import { lookSpec } from '../src/looks.js';
import { measureBands, sampleMap } from '../tools/skin_blotch.mjs';
import { pool, denoise, REGION_SRC, BLOTCH_BANDS } from '../tools/face_colour_regions.mjs';

const DATA = JSON.parse(readFileSync(new URL('../data/face_colour_regions.json', import.meta.url), 'utf8'));
const S = FACES.skin.regions, K = FACE_RENDER.measuredSpecular, P = DATA.percentiles;
const fmt = (a) => a.map((x) => x.toFixed(2)).join('/');
const q = (a, t) => { const s = [...a].sort((x, y) => x - y), i = t * (s.length - 1), j = Math.floor(i); return s[j] + (s[Math.min(j + 1, s.length - 1)] - s[j]) * (i - j); };
const labOf = (c) => linToLab(c.map((x) => x + K));
/** A skin at the population's own cheek L* (S.ref: the measured offsets apply unscaled). */
const LIGHT = skinTone(0.16, 0);

test('measured data: group statistics only, credited, every cell from at least 10 people, the rejected metrics named', () => {
  assert.match(DATA.source, /MCD-rPPG: Egorov et al\., ACM MM 2025, doi:10\.1145\/3746027\.3758255, licensed CC BY 4\.0/);
  const cells = [...Object.values(DATA.regions).flatMap((r) => [r.da, r.db]), ...Object.values(DATA.blotch).flatMap((c) => Object.values(c).flatMap((b) => [b.a, b.noise]))];
  for (const c of cells) {
    assert.deepEqual(Object.keys(c).sort(), ['n', ...P].sort(), 'only n and percentiles');
    assert.ok(c.n >= 10); for (let i = 1; i < P.length; i++) assert.ok(c[P[i - 1]] <= c[P[i]]);
  }
  for (const k of ['every dL*', 'left/right and symmetry metrics', 'blotchiness at 3-6 mm', 'age 25-34 cell']) assert.ok(DATA.rejected[k], k);
  assert.match(DATA.rejected['forehead, nose, chin against the cheek'], /ISSA/);
  // what the faces hold is the file's `used`, worked out from its own cells (sides pooled; blotch less its noise floor)
  for (const [k, names] of Object.entries(REGION_SRC)) for (const ch of ['da', 'db']) {
    assert.deepEqual(DATA.used.regions[k][ch], pool(names.map((r) => DATA.regions[r][ch])), `${k} ${ch}`);
    assert.deepEqual(S[k][ch], DATA.used.regions[k][ch], `FACES ${k} ${ch}`);
  }
  for (const b of BLOTCH_BANDS) {
    assert.deepEqual(DATA.used.blotch[b], pool(['cheek_l', 'cheek_r'].map((c) => denoise(DATA.blotch[c][b].a, DATA.blotch[c][b].noise))));
    assert.deepEqual(S.blotch[b], DATA.used.blotch[b]);
  }
  assert.deepEqual(S.q, P.map((p) => +p.slice(1) / 100));
  // the direction the study found: under the eyes less red and yellow, the upper lip redder, the jaw less red, the nasolabial area near the cheek
  const med = (k, c) => S[k][c][3];
  assert.ok(med('under_eye', 'da') < -1 && med('under_eye', 'db') < -1 && med('upper_lip', 'da') > 1 && med('jaw', 'da') < -2 && Math.abs(med('nasolabial', 'da')) < 1);
});

test('region draws come after the site draws in their stream: every face keeps its site draws', () => {
  for (const seed of [1, 7, 808, 123456]) {
    const sites = skinSiteDraws(seed), d = skinRegionDraws(seed), again = skinRegionDraws(seed);
    assert.deepEqual(d, again, 'deterministic');
    assert.deepEqual(Object.keys(d), [...REGION_NAMES, 'blotch']);
    const all = [...SITE_ORDER.flatMap((s) => sites[s]), ...REGION_NAMES.flatMap((k) => d[k]), d.blotch];
    assert.equal(new Set(all).size, all.length, 'fresh draws, none reused');
  }
  assert.deepEqual(skinRegionDraws(undefined).upper_lip, [0.5, 0.5]);
  assert.deepEqual(skinRegionOffset('jaw'), [S.jaw.da[3], S.jaw.db[3]], 'no seed: the median');
});

test('over many faces the drawn region tints reproduce the measured p25, p50, p75 (a*, b* against the cheek, rendered)', () => {
  const F = Array.from({ length: 3000 }, (_, i) => skinSites({ seed: i + 1, colors: { skin: LIGHT } }));
  assert.ok(Math.abs(F[0].lab.cheek[0] - S.ref) < 1.5, `the test skin's cheek L* ${F[0].lab.cheek[0].toFixed(1)} at the population's`);
  for (const k of REGION_ORDER) ['da', 'db'].forEach((ch, c) => {
    const v = F.map((s) => s.lab[k][c + 1] - s.lab.cheek[c + 1]), k0 = (F[0].lab.cheek[0] + 16) / (S.ref + 16);
    [0.25, 0.5, 0.75].forEach((t, j) => {
      const want = S[k][ch][2 + j] * k0;
      assert.ok(Math.abs(q(v, t) - want) < 0.35, `${k} ${ch} p${t * 100}: drawn ${q(v, t).toFixed(2)} vs measured ${want.toFixed(2)}`);
    });
  });
  assert.notDeepEqual(F[0].offset.upper_lip, F[1].offset.upper_lip, 'faces differ');
});

test("each region's rendered albedo against the cheek is the face's draw, computed as the shader does; its L* is the shader's own", () => {
  const SH = FACE_RENDER.siteShade;
  for (const m of [0.05, 0.3, 0.55, 0.76, 0.95]) for (const seed of [3, 41, 808, undefined]) for (const ue of [0, 0.4]) {
    const face = { seed, colors: { skin: skinTone(m, 0.2) }, values: { under_eye: ue } }, s = skinSites(face);
    // the mirror agrees with skinSites at the cheek and the ISSA sites' middles (young face: no aged colour)
    const cheek = skinAlbedoAt(face, [FACE_RENDER.sites.cheek.at[0], FACE_RENDER.sites.cheek.at[1], 0.2], SH.cheek, s.tint, s.tint);
    assert.ok(cheek.every((x, i) => Math.abs(x - s.albedo.cheek[i]) < 1e-9), 'the cheek: no region reaches it');
    for (const site of ['nose', 'chin']) {
      const a = skinAlbedoAt(face, [FACE_RENDER.sites[site].at[0], FACE_RENDER.sites[site].at[1], 0.2], SH[site], s.tint, s.tint);
      assert.ok(a.every((x, i) => Math.abs(x - s.albedo[site][i]) < 1e-9), `${site}: no region reaches it`);
    }
    const cl = labOf(s.albedo.cheek);
    for (const k of REGION_ORDER) {
      const at = regionMiddle(k), rendered = labOf(skinAlbedoAt(face, at, SH[k], s.tint, s.tint)), untinted = labOf(skinAlbedoAt(face, at, SH[k], s.tint));
      const d = [rendered[1] - cl[1], rendered[2] - cl[2]];
      assert.ok(d.every((x, i) => Math.abs(x - s.offset[k][i]) < 0.05), `melanin ${m} seed ${seed} ${k}: rendered ${fmt(d)} vs drawn ${fmt(s.offset[k])}`);
      assert.ok(Math.abs(rendered[0] - untinted[0]) < 0.05, `${k}: the tint leaves L* (${untinted[0].toFixed(2)} -> ${rendered[0].toFixed(2)})`);
      assert.deepEqual(s.offset[k], skinRegionOffset(k, skinRegionDraws(seed)[k], cl[0]), 'the draw, at this cheek L*');
    }
  }
});

test('the region patches: 1 at their middles, 0 at the cheek, the ISSA sites and each other; soft edges (no visible line)', () => {
  const others = { cheek: FACE_RENDER.sites.cheek.at, nose: FACE_RENDER.sites.nose.at, chin: FACE_RENDER.sites.chin.at, forehead: [0, 1.785] };
  for (const k of REGION_ORDER) {
    assert.equal(skinMasksAt(regionMiddle(k)).regions[k], 1, `${k} at its middle`);
    for (const [o, at] of Object.entries(others)) assert.equal(skinMasksAt([at[0], at[1], 0.2]).regions[k], 0, `${k} at the ${o}`);
    for (const j of REGION_ORDER) if (j !== k) assert.equal(skinMasksAt(regionMiddle(j)).regions[k], 0, `${k} at ${j}`);
    // the tint fades over at least 5 mm each way, so even a p5/p95 face's region changes by under 1.5 ΔE per mm at its edge
    const R = FACE_RENDER.regions[k]; assert.ok((R.r[1] - R.r[0]) / Math.max(...R.scale) >= 0.005, `${k} fade ${((R.r[1] - R.r[0]) * 1000).toFixed(1)} mm`);
  }
  for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) for (const m of [0.16, 0.76]) {
    const face = { seed, colors: { skin: skinTone(m, 0) } }, s = skinSites(face);
    for (const k of REGION_ORDER) {
      const [x0, y0] = FACE_RENDER.regions[k].at; let worst = 0;
      // the tint's ΔE against the untinted skin, sampled every 0.5 mm along both axes: its steepest change per mm
      for (const ax of [0, 1]) {
        let last = null;
        for (let t = -0.03; t <= 0.0301; t += 0.0005) {
          const p = ax ? [x0, y0 + t, 0.2] : [x0 + t, y0, 0.2];
          const a = labOf(skinAlbedoAt(face, p, FACE_RENDER.siteShade[k], s.tint, s.tint)), b = labOf(skinAlbedoAt(face, p, FACE_RENDER.siteShade[k], s.tint)), d = a.map((x, i) => x - b[i]);
          if (last) worst = Math.max(worst, Math.hypot(...d.map((x, i) => x - last[i])) / 0.5);
          last = d;
        }
      }
      assert.ok(worst < 1.5, `seed ${seed} melanin ${m} ${k}: the tint changes ${worst.toFixed(2)} ΔE per mm`);
    }
  }
});

test('deep skin keeps its warmth: no region turns ashy (chroma and hue near the cheek, even at the tails)', () => {
  for (const m of [0.6, 0.76, 0.9, 1]) for (let seed = 1; seed <= 150; seed++) {
    const s = skinSites({ seed, colors: { skin: skinTone(m, 0.15) } }), c = s.lab.cheek, Cc = Math.hypot(c[1], c[2]), hc = Math.atan2(c[2], c[1]);
    for (const k of REGION_ORDER) {
      const r = s.lab[k], C = Math.hypot(r[1], r[2]), h = Math.atan2(r[2], r[1]);
      assert.ok(C > 0.55 * Cc && Math.abs(h - hc) * 180 / Math.PI < 35, `melanin ${m} seed ${seed} ${k}: chroma ${C.toFixed(1)} vs cheek ${Cc.toFixed(1)}, hue ${(h * 180 / Math.PI).toFixed(0)} vs ${(hc * 180 / Math.PI).toFixed(0)}`);
    }
  }
  // and the offsets scale with the cheek's L* + 16 (reflectance ratios): a deep face's are smaller in CIELAB
  const deep = skinRegionOffset('jaw', [0.1, 0.1], 30), ref = skinRegionOffset('jaw', [0.1, 0.1]);
  assert.ok(Math.abs(deep[0] / ref[0] - 46 / (S.ref + 16)) < 1e-9);
});

test('the face shader takes the region tints and the blotch from skinSites and skinBlotch, and draws them by patch', () => {
  const face = { ...lookSpec('f_long_28') };
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, face, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  const U = m.userData.faceUniforms, s = skinSites(face), b = skinBlotch(face);
  REGION_ORDER.forEach((k, j) => assert.ok(U.fRegT.value[j].toArray().every((x, i) => Math.abs(x - s.tint[k][i]) < 1e-6), k));
  assert.ok(Math.abs(U.fBlotch.value.x - b.gain) < 1e-9 && U.fRed.value.toArray().every((x, i) => Math.abs(x - b.red[i]) < 1e-9));
  for (let j = 0; j < 4; j++) assert.match(sh.fragmentShader, new RegExp(`mix\\(vec3\\(1\\.0\\), fRegT\\[${j}\\], \\(1\\.0 - smoothstep`));
  assert.match(m.customProgramCacheKey(), /face-45/);
});

// ---- blotchiness --------------------------------------------------------------------------------------------------------
/** The face's a* map as the shader colours it at the cheek: the cheek's albedo × the melanin mottle × the blood's blotch. */
function aMap(face) {
  const s = skinSites(face), b = skinBlotch(face, FACE_RENDER, s), c = s.albedo.cheek, B = FACE_RENDER.blotch;
  const vis = 1 - (1 - smooth(0.02, 0.3, s.tone[0] * 0.3 + s.tone[1] * 0.55 + s.tone[2] * 0.15)) * FACE_RENDER.zones.dark; // the shader's on the melanin mottle
  return { b, map: sampleMap((p) => {
    const mm = (fNjs(p[0] * B.mottleCell + 3, p[1] * B.mottleCell + 3, p[2] * B.mottleCell + 3) - 0.5) * vis, n = fNe(p[0] * B.cell + b.offset[0], p[1] * B.cell + b.offset[1], p[2] * B.cell + b.offset[2]) - 0.5;
    return labOf(c.map((x, i) => x * (1 + b.red[i] * b.gain * n + b.mel[i] * mm)))[1];
  }) };
}

test('blotchiness: each face draws its own from the measured spread (6-12 and 12-24 mm), the median face at the median', () => {
  const u = Array.from({ length: 1000 }, (_, i) => skinRegionDraws(i + 1).blotch), sd = u.map((x) => skinBlotchSD(x));
  [0.25, 0.5, 0.75].forEach((t, j) => BLOTCH_BANDS.forEach((band, k) => {
    const want = S.blotch[band][2 + j]; assert.ok(Math.abs(q(sd.map((x) => x[k]), t) - want) < 0.1 * want, `${band} p${t * 100} ${q(sd.map((x) => x[k]), t).toFixed(3)} vs ${want}`);
  }));
  // the blood's direction: one unit is one a* at the cheek; the melanin mottle leaves a* alone
  const face = { seed: 5, colors: { skin: LIGHT } }, s = skinSites(face), b = skinBlotch(face), c = s.albedo.cheek, L0 = labOf(c), e = 1e-3;
  const da = labOf(c.map((x, i) => x * (1 + e * b.red[i])))[1] - L0[1], dm = labOf(c.map((x, i) => x * (1 + e * b.mel[i]))).map((x, i) => x - L0[i]);
  assert.ok(Math.abs(da / e - 1) < 0.01, `a* per unit ${(da / e).toFixed(3)}`);
  assert.ok(Math.abs(dm[1] / e) < 0.01 && dm[0] / e > 1, 'the melanin mottle: L*, not a*');
});

test('blotchiness measured on the head in mm as the study did: what skinBlotch expects, near the drawn SD at 6-12 and 12-24 mm; smooth, not grain; not a pattern', () => {
  const T = FACE_RENDER.blotch.texture, bands = ['3-6', '6-12', '12-24'], ratio = [[], [], []], maps = [];
  for (let i = 0; i < 14; i++) {
    const face = { seed: 101 + i * 37, colors: { skin: skinTone(0.1 + 0.05 * (i % 5), 0) } }, { b, map } = aMap(face), m = measureBands(map), u = Math.sqrt(b.fixed[1]) / T[1]; // a* per unit of the texture's shade
    // the detail texture's own shade (tools/skin_blotch.mjs measured it on the head's frontal map) adds in quadrature
    bands.forEach((band, j) => ratio[j].push(Math.sqrt((m[band][0] ** 2 + m[band][1] ** 2) / 2 + (u * T[j]) ** 2) / b.expect[j]));
    maps.push(map);
  }
  const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  // the map, measured in the two cheek windows, gives what skinBlotch set the weight for (each face's windows scatter: pooled over 14)
  bands.forEach((band, j) => assert.ok(rms(ratio[j]) > 0.85 && rms(ratio[j]) < 1.15, `${band} mm: measured / expected ${rms(ratio[j]).toFixed(2)}`));
  // and over 1000 faces that is the measured spread: value noise can't make the 12-24 band as small against the 6-12 as
  // measured, and the detail texture's shade alone gives 12-24 mm about p35 (FACE_RENDER.blotch): the weight balances the
  // two bands, so 6-12 reads up to a fifth under and 12-24 a fifth over from the median up; under it, 12-24 stays at the texture's floor
  const E = Array.from({ length: 1000 }, (_, i) => skinBlotch({ seed: i + 1, colors: { skin: LIGHT } }));
  [['6-12mm', 1], ['12-24mm', 2]].forEach(([band, j]) => [0.25, 0.5, 0.75].forEach((t, k) => {
    const got = q(E.map((e) => e.expect[j]), t), want = S.blotch[band][2 + k], floor = Math.sqrt(E[0].fixed[j]);
    if (j === 2 && t === 0.25) assert.ok(got < Math.hypot(want, floor) * 1.1, `${band} p25 ${got.toFixed(3)}: the texture's floor ${floor.toFixed(3)} and little more`);
    else assert.ok(Math.abs(got / want - 1) < 0.25, `${band} p${t * 100}: ${got.toFixed(3)} vs measured ${want}`);
  }));
  // smooth: no more fine grain (3-6 mm, the camera's limit) than mottle
  assert.ok(rms(E.map((e) => e.expect[0] / e.expect[1])) < 1.15, 'not grain');
  // not a pattern: the map doesn't repeat (no correlation at lags past a blotch), and every face has its own
  const W = 180, H = 240, z = (m) => { const mu = m.reduce((s, x) => s + x, 0) / m.length; return m.map((x) => x - mu); };
  const corr = (a, b) => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return ab / Math.sqrt(aa * bb); };
  const m0 = z(maps[0]);
  for (const lag of [20, 30, 45, 60]) for (const [dx, dy] of [[lag, 0], [0, lag], [lag, lag]]) {
    const a = [], b = []; for (let y = 0; y + dy < H; y++) for (let x = 0; x + dx < W; x++) { a.push(m0[y * W + x]); b.push(m0[(y + dy) * W + x + dx]); }
    assert.ok(Math.abs(corr(a, b)) < 0.15, `lag ${dx},${dy} mm: ${corr(a, b).toFixed(2)}`);
  }
  assert.ok(Math.abs(corr(z(maps[0]), z(maps[1]))) < 0.15, 'two faces, two patterns');
});
