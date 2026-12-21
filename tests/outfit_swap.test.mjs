// Runtime outfit swaps (figures.js fig.setOutfit): dress a figure in a 1924 uniform, strip it to underwear, back to
// the bare body, on the same skeleton; eager and lazy figures; the body under the gear comes back whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure, FIGURES } from '../src/figures.js';
import { tailoredOutfit } from '../src/tailored.js';
import { underwearOutfit } from '../src/underwear.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { uniforms } from '../kits/1924/uniforms.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const LEVELS = FIGURES.levels.phone;
const uniform = () => tailoredOutfit(uniforms.cuts.field, { colors: uniforms.palettes.olive, rank: uniforms.ranks.corporal });
const gearAt = (fig, k) => fig.meshes[`${LEVELS[k]}_gear`];
const bodyTris = (fig, k) => fig.meshes[LEVELS[k]].geometry.index.count / 3;

for (const lazy of [false, true]) test(`${lazy ? 'lazy' : 'eager'}: uniform -> underwear -> bare -> uniform, same skeleton`, async () => {
  const a = await assetsP, spec = bodySpec('base');
  const bareFig = makeFigure(a, { spec, lazyLevels: lazy });
  const full = bodyTris(bareFig, 0);
  const grounds = [];
  const fig = makeFigure(a, { spec, outfit: uniform(), lazyLevels: lazy, onGround: (g) => grounds.push(g) });
  const skel = fig.skeleton, root = fig.root;
  assert.ok(gearAt(fig, 0)?.parent, 'uniform gear on');
  assert.ok(bodyTris(fig, 0) < full, 'skin under the uniform hidden');
  const uniformPieces = fig.pieces[0].length;
  assert.ok(uniformPieces > 0, 'cap and boards');

  fig.setOutfit(underwearOutfit());
  assert.equal(fig.skeleton, skel); assert.equal(fig.root, root);
  assert.equal(fig.outfit.garments.length, 2);
  const g = gearAt(fig, 0); assert.ok(g?.parent && g.visible, 'underwear on');
  assert.ok(g.geometry.index.count > 0);
  assert.equal(fig.pieces[0].length, 0, 'no cap or boards in underwear');
  assert.ok(bodyTris(fig, 0) < full && bodyTris(fig, 0) > full * 0.6, 'most skin shows');
  g.geometry.computeBoundingBox();
  const hips = a.skeleton.bones.find((b) => b.name === 'Hips');
  assert.ok(g.geometry.boundingBox.min.y > 0.3, `no cloth on the shins (${g.geometry.boundingBox.min.y})`);
  assert.ok(fig.ground >= 0 && fig.ground < 0.01, `barefoot: on the ground (${fig.ground})`);
  assert.ok(grounds.length >= 1, 'the ground was reported again (the boots came off)');

  fig.setOutfit(null);
  assert.equal(gearAt(fig, 0), undefined);
  assert.equal(bodyTris(fig, 0), full, 'the bare body whole again');
  assert.equal(fig.ground, 0);

  fig.setOutfit(uniform());
  assert.ok(gearAt(fig, 0)?.parent); assert.equal(fig.pieces[0].length, uniformPieces);
  if (lazy) { assert.equal(fig.hasLevel(2), false); fig.setLevel(2); assert.ok(gearAt(fig, 2)?.visible); }
  else for (const k of LEVELS.keys()) assert.ok(gearAt(fig, k), `level ${k}`);
  fig.dispose(); bareFig.dispose();
  void hips;
});
