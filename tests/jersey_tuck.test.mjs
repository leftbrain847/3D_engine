// The jersey's tucked hem stays inside the pants: it ends inside the pants' rise with room to spare, and short of the
// glutes, where coarse detail levels' hem triangles poked out through the pants (lod2 marks on the seat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTFIT } from '../kits/football/index.js';

const TUCK = { minOverlap: 0.035, maxBelowHip: 0 }; // m: hem tucked at least this far under the waistband; never below the hip joint

test('jersey hem: tucked under the waistband, short of the glutes', () => {
  const overlap = OUTFIT.pants.waistAboveHip - OUTFIT.jersey.hemBelowHip;
  assert.ok(overlap >= TUCK.minOverlap, `tucked ${(overlap * 100).toFixed(1)} cm`);
  assert.ok(OUTFIT.jersey.hemBelowHip >= TUCK.maxBelowHip, `hem ${(OUTFIT.jersey.hemBelowHip * 100).toFixed(1)} cm from the hip joint`);
});
