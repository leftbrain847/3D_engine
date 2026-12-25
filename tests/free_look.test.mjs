// The free look over any shot: orbit maths, limits, the steps, and the hands (pointer, pinch, wheel, double tap, keys).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FREE_LOOK as C, FREE_LOOK_HOME, freeLookDrag, freeLookMoved, freeLookShot, freeLookTurn, freeLookWheel, freeLookZoom, freeLookHands } from '../src/index.js';

const shot = { pos: { x: 0, y: 12, z: -30 }, look: { x: 0, y: 0, z: 0 }, fov: 40 };
const dist = (s) => Math.hypot(s.pos.x - s.look.x, s.pos.y - s.look.y, s.pos.z - s.look.z);
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('at home the shot is untouched (the same object)', () => {
  assert.equal(freeLookMoved(FREE_LOOK_HOME), false);
  assert.equal(freeLookShot(shot, FREE_LOOK_HOME), shot);
});

test('a turn orbits the look point: same distance, same height, same look, and the shot itself is never changed', () => {
  const before = JSON.stringify(shot);
  const s = freeLookShot(shot, freeLookTurn(FREE_LOOK_HOME, 90, 0));
  assert.ok(near(dist(s), dist(shot)));
  assert.ok(near(s.pos.y, shot.pos.y));
  assert.deepEqual(s.look, shot.look);
  // from behind (−z) a quarter turn to the camera's left puts it on the −x side
  assert.ok(near(s.pos.x, -30) && near(s.pos.z, 0));
  assert.equal(s.fov, 40);
  assert.equal(JSON.stringify(shot), before);
});

test('a full turn in steps comes back to where it began', () => {
  let c = FREE_LOOK_HOME;
  for (let i = 0; i < 24; i++) c = freeLookTurn(c, 15, 0);
  assert.ok(near(c.yawDeg, 0));
});

test('dragging sideways turns by degPerPx, the scene following the finger; dragging down lifts the camera', () => {
  const c = freeLookDrag(FREE_LOOK_HOME, 100, 50);
  assert.ok(near(c.yawDeg, -100 * C.degPerPx));
  assert.ok(near(c.pitchDeg, 50 * C.degPerPx));
  assert.ok(freeLookShot(shot, c).pos.y > shot.pos.y);
});

test('zoom 2 halves the distance; zoom and distance stay inside their limits; a bad factor changes nothing', () => {
  assert.ok(dist(freeLookShot(shot, freeLookZoom(FREE_LOOK_HOME, 2))) < dist(shot) * 0.52);
  let c = FREE_LOOK_HOME;
  for (let i = 0; i < 40; i++) c = freeLookZoom(c, 2);
  assert.equal(c.zoom, C.maxZoom);
  assert.ok(dist(freeLookShot(shot, c)) >= C.minDistM - 1e-9);
  for (let i = 0; i < 80; i++) c = freeLookZoom(c, 0.5);
  assert.equal(c.zoom, C.minZoom);
  assert.ok(dist(freeLookShot(shot, c)) <= C.maxDistM + 1e-9);
  assert.equal(freeLookZoom(FREE_LOOK_HOME, 0), FREE_LOOK_HOME);
  assert.equal(freeLookZoom(FREE_LOOK_HOME, NaN), FREE_LOOK_HOME);
});

test('the wheel zooms in on scroll up and out on scroll down', () => {
  assert.ok(freeLookWheel(FREE_LOOK_HOME, -120).zoom > 1);
  assert.ok(freeLookWheel(FREE_LOOK_HOME, 120).zoom < 1);
});

test('the camera never goes under the ground or over the top, however far it is tilted', () => {
  for (const pitchDeg of [-90, -45, 45, 90]) for (const zoom of [C.minZoom, 1, C.maxZoom]) {
    const s = freeLookShot(shot, { yawDeg: 37, pitchDeg, zoom });
    assert.ok(s.pos.y >= C.minHeightM);
    assert.ok(Math.hypot(s.pos.x - s.look.x, s.pos.z - s.look.z) > 0);
    for (const v of [s.pos.x, s.pos.y, s.pos.z]) assert.ok(Number.isFinite(v));
  }
});

test('zoomed in, the look point rises toward a person\'s middle and no higher; zoomed out it stays put', () => {
  const s = freeLookShot(shot, { yawDeg: 0, pitchDeg: 0, zoom: 8 });
  assert.ok(s.look.y > 0.8 && s.look.y <= C.lookHeightM);
  assert.equal(freeLookShot(shot, { yawDeg: 0, pitchDeg: 0, zoom: 0.5 }).look.y, 0);
});

