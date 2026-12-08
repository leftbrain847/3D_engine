// What makes a close-up read as a photo beyond the face's shape: skin's second (oily) specular lobe and its peach fuzz
// (FACE_RENDER.lobes, MeshPhysicalMaterial clearcoat and sheen), a face that is not a mirror (FACE_RENDER.asym), and the
// lab's photo camera (src/look.js LOOK.photo: grain, vignette, colour fringe, film curve), off unless asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { LOOK, PhotoShader, setPhoto } from '../src/look.js';
import { LAB, parseState, defaultState, needsRebuild } from '../tools/lab_state.js';

const assets = () => ({ skins: {}, normal: null, materials: new Map() });
const face = { seed: 3, age: 70, choices: {}, values: {}, colors: {} };
const make = (map, normal, S, o) => skinMaterial(new THREE.Texture(), null, undefined, o);
const compiled = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh, null); return sh.fragmentShader; };

test('skin lobes: a physical material with clearcoat (the oily lobe) and sheen (peach fuzz) only when asked', () => {
  const L = FACE_RENDER.lobes;
  const plain = skinMaterial(new THREE.Texture(), null);
  assert.equal(plain.type, 'MeshStandardMaterial', 'the plain skin stays a standard material');
  const m = skinMaterial(new THREE.Texture(), null, undefined, { lobes: L });
  assert.equal(m.type, 'MeshPhysicalMaterial');
  assert.equal(m.clearcoat, L.coat); assert.equal(m.clearcoatRoughness, L.coatRough); assert.equal(m.sheen, L.fuzz); assert.equal(m.sheenRoughness, L.fuzzRough);
  assert.equal(m.sheenColor.getHexString(), new THREE.Color(L.fuzzColor).getHexString());
  assert.ok(m.userData.skin, 'still the detailed skin (pores, regions)');
  // sane ranges: a second lobe sharper than the broad base, a faint fuzz
  assert.ok(L.coatRough < FACE_RENDER.roughness.skin && L.coat > 0 && L.coat <= 0.6);
  assert.ok(L.fuzz > 0 && L.fuzz <= 0.5 && L.fuzzRough >= 0.3);
});

test('the face turns the lobes on by device (or as told) and masks them per region in the shader', () => {
  const desk = faceSkinMaterial(assets(), face, make, { device: 'desktop' }), phone = faceSkinMaterial(assets(), face, make, { device: 'phone' });
  assert.equal(desk.type, 'MeshPhysicalMaterial', 'desktop: lobes'); assert.equal(phone.type, 'MeshStandardMaterial', 'phone: none (cost)');
  assert.equal(faceSkinMaterial(assets(), face, make, { device: 'phone', lobes: true }).type, 'MeshPhysicalMaterial', 'forced on');
  assert.equal(faceSkinMaterial(assets(), face, make, { device: 'desktop', lobes: false }).type, 'MeshStandardMaterial', 'forced off');
  assert.notEqual(desk.customProgramCacheKey(), phone.customProgramCacheKey(), 'the two programs are cached apart');
  const f = compiled(desk);
  for (const s of ['material.clearcoat *= fCoatK', 'material.sheenColor *= fFuzzK', 'clearcoatNormal = normalize(mix(clearcoatNormal, normal', 'fCoatK = mix(', 'fFuzzK = mix(', '#ifdef USE_CLEARCOAT', '#ifdef USE_SHEEN'])
    assert.ok(f.includes(s), s);
  // the masks are set before the lights read them
  assert.ok(f.indexOf('fCoatK = mix(') < f.indexOf('material.clearcoat *= fCoatK'));
  const fp = compiled(phone); assert.ok(fp.includes('#ifdef USE_CLEARCOAT'), 'guarded: the standard material compiles the same text without the lobes');
});

test('a face is not a mirror: creases, folds and tone lean to one side, picked by the seed', () => {
  const A = FACE_RENDER.asym;
  assert.ok(A.creases > 0 && A.creases < 0.3 && A.folds > 0 && A.folds < 0.3 && A.tone > 0 && A.tone < 0.06, 'subtle');
  const f = compiled(faceSkinMaterial(assets(), face, make, { device: 'phone' }));
  assert.ok(f.includes('float fSide = clamp(q.x / 0.01'), 'a side');
  assert.ok(f.includes(`k *= 1.0 + ${A.creases.toFixed(3)} * fSide`), 'creases lean');
  assert.ok(f.includes(`(1.0 + ${A.folds.toFixed(3)} * fSide)`), 'folds lean');
});

test('the photo camera: settings in LOOK.photo reach the pass; its marks are subtle', () => {
  const P = LOOK.photo, pass = { uniforms: THREE.UniformsUtils.clone(PhotoShader.uniforms) };
  setPhoto(pass, P, 2, 1.5);
  for (const k of ['grain', 'size', 'chroma', 'vignette', 'fringe', 'lift', 'contrast', 'rolloff', 'hlDesat', 'sat']) assert.equal(pass.uniforms[k].value, P[k], k);
  assert.equal(pass.uniforms.px.value, 2, 'grain sized in CSS pixels (supersampling would average it away)'); assert.equal(pass.uniforms.aspect.value, 1.5);
  assert.deepEqual(pass.uniforms.wb.value.toArray(), P.wb);
  assert.ok(P.grain > 0.005 && P.grain < 0.08 && P.vignette < 0.4 && P.fringe < 0.005 && Math.abs(P.sat - 1) < 0.2, 'a camera, not an effect');
  for (const u of Object.keys(PhotoShader.uniforms)) if (u !== 'tDiffuse') assert.ok(PhotoShader.fragmentShader.includes(u), `${u} used`);
  // its own settings override the defaults
  setPhoto(pass, { ...P, grain: 0 }); assert.equal(pass.uniforms.grain.value, 0);
});

test('the lab: lobes and the photo camera are techniques; photo is off by default, lobes follow the device', () => {
  assert.deepEqual(LAB.techniques.photo.choices, ['off', 'on']); assert.equal(defaultState().photo, 'off');
  assert.equal(defaultState().lobes, 'auto');
  assert.equal(parseState('photo=on&lobes=off').photo, 'on'); assert.equal(parseState('photo=on&lobes=off').lobes, 'off');
  assert.equal(parseState('photo=bad').photo, 'off');
  assert.ok(needsRebuild(defaultState(), { ...defaultState(), lobes: 'off' }), 'the skin material changes: rebuild');
  assert.ok(!needsRebuild(defaultState(), { ...defaultState(), photo: 'on' }), 'the camera is post: no rebuild');
});
