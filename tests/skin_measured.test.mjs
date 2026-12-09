// Skin colour against measured human skin (data/skin_measured.json: the International Skin Spectra Archive, Xiao et
// al., Scientific Data 2025, doi:10.1038/s41597-025-04857-5): the rendered cheek's diffuse albedo (face_skin.js
// skinSites: the tone the face shader gets, × the texture's shade and the cheek's blood; read with the specular the
// archive's readings include, FACE_RENDER.measuredSpecular) lies inside the measured
// p10-p90 of the matching groups, and the forehead, nose, chin, neck and hands differ from the cheek by the measured
// within-person spread, drawn per face (FACES.skin.sites), through tints the shader applies; drawn faces reproduce the
// groups' cheek p25-p75 (melanin, undertone, redness and yellowness spreads: tools/fit_skin_spread.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FACES, faceSpec, skinTone, skinSiteOffset, linToLab, labToLin } from '../src/faces.js';
import { skinSites, SITE_ORDER, faceSkinMaterial } from '../src/face_skin.js';
import { skinMaterial, FIGURES } from '../src/figures.js';
import { FACE_RENDER } from '../src/face_config.js';
import { LOOKS, lookSpec } from '../src/looks.js';
import { SKIN_MATCH, drawn, target } from '../tools/fit_skin_spread.mjs';

const DATA = JSON.parse(readFileSync(new URL('../data/skin_measured.json', import.meta.url), 'utf8'));
const G = DATA.groups;
/** Our profiles and the ISSA groups nearest them (latino and pacific have none: the archive has no such group; east_african is held to african). */
const MATCH = { ...SKIN_MATCH, east_african: ['african'] };
const SITE_KEY = { forehead: 'forehead', nose: 'nose_tip', chin: 'chin', neck: 'neck', hand: 'hand_back' };
const within = (x, lo, hi, slack = 0) => x >= lo - slack && x <= hi + slack;
const fmt = (a) => a.map((x) => x.toFixed(1)).join('/');
/** Inside a group's p10-p90 in each of L*, a*, b* and (albedo) each albedo channel (slack in L*a*b* units, and × for albedo; the archive's percentiles are per channel, so a light face at L* p90 can pass its red channel's p90). */
function inGroup(s, g, slack = 0, albedo = true) {
  const c = G[g].cheek;
  return [0, 1, 2].every((i) => within(s.lab.cheek[i], c.lab.p10[i], c.lab.p90[i], slack))
    && (!albedo || [0, 1, 2].every((i) => within(s.measured.cheek[i], c.albedo.p10[i] * (1 - slack / 50), c.albedo.p90[i] * (1 + slack / 50))));
}

test('measured data: group statistics only, credited, every cell from at least 10 people', () => {
  assert.match(DATA.source, /Xiao et al\., Scientific Data 2025, doi:10\.1038\/s41597-025-04857-5/);
  for (const [g, sites] of Object.entries(G)) for (const [s, c] of Object.entries(sites)) {
    assert.deepEqual(Object.keys(c).sort(), ['albedo', 'lab', 'n'], `${g} ${s}: only n and percentiles`);
    assert.ok(c.n >= 10, `${g} ${s} n ${c.n}`);
    for (const k of ['albedo', 'lab']) for (let i = 0; i < 3; i++) assert.ok(c[k].p10[i] <= c[k].p50[i] && c[k].p50[i] <= c[k].p90[i]);
  }
  // the Lab helpers agree with the archive's own albedo -> Lab (each group's p50 cheek; percentiles are per channel, so only roughly)
  for (const [g, s] of Object.entries(G)) { const l = linToLab(s.cheek.albedo.p50); assert.ok(l.every((x, i) => Math.abs(x - s.cheek.lab.p50[i]) < 2.0), `${g} ${fmt(l)} vs ${fmt(s.cheek.lab.p50)}`); }
  const c = [0.3, 0.2, 0.1], r = labToLin(linToLab(c)); assert.ok(r.every((x, i) => Math.abs(x - c[i]) < 1e-6));
});