// A stand-in element: listeners by type, fired by hand.
function element() {
  const on = new Map();
  return {
    addEventListener: (t, f) => on.set(t, f), removeEventListener: (t) => on.delete(t), setPointerCapture() {},
    fire(t, e) { let stopped = false; on.get(t)?.({ type: t, timeStamp: 0, preventDefault() { stopped = true; }, ...e }); return stopped; },
    get listening() { return on.size; },
  };
}

test('the hands: a drag turns, a pinch and the wheel zoom, a double tap resets, and off means off', () => {
  const el = element(), seen = [];
  let enabled = true;
  const look = freeLookHands(el, { enabled: () => enabled, onChange: (c) => seen.push(c) });
  assert.equal(look.moved, false);
  el.fire('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 });
  el.fire('pointermove', { pointerId: 1, clientX: 160, clientY: 100 });
  assert.ok(near(look.state.yawDeg, -60 * C.degPerPx));
  el.fire('pointerup', { pointerId: 1, clientX: 160, clientY: 100, timeStamp: 50 });
  assert.equal(look.moved, true);
  assert.notEqual(look.shot(shot), shot);
  // a pinch: two fingers spreading to twice as far apart
  el.fire('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 });
  el.fire('pointerdown', { pointerId: 2, clientX: 200, clientY: 100 });
  el.fire('pointermove', { pointerId: 2, clientX: 300, clientY: 100 });
  assert.ok(near(look.state.zoom, 2));
  el.fire('pointerup', { pointerId: 1 }); el.fire('pointerup', { pointerId: 2 });
  assert.equal(el.fire('wheel', { deltaY: -100, deltaMode: 0 }), true, 'the page does not scroll');
  assert.ok(look.state.zoom > 2);
  // two quick taps in one place
  for (const t of [1000, 1150]) { el.fire('pointerdown', { pointerId: 3, clientX: 50, clientY: 50, timeStamp: t }); el.fire('pointerup', { pointerId: 3, clientX: 50, clientY: 50, timeStamp: t + 40 }); }
  assert.equal(look.moved, false);
  assert.equal(look.shot(shot), shot);
  assert.ok(seen.length >= 4);
  // off: nothing is read
  enabled = false;
  el.fire('pointerdown', { pointerId: 4, clientX: 0, clientY: 0 }); el.fire('pointermove', { pointerId: 4, clientX: 90, clientY: 0 });
  assert.equal(el.fire('wheel', { deltaY: -100, deltaMode: 0 }), false);
  assert.equal(look.moved, false);
  look.dispose();
  assert.equal(el.listening, 0);
});

test('the hands: a tap the game used is no half of a double tap, and presses on a button are left alone', () => {
  const el = element();
  let used = true;
  const look = freeLookHands(el, { onTap: () => used, skip: (e) => e.onButton === true });
  look.zoomStep(1);
  for (const t of [1000, 1150]) { el.fire('pointerdown', { pointerId: 1, clientX: 50, clientY: 50, timeStamp: t }); el.fire('pointerup', { pointerId: 1, clientX: 50, clientY: 50, timeStamp: t + 40 }); }
  assert.equal(look.moved, true, 'both taps went to the game');
  used = false;
  el.fire('pointerdown', { pointerId: 2, clientX: 50, clientY: 50, onButton: true }); el.fire('pointermove', { pointerId: 2, clientX: 150, clientY: 50 });
  assert.equal(look.state.yawDeg, 0);
});

test('keys: arrows turn and tilt, + and − zoom, 0 resets; other keys and chords are not the camera\'s', () => {
  const look = freeLookHands(element());
  const key = (k, more = {}) => look.key({ key: k, ...more });
  assert.equal(key('ArrowRight'), true);
  assert.equal(look.state.yawDeg, C.stepDeg);
  key('ArrowUp');
  assert.equal(look.state.pitchDeg, C.stepDeg / 2);
  key('+');
  assert.ok(near(look.state.zoom, C.stepZoom));
  look.zoomStep(-1);
  assert.ok(near(look.state.zoom, 1));
  assert.equal(key('a'), false);
  assert.equal(key('ArrowLeft', { ctrlKey: true }), false);
  assert.equal(key('0'), true);
  assert.equal(look.moved, false);
});
