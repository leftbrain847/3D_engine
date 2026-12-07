// The skin's body regions come from the rig's weights, and its settings change live (the close-up lab's Skin tab).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, skinMaterial, setSkin, SKIN_REGIONS, FIGURES } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });

test('every skinned vertex gets region weights; hands, feet, head and joints are where the rig says', async () => {
  const assets = await assetsP, m = assets.meshes.body, g = m.geometry, A = g.attributes.skRegA, B = g.attributes.skRegB;
  assert.ok(A && B && A.count === g.attributes.position.count);
  const names = m.skeleton.bones.map((b) => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const reg = (i) => [A.getX(i), A.getY(i), A.getZ(i), A.getW(i), B.getX(i), B.getY(i), B.getZ(i), B.getW(i)];
  const main = (i) => { const I = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], W = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]; const k = W.indexOf(Math.max(...W)); return W[k] > 0.6 ? names[I[k]] : ''; }; // the bone a vertex clearly sits on ('' when shared)
  const seen = Object.fromEntries(SKIN_REGIONS.map((k) => [k, 0]));
  let joints = 0;
  for (let i = 0; i < A.count; i++) {
    const r = reg(i), sum = r.slice(0, 7).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-3, `vertex ${i} base regions sum to 1`);
    const top = SKIN_REGIONS[r.slice(0, 7).indexOf(Math.max(...r.slice(0, 7)))]; seen[top]++;
    if (r[7] > 0.5) joints++;
    const bone = main(i);
    if (/^Head$/.test(bone) && r[0] < 0.5) assert.fail(`vertex ${i} on the head bone is not mostly head`);
    if (/Finger|Thumb/.test(bone)) assert.ok(r[4] > 0.5, `vertex ${i} on ${bone} is mostly hands`);
  }
  for (const k of ['head', 'neck', 'torso', 'arms', 'hands', 'legs', 'feet']) assert.ok(seen[k] > 50, `${k}: ${seen[k]} vertices`);
  assert.ok(joints > 200 && joints < A.count * 0.25, `joints: ${joints}`);
});

test('setSkin changes the uniforms in place, with no new program', () => {
  const m = skinMaterial(new THREE.Texture(), null), U = m.userData.skin, key = m.customProgramCacheKey();
  setSkin(m, { pores: 0.9, poreCells: 4000, regions: { hands: { pores: 2, size: 0.5, rough: 0.1 } }, show: true, pick: 'hands' });
  assert.equal(U.skDetail.value.z, 0.9); assert.equal(U.skDetail.value.w, 4000);
  const h = SKIN_REGIONS.indexOf('hands');
  assert.equal(U.skRAmt.value[h], 2); assert.equal(U.skRSize.value[h], 0.5); assert.equal(U.skRRough.value[h], 0.1);
  assert.equal(U.skRAmt.value[0], FIGURES.skin.regions.head.pores, 'other regions keep theirs');
  assert.equal(U.skShow.value, 1); assert.equal(U.skPick.value, h);
  assert.equal(m.customProgramCacheKey(), key);
});
