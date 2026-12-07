// Cloth mechanics: the casual outfit (t-shirt, jeans) covers the body, carries per-vertex pins, and its sim swings the
// free parts (hems, sleeves) while the pinned ones (collar, waistband) ride the skin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { casualOutfit } from '../src/casual_outfit.js';
import { CLOTH } from '../src/cloth.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });

test('casual outfit: cloth sim moves free vertices, keeps pinned ones on the skin, stays within its leash', async () => {
  const a = await assetsP;
  const f = makeFigure(a, { spec: bodySpec('skill'), outfit: casualOutfit(), team: teamCache() });
  f.root.updateMatrixWorld(true);
  const r0 = f.stepCloth(1 / 60); assert.ok(r0, 'the casual outfit has a cloth sim');
  const mesh = Object.values(f.meshes).find((m) => m.geometry.attributes.clothOff), off = mesh.geometry.attributes.clothOff;
  assert.equal(off.count, mesh.geometry.attributes.position.count, 'clothOff per vertex');
  // move the figure sideways fast: loose cloth lags behind, pinned cloth follows
  for (let k = 0; k < 30; k++) { f.root.position.x += 0.03; f.root.updateMatrixWorld(true); f.stepCloth(1 / 60); }
  let freeMax = 0, still = 0, nan = 0;
  for (let i = 0; i < off.count; i++) {
    const d = Math.hypot(off.getX(i), off.getY(i), off.getZ(i)); if (!Number.isFinite(d)) { nan++; continue; }
    freeMax = Math.max(freeMax, d); if (d < 1e-4) still++;
  }
  assert.equal(nan, 0, 'no NaN offsets');
  assert.ok(freeMax > 0.005, `free cloth swings (${freeMax.toFixed(4)} m)`);
  assert.ok(freeMax <= CLOTH.maxDev + CLOTH.thick + 0.02, `within the leash (${freeMax.toFixed(4)} m)`);
  assert.ok(still > off.count * 0.1, `pinned cloth rides the skin (${still}/${off.count} still)`);
  f.dispose?.();
});
