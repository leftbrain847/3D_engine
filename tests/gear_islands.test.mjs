// A garment is whole cloth: scraps the field leaves on a bulge apart from it (a heavy man's double chin left a speck of
// shirt on his throat) are dropped (gear.js dropIslands, GEAR.island).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dropIslands } from '../src/gear.js';
import { loadFigureAssets, bodyFor, gearFor } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';

test('dropIslands keeps the big pieces and drops the scraps', () => {
  const big = Array.from({ length: 100 }, (_, i) => [i, i + 1, i + 2]), twin = big.map((t) => t.map((v) => v + 200)), scrap = [[500, 501, 502]];
  const tris = [...big, ...scrap, ...twin]; dropIslands(tris, 600, 0.02);
  assert.equal(tris.length, 200, 'both big pieces stay, the one-triangle scrap goes');
  assert.ok(!tris.some((t) => t[0] === 500));
});

test('the casual shirt is one piece on a heavy man (no speck under the chin)', async () => {
  const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const a = await loadFigureAssets({ ...footballKit.figures, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
  const d = JSON.parse(await readFile(new URL('../designs/heads/naw_m_7.json', import.meta.url), 'utf8')), spec = d.spec || d;
  const s = { ...spec, values: { ...spec.values, weight: 1.2 } }, J = bodyFor(a, s).joints, G = gearFor(a, s, casualOutfit()).body.gear;
  const P = G.attributes.position, S = G.attributes.gslot, I = G.index.array;
  let throat = 0; // shirt triangles on the throat, above the collar's front edge region and off the main cloth
  for (let t = 0; t < I.length; t += 3) {
    const v = I[t]; if (Math.round(S.getX(v)) !== CASUAL.slots.shirt) continue;
    if (Math.abs(P.getX(v)) < 0.03 && P.getY(v) > J.Neck.y - 0.03 && P.getZ(v) > J.Neck.z + 0.07) throat++;
  }
  // the speck was 30 triangles there; the collar's own front edge has none that far forward and high
  assert.ok(throat < 5, `${throat} shirt triangles on the throat`);
});
