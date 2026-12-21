// src/flick_pad.js: layout (football_game's numbers), the side swap saved per device, the camera slot above the pad,
// gestures (four-way, eight-way, out-and-back), arm words, targeting and #21's double-▼ (drag, then ▼ again hides).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/flick_pad.js';
import * as engine from '../src/index.js';

const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('exported from the engine index (no name clash with stick.js)', () => {
  for (const k of ['controlSpots', 'armTargets', 'armWords', 'classifyFlick', 'padArms', 'loadControlsSide', 'saveControlsSide', 'FLICK_PAD', 'PAD_LAYOUT']) assert.equal(engine[k], P[k], k);
  assert.notEqual(engine.STICK, undefined); // stick.js's STICK is still the engine's
});

test('layout: football_game numbers, portrait and landscape (430x932 and 932x430)', () => {
  const p = P.controlSpots(430, 932);
  assert.deepEqual(p.stick, { x: 430 - 82, y: 932 - 104 });
  assert.deepEqual(p.pad, { x: 80, y: 932 - 104 });
  const l = P.controlSpots(932, 430);
  assert.deepEqual(l.stick, { x: 932 - 112, y: 430 - 104 });
  assert.deepEqual(l.pad, { x: 104, y: 430 - 96 });
});

test("layout: Undercover's { portrait, landscape } shape reads too", () => {
  const UC = { portrait: { stickFromSidePx: 82, stickFromBottomPx: 104, padFromSidePx: 80, padFromBottomPx: 104 }, landscape: { stickFromSidePx: 112, stickFromBottomPx: 96, padFromSidePx: 104, padFromBottomPx: 96 } };
  assert.deepEqual(P.controlSpots(932, 430, UC).stick, { x: 820, y: 334 });
  assert.deepEqual(P.controlSpots(430, 932, UC).pad, { x: 80, y: 828 });
});

test('camera slot: straight above the pad, clear of its glass, on screen both ways up, mirrored with the side', () => {
  for (const [w, h] of [[430, 932], [932, 430]]) {
    for (const side of P.CONTROLS_SIDES) {
      const s = P.controlSpots(w, h, P.PAD_LAYOUT, side);
      assert.equal(s.camera.x, s.pad.x);
      assert.ok(s.pad.y - s.camera.y >= P.FLICK_PAD.outerR + 4 + s.camera.r, 'clear of the pad');
      assert.ok(s.camera.y - s.camera.r > 0 && s.camera.x - s.camera.r > 0 && s.camera.x + s.camera.r < w, 'on screen');
    }
  }
});

test('side swap: stickLeft mirrors stick, pad and camera; words and thumbs swap', () => {
  const r = P.controlSpots(430, 932), l = P.controlSpots(430, 932, P.PAD_LAYOUT, 'stickLeft');
  assert.deepEqual(l.stick, { x: 430 - r.stick.x, y: r.stick.y });
  assert.deepEqual(l.pad, { x: 430 - r.pad.x, y: r.pad.y });
  assert.equal(l.camera.x, 430 - r.camera.x);
  assert.deepEqual(P.thumbSides('stickLeft'), { steer: 'left', flick: 'right' });
  assert.deepEqual(P.thumbSides(), { steer: 'right', flick: 'left' });
  assert.equal(P.sideWords('Right thumb steers, the pad bottom left.', 'stickLeft'), 'Left thumb steers, the pad bottom right.');
  assert.equal(P.sideWords('Right thumb steers.'), 'Right thumb steers.');
});

test('side swap: saved per device under a per-game key; junk or a throwing storage reads as the default', () => {
  const s = memStore(), k = P.controlsSideKey('undercover');
  assert.equal(k, '3d-engine.controls-side.undercover');
  assert.equal(P.loadControlsSide(s, k), 'stickRight');
  assert.equal(P.saveControlsSide(s, 'stickLeft', k), true);
  assert.equal(P.loadControlsSide(s, k), 'stickLeft');
  assert.equal(P.loadControlsSide(s, P.controlsSideKey('football')), 'stickRight'); // another game is its own
  s.setItem(k, 'sideways');
  assert.equal(P.loadControlsSide(s, k), 'stickRight');
  const bad = { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } };
  assert.equal(P.loadControlsSide(bad, k), 'stickRight');
  assert.equal(P.saveControlsSide(bad, 'stickLeft', k), false);
  assert.equal(P.loadControlsSide(null, k), 'stickRight');
});

