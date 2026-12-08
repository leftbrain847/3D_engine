// The render pipeline keeps colour: the lab's neutral tone curve (src/tone.js) and each rig's metered exposure
// (LAB.lights exp) map the colour card's reflectances back to their published Lab, and the skin's cheek (its albedo as
// the face shader gives it, face_skin.js skinSites, plus its measured specular) back to its ISSA value. A JS mirror of
// the curve; tools/colour_check.mjs reads the same from real renders (data/colour_check.json, checked below).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TONE, neutralTone, neutralToneGLSL, installNeutralTone, customToneOutput } from '../src/tone.js';
import { COLOUR_CARD, cardPatches, scoreCard, deltaE2000 } from '../src/colour_card.js';
import { linToLab } from '../src/faces.js';
import { skinSites } from '../src/face_skin.js';
import { FACE_RENDER } from '../src/face_config.js';
import { LAB } from '../tools/lab_state.js';
import { LOOKS } from '../src/looks.js';

const ISSA = JSON.parse(readFileSync(new URL('../data/skin_measured.json', import.meta.url), 'utf8'));
const CHECK = JSON.parse(readFileSync(new URL('../data/colour_check.json', import.meta.url), 'utf8'));

test('neutral tone: colour passes unchanged below the knee; highlights roll off, monotonic, never past white', () => {
  for (const c of [[0.02, 0.05, 0.1], [0.3, 0.2, 0.15], [0.79, 0.5, 0.2]]) assert.deepEqual(neutralTone(c), c);
  let prev = 0;
  for (let x = 0; x <= 20; x += 0.05) { const y = neutralTone([x, x, x])[0]; assert.ok(y >= prev - 1e-12 && y <= 1, `${x}`); prev = y; }
  assert.ok(neutralTone([0.95, 0.95, 0.95])[0] > 0.84, 'the card white (0.9) still reads near white');
  const hot = neutralTone([4, 1, 0.5]); assert.ok(Math.max(...hot) <= 1 && hot[2] / hot[0] > 2 * (0.5 / 4), 'a bright saturated colour heads toward white');
  // Khronos's reference offset (F0 4%) when asked for
  assert.ok(Math.abs(neutralTone([0.3, 0.3, 0.3], { ...TONE, offset: 0.04 })[0] - 0.26) < 1e-9);
  const g = neutralToneGLSL(); assert.ok(g.includes('toneMappingExposure') && g.includes(TONE.start.toFixed(5)));
});

test('neutral tone: installed as three\'s CustomToneMapping, and the composer\'s output pass honours it', () => {
  assert.ok(installNeutralTone());
  assert.ok(THREE.ShaderChunk.tonemapping_pars_fragment.includes('neutral tone (src/tone.js)'));
  assert.ok(installNeutralTone(), 'idempotent');
  const p = customToneOutput(new OutputPass());
  assert.ok(p.material.fragmentShader.includes('CUSTOM_TONE_MAPPING'));
  assert.equal(LAB.techniques.tone.def, 'neutral', 'the lab judges colour on the neutral curve by default');
});

/** Rendered Lab of a Lambertian reflectance facing the camera under a metered rig: the meter makes its irradiance 1. */
const render = (albedo, exp = 1) => linToLab(neutralTone(albedo.map((x) => x * exp)));

test('the pipeline mirror: the card reads back within tolerance (median dE2000 and skin patches)', () => {
  const ps = cardPatches(), score = (exp) => scoreCard(ps.map((p) => ({ name: p.name, lab: render(p.albedo, exp) })));
  const exact = score(1); // at the grey card's exposure
  assert.ok(exact.median < 0.5 && exact.skinMax < 0.5, `median dE ${exact.median.toFixed(2)}: only the white patch is past the knee`);
  assert.ok(exact.dE[18] < COLOUR_CARD.tolerance.median, `white 9.5 rolls off by dE ${exact.dE[18].toFixed(2)}`);
  const biased = score(LAB.exposure.bias); // the lab's portrait bias under the card
  assert.ok(biased.median < COLOUR_CARD.tolerance.median && biased.skinMax < COLOUR_CARD.tolerance.skin, `with the bias: median ${biased.median.toFixed(2)}, skin ${biased.skinMax.toFixed(2)}`);
  // the old default (AgX at exposure 1) failed this: tools/colour_check.mjs measured a median of 5.4 under the studio rig
});

test('the pipeline mirror: each stock look\'s cheek (albedo + measured specular) comes back as it went in', () => {
  const k = FACE_RENDER.measuredSpecular;
  for (const L of LOOKS) {
    const spec = JSON.parse(readFileSync(new URL(`../designs/looks/${L.id}.json`, import.meta.url), 'utf8')).spec, s = skinSites(spec);
    const want = s.lab.cheek, got = render(s.albedo.cheek.map((x) => x + k));
    assert.ok(deltaE2000(want, got) < 0.5, `${L.id}: ${got.map((x) => x.toFixed(1))} vs ${want.map((x) => x.toFixed(1))}`);
  }
});

test('the rendered card and cheek (tools/colour_check.mjs, recorded in data/colour_check.json) are within tolerance', () => {
  // the record is of the settings now in the repo: rerun `node tools/colour_check.mjs --save` after changing any of them
  const now = { tone: LAB.techniques.tone.def, TONE, bias: LAB.exposure.bias, camera: Object.fromEntries(Object.entries(LAB.lights).map(([k, l]) => [k, { exp: l.exp ?? 1, wb: l.wb ?? [1, 1, 1] }])), wrap: FACE_RENDER.wrap, sss: FACE_RENDER.sss };
  assert.deepEqual(CHECK.settings, JSON.parse(JSON.stringify(now)), 'data/colour_check.json is stale: rerun node tools/colour_check.mjs --save');
  for (const rig of CHECK.judged) {
    const r = CHECK.card[rig];
    assert.ok(r.median < COLOUR_CARD.tolerance.median, `${rig}: card median dE ${r.median}`);
    assert.ok(r.skinMax < COLOUR_CARD.tolerance.skin, `${rig}: skin patches dE up to ${r.skinMax}`);
  }
  // the light-skinned look's cheek in the studio rig lands among measured light-skinned cheeks (ISSA's caucasian group,
  // COLOUR_CARD.check.range)
  const C = COLOUR_CARD.check, G = ISSA.groups[C.group].cheek.lab, [lo, hi] = C.range.map((q) => G[q]);
  assert.deepEqual(Object.keys(CHECK.cheeks), C.looks);
  for (const [id, lab] of Object.entries(CHECK.cheeks)) {
    for (let i = 0; i < 3; i++) assert.ok(lab[i] >= lo[i] && lab[i] <= hi[i], `${id} cheek ${lab} outside ${lo} .. ${hi}`);
  }
});
