import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { weathered } from '../src/weather.js';
import { DRAWN_SURFACES, streetTexturePaths } from '../kits/street_1924/textures.js';

test('weather: one shader for every surface, its own strength each, and it lands in three\'s standard shader', () => {
  const a = weathered(new THREE.MeshStandardMaterial()), b = weathered(new THREE.MeshStandardMaterial(), { grime: 0.7 }); assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  const S = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }), s = S(), t = S(); a.onBeforeCompile(s); b.onBeforeCompile(t); assert.ok(s.vertexShader.includes('vWeatherP = ') && s.fragmentShader.includes('patchy')); assert.equal(t.uniforms.uWeather.value.z, 0.7); assert.notEqual(s.uniforms.uWeather.value.z, 0.7);
});
test('drawn grounds: every one has its three pictures in the phone size, under 260 KB', () => {
  for (const n of Object.keys(DRAWN_SURFACES)) { let kb = 0; for (const u of Object.values(streetTexturePaths(n))) { const f = fileURLToPath(u); assert.ok(existsSync(f), f); kb += statSync(f).size / 1024; } assert.ok(kb < 260, `${n} ${kb.toFixed(0)} KB`); }
});