const path = (dx, dy, ms = 120, n = 6) => Array.from({ length: n + 1 }, (_, i) => ({ x: (dx * i) / n, y: (dy * i) / n, at: (ms * i) / n }));
const outBack = (dx, dy, ms = 260, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const k = 1 - Math.abs((2 * i) / n - 1); return { x: dx * k, y: dy * k, at: (ms * i) / n }; });

test('gestures: four ways; a tap, a slow drag and a diagonal are not flicks', () => {
  assert.equal(P.classifyFlick(path(0, -72)), 'up');
  assert.equal(P.classifyFlick(path(0, 72)), 'down');
  assert.equal(P.classifyFlick(path(-72, 0)), 'left');
  assert.equal(P.classifyFlick(path(72, 0)), 'right');
  assert.equal(P.classifyFlick(path(4, 3)), null);
  assert.equal(P.classifyFlick(path(0, -72, 900)), null);
  assert.equal(P.classifyFlick(path(60, -60)), null);
  assert.equal(P.classifyFlick([{ x: 0, y: 0, at: 0 }]), null);
});

test("gestures: football's eight ways and out-and-back (hurdle, slide) with eight and back on", () => {
  const G = { ...P.FLICK_PAD.gesture, eight: true, back: true };
  const want = { upLeft: [-1, -1], upRight: [1, -1], downLeft: [-1, 1], downRight: [1, 1], up: [0, -1], left: [-1, 0] };
  for (const [way, [ux, uy]] of Object.entries(want)) assert.equal(P.classifyFlick(path(ux * 72, uy * 72), G), way, way);
  assert.equal(P.classifyFlick(outBack(0, -72), G), 'upBack');
  assert.equal(P.classifyFlick(outBack(0, 72), G), 'downBack');
  assert.equal(P.classifyFlick(outBack(0, -72)), null); // back off: out and home again is no flick
  for (const a of P.padArms(Object.keys(P.PAD_SPOTS).map((arm) => ({ arm, label: arm })))) assert.ok(a.to && a.from && a.glyph);
  assert.throws(() => P.padArms([{ arm: 'sideways' }]));
});

// Undercover's arms (queue 0.0.06): ▲ tackle, ▼ body (drag, then ▼ again hides), ◀ outfit, ▶ use
const ARMS = P.padArms([
  { arm: 'up', label: 'Tackle', types: ['knockout'] },
  { arm: 'down', label: 'Engage', types: ['hide_body', 'drop', 'drag'] },
  { arm: 'left', label: 'Take outfit', types: ['take_outfit'] },
  { arm: 'right', label: 'Use', types: ['free', 'exfil', 'enter', 'exit'] },
]);
const WORDS = { knockout: 'Tackle', drag: 'Drag', drop: 'Drop', hide_body: 'Hide', take_outfit: 'Take outfit', enter: 'Go in' };

test('arm words: an arm shows its word only when it can act; the game names the word per action', () => {
  const hero = { x: 0, z: 0, heading: 0 };
  const people = [{ id: 'g1', x: 0, z: 1.2 }];
  const t = P.armTargets([{ type: 'knockout', targetId: 'g1' }, { type: 'enter', room: 'jail' }], hero, people, null, ARMS);
  assert.deepEqual(P.armWords(t, ARMS, WORDS), { up: 'Tackle', right: 'Go in' });
  assert.deepEqual(P.armReady(t, ARMS), { up: true, down: false, left: false, right: true });
  assert.equal(P.fireWord({ type: 'free' }, 'right', ARMS, WORDS), 'Use'); // no word of its own: the arm's label
  assert.deepEqual(P.armWords({}, ARMS, WORDS), {});
});

test('targeting: the person in front wins over a nearer one behind; a body on the ground skips the facing test', () => {
  const hero = { x: 0, z: 0, heading: 0 };
  const people = [{ id: 'front', x: 0, z: 1.5 }, { id: 'behind', x: 0, z: -1 }, { id: 'down', x: 0, z: -0.8, conscious: false }];
  const t = P.armTargets([{ type: 'knockout', targetId: 'behind' }, { type: 'knockout', targetId: 'front' }, { type: 'drag', targetId: 'down' }], hero, people, null, ARMS);
  assert.equal(t.up.targetId, 'front');
  assert.equal(t.down.targetId, 'down');
});

