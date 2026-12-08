// The face shader's expression wrinkles: forehead lines with uneven gaps, their own wander and breaks (FACE_RENDER.foreheadLines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';

test('forehead lines: unevenly spaced, each wandering and broken on its own, and the shader builds them', () => {
  const FL = FACE_RENDER.foreheadLines, g = FL.gaps.slice(1).map((v, k) => v - FL.gaps[k]);
  assert.ok(Math.max(...g) - Math.min(...g) > 0.0012, `uneven gaps (${g.map((v) => (v * 1000).toFixed(1)).join(', ')} mm)`);
  assert.ok(FL.wobble[0] > 0 && FL.breaks[0] > 0 && FL.breaks[0] < 0.6, 'a wander, and breaks that leave most of each line');
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); const f = sh.fragmentShader;
  for (const gap of FL.gaps.slice(1)) assert.ok(f.includes(gap.toFixed(4)), `the gap ${gap} in the shader`);
  assert.ok(f.includes(`fN(vec3(q.x * ${FL.breaks[1].toFixed(1)}`), 'breaks by signed x (the two sides differ)');
  assert.match(m.customProgramCacheKey(), /face-34/);
});
