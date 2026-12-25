// Football pants: the cloth bridged between the legs stays at the crotch, so each thigh keeps its own shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTFIT } from '../kits/football/outfit.js';

test('the pants bridge cloth only at the crotch, not down the thighs', () => {
  const B = OUTFIT.pants.bridge;
  // across: fades out within 12 cm of the middle, full only near it
  assert.ok(B.wide[0] <= 0.12 && B.wide[1] < B.wide[0] && B.wide[1] > 0);
  // down: gone by 22 cm below the hips (it reached 34 cm, half the thigh, and the two legs read as one)
  assert.ok(B.down[0] <= 0.22 && B.down[1] < B.down[0]);
  // pads stay thin under stretch cloth
  assert.ok(OUTFIT.pants.thighPad <= 0.01 && OUTFIT.pants.seat.ease <= 0.015);
});

test('the pants close onto the leg at the hem: a cuff over the sock, under the knee pad', async () => {
  const { footballOutfit, DEFAULT_UNIFORM } = await import('../kits/football/index.js');
  const P = OUTFIT.pants;
  // the cuff sits over the sock it covers, and well under the pad above it
  assert.ok(P.cuff.thick > OUTFIT.socks.thick && P.cuff.thick < P.kneePad);
  assert.ok(P.cuff.rise > 0 && P.cuff.rise < P.belowKnee);
  // on the garment: at the hem the offset is the cuff's, whatever pads are there; above the cuff the knee pad stands off
  const pants = footballOutfit(DEFAULT_UNIFORM, { number: 84, name: 'Okafor' }).garments.find((g) => g.name === 'pants');
  const J = { Hips: { x: 0, y: 1.0, z: 0 }, LeftLeg: { x: 0.1, y: 0.5, z: 0 }, RightLeg: { x: -0.1, y: 0.5, z: 0 }, LeftUpLeg: { x: 0.1, y: 0.95, z: 0 }, RightUpLeg: { x: -0.1, y: 0.95, z: 0 }, LeftFoot: { x: 0.1, y: 0.08, z: 0 }, RightFoot: { x: -0.1, y: 0.08, z: 0 }, Spine: { x: 0, y: 1.1, z: 0 }, Spine1: { x: 0, y: 1.2, z: 0 }, Spine2: { x: 0, y: 1.3, z: 0 }, Neck: { x: 0, y: 1.5, z: 0 }, LeftShoulder: { x: 0.08, y: 1.45, z: 0 }, RightShoulder: { x: -0.08, y: 1.45, z: 0 }, LeftArm: { x: 0.2, y: 1.45, z: 0 }, RightArm: { x: -0.2, y: 1.45, z: 0 }, Head: { x: 0, y: 1.6, z: 0 } };
  const ctx = {
    j: (n) => J[n] ?? { x: 0, y: 1, z: 0 },
    along: (p, a, b) => ({ t: (J[a].y - p.y) / (J[a].y - J[b].y), d: 0.06 }),
    around: () => 0, // the front of the leg, where the knee pad is
    _pads: { hem: 1.03 }, // the jersey's hem, far above the knee
  };
  const hem = 0.5 - P.belowKnee, at = (y) => pants.offset({ x: 0.1, y, z: 0.07 }, { x: 0, y: 0, z: 1 }, ctx);
  assert.ok(Math.abs(at(hem) - P.cuff.thick) < 1e-9, `at the hem ${at(hem)}`);
  assert.ok(at(hem + P.cuff.rise / 2) < at(hem + P.cuff.rise));
  assert.ok(at(0.5) > P.kneePad, `over the knee ${at(0.5)}`);
});
