// tools/land_lab/ground.js: the made-up map that land, water and trees are tried on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleGround, SAMPLE } from '../tools/land_lab/ground.js';

const G = sampleGround(), at = (x, z) => { const i = Math.round((x + G.size / 2) / G.cell), j = Math.round((z + G.size / 2) / G.cell); return j * G.n + i; };

test('the sample map has the ground a castle game needs: flat top, moat, lake, plateau, dunes, woods', () => {
  assert.equal(G.h.length, G.n * G.n); assert.equal(G.n, SAMPLE.size / SAMPLE.cell + 1); assert.ok(G.h.every(Number.isFinite));
  assert.ok(Math.abs(G.h[at(0, 0)] - 6) < 0.01 && Math.abs(G.h[at(20, 10)] - 6) < 0.01, 'the castle site is level');
  for (let a = 0; a < 6.28; a += 0.3) assert.ok(G.h[at(37 * Math.cos(a), 37 * Math.sin(a))] < SAMPLE.moat.level, 'the moat is dug all the way round');
  assert.ok(G.h[at(-92, 8)] < G.level && G.h[at(70, 86)] < G.level, 'the lake and pond are under water');
  assert.ok(G.h[at(78, -80)] > 12, 'the plateau stands up'); assert.ok(G.sand[at(118, 22)] > 0.9 && G.sand[at(0, 0)] === 0);
  assert.ok(G.forest.some((v) => v > 0.9)); assert.ok(G.forest.every((v, i) => !v || (G.h[i] > 0.2 && G.sand[i] < 1)), 'no trees in water or on full sand');
});

test('the sample map is the same every time', () => assert.deepEqual(sampleGround().h, G.h));
