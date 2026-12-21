// One shared skin-tone range for a crowd (src/crowd_skin.js, J's UAT #13): a person's shade depends on the seed and
// nothing else, spreads across the range, and reaches a figure as a tint over the base tone texture (one material per
// shade, shared by everyone with that shade). Faces for close-ups come from the same nation's profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { CROWD_SKIN, crowdSkin, crowdShade, crowdFace, seedRandom } from '../src/crowd_skin.js';
import { footballKit } from '../kits/football/index.js';

const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).reduce((a, b) => a + b);

test('crowdSkin: the same seed gives the same shade; shades spread over the range and stay inside it', () => {
  assert.deepEqual(crowdSkin(42), crowdSkin(42));
  assert.notDeepEqual(crowdSkin(42), crowdSkin(43));
  const ts = Array.from({ length: 400 }, (_, i) => crowdSkin(`p${i}`).t);
  assert.ok(ts.every((t) => t >= 0 && t <= 1));
  const mean = ts.reduce((a, b) => a + b) / ts.length, sd = Math.sqrt(ts.reduce((a, t) => a + (t - mean) ** 2, 0) / ts.length);
  assert.ok(Math.abs(mean - CROWD_SKIN.mean) < 0.05, `mean ${mean.toFixed(2)}`);
  assert.ok(sd > 0.18, `spread ${sd.toFixed(2)}: people visibly differ`);
  assert.ok(lum(crowdShade(0)) > lum(crowdShade(0.5)) && lum(crowdShade(0.5)) > lum(crowdShade(1)), 'lighter to deeper');
  assert.equal(crowdShade(0), CROWD_SKIN.light); assert.equal(crowdShade(1), CROWD_SKIN.deep);
});

test('crowdSkin: nothing but the seed decides (no side, rank or role argument), and every person uses the one base texture', () => {
  assert.equal(crowdSkin.length, 1, 'one argument besides the config default');
  const keys = new Set(Array.from({ length: 50 }, (_, i) => crowdSkin(i).skin));
  assert.deepEqual([...keys], [CROWD_SKIN.base]);
  const r = seedRandom('x'), a = r(), b = r(); assert.ok(a !== b && a >= 0 && a < 1);
});

test('a figure takes the tint over its tone texture; the same shade shares one material, another shade gets its own', async () => {
  const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const make = (seed) => { const s = crowdSkin(seed); return makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache(), level: 2, skin: s.skin, skinTint: s.tint }); };
  const mat = (f) => { let m = null; f.root.traverse((o) => { if (o.isSkinnedMesh && o.name.startsWith('body') && !m) m = o.material; }); return m; };
  const a = make(1), b = make(1), c = make(5);
  assert.equal(mat(a), mat(b), 'same shade, same material');
  assert.notEqual(mat(a), mat(c));
  assert.equal(`#${mat(a).color.getHexString()}`, crowdSkin(1).tint);
  const plain = makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache(), level: 2, skin: 'medium' });
  assert.equal(mat(plain).color.getHexString(), 'ffffff', 'no tint: the texture as it is');
});

test('crowdFace: varied by seed, all from the crowd profile', () => {
  const a = crowdFace(1), b = crowdFace(2);
  assert.notDeepEqual(a.values, b.values);
  assert.deepEqual(crowdFace(1), a);
});
