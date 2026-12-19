// The skin-appearance sliders (FACE_RENDER.phys; src/skin_layers.js; Design → Skin): each one's default reproduces
// today's uniforms exactly, its range stays within its cited range (sources in src/face_config.js), and moving it
// changes its uniform by the expected amount with the related sliders away from default, on a loaded look, after a
// rebuild (the material made again from the spec) and after the spec's save round trip (clampCharacter, JSON).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { faceTone } from '../src/face_skin.js';
import { shiftTone, lin } from '../src/face_shared.js';
import { layerTint, layerReflectance } from '../src/skin_layers.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { clampCharacter } from '../src/character_spec.js';

const P = FACE_RENDER.phys, G = FACE_RENDER.gloss;
const LOOKS_DIR = new URL('../designs/looks/', import.meta.url);
const looks = readdirSync(LOOKS_DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, LOOKS_DIR), 'utf8')).spec);
const look = looks.find((s) => s.id === 'look-f_long_28') || looks[0];
const IDS = ['skin_scatter', 'skin_red_reach', 'skin_melanin', 'skin_blood', 'skin_oxy', 'skin_spec_tzone', 'skin_rough_tzone', 'skin_spec_cheek',
  'skin_rough_cheek', 'skin_spec_rest', 'skin_rough_rest', 'skin_oil'];
const ctl = (id) => CHARACTER_CONTROLS.find((c) => c.id === id);
const CITED = { skin_scatter: P.scatter.cited, skin_red_reach: P.redReach.cited, skin_oxy: P.oxy.cited, skin_spec_tzone: P.spec.cited, skin_spec_cheek: P.spec.cited,
  skin_spec_rest: P.spec.cited, skin_rough_tzone: P.rough.cited, skin_rough_cheek: P.rough.cited, skin_rough_rest: P.rough.cited, skin_oil: P.oil.cited };
const TODAY = { skin_scatter: 1, skin_red_reach: 0.436, skin_melanin: 1, skin_blood: 1, skin_oxy: 0.75, skin_spec_tzone: 1, skin_spec_cheek: 1, skin_spec_rest: 1,
  skin_rough_tzone: G.tzone, skin_rough_cheek: G.cheek, skin_rough_rest: G.m, skin_oil: 1 };
const mat = (face, lobes = true) => faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, face, (t, n, u, o) => skinMaterial(new THREE.Texture(), null, undefined, o), { lobes });
const uni = (face) => mat(face).userData.faceUniforms;
const withV = (face, v) => ({ ...face, values: { ...face.values, ...v } });
const arr = (u) => (u.value.toArray ? u.value.toArray() : u.value);
const close = (a, b, eps = 1e-9, msg = '') => [a].flat().forEach((x, i) => assert.ok(Math.abs(x - [b].flat()[i]) <= eps, `${msg} ${x} vs ${[b].flat()[i]}`));
// other related sliders away from their defaults, each test moving one slider on top of them
const OTHERS = { skin_hue: 0.05, skin_sat: 0.8, skin_light: 1.15, skin_shine: 0.8, skin_scatter: 1.4, skin_red_reach: 0.3, skin_melanin: 1.5, skin_blood: 0.7,
  skin_oxy: 0.9, skin_spec_tzone: 1.3, skin_spec_cheek: 0.7, skin_spec_rest: 1.6, skin_rough_tzone: 0.2, skin_rough_cheek: 0.4, skin_rough_rest: 0.3, skin_oil: 0.5 };
const others = (id) => Object.fromEntries(Object.entries(OTHERS).filter(([k]) => k !== id));

test('every slider is a Skin control whose default is today\'s value and whose range is within its cited range', () => {
  for (const id of IDS) {
    const c = ctl(id); assert.ok(c, id); assert.equal(c.group, 'skin'); assert.equal(c.default, TODAY[id], `${id} default`);
    if (CITED[id]) assert.ok(c.min >= CITED[id][0] && c.max <= CITED[id][1], `${id} [${c.min}, ${c.max}] within [${CITED[id]}]`);
  }
  // melanin and blood are × the look's fitted fractions: the drawn fraction stays inside the cited range at the slider's ends
  for (const face of looks) {
    const c = faceTone({ ...face, values: {} }).toArray();
    for (const m of [ctl('skin_melanin').min, ctl('skin_melanin').max]) for (const b of [ctl('skin_blood').min, ctl('skin_blood').max]) {
      const t = layerTint(c, { skin_melanin: m, skin_blood: b });
      assert.ok(t.cm >= P.melanin.cited[0] && t.cm <= P.melanin.cited[1], `${face.id} melanin ${t.cm}`);
      assert.ok(t.ch >= P.blood.cited[0] && t.ch <= P.blood.cited[1], `${face.id} blood ${t.ch}`);
    }
  }
});

test('at the defaults every look keeps today\'s uniforms exactly (absent or set to the default alike)', () => {
  for (const face of looks) {
    const v = face.values || {}, U = uni(face), D = uni(withV(face, TODAY));
    assert.deepEqual(arr(U.fTone), shiftTone(face.colors.skin, v.skin_hue || 0, v.skin_sat ?? 1, v.skin_light ?? 1).toArray(), `${face.id} tone`);
    for (const k of ['fTone', 'fRed', 'fMel', 'fBlotch', 'fScatter', 'fGloss', 'fSpecK', 'fOilK']) assert.deepEqual(arr(D[k]), arr(U[k]), `${face.id} ${k}`);
    for (const k of ['fSiteT', 'fRegT']) assert.deepEqual(D[k].value.map((x) => x.toArray()), U[k].value.map((x) => x.toArray()));
    assert.deepEqual(arr(U.fScatter), [1, 1]);
    assert.deepEqual(arr(U.fGloss), [G.m, G.tzone, G.cheek]);
    assert.deepEqual(arr(U.fSpecK), [1, 1, 1]); assert.equal(U.fOilK.value, 1);
  }
});

