// The lips at any age (src/face_lips.js, FACE_RENDER.lips): a cupid's bow and a fuller lower lip in the outline, colour
// darker and redder than the skin (less on deep skin), the relief and the line where they meet in the shader, and
// expression lines that are shallow on young faces (FACE_RENDER.exprAge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { lipBorder, lipMask, lipColour } from '../src/face_lips.js';

const L = FACE_RENDER.lips;
const toLin = (h) => new THREE.Color(h).convertSRGBToLinear().toArray();
const toSrgb = (c) => new THREE.Color(...c).convertLinearToSRGB().toArray();
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test("the upper border has a cupid's bow: two peaks either side of a dip at the middle, falling to the corner", () => {
  const up = (X, b) => lipBorder(X, b)[0], peak = up(L.bow.x), mid = up(0);
  assert.ok(peak - mid > 0.0007 && peak - mid < 0.002, `bow ${((peak - mid) * 1000).toFixed(2)} mm`);
  assert.ok(up(L.bow.x * 2.2) < peak && up(0.02) < up(0.012) && up(L.corner) < 0.001, 'falls to the corner');
  assert.ok(up(L.bow.x, 1) - up(0, 1) > peak - mid, 'the cupids_bow slider deepens it');
});

test('the lower lip is taller than the upper and both meet at the corner; the mask is the vermilion only', () => {
  const [u, l] = lipBorder(0);
  assert.ok(-l > u, `lower ${(-l * 1000).toFixed(1)} mm, upper ${(u * 1000).toFixed(1)} mm`);
  const [uc, lc] = lipBorder(L.corner); assert.ok(Math.abs(uc - lc) < 1e-6, 'they meet at the corner');
  assert.equal(lipMask(0, 0), 1); assert.equal(lipMask(0.01, 0.0005), 1);
  assert.equal(lipMask(0, u + 0.002), 0, 'the skin above the border'); assert.equal(lipMask(0, l - 0.003), 0, 'the chin');
  assert.equal(lipMask(L.corner + 0.001, 0), 0, 'past the corner');
  // the upper border is sharp, the lower soft
  assert.ok(L.edge[0] < L.edge[1]);
});

test('lip colour: 10-20% darker and redder than light skin, less on dark skin', () => {
  const fair = toLin('#d79d7e'), deep = toLin('#422619');
  for (const mix of [0.35, 0.65]) {
    const a = toSrgb(lipColour(fair, fair, mix, 0)), s = toSrgb(fair), k = 1 - luma(a) / luma(s);
    assert.ok(k > 0.1 && k < 0.2, `fair skin, lips_mix ${mix}: ${(k * 100).toFixed(1)}% darker`);
    assert.ok(a[0] / a[1] > (s[0] / s[1]) * 1.05, 'redder (r/g up)');
  }
  const kd = 1 - luma(toSrgb(lipColour(deep, deep, 0.5, 1))) / luma(toSrgb(deep)), kf = 1 - luma(toSrgb(lipColour(fair, fair, 0.5, 0))) / luma(toSrgb(fair));
  assert.ok(kd > 0 && kd < kf, `deep skin ${(kd * 100).toFixed(1)}% < fair ${(kf * 100).toFixed(1)}%`);
});

const shader = (face) => {
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, colors: {}, values: {}, ...face }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); return { m, f: sh.fragmentShader, U: m.userData.faceUniforms };
};

test('the shader draws the lips from the same outline, with their relief, colour, line and gloss at any age', () => {
  const { m, f, U } = shader({ age: 25, values: { cupids_bow: 0.5 } });
  for (const s of ['float fLipU(float X, float bk)', 'float fLipMask(', 'vec3 fLipCol(', 'vec4 fLipRelief(', 'fLipRelief(X, dyl, fLipBk)', 'fHairH += lr.x', 'fLipK * (1.0 - fSag)); // young lips']) assert.ok(f.includes(s), s);
  for (const x of [L.bow.x, L.philtrum.top[1], L.sulcus.gap, L.corners.r * L.corners.r]) assert.ok(f.includes(x.toFixed(5)) || f.includes(x.toExponential(3)), `${x} in the shader`);
  assert.ok(Math.abs(U.fLipBk.value - (1 + L.bow.k * 0.5)) < 1e-9, 'the bow follows the slider');
  assert.match(m.customProgramCacheKey(), /face-30/);
});

test('expression lines are shallow on young faces and full by old age', () => {
  const E = FACE_RENDER.exprAge, young = shader({ age: 22 }).U.fExprAge.value, mid = shader({ age: 45 }).U.fExprAge.value, old = shader({ age: 70 }).U.fExprAge.value;
  assert.equal(young, E.young); assert.ok(young < mid && mid < old); assert.equal(old, 1);
  const { f } = shader({ age: 22 });
  assert.ok(f.includes('kE * fExprAge'), 'the AU lines'); assert.ok(f.includes('* fSmile * fExprAge'), 'the smile\'s fold shades');
});