test("each profile's typical face has a cheek inside its measured groups' p10-p90 (L*a*b* and albedo)", () => {
  for (const [p, groups] of Object.entries(MATCH)) {
    const P = FACES.profiles[p], s = skinSites({ colors: { skin: skinTone(P.melanin[0], P.undertone[0]) } });
    for (const g of groups) assert.ok(inGroup(s, g), `${p} cheek ${fmt(s.lab.cheek)} outside ${g} ${fmt(G[g].cheek.lab.p10)} .. ${fmt(G[g].cheek.lab.p90)}`);
  }
});

test("drawn faces reproduce the measured spread: 500 seeds per profile give the groups' cheek p25, p50, p75 (L*, a*, b*)", () => {
  // a profile with two groups (east_asian, mediterranean) against their n-weighted percentiles (tools/fit_skin_spread.mjs)
  const tol = [2.0, 1.0, 1.0];
  for (const p of Object.keys(SKIN_MATCH)) {
    const d = drawn(p);
    ['p25', 'p50', 'p75'].forEach((k, j) => {
      const t = target(p, k);
      assert.ok(d[j].every((x, c) => Math.abs(x - t[c]) <= tol[c]), `${p} ${k}: drawn ${fmt(d[j])} vs measured ${fmt(t)}`);
    });
    const iqr = (c) => d[2][c] - d[0][c], want = (c) => target(p, 'p75')[c] - target(p, 'p25')[c];
    for (let c = 0; c < 3; c++) assert.ok(iqr(c) > 0.7 * want(c) && iqr(c) < 1.3 * want(c), `${p} IQR ${'Lab'[c]} ${iqr(c).toFixed(1)} vs ${want(c).toFixed(1)}`);
  }
});

test('the ten looks: pinned skin matches the ramp, each cheek inside its group, light skin not orange and deep skin not ashen', () => {
  for (const L of LOOKS) {
    const spec = JSON.parse(readFileSync(new URL(`../designs/looks/${L.id}.json`, import.meta.url), 'utf8')).spec, fresh = lookSpec(L);
    assert.equal(spec.colors.skin, fresh.colors.skin, `${L.id}: designs/looks pins the current ramp's skin`);
    assert.equal(spec.colors.lips, fresh.colors.lips, `${L.id}: and its lips`);
    const s = skinSites(spec), groups = MATCH[L.profile];
    // in L*a*b* (aged looks, × sag: greyer, held to the pooled range with a little slack)
    if (groups) assert.ok(groups.some((g) => inGroup(s, g, 1, false)), `${L.id} cheek ${fmt(s.lab.cheek)} outside ${groups.join(', ')}`);
    // every look, latino included (no measured group): hue between pink-beige and warm brown (ISSA group medians 48-62 deg), chroma of real skin (not grey, not orange)
    const [, a, b] = s.lab.cheek, hue = Math.atan2(b, a) * 180 / Math.PI, C = Math.hypot(a, b);
    assert.ok(hue > 30 && hue < 70 && C > 12 && C < 26, `${L.id} hue ${hue.toFixed(0)} chroma ${C.toFixed(1)}`);
  }
});

test('the ramp: light to deep, the fair end a pinkish beige inside caucasian p90, the deep end darker than the archive (a guess)', () => {
  const lab = (m, u = 0) => skinSites({ colors: { skin: skinTone(m, u) } }).lab.cheek;
  for (let k = 0; k < 10; k++) assert.ok(lab(k / 10)[0] > lab((k + 1) / 10)[0], `L* falls with melanin at ${k / 10}`);
  const fair = lab(0), deep = lab(1);
  assert.ok(fair[0] > 63 && fair[0] <= G.caucasian.cheek.lab.p90[0] + 1, `fair L* ${fair[0].toFixed(1)}`);
  assert.ok(fair[2] < G.caucasian.cheek.lab.p90[2] && fair[1] / fair[2] > 0.8, `fair b* ${fair[2].toFixed(1)} a/b ${(fair[1] / fair[2]).toFixed(2)}: pinkish, not peach`);
  assert.ok(deep[0] < G.african.cheek.lab.p10[0] - 5, `deep L* ${deep[0].toFixed(1)} below the archive's p10 (real skin goes darker)`);
  assert.ok(Math.hypot(deep[1], deep[2]) > 8, `deep skin keeps its warmth: chroma ${Math.hypot(deep[1], deep[2]).toFixed(1)}`);
});

