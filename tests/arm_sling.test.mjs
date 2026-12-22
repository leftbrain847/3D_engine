// The arm sling (src/arm_sling.js) on the real rig: the forearm lies across the chest whatever the clip does, and lets go cleanly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { ARM_SLING, wearSling } from '../src/arm_sling.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
async function body() {
  const a = await assetsP, bones = a.skeleton.bones.map((b) => { const c = new THREE.Bone(); c.name = b.name; c.position.copy(b.position); c.quaternion.copy(b.quaternion); return c; });
  const root = new THREE.Group(); a.skeleton.bones.forEach((b, i) => { const p = a.skeleton.bones.indexOf(b.parent); (p < 0 ? root : bones[p]).add(bones[i]); });
  root.updateMatrixWorld(true); return { root, skeleton: new THREE.Skeleton(bones), bone: (n) => bones.find((b) => b.name === n) };
}
const at = (fig, n) => new THREE.Vector3().setFromMatrixPosition(fig.bone(n).matrixWorld);

for (const side of ['left', 'right']) test(`the ${side} forearm lies across the chest and follows it`, async () => {
  const fig = await body(), S = side === 'left' ? 'Left' : 'Right', sg = side === 'left' ? 1 : -1, w = wearSling(fig, { side });
  w.hold(); const h = at(fig, `${S}Hand`), e = at(fig, `${S}ForeArm`), up = at(fig, `${S}Arm`);
  assert.ok(h.y < up.y - 0.2 && h.y > up.y - 0.45, `the wrist rests at the belly: ${h.y}`); assert.ok(h.z > up.z + 0.1, 'in front of him');
  assert.ok(h.x * sg < e.x * sg - 0.12, 'the forearm points across the body');
  fig.bone('Spine1').rotation.y += 0.6; fig.bone(`${S}Arm`).rotation.x += 1; fig.root.updateMatrixWorld(true); w.hold();
  const chest = fig.bone('Spine1'), i = fig.skeleton.bones.indexOf(chest), local = at(fig, `${S}Hand`).applyMatrix4(chest.matrixWorld.clone().invert()).applyMatrix4(fig.skeleton.boneInverses[i].clone().invert());
  assert.ok(local.distanceTo(w.wrist) < 1e-3, 'the same place on the chest after the chest turned and the clip swung the arm');
});

test('letting go gives the arm back to the clip, also when held for many frames', async () => {
  const fig = await body(), w = wearSling(fig), q = fig.bone('LeftArm').quaternion.clone(), f = fig.bone('LeftForeArm').quaternion.clone();
  for (let i = 0; i < 5; i++) w.hold(); assert.ok(q.angleTo(fig.bone('LeftArm').quaternion) > 0.1);
  w.hold(false); assert.deepEqual(fig.bone('LeftArm').quaternion.toArray(), q.toArray()); assert.deepEqual(fig.bone('LeftForeArm').quaternion.toArray(), f.toArray());
});

test('the cloth is small, sound geometry on the chest bone, and comes off', async () => {
  const fig = await body(), w = wearSling(fig), g = w.mesh.geometry;
  assert.equal(w.mesh.parent.name, ARM_SLING.bone); assert.ok(g.index.count / 3 < 400, `${g.index.count / 3} triangles`);
  assert.ok([...g.attributes.position.array].every(Number.isFinite)); w.remove(); assert.equal(w.mesh.parent, null);
});
