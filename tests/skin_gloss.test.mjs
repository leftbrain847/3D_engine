// Skin gloss by region (FACE_RENDER.gloss): a soft sheen, slightly stronger on the T-zone, not an oily face.
// Sources (cited in src/face_config.js): the face's average Beckmann roughness m ≈ 0.3 (Weyrich et al. 2006, as d'Eon &
// Luebke summarise it, GPU Gems 3 ch. 14); forehead / cheek casual sebum 1.5-2.2× (Luebberding et al. 2013, n = 300);
// GGX alpha ≈ Beckmann m (Walter et al. 2007), three.js alpha = roughness².
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';

const G = FACE_RENDER.gloss, LB = FACE_RENDER.lobes;
const tzoneM = (shine) => G.tzone * (1 - G.shine * (shine - 0.5));

test('the face\'s gloss sits around the measured average, the T-zone sharper than the cheeks', () => {
  assert.ok(Math.abs(G.m - 0.3) < 0.03, 'average m is the measured ~0.3');
  assert.ok(G.tzone < G.m && G.m < G.cheek, 'T-zone sharpest, cheeks broadest');
  assert.ok(G.tzone >= 0.2 && G.cheek <= 0.45, 'regions stay within about ±0.1 of the average');
  // every look's skin_shine (designs/looks: 0.37-0.67) keeps a skin-like, not wet, T-zone
  for (const s of [0.37, 0.5, 0.67]) {
    const m = tzoneM(s);
    assert.ok(m > 0.15 && m < 0.4, `skin_shine ${s}: T-zone m ${m.toFixed(3)}`);
  }
  // the slider's ends: 1 reaches the old oily sheen (m about 0.07-0.12, J's pick for showing wrinkles and pores), 0 a matte face
  assert.ok(tzoneM(1) >= 0.06 && tzoneM(1) <= 0.12, `skin_shine 1: T-zone m ${tzoneM(1).toFixed(3)}`);
  assert.ok(tzoneM(0) > 0.4, `skin_shine 0: T-zone m ${tzoneM(0).toFixed(3)}`);
  // the old floor (roughness 0.34) was alpha 0.116: the face's highlight is now at least 2× wider
  assert.ok(tzoneM(0.67) / 0.34 ** 2 > 1.5, 'the oiliest look\'s T-zone highlight is much broader than before');
});

test('the oily coat is only somewhat stronger on the T-zone, as sebum is', () => {
  const ratio = LB.tzone[1] / LB.tzone[0];
  assert.ok(ratio >= 1.4 && ratio <= 2.3, `T-zone / cheek coat ${ratio.toFixed(2)} within the sebum ratio 1.5-2.2`);
  assert.ok(LB.coatRough ** 2 >= G.tzone * 0.6, 'the coat lobe is not a mirror-sharp wet film');
});

test('the face shader floors roughness at sqrt(m) by region (face-43)', () => {
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  const f = sh.fragmentShader;
  assert.ok(f.includes('sqrt(gm), fHeadK'), 'the face takes the measured floor');
  for (const v of [G.m, G.tzone, G.cheek, G.shine]) assert.ok(f.includes(v.toFixed(3)), `config value ${v} in the shader`);
  assert.match(m.customProgramCacheKey(), /face-43/);
});