test('site offsets: the measured within-person spread, drawn per face', () => {
  // FACES.skin.sites holds ISSA's within-person site-minus-cheek percentiles: deep = the african group's, light = all groups pooled
  const S = FACES.skin.sites, O = DATA.site_offsets, P = ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95'];
  assert.ok(Math.abs(S.at[0] - G.african.cheek.lab.p50[0]) < 0.1);
  for (const [site, key] of Object.entries(SITE_KEY)) for (let c = 0; c < 3; c++) {
    assert.deepEqual(S[site].deep[c], P.map((k) => O.african[key].dlab[k][c]), `${site} deep`);
    assert.deepEqual(S[site].light[c], P.map((k) => O.all[key].dlab[k][c]), `${site} light`);
  }
  // each face draws its own: faces differ, and over 500 light-skinned faces each site's offsets have the pooled IQR
  const F = Array.from({ length: 500 }, (_, i) => skinSites(faceSpec(i, { profile: 'european', age: 25 })));
  assert.notDeepEqual(F[0].offset.forehead, F[1].offset.forehead);
  const q = (a, t) => { const s = [...a].sort((x, y) => x - y); return s[Math.round(t * (s.length - 1))]; };
  for (const [site, key] of Object.entries(SITE_KEY)) for (let c = 0; c < 3; c++) {
    const v = F.map((f) => f.offset[site][c]), lo = O.all[key].dlab.p25[c], hi = O.all[key].dlab.p75[c];
    assert.ok(Math.abs(q(v, 0.25) - lo) < 0.6 && Math.abs(q(v, 0.75) - hi) < 0.6, `${site} ${'Lab'[c]} IQR ${q(v, 0.25).toFixed(1)}..${q(v, 0.75).toFixed(1)} vs ${lo}..${hi}`);
  }
  // and the rendered sites carry them: each site minus the cheek is the face's drawn offset
  for (const m of [0.1, 0.3, 0.55, 0.76, 0.9]) for (const seed of [1, 2, undefined]) {
    const s = skinSites({ seed, colors: { skin: skinTone(m, 0.2) } });
    for (const site of SITE_ORDER) {
      const got = s.lab[site].map((x, i) => x - s.lab.cheek[i]);
      assert.ok(got.every((x, i) => Math.abs(x - s.offset[site][i]) < 0.3), `melanin ${m} ${site}: ${fmt(got)} vs drawn ${fmt(s.offset[site])}`);
      if (seed === undefined) assert.deepEqual(s.offset[site], skinSiteOffset(site, s.lab.cheek[0]), 'no seed: the median face');
    }
  }
});

test('the face shader takes its tone and site tints from skinSites, and applies them by site', () => {
  const face = { ...lookSpec('m_office_34') };
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, face, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  const U = m.userData.faceUniforms, s = skinSites(face);
  assert.ok(U.fTone.value.toArray().every((x, i) => Math.abs(x - s.tone[i]) < 1e-6));
  SITE_ORDER.forEach((k, j) => assert.ok(U.fSiteT.value[j].toArray().every((x, i) => Math.abs(x - s.tint[k][i]) < 1e-6), k));
  for (let j = 0; j < 5; j++) assert.match(sh.fragmentShader, new RegExp(`fSiteT\\[${j}\\]`));
  assert.match(sh.fragmentShader, /float chinZ = /); assert.match(sh.fragmentShader, /float neckZ = /); assert.match(sh.fragmentShader, /float handZ = smoothstep/);
  assert.match(m.customProgramCacheKey(), /face-45/);
  // a reading includes the skin's own specular once (its F0): the diffuse albedo is the reading less it
  assert.ok(Math.abs(FACE_RENDER.measuredSpecular - 0.04 * FIGURES.skin.spec) < 1e-9);
  assert.ok(s.measured.cheek.every((x, i) => Math.abs(x - s.albedo.cheek[i] - FACE_RENDER.measuredSpecular) < 1e-12));
});
