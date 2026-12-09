// The lips at any age (src/face_lips.js, FACE_RENDER.lips): a cupid's bow and a fuller lower lip in the outline, colour
// darker and redder than the skin (less on deep skin), the relief and the line where they meet in the shader, and
// expression lines that are shallow on young faces (FACE_RENDER.exprAge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { readFile } from 'node:fs/promises';
import { lipBorder, lipMask, lipColour, lipVolume, swellLips } from '../src/face_lips.js';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit, bodySpec } from '../kits/football/index.js';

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
  assert.match(m.customProgramCacheKey(), /face-44/);
});

test('expression lines are shallow on young faces and full by old age', () => {
  const E = FACE_RENDER.exprAge, young = shader({ age: 22 }).U.fExprAge.value, mid = shader({ age: 45 }).U.fExprAge.value, old = shader({ age: 70 }).U.fExprAge.value;
  assert.equal(young, E.young); assert.ok(young < mid && mid < old); assert.equal(old, 1);
  const { f } = shader({ age: 22 });
  assert.ok(f.includes('kE * fExprAge'), 'the AU lines'); assert.ok(f.includes('* fSmile * fExprAge'), 'the smile\'s fold shades');
});

test('lip volume: the upper lip fullest toward its border, the lower at mid-height; none at the line, past the borders or at the corners', () => {
  const V = L.volume, x = V.centre[1], [u, l] = lipBorder(x);
  const upPeak = lipVolume(x, u * V.upPeak), loPeak = lipVolume(x, l * V.loPeak);
  assert.ok(Math.abs(upPeak - V.upper) < 1e-9 && Math.abs(loPeak - V.lower) < 1e-9, 'the peaks are the config sizes');
  assert.ok(Math.abs(lipVolume(0, lipBorder(0)[0] * V.upPeak) - V.centre[0] * V.upper) < 1e-9, 'less at the middle, which already meets the profile norms');
  assert.equal(lipVolume(x, 0), 0, 'the lips meet where they were: the line does not move');
  assert.ok(lipVolume(x, u) > 0.4 * V.upper, 'the upper border comes forward with the vermilion (it projects past the skin above)');
  assert.ok(lipVolume(x, l) < 0.5 * V.lower, "the lower lip's lower half falls back (the shadow under it)");
  assert.equal(lipVolume(x, u * (1 + V.above) + 0.0001), 0, 'the skin above the white roll stays');
  assert.equal(lipVolume(x, l * (1 + V.below) - 0.0001), 0, 'the chin stays');
  assert.equal(lipVolume(L.corner * V.fade[1], -0.0005), 0, 'the corners stay');
  assert.ok(lipVolume(0.016, lipBorder(0.016)[0] * V.upPeak) > 0.5 * V.upper, 'the outer thirds are full too');
});

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
test('the bake swells the lips forward on the shaped face, less with age; the lining and the skin beyond stay', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const fig = makeFigure(assets, { spec: bodySpec('skill'), face: faceSpec(7), faceDetail: true, team: teamCache(), expressions: false });
  const g = fig.meshes.body.geometry, R = g.attributes.frest, P0 = g.attributes.position.clone(), N0 = g.attributes.normal.clone(), y0 = FACE_RENDER.at.mouth[1];
  const young = swellLips(g, {}, 0), P = g.attributes.position;
  assert.ok(young > 0.8 * Math.max(L.volume.upper, L.volume.lower) && young <= Math.max(L.volume.upper, L.volume.lower) + 1e-9, `largest move ${(young * 1000).toFixed(2)} mm`);
  let lips = 0, other = 0, lining = 0, sideways = 0;
  // a rest point's copies (uv seams) move as one, so a copy facing away moves with a forward-facing copy: the lining is
  // the rest points none of whose copies faces forward
  const key = (i) => `${Math.round(R.getX(i) * 1e6)},${Math.round(R.getY(i) * 1e6)},${Math.round(R.getZ(i) * 1e6)}`, facing = new Map();
  for (let i = 0; i < R.count; i++) { const k = key(i); facing.set(k, Math.max(facing.get(k) ?? -1, N0.getZ(i))); }
  for (let i = 0; i < R.count; i++) {
    const dz = P.getZ(i) - P0.getZ(i), X = Math.abs(R.getX(i)), dy = R.getY(i) - y0; sideways = Math.max(sideways, Math.abs(P.getX(i) - P0.getX(i)), Math.abs(P.getY(i) - P0.getY(i)));
    if (facing.get(key(i)) < L.volume.facing[0] && dz > 0) lining++;
    if (lipMask(X, dy) > 0.9 && X < 0.018 && N0.getZ(i) > 0.5) lips = Math.max(lips, dz); else if (X > L.corner || dy > 0.02 || dy < -0.025) other = Math.max(other, Math.abs(dz));
  }
  assert.ok(lips > 0.0008, `the vermilion comes forward ${(lips * 1000).toFixed(2)} mm`); assert.equal(other, 0, 'nothing past the lips moves');
  assert.equal(lining, 0, 'the slit and the lining stay'); assert.equal(sideways, 0, 'forward only');
  const g2 = fig.meshes.body.geometry.clone(); g2.setAttribute('position', P0.clone()); g2.setAttribute('normal', N0.clone());
  assert.ok(swellLips(g2, {}, 1) < young * 0.75, 'old lips are flatter');
  fig.dispose?.();
});

