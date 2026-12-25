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