test('the shader draws the sliders, and its default-m literals equal the gloss uniforms (face-45)', () => {
  const m = mat(look), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  const f = sh.fragmentShader;
  for (const s of ['uniform vec2 fScatter', 'uniform vec3 fGloss', 'uniform vec3 fSpecK', 'uniform float fOilK', 'fScatK() * min(fCurv', 'fScatK() * s * (1.0 - s)',
    ') * fScatK() )', 'fGloss.y * shK', 'sqrt(gm / gm0)', 'fSpecK.y', '* fOilK;']) assert.ok(f.includes(s), s);
  assert.ok(f.includes(`mix(mix(${G.m.toFixed(3)}, ${G.cheek.toFixed(3)}, ck), ${G.tzone.toFixed(3)} * shK, sk)`));
  assert.match(m.customProgramCacheKey(), /face-45/);
  // nothing else writes these uniforms after a build: the lab's Skin tab sets fWrap, fShineK and fKeySoft only
  const lab = readFileSync(new URL('../tools/closeup_lab.js', import.meta.url), 'utf8');
  for (const k of ['fScatter', 'fGloss', 'fSpecK', 'fOilK', 'fTone', 'fRed', 'fMel', 'fSiteT', 'fRegT']) assert.ok(!lab.includes(k), `the lab writes ${k}`);
  // and no look pins a slider: each look starts at the defaults
  for (const face of looks) for (const id of IDS) assert.equal(face.values?.[id], undefined, `${face.id} pins ${id}`);
});

// one slider moved, the others away from default; checked on the loaded look, after a rebuild and after a save round trip
function moved(id, val, check) {
  const base = withV(look, others(id)), face = withV(base, { [id]: val });
  const saved = JSON.parse(JSON.stringify(clampCharacter(face, CHARACTER_CONTROLS)));
  assert.equal(saved.values[id], val, `${id} survives the save`);
  for (const f of [face, saved]) { check(uni(f), uni(base), f); check(uni(f), uni(base), f); } // twice: a rebuild makes the same uniforms
}

test('scatter radius and red reach scale the profile by the expected amount', () => {
  moved('skin_scatter', 1.8, (U) => close(arr(U.fScatter), [1.8, OTHERS.skin_red_reach / 0.436]));
  moved('skin_red_reach', 0.7, (U) => close(arr(U.fScatter), [OTHERS.skin_scatter, 0.7 / 0.436]));
});

test('melanin, blood and oxygenation tint the look\'s colour first, then hue, saturation and lightness turn it', () => {
  for (const [id, val] of [['skin_melanin', 3], ['skin_blood', 2.5], ['skin_oxy', 0.6]]) {
    moved(id, val, (U, B, f) => {
      const v = f.values, c = lin(f.colors.skin), t = layerTint(c.toArray(), v).tint;
      const want = shiftTone(new THREE.Color().setRGB(...c.toArray().map((x, i) => Math.min(1, x * t[i])), THREE.LinearSRGBColorSpace), v.skin_hue, v.skin_sat, v.skin_light);
      close(arr(U.fTone), want.toArray(), 1e-12, id);
      assert.notDeepEqual(arr(U.fTone), arr(B.fTone), `${id} moves the tone`);
      assert.notDeepEqual(arr(U.fRed), arr(B.fRed), `${id}: the blotch's red is re-derived`);
    });
  }
  // the direction each one moves: more melanin is darker and bluer-absorbing, more blood redder, more oxygen redder
  const c = faceTone({ ...look, values: {} }).toArray(), lum = (t) => 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2];
  assert.ok(lum(layerTint(c, { skin_melanin: 3 }).tint) < 0.8);
  const tb = layerTint(c, { skin_blood: 3 }).tint; assert.ok(tb[0] / tb[1] > 1.15);
  const r6 = layerReflectance(0.04, 0.02, 0.6), r1 = layerReflectance(0.04, 0.02, 1);
  assert.ok(r1[0] / r1[1] > r6[0] / r6[1]);
});

test('specular strength, roughness and the oil layer by region', () => {
  const at = { tzone: 1, cheek: 2, rest: 0 };
  for (const [k, i] of Object.entries(at)) {
    moved(`skin_spec_${k}`, 1.9, (U) => { const want = [OTHERS.skin_spec_rest, OTHERS.skin_spec_tzone, OTHERS.skin_spec_cheek]; want[i] = 1.9; close(arr(U.fSpecK), want, 1e-7); });
    moved(`skin_rough_${k}`, 0.45, (U) => { const want = [OTHERS.skin_rough_rest, OTHERS.skin_rough_tzone, OTHERS.skin_rough_cheek]; want[i] = 0.45; close(arr(U.fGloss), want, 1e-7); });
  }
  moved('skin_oil', 1.7, (U) => assert.equal(U.fOilK.value, 1.7));
  // skin_shine still works on top: it scales the T-zone's m in the shader (fGloss.y * shK), and the coat by (0.5 + shine)
  assert.equal(uni(withV(look, { skin_shine: 0.9, skin_rough_tzone: 0.3 })).fAge.value.z, 0.9);
});
