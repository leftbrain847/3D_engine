// A tinted face stays its own colour up close (src/figures.js): the close-up sharpening works on the texture and scales the tinted
// colour by the result, so it never subtracts an untinted blur from a tinted colour (that turned faces black within a metre).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { crowdSkin } from '../src/crowd_skin.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('the skin shader sharpens the texture against itself, not the tinted colour', async () => {
  const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false }), s = crowdSkin(3);
  const f = makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache(), level: 2, skin: s.skin, skinTint: s.tint }), mats = new Set(); f.root.traverse((o) => { for (const m of [o.material].flat()) if (m?.customProgramCacheKey?.().startsWith('figure-skin')) mats.add(m); });
  assert.ok(mats.size >= 1); for (const m of mats) {
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh);
    assert.match(sh.fragmentShader, /vec3 c = texture2D\(map, vMapUv\)\.rgb/); assert.doesNotMatch(sh.fragmentShader, /diffuseColor\.rgb - b\b/);
  }
});
