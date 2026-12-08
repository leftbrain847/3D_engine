// Skin that reads as a photo at face distance: light under the skin as a curvature-scaled wrap with a red shadow edge
// (FACE_RENDER.sss), matte cheeks against a shiny T-zone (cheekSpec), blood blotches pooling in the blood zones and a
// capillary mottle (zones.bloodBlotch, zones.capillary), and a hairline that thins over several millimetres (hairline.floor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { shadowBleed } from '../src/face_skin.js';
import { DIR_INDEX } from '../src/face_shared.js';
import { HAIR_STRANDS, scalpDensity } from '../src/hair_strands.js';
import { SKIN_THICK, regionScale } from '../src/skin_thickness.js';

const shader = () => {
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); return { m, f: sh.fragmentShader };
};

test('light under the skin: the wrap grows with curvature, red furthest, and a flat cheek barely wraps', () => {
  const S = FACE_RENDER.sss, W = FACE_RENDER.wrap;
  assert.ok(S.dist[0] > S.dist[1] && S.dist[1] > S.dist[2], 'red spreads furthest');
  // d'Eon & Luebke's widest red Gaussian is σ ≈ 2.7 mm: the red spread stays within a few millimetres
  assert.ok(S.dist[0] > 0.002 && S.dist[0] < 0.008);
  const wrapAt = (k) => W[0] + S.dist[0] * Math.min(k, S.curvMax);
  assert.ok(wrapAt(15) < 0.15, `a cheek (15/m) wraps red ${wrapAt(15).toFixed(3)}: not the old even 0.3 glow`);
  assert.ok(wrapAt(100) > 0.4, `the nose's wing (100/m) glows red at the terminator (${wrapAt(100).toFixed(3)})`);
  const { m, f } = shader();
  assert.ok(f.includes('fSssW() + fCurvW()'), 'the lights use the curvature wrap');
  assert.ok(f.includes(S.dist[0].toExponential(3)) && f.includes(S.curvMax.toFixed(1)));
  assert.match(m.customProgramCacheKey(), /face-33/);
});

test('a cast shadow\'s penumbra keeps more red; full light and full shade are unchanged', () => {
  const S = FACE_RENDER.sss.shadow, bleed = (s) => S.map((k) => Math.min(1, s + k * s * (1 - s) * 4));
  assert.deepEqual(bleed(0), [0, 0, 0]); assert.deepEqual(bleed(1), [1, 1, 1]);
  const mid = bleed(0.5); assert.ok(mid[0] > mid[1] && mid[1] >= mid[2] && mid[2] >= 0.5, 'reddish edge');
  const src = shadowBleed(DIR_INDEX);
  assert.ok(src.includes('directLight.color *= fShadowBleed( ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap'), 'the directional shadow goes through the bleed');
  assert.equal(shadowBleed('no shadow here'), 'no shadow here', 'a three.js that moved the line: unchanged');
  assert.ok(shader().f.includes('fShadowBleed( ('), 'the face shader uses it');
});

test('specular breaks up: matte cheeks, shiny T-zone, wider oil patches', () => {
  const R = FACE_RENDER;
  assert.ok(R.cheekSpec > 0 && R.cheekSpec < 1 && R.cheekRough > 0.1 && R.sheen > 0.22);
  assert.ok(R.oil.spec[1] / R.oil.spec[0] >= 3, 'oil patches swing the sheen at least 3×');
  assert.ok(R.oil.edge[0] > 0 && R.oil.edge[1] < 1 && R.oil.edge[0] < R.oil.edge[1], 'the oil noise is sharpened into patches');
  const f = shader().f;
  assert.ok(f.includes(`hk *= 1.0 - ${R.cheekSpec.toFixed(3)} * fCheek;`));
  assert.ok(f.includes(`fOil = mix(fOil, smoothstep(${R.oil.edge[0].toFixed(2)}, ${R.oil.edge[1].toFixed(2)}, fOil), head)`), 'crisper on the face only');
});

test('colour: blood blotches pool in the blood zones, a capillary mottle a few millimetres across', () => {
  const Z = FACE_RENDER.zones, cell = 1 / Z.capillary[0];
  assert.ok(Z.bloodBlotch > 0 && Z.capillary[1] > 0);
  assert.ok(cell > 0.001 && cell < 0.005, `capillary cells ${(cell * 1000).toFixed(1)} mm`);
  const f = shader().f;
  assert.ok(f.includes(`(1.0 + ${Z.bloodBlotch.toFixed(3)} * blood)`) && f.includes(`q * ${Z.capillary[0].toFixed(1)} + 11.0`));
});

test('the hairline thins into the skin over several millimetres, not on a line', () => {
  const D = HAIR_STRANDS.density, H = FACE_RENDER.hairline;
  assert.ok(D.floor <= 0.2 && H.floor <= 0.2, 'sparse right above the edge');
  assert.ok(D.edge >= 0.003 && H.fringe >= 0.006, 'the floor eases in, single hairs reach below');
  // the painted single hairs under a pixel fade as a power of the fringe share: half way down, well under half cover
  const half = Math.pow(0.5, H.fringeFall) * H.fringeCover;
  assert.ok(half > 0.1 && half < 0.4, `half way down the fringe: ${half.toFixed(2)} cover`);
  assert.ok(shader().f.includes(`pow(fringe, ${H.fringeFall.toFixed(2)})`), 'the shader fades it so');
  // along a line up the forehead's middle: density rises gradually from the edge
  const face = { seed: 1, values: {}, choices: {} };
  let e = 1.7; while (scalpDensity(0, e, 0.09, face) === 0 && e < 1.95) e += 0.0005;
  const d1 = scalpDensity(0, e + 0.001, 0.09, face), d6 = scalpDensity(0, e + 0.006, 0.09, face), d15 = scalpDensity(0, e + 0.015, 0.09, face);
  assert.ok(d1 < 0.2 && d6 > d1 && d15 > 0.9, `density 1 mm ${d1.toFixed(2)}, 6 mm ${d6.toFixed(2)}, 15 mm ${d15.toFixed(2)}`);
});

test('the jaw in front of the ear is not read as ear: no pink patch on a narrow jaw', () => {
  assert.equal(regionScale(SKIN_THICK, 0.08, 1.75, 0.045), 0.5, 'the ear itself is still thin');
  assert.equal(regionScale(SKIN_THICK, -0.07, 1.69, 0.09), 50, 'the cheek wall by the ear: the mouth behind stops the light');
  assert.equal(regionScale(SKIN_THICK, 0.07, 1.9, 0.09), 1, 'elsewhere: as measured');
});

test('deep skin keeps a gentler sheen breakup (crisp oil patches read ashy there)', () => {
  const D = FACE_RENDER.oil.deep; assert.ok(D > 0 && D < 1);
  const { f } = shader();
  assert.ok(f.includes(`mix(${D.toFixed(2)}, 1.0, smoothstep(0.02, 0.3, dot(fTone`), 'the breakup scales with the skin tone');
});