test('#21 double-▼: ▼ drags a body; ▼ again drops it, or hides it at a stash; no forced double press', () => {
  const people = [{ id: 'g1', x: 0, z: 1, conscious: false }];
  // 1. a body at your feet: ▼ is Drag (one press)
  let hero = { x: 0, z: 0, heading: 0, carrying: null };
  let t = P.armTargets([{ type: 'drag', targetId: 'g1' }], hero, people, null, ARMS);
  assert.equal(t.down.type, 'drag');
  assert.equal(P.armWords(t, ARMS, WORDS).down, 'Drag');
  // 2. dragging it in the street: ▼ again is Drop, not a second Drag of the same body
  hero = { ...hero, carrying: 'g1' };
  t = P.armTargets([{ type: 'drag', targetId: 'g1' }, { type: 'drop' }], hero, people, null, ARMS);
  assert.equal(t.down.type, 'drop');
  // 3. dragging it at a stash: ▼ again is Hide
  t = P.armTargets([{ type: 'drag', targetId: 'g1' }, { type: 'drop' }, { type: 'hide_body', stashId: 'closet' }], hero, people, null, ARMS);
  assert.equal(t.down.type, 'hide_body');
  assert.equal(P.armWords(t, ARMS, WORDS).down, 'Hide');
  // the carried body is offered last when another body is in reach
  const two = [...people, { id: 'g2', x: 0.5, z: 0.5, conscious: false }];
  t = P.armTargets([{ type: 'drag', targetId: 'g1' }, { type: 'drag', targetId: 'g2' }], hero, two, null, ARMS);
  assert.equal(t.down.targetId, 'g2');
  // a disabled entry is never offered
  t = P.armTargets([{ type: 'drag', targetId: 'g1', disabled: true }], { x: 0, z: 0, heading: 0 }, people, null, ARMS);
  assert.equal(t.down, null);
});

test('lit arm, fired word, stick value, knob and cue', () => {
  assert.deepEqual(P.padLitAt({ arm: 'up', at: 1000 }, 1225), { arm: 'up', t: 0.5 });
  assert.equal(P.padLitAt({ arm: 'up', at: 1000 }, 1450), null);
  assert.equal(P.padLit(null, 5), null);
  assert.equal(P.padWordAt({ text: 'Hide', at: 0 }, 500), 'Hide');
  assert.equal(P.padWordAt({ text: 'Hide', at: 0 }, 900), null);
  assert.deepEqual(P.padStickValue(3, 0), { x: 0, y: 0, m: 0 });
  const v = P.padStickValue(0, -56);
  assert.ok(Math.abs(v.m - 1) < 1e-9 && Math.abs(v.y + 1) < 1e-9);
  assert.ok(P.padStickValue(20, 0).m < P.padStickValue(40, 0).m);
  assert.deepEqual(P.padKnob(0, -112), { x: 0, y: -56 });
  assert.equal(P.stickCue({ x: 5, y: 0 }), null);
  assert.equal(P.stickCue({ x: 56, y: 0 }).strength, 1);
  const s = P.controlSpots(430, 932);
  assert.equal(P.onStick(s.stick.x + 60, s.stick.y, s), true);
  assert.equal(P.onStick(s.pad.x, s.pad.y, s), false);
});

test('robust inputs: no move, NaN, bad timestamps, partial gesture config, null people, a layout without landscape', () => {
  assert.equal(P.flickWay(0, 0), null);
  assert.equal(P.flickWay(NaN, NaN, { ...P.FLICK_PAD.gesture, eight: true }), null);
  assert.equal(P.classifyFlick([{ x: 0, y: 0, at: NaN }, { x: 0, y: -80, at: NaN }]), null);
  assert.equal(P.classifyFlick([{ x: 0, y: 0, at: 0 }, { x: 0, y: -10, at: 50 }], { eight: true }), null, 'min length kept');
  assert.equal(P.classifyFlick([{ x: 0, y: 0, at: 0 }, { x: 60, y: -60, at: 100 }], { eight: true }), 'upRight');
  assert.deepEqual(P.armTargets([{ type: 'drop' }], { x: 0, z: 0, heading: 0 }, null, null, ARMS).down, { type: 'drop' });
  const flat = { stickFromSidePx: 82, stickFromBottomPx: 104, padFromSidePx: 80, padFromBottomPx: 104 };
  assert.deepEqual(P.controlSpots(932, 430, flat).pad, { x: 80, y: 326 });
});
