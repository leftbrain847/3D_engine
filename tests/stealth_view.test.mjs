// Stealth you can read: sight fans stop at walls and only the nearest are drawn, sounds carry and muffle, alerts climb at once and cool a
// stage at a time, searchers share out the places, talk wraps and stays on screen, and the strip names only what you know is near.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { castFan, sightColor, createSightCones, SIGHT } from '../src/sight.js';
import { heardBy, createNoiseRings, NOISE } from '../src/noise.js';
import { calmState, raiseAlert, stepAlert, searchPlan, ALERT_STAGES } from '../src/alert_stages.js';
import { overheadScale, wrapWords, keepOnScreen, createOverheadMarks, createSpeechBubbles } from '../src/overhead.js';
import { timelineLayout } from '../src/timeline_strip.js';
import { loadControlsSide } from '../src/flick_pad.js';

const cam = new THREE.PerspectiveCamera(60, 0.5, 0.1, 100); cam.position.set(0, 2, 6); cam.updateMatrixWorld();

test('a fan reaches its range in the open and stops at a wall', () => {
  const w = { x: 0, z: 0, heading: 0, range: 10, fovDeg: 90 }; assert.ok(castFan(w, () => false).every((d) => d === 10)); const c = castFan(w, (x, z) => z > 4); assert.ok(c[SIGHT.rays / 2] <= 4.5); assert.ok(c.length === SIGHT.rays + 1);
  assert.notEqual(sightColor(0).getHex(), sightColor(1).getHex());
});
test('cones: the nearest few, in one draw call', () => {
  const C = createSightCones(), many = Array.from({ length: 12 }, (_, i) => ({ id: `g${i}`, x: i * 2, z: 0, heading: 0, range: 8, level: 0 })); C.update(many, { eye: { x: 0, z: 0 }, blocked: () => false, dt: 0.1 }); assert.equal(C.drawn, SIGHT.max);
  C.update([], { eye: { x: 0, z: 0 }, blocked: () => false }); assert.equal(C.mesh.visible, false);
});
test('noise: nearest first, a wall muffles, rings come from a pool and die', () => {
  const ppl = [{ id: 'far', x: 9, z: 0 }, { id: 'near', x: 2, z: 0 }, { id: 'out', x: 20, z: 0 }]; assert.deepEqual(heardBy({ x: 0, z: 0, radius: 10 }, ppl).map((p) => p.id), ['near', 'far']);
  assert.deepEqual(heardBy({ x: 0, z: 0, radius: 10 }, ppl, { muffled: () => true }).map((p) => p.id), ['near']); const R = createNoiseRings(); for (let i = 0; i < 30; i++) R.emit({ x: 0, z: 0, radius: 10 }); assert.equal(R.live, NOISE.pool); for (let i = 0; i < 30; i++) R.update(0.1); assert.equal(R.live, 0);
});
test('alerts climb at once, never drop on a lesser scare, and cool one stage at a time', () => {
  let A = raiseAlert(calmState(), 'lockdown', { x: 1, z: 2 }); A = raiseAlert(A, 'suspicious'); assert.equal(A.stage, 'lockdown'); assert.deepEqual(A.last, { x: 1, z: 2 });
  const seen = []; for (let i = 0; i < 400; i++) { A = stepAlert(A, 0.5); if (seen.at(-1) !== A.stage) seen.push(A.stage); } assert.deepEqual(seen, ['lockdown', 'hunting', 'suspicious', 'calm']); assert.equal(A.last, null);
});
test('a search: each place once, shared among the nearest', () => {
  const searchers = Array.from({ length: 6 }, (_, i) => ({ id: i, x: i * 3, z: 0 })), spots = Array.from({ length: 20 }, (_, i) => ({ key: `s${i}`, x: i, z: 1 })), J = searchPlan({ searchers, last: { x: 0, z: 0 }, spots }), all = J.flatMap((j) => j.spots);
  assert.equal(J.length, ALERT_STAGES.searchers); assert.equal(new Set(all).size, all.length); assert.ok(J.every((j) => j.spots.length === ALERT_STAGES.spotsEach)); assert.deepEqual(searchPlan({ searchers, last: null, spots }), []);
});
test('marks and bubbles: sized within limits, wrapped, kept on screen, gone when done', () => {
  assert.equal(overheadScale(1), 1); assert.ok(overheadScale(500) <= 1.5); assert.deepEqual(wrapWords('one two three', 7, (t) => t.length), ['one two', 'three']); assert.equal(keepOnScreen(0, 0.5), 0.5); assert.ok(keepOnScreen(0.9, 0.5) > 0.5);
  const M = createOverheadMarks(); M.update([{ id: 'a', x: 0, y: 2, z: 0, fill: 0.5, state: 'wary' }], cam, 0.1); assert.equal(M.group.children.length, 1); M.update([], cam, 0.1); assert.equal(M.group.children.length, 0);
  const T = createSpeechBubbles(); T.say('a', 'hello there', { seconds: 1 }); T.update(0.5, () => ({ x: 0, y: 2, z: 0 }), cam); assert.deepEqual(T.live, ['a']); T.update(0.6, () => ({ x: 0, y: 2, z: 0 }), cam); assert.deepEqual(T.live, []);
});
test('the strip: known events only, the one just happening first', () => {
  const E = [{ id: 'a', at: 2, label: 'A', known: true }, { id: 'b', at: 3, label: 'B', known: false }, { id: 'c', at: 9, label: 'C', known: true }], D = { length: 10, events: E };
  assert.equal(timelineLayout(1, D).next.id, 'a'); assert.equal(timelineLayout(2.1, D).next.id, 'a'); assert.equal(timelineLayout(2.6, D).next, null); assert.equal(timelineLayout(5, D).now, 0.5); assert.equal(timelineLayout(5, D).marks[0].past, true);
});
test("a game's own starting side, until the player picks one", () => {
  const S = (v) => ({ getItem: () => v }); assert.equal(loadControlsSide(S(null), 'k', 'stickLeft'), 'stickLeft'); assert.equal(loadControlsSide(S('stickRight'), 'k', 'stickLeft'), 'stickRight'); assert.equal(loadControlsSide({ getItem() { throw new Error('no'); } }, 'k', 'stickLeft'), 'stickLeft');
});

test('a mark over someone right beside you is no bigger on screen than six metres off', async () => {
  const { markScale, OVERHEAD } = await import('../src/overhead.js'); const M = OVERHEAD.mark, onScreen = (d) => markScale(d) / d;
  for (const d of [0.5, 1, 2, 4, 5.9]) assert.ok(Math.abs(onScreen(d) - onScreen(M.hold)) < 1e-9, `${d} m`);
  assert.ok(onScreen(12) < onScreen(M.hold)); assert.equal(markScale(30), overheadScale(30));
});

test('a speech bubble stays whole on screen for a speaker at, or just past, the edge', () => {
  for (const half of [0.3, 0.6]) for (const x of [-1.25, -1, -0.9, 0, 0.9, 1, 1.25]) { const c = keepOnScreen(x, half), left = x - c * 2 * half, right = left + 2 * half; assert.ok(left >= -1 - 1e-9 && right <= 1 + 1e-9, `${x} ${half}: ${left} to ${right}`); }
});
