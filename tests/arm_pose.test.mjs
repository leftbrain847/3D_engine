// Arm pose (src/arm_pose.js): a wide trunk holds the arms out, so the arm's lower half stays outside the trunk on
// every body: weight x height x sex. An average body's arms do not move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, bodyFor } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { ARM_POSE, armAbduction } from '../src/arm_pose.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const spec = (g, h, w) => ({ kind: 'character', values: { weight: w, gender: g, height: h } });

test('the arms clear the trunk across weight x height x sex', async () => {
  const a = await assetsP, deg = (r) => (r * 180 / Math.PI).toFixed(1);
  for (const g of [0, 1]) for (const h of [-1, 0, 1]) for (const w of [-0.6, 0, 0.6, 1.2]) {
    const b = bodyFor(a, spec(g, h, w)), tag = `gender ${g} height ${h} weight ${w} (swung ${deg(b.arms.Left)} deg)`;
    assert.ok(b.arms.Left <= ARM_POSE.max && b.arms.Left === b.arms.Right, `${tag}: a symmetric swing within the limit`);
    // on the posed rest shape, with the room taken away, at most a sliver more swing is needed (the armpit's skin, half
    // on the arm, goes a little way out with it): the arm lies outside the trunk
    const again = armAbduction(b.geos.body, b.joints, a.skeleton, { ...ARM_POSE, clear: 0 }), tol = 0.035;
    assert.ok(again.Left <= tol, `${tag}: the left arm is still ${deg(again.Left)} deg into the trunk`);
    assert.ok(again.Right <= tol, `${tag}: the right arm is still ${deg(again.Right)} deg into the trunk`);
  }
});

test('an average body keeps its arms; a short heavy woman\'s swing out and her joints follow', async () => {
  const a = await assetsP;
  const avg = bodyFor(a, spec(0, 0, 0));
  assert.equal(avg.arms.Left, 0, 'the average man\'s arms do not move');
  const sh = bodyFor(a, spec(1, -1, 1.2)), J = sh.joints;
  assert.ok(sh.arms.Left > 0.1, `the short heavy woman's arms swing out (${sh.arms.Left.toFixed(2)} rad)`);
  // the forearm's joint went outward with the skin, about the shoulder (its distance to it kept)
  const r0 = a.joints.LeftForeArm.clone().add(sh.moves.get('LeftForeArm')).distanceTo(J.LeftArm);
  assert.ok(J.LeftForeArm.x > J.LeftArm.x + 0.05, 'the elbow lies out from the shoulder');
  assert.ok(Math.abs(r0 - J.LeftForeArm.distanceTo(J.LeftArm)) < 1e-6, 'the moves and the joints agree');
});
