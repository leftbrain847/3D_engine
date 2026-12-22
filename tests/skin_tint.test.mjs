// A tinted face stays its own colour up close (src/figures.js): the close-up sharpening works on the texture and scales the tinted
// colour by the result, so it never subtracts an untinted blur from a tinted colour (that turned faces black within a metre).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';

test('the skin shader sharpens the texture against itself, not the tinted colour', () => {
  const m = skinMaterial(new THREE.Texture(), new THREE.Texture()); m.color.set('#a0785a');
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh);
  assert.match(sh.fragmentShader, /vec3 c = texture2D\(map, vMapUv\)\.rgb/); assert.doesNotMatch(sh.fragmentShader, /diffuseColor\.rgb - b\b/);
});
