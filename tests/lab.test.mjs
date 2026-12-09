// The close-up lab's pure parts: link state, lens maths, supersampling, the "drawn" list and the inspector's flags.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAB, STATE_KEYS, defaultState, parseState, stateQuery, lensFov, frameDistance, supersample, DRAWN, drawn, needsRebuild, outlineEdges } from '../tools/lab_state.js';
import { angleDiff, scanFlags, nextFlag } from '../tools/lab_inspect_math.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';

test('a default state makes an empty link, and a link round-trips', () => {
  assert.equal(stateQuery(defaultState()), '');
  const s = { ...defaultState(), seed: 42, cam: 'eye', zoom: 2.5, tone: 'aces', bg: '#102030' };
  assert.deepEqual(parseState(stateQuery(s)), s);
});

test('bad or unknown link values fall back to defaults; numbers clamp', () => {
  const s = parseState('cam=nope&zoom=99&seed=-5&bg=red&junk=1&tilt=abc');
  assert.equal(s.cam, STATE_KEYS.cam.def);
  assert.equal(s.zoom, 5);
  assert.equal(s.seed, 0);
  assert.equal(s.bg, LAB.bg.def);
  assert.equal(s.tilt, STATE_KEYS.tilt.def);
  assert.ok(!('junk' in s));
});

test('lens maths: a 24 mm tall subject at the focal length fills the frame', () => {
  assert.ok(Math.abs(lensFov(50) - 26.99) < 0.01);
  // a subject as tall as the sensor, at a distance equal to the focal length, exactly fills it
  assert.ok(Math.abs(frameDistance(0.024, 50) - 0.05) < 1e-9);
  assert.ok(Math.abs(frameDistance(1, 85, 2) - frameDistance(1, 85) / 2) < 1e-9);
});

test('supersampling backs off past the pixel budget and never drops below 1', () => {
  assert.equal(supersample(2, 800, 600, 1), 2);
  assert.equal(supersample(9, 800, 600, 1), LAB.maxSs);
  const f = supersample(3, 3840, 2160, 2);
  assert.ok(3840 * 2160 * f * f <= LAB.maxPixels && f >= 1);
  assert.equal(supersample(0, 10, 10), 1);
  // auto: 2× on a 1× screen; the screen's own pixels on a phone (dpr 3 → capped 2 by the lab → 2, not 4)
  assert.equal(supersample('auto', 800, 600, 1), 2);
  assert.equal(supersample('auto', 390, 844, 2), 2);
  assert.equal(LAB.techniques.ss.def, 'auto');
});

test('only figure keys rebuild the figure', () => {
  const a = defaultState();
  assert.equal(needsRebuild(a, { ...a, cam: 'eye', light: 'sun' }), false);
  assert.equal(needsRebuild(a, { ...a, seed: 8 }), true);
});

test('DRAWN is exactly the non-morph, non-bone controls the engine source reads', () => {
  const src = ['figures', 'face_render', 'face_config', 'face_shared', 'face_skin', 'face_eyes', 'face_brows', 'face_hair', 'faces', 'characters', 'character_spec', 'creature_parts', 'skin_layers'].map((f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const read = CHARACTER_CONTROLS.filter((c) => c.kind !== 'morph' && c.kind !== 'bone')
    .filter((c) => new RegExp(`\\b(values|colors|choices|v)\\??\\.${c.id}\\b`).test(src)).map((c) => c.id);
  assert.deepEqual([...read].sort(), [...DRAWN].sort());
  assert.equal(drawn({ kind: 'bone', id: 'x' }, new Set()), true);
  assert.equal(drawn({ kind: 'morph', pos: ['a'], neg: ['b'] }, new Set(['a'])), false);
  assert.equal(drawn({ kind: 'morph', pos: ['a'], neg: ['b'] }, new Set(['a', 'b'])), true);
});

test('inspector flags: yaw jumps wrap the loop, crossings and next-flag wrap round', () => {
  assert.equal(angleDiff(170, -170), 20);
  assert.equal(angleDiff(-170, 170), -20);
  const r = (y, cross = false) => ({ L: { yaw: y }, R: { yaw: 0 }, cross });
  const f = scanFlags([r(0), r(2), r(30, true), r(31)]);
  assert.deepEqual(f.cross, [2]);
  assert.deepEqual(f.jump.map((j) => [j.f, j.leg]), [[0, 'L'], [2, 'L']]);
  assert.equal(nextFlag(f, 2, 4, 1), 0);
  assert.equal(nextFlag(f, 0, 4, -1), 2);
  assert.equal(nextFlag({ cross: [], jump: [] }, 0, 4, 1), null);
});

test('outline edges: a cube seen face-on outlines its front square; split seam vertices are welded', () => {
  const v = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map((p) => p.map((x) => x / 2));
  const quads = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]; // outward, counter-clockwise
  // unwelded: four vertices per face, as a UV-seamed mesh has
  const pos = [], index = [];
  for (const q of quads) { const b = pos.length / 3; q.forEach((i) => pos.push(...v[i])); index.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const out = outlineEdges(new Float32Array(pos), index, [0, 0, 10]);
  assert.equal(out.length, 4);
  for (const [a, b] of out) assert.ok(pos[3 * a + 2] > 0 && pos[3 * b + 2] > 0); // all on the front face
  assert.equal(outlineEdges(new Float32Array(pos), index, [0, 0, 0]).length, 0); // inside: nothing faces the eye
});

test('loading a head lands on the default face framing', () => {
  const { view } = LAB.heads, d = defaultState();
  assert.equal(view.cam, 'face');
  for (const k of ['cam', 'mm', 'orbit', 'tilt', 'zoom']) assert.equal(view[k], d[k], `${k} is the default`);
});