test('aged lips: the upper lip lengthens and drapes onto the lower (no open V at the front), both sit back and the corners turn down; a young face is untouched', async () => {
  const { ageLips } = await import('../src/face_lips.js');
  const { jawWeight, EXPRESSIONS } = await import('../src/expressions.js');
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const fig = makeFigure(assets, { spec: bodySpec('skill'), face: { ...faceSpec(7), age: 30 }, faceDetail: true, team: teamCache(), expressions: false });
  const g = fig.meshes.body.geometry, R = g.attributes.frest, P0 = g.attributes.position.clone(), J = EXPRESSIONS.jaw, A = L.aged;
  assert.equal(ageLips(g, 0), 0, 'sag 0: nothing moves');
  // the lips' opening at their front, per mm of X: the upper lip's lowest point ahead of the lower lip's front, over the lower lip's top there
  const opening = () => {
    const P = g.attributes.position, fz = {}, fy = {}, uy = {};
    for (let i = 0; i < R.count; i++) {
      const x = R.getX(i), X = Math.abs(x), y = R.getY(i), z = R.getZ(i), dy = y - (J.lip[0] + J.lip[1] * X * X); if (X > 0.018 || z < A.minZ || Math.abs(dy) > A.drape.reach) continue;
      if (jawWeight(x, y, z, J) > 0.5) { const b = Math.floor(X * 1000); if (!(P.getZ(i) < fz[b])) { fz[b] = P.getZ(i); fy[b] = P.getY(i); } }
    }
    for (let i = 0; i < R.count; i++) {
      const x = R.getX(i), X = Math.abs(x), y = R.getY(i), z = R.getZ(i), dy = y - (J.lip[0] + J.lip[1] * X * X), b = Math.floor(X * 1000); if (X > 0.018 || z < A.minZ || dy < 0 || dy > A.drape.reach || jawWeight(x, y, z, J) > 0.5) continue;
      if (P.getZ(i) >= fz[b]) uy[b] = Math.min(uy[b] ?? Infinity, P.getY(i));
    }
    const o = Object.keys(uy).map((b) => uy[b] - fy[b]); return o.reduce((s, v) => s + Math.max(0, v), 0) / Math.max(1, o.length);
  };
  const before = opening(), most = ageLips(g, 1), after = opening(), P = g.attributes.position;
  assert.ok(most > 0 && most <= Math.max(A.lengthen + A.droop[0] + A.drape.most, A.retrude.depth) + 1e-9, `largest move ${(most * 1000).toFixed(2)} mm`);
  assert.ok(after < before * 0.5 + 0.0002, `the front's opening ${(before * 1000).toFixed(2)} → ${(after * 1000).toFixed(2)} mm`);
  let front = 0, corner = 0, nose = 0, back = 0, up = 0;
  for (let i = 0; i < R.count; i++) {
    const X = Math.abs(R.getX(i)), dy = R.getY(i) - (J.lip[0] + J.lip[1] * X * X), ddy = P.getY(i) - P0.getY(i), ddz = P.getZ(i) - P0.getZ(i); if (R.getZ(i) < A.minZ) continue;
    if (X < 0.01 && dy > 0.004 && dy < 0.006) front = Math.min(front, ddy);
    if (Math.abs(X - L.corner) < 0.001 && Math.abs(dy) < 0.001) corner = Math.min(corner, ddy);
    if (X < 0.004 && dy > 0.02) nose = Math.max(nose, Math.abs(ddy), Math.abs(ddz));
    if (X < 0.004 && Math.abs(dy) < 0.003) back = Math.min(back, ddz);
    up = Math.max(up, ddy);
  }
  assert.ok(front < -0.5 * A.lengthen, `the upper lip's front drops ${(-front * 1000).toFixed(2)} mm`);
  assert.ok(corner < -0.5 * A.droop[0], `the corners turn down ${(-corner * 1000).toFixed(2)} mm`);
  assert.ok(back < -0.8 * A.retrude.depth, `the lips sit back ${(-back * 1000).toFixed(2)} mm`);
  assert.equal(nose, 0, 'the nose stays'); assert.ok(up < 1e-9, 'nothing moves up');
  fig.dispose?.();
});

test('no oily coat on the lips\' red (the vermilion has no sebaceous glands): the coat is × (1 - (1 - lobes.lips) × the lip mask)', () => {
  const LB = FACE_RENDER.lobes; assert.ok(LB.lips >= 0 && LB.lips < 0.2);
  const { f } = shader({ age: 25 });
  const i = f.indexOf('fCoatK = mix('), j = f.indexOf(';', i);
  assert.ok(i > 0 && f.slice(i, j).includes(`(1.0 - ${(1 - LB.lips).toFixed(3)} * fLipK * head)`), 'the coat leaves the lips');
  assert.ok(f.indexOf('fLipK = la;') < i, 'the lip mask is set before the coat reads it');
});
