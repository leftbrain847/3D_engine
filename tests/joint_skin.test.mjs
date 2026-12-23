// Joint skinning (src/joint_skin.js): a limb keeps its width when it bends or twists, at rest nothing moves, single-bone
// skin is three's, the shader and the CPU follow the same rules, and every figure and its gear carry the joints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { JOINT_SKIN, installJointSkin, centreJoints, jointPoint, jointSkinChunks, polar } from '../src/joint_skin.js';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const V = (...a) => new THREE.Vector3(...a);

/** A tube along y with a joint at y = 0: the ring there is shared half and half. */
function tube() {
  const pos = [], ix = [], wt = [], R = 0.05;
  for (let r = 0; r <= 10; r++) for (let k = 0; k < 12; k++) { const y = (5 - r) * 0.02, w = Math.min(1, Math.max(0, 0.5 + y / 0.1)), a = (k / 12) * 2 * Math.PI; pos.push(R * Math.cos(a), y, R * Math.sin(a)); ix.push(0, 1, 0, 0); wt.push(w, 1 - w, 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  const a = new THREE.Bone(), b = new THREE.Bone(); a.name = 'a'; b.name = 'b'; a.position.y = 0.3; b.position.y = -0.3; a.add(b);
  return { g, bones: [a, b], joints: { a: V(0, 0.3, 0), b: V(0, 0, 0.0001) }, R };
}
const mid = 5 * 12; // the shared ring
const pose = (axis, deg) => { const m = [new THREE.Matrix4(), new THREE.Matrix4().makeRotationAxis(axis, THREE.MathUtils.degToRad(deg))]; return (i) => m[i]; };
const dist = (g, mats) => { let s = 0; for (let k = 0; k < 12; k++) s += jointPoint(g, mid + k, V().fromBufferAttribute(g.attributes.position, mid + k), mats).length(); return s / 12; };

test('a bend and a twist keep the limb its width, where averaging matrices thins it', () => {
  const { g, bones, joints, R } = tube();
  for (const [axis, deg] of [[V(1, 0, 0), 120], [V(0, 1, 0), 150]]) {
    g.deleteAttribute('jointAt'); const plain = dist(g, pose(axis, deg));
    centreJoints(g, bones, joints); const kept = dist(g, pose(axis, deg));
    assert.ok(plain < R * 0.86, `three's blend at ${deg}: ${plain}`); assert.ok(Math.abs(kept - R) < R * 0.01, `joint skin at ${deg}: ${kept}`);
  }
});

test('at rest nothing moves; skin on one bone takes the plain path; skin far from its joint too', () => {
  const { g, bones, joints } = tube(); centreJoints(g, bones, joints);
  const rest = pose(V(1, 0, 0), 0), bent = pose(V(1, 0, 0), 90), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) assert.ok(jointPoint(g, i, V().fromBufferAttribute(p, i), rest).distanceTo(V().fromBufferAttribute(p, i)) < 1e-6);
  assert.deepEqual([0, 1, 2].map((k) => g.attributes.jointAt.array[k]), [0, 0, 0], 'the top ring is on one bone');
  const far = tube(); far.g.attributes.position.setXYZ(mid, 0.4, 0, 0); centreJoints(far.g, far.bones, far.joints);
  const j = jointPoint(far.g, mid, V(0.4, 0, 0), bent), l = V(0.4, 0, 0).multiplyScalar(0.5).add(V(0.4, 0, 0).applyMatrix4(bent(1)).multiplyScalar(0.5));
  assert.ok(j.distanceTo(l) < 1e-6);
});

test('the polar step gives a rotation up to a 150 degree bend', () => {
  const q = new THREE.Matrix4().makeRotationAxis(V(1, 2, 0.5).normalize(), THREE.MathUtils.degToRad(150)).elements, a = new Float64Array(9);
  [0, 1, 2, 4, 5, 6, 8, 9, 10].forEach((e, k) => { a[k] = 0.5 * q[e] + 0.5 * (k % 4 === 0 ? 1 : 0); });
  polar(a); for (let c = 0; c < 3; c++) assert.ok(Math.abs(Math.hypot(a[c * 3], a[c * 3 + 1], a[c * 3 + 2]) - 1) < 0.01, `column ${c}`);
});

test('the shader chunks go into three once, and the config is what they are built from', () => {
  assert.equal(installJointSkin(), true); const S = THREE.ShaderChunk, n = S.skinning_pars_vertex.length; installJointSkin(); assert.equal(S.skinning_pars_vertex.length, n);
  for (const k of ['skinbase_vertex', 'skinnormal_vertex', 'skinning_vertex']) assert.match(S[k], /jsOn/, k);
  const c = jointSkinChunks({ ...JOINT_SKIN, steps: 7, inner: 0.25 }); assert.match(c.pars, /i < 7/); assert.match(c.vertex[1], /jointAt\.w \* 0\.2500/);
});

test('every body mesh and its gear carry the joints, on the shaped body\'s own', async () => {
  const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const f = makeFigure(assets, { spec: { values: { height: 0.5 } }, outfit: casualOutfit(CASUAL.colors), team: teamCache() });
  for (const [n, m] of Object.entries(f.meshes)) if (/^body/.test(n)) assert.ok(m.geometry.attributes.jointAt, n);
  // the knee's shared skin turns about the knee of this taller body
  const g = f.meshes.body.geometry, names = f.skeleton.bones.map((b) => b.name), i0 = names.indexOf('LeftUpLeg'), i1 = names.indexOf('LeftLeg'), I = g.attributes.skinIndex, W = g.attributes.skinWeight, J = g.attributes.jointAt;
  const knee = V().setFromMatrixPosition(f.skeleton.boneInverses[i1].clone().invert()); let seen = 0;
  for (let i = 0; i < I.count; i++) { const w = [0, 0]; for (const c of ['X', 'Y', 'Z', 'W']) { if (I[`get${c}`](i) === i0) w[0] += W[`get${c}`](i); if (I[`get${c}`](i) === i1) w[1] += W[`get${c}`](i); } if (w[0] > 0.4 && w[1] > 0.4) { seen++; assert.ok(V().fromBufferAttribute(J, i).distanceTo(knee) < 0.02); } }
  assert.ok(seen > 5, `${seen} shared knee vertices`);
});
