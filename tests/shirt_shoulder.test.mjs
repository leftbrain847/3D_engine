// The shirt's smoothing round the shoulders (casual_outfit.js CASUAL.shirt.neckSmooth): it eases off toward the collar
// over a band scaled by the neck's height over the shoulders, so on a short body (shoulders close under the neck) the
// cloth over the shoulders and the top of the chest is still smoothed (the skin's crease from the shoulder down to the
// chest doesn't print through) and the neckline keeps its shape, across height x sex.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, bodyFor } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { casualOutfit } from '../src/casual_outfit.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });

test('shirt: smoothed over the shoulders on short and tall bodies, not at the collar', async () => {
  const a = await assetsP, shirt = casualOutfit().garments.find((g) => g.name === 'shirt');
  for (const gender of [0, 1]) for (const height of [-1, 0, 1]) {
    const b = bodyFor(a, { kind: 'character', values: { gender, height, weight: 1.2 } }), J = b.joints, tag = `sex ${gender} height ${height}`;
    const at = (y) => shirt.smooth.mask({ x: J.LeftArm.x * 0.8, y, z: 0.08 }, b.ctx);
    assert.ok(at(J.LeftArm.y - 0.02) > 0.9, `${tag}: smoothed just under the shoulder joint (${at(J.LeftArm.y - 0.02).toFixed(2)})`);
    assert.ok(at(J.Neck.y - 0.01) < 0.05, `${tag}: the collar keeps its shape (${at(J.Neck.y - 0.01).toFixed(2)})`);
  }
});
