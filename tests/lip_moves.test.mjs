// The lips' own moves (expressions.js EXPRESSIONS.lipMoves): AU25 parts them, AU18 puckers, AU22 funnels; talking's still frame is an open vowel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EXPRESSIONS, lipDisplacement } from '../src/expressions.js';
import { FACE_MUSCLES, talkWeights } from '../src/face_muscles.js';

// points on a flat mouth: just above and below the lip line at the middle, at the corner, and far off
const J = EXPRESSIONS.jaw, lip = J.lip[0], pts = { up: [0, lip + 0.002, 0.16], low: [0, lip - 0.002, 0.16], corner: [0.025, lip + 0.9 * 0.025 ** 2, 0.15], far: [0.05, lip + 0.04, 0.12] };
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Object.values(pts).flat(), 3));
const at = (d, k) => { const i = Object.keys(pts).indexOf(k); return [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]]; };

test('AU25 parts the lips: the upper up, the lower down, the corners and the face beyond stay', () => {
  const d = lipDisplacement(geo, EXPRESSIONS.lipMoves.AU25);
  assert.ok(at(d, 'up')[1] > 0.0005 && at(d, 'low')[1] < -0.001, `${at(d, 'up')[1]} ${at(d, 'low')[1]}`);
  assert.ok(Math.abs(at(d, 'corner')[1]) < 0.0004, 'the corners hold'); assert.deepEqual(at(d, 'far'), [0, 0, 0]);
});

test('AU18 pushes the lips forward and draws the corners in; AU22 pushes them out and turns them apart', () => {
  const p = lipDisplacement(geo, EXPRESSIONS.lipMoves.AU18), f = lipDisplacement(geo, EXPRESSIONS.lipMoves.AU22);
  assert.ok(at(p, 'up')[2] > 0.003 && at(p, 'corner')[0] < -0.002, 'pucker: forward, narrower');
  assert.ok(at(f, 'up')[2] > 0.002 && at(f, 'up')[1] > 0.001 && at(f, 'low')[1] < -0.001, 'funnel: forward, everted');
  for (const au of ['AU18', 'AU22', 'AU25']) assert.ok(FACE_MUSCLES.aus.includes(au) && EXPRESSIONS.names.includes(au), `${au} is a morph`);
});

test("talking's still frame is an open vowel: the jaw down, the lips apart, not puckered", () => {
  const w = talkWeights(FACE_MUSCLES.talk.still);
  assert.ok(w.AU26 > 0.3 && w.AU25 > 0.4, `jaw ${w.AU26}, lips ${w.AU25}`); assert.ok(w.AU18 < 0.1 && w.AU22 < 0.1);
  let r = 0; for (let t = 0; t < 3; t += 0.05) r = Math.max(r, talkWeights(t).AU18); assert.ok(r > 0.3, 'it puckers at times');
});
