// src/control_places.js: player-placed controls. The football section runs football_game's own cases
// (test/game/control_places.test.ts and pass_layout.test.ts, 2026-12-12) against the engine with football's config, so
// football keeps working when it moves onto the engine; the trio section is the engine's default (pad, stick, camera).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CP from '../src/control_places.js';
import { controlSpots, PAD_LAYOUT } from '../src/flick_pad.js';
import * as engine from '../src/index.js';

// football_game DEFAULT_CONTROL_PLACES (src/game/control_places.ts)
const FB = {
  ...CP.CONTROL_PLACES,
  ids: ['moves', 'run', 'throw', 'camera'],
  order: ['moves', 'run', 'camera', 'throw'],
  radiusPx: { moves: 56, run: 58, throw: 58, camera: 50 },
  layouts: {
    run: { moves: 'pad', run: 'stick', throw: 'follow', camera: { above: 'moves' } },
    pass: { run: 'pad', throw: 'stick', camera: { above: 'run' }, moves: { above: 'throw' } },
  },
  gapPx: 6, ringSteps: 36, stackGapPx: 26,
  safe: { portrait: { top: 162, side: 6, bottom: 90 }, landscape: { top: 70, side: 40, bottom: 56 } },
  hudTopPx: 8, layout: PAD_LAYOUT, noLongPress: ['camera'],
};
const D = (w, h, f = null, side = 'stickRight', kind = 'run') => CP.defaultPlaces(w, h, f, side, FB, kind);
const R = (s, w, h, f = null, side = 'stickRight', kind = 'run') => CP.resolvePlaces(s, w, h, f, side, FB, kind);
const drop = (s, id, p, w, h, f = null) => CP.dropControl(s, id, p, w, h, f, 'stickRight', FB);
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inside = (p, r, w, h, c = FB) => { const s = c.safe[CP.orientationOf(w, h)]; return p.x - r >= s.side - 1e-9 && p.x + r <= w - s.side + 1e-9 && p.y - r >= s.top - 1e-9 && p.y + r <= h - s.bottom + 1e-9; };

test('exported from the engine index', () => { for (const k of ['resolvePlaces', 'dropControl', 'parsePlaces', 'CONTROL_PLACES']) assert.equal(engine[k], CP[k], k); });

test('football: corners, the throw stick over the QB, the side mirrors the corners', () => {
  const d = D(390, 844, { x: 200, y: 600 }), spots = controlSpots(390, 844, PAD_LAYOUT);
  assert.deepEqual(d.moves, CP.clampSafe(spots.pad, 56, 390, 844, FB));
  assert.deepEqual(d.run, CP.clampSafe(spots.stick, 58, 390, 844, FB));
  assert.deepEqual(d.throw, { x: 200, y: 600 });
  const flipped = D(390, 844, null, 'stickLeft');
  assert.ok(flipped.run.x < 195 && flipped.moves.x > 195);
  assert.equal(D(390, 844).throw.x, 195);
});

test('football: defaults never overlap, inside the safe area, clear of the Change play row', () => {
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const at = R(CP.NO_PLACES, w, h, { x: w / 2, y: h * 0.7 });
    for (const id of FB.ids) { assert.ok(inside(at[id], FB.radiusPx[id], w, h)); assert.equal(CP.overlaps(id, at[id], at, FB), false); }
  }
  for (const { w, h, box } of [{ w: 390, h: 844, box: { l: 10, t: 762, r: 123, b: 802 } }, { w: 844, h: 390, box: { l: 719, t: 340, r: 832, b: 380 } }]) {
    const at = R(CP.NO_PLACES, w, h);
    for (const id of FB.ids) { const p = at[id], nx = Math.min(Math.max(p.x, box.l), box.r), ny = Math.min(Math.max(p.y, box.t), box.b); assert.ok(Math.hypot(p.x - nx, p.y - ny) > FB.radiusPx[id], id); }
  }
  const at = R(CP.NO_PLACES, 390, 844, D(390, 844).run);
  assert.ok(gap(at.throw, at.run) >= 58 + 58 + 6 - 1e-6);
});

test('football: drops as fractions, held to the safe area, pushed apart, refused with no room', () => {
  const saved = drop(CP.NO_PLACES, 'throw', { x: 195, y: 560 }, 390, 844);
  assert.deepEqual(saved.portrait.throw, { x: 0.5, y: 560 / 844 });
  assert.equal(saved.landscape.throw, undefined);
  assert.deepEqual(R(saved, 390, 844, { x: 10, y: 300 }).throw, { x: 195, y: 560 });
  const big = R(saved, 430, 932).throw; assert.ok(Math.abs(big.x - 215) < 1e-9 && Math.abs(big.y - 932 * (560 / 844)) < 1e-9);
  assert.deepEqual(R(saved, 844, 390).throw, D(844, 390).throw);
  for (const [w, h] of [[390, 844], [844, 390]]) assert.ok(inside(R(drop(CP.NO_PLACES, 'run', { x: w + 50, y: -40 }, w, h), w, h).run, 58, w, h));
  assert.deepEqual(CP.clampSafe({ x: 0, y: 0 }, 50, 390, 844, FB), { x: 6 + 50, y: 162 + 50 });
  const d = D(390, 844), s = drop(CP.NO_PLACES, 'moves', { x: d.run.x - 10, y: d.run.y }, 390, 844), at = R(s, 390, 844);
  assert.equal(CP.overlaps('moves', at.moves, at, FB), false);
  assert.equal(CP.snapApart('throw', { x: 120, y: 300 }, { moves: { x: 60, y: 300 }, run: { x: 180, y: 300 } }, 240, 420, FB), null);
});

test('football: a big phone layout is pushed apart on a small one; none fits, the defaults', () => {
  let s = CP.NO_PLACES;
  s = drop(s, 'moves', { x: 150, y: 620 }, 430, 932);
  s = drop(s, 'run', { x: 150 + 56 + 58 + 6, y: 620 }, 430, 932);
  s = drop(s, 'throw', { x: 210, y: 620 - 125 }, 430, 932);
  const crowd = Object.fromEntries(['moves', 'run', 'throw'].map((id) => [id, CP.fromFraction(s.portrait[id], 360, 780)]));
  assert.equal(CP.overlaps('moves', crowd.moves, crowd, FB), true);
  const small = R(s, 360, 780);
  for (const id of FB.ids) { assert.equal(CP.overlaps(id, small[id], small, FB), false); assert.ok(inside(small[id], FB.radiusPx[id], 360, 780)); }
  const tiny = { portrait: { moves: { x: 0.5, y: 0.6 }, run: { x: 0.5, y: 0.6 }, throw: { x: 0.5, y: 0.6 } }, landscape: {} };
  assert.deepEqual(R(tiny, 300, 420), R(CP.NO_PLACES, 300, 420));
});

test("football: a pass's layout stacks two each side; long press never picks up the dial; press finds the control", () => {
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const d = D(w, h, null, 'stickRight', 'pass');
    assert.equal(d.camera.x, d.run.x); assert.ok(d.camera.y < d.run.y);
    assert.equal(d.moves.x, d.throw.x); assert.ok(d.moves.y < d.throw.y);
    const at = R(CP.NO_PLACES, w, h, null, 'stickRight', 'pass');
    for (const id of FB.ids) assert.equal(CP.overlaps(id, at[id], at, FB), false);
  }
  assert.equal(CP.picksUpOnLongPress('camera', FB), false); assert.equal(CP.picksUpOnLongPress('run', FB), true);
  const at = D(390, 844, { x: 195, y: 560 });
  assert.equal(CP.controlAt(at.run, at, FB), 'run');
  assert.equal(CP.controlAt({ x: at.moves.x + 10, y: at.moves.y }, at, FB), 'moves');
  assert.equal(CP.controlAt({ x: 195, y: 300 }, at, FB), null);
});

test('football: stored places read back; junk dropped; a notch moves the safe tops', () => {
  const saved = { portrait: { run: { x: 0.8, y: 0.9 } }, landscape: { throw: { x: 0.5, y: 0.7 } } };
  assert.deepEqual(CP.parsePlaces(JSON.stringify(saved), FB), saved);
  assert.deepEqual(CP.parsePlaces(JSON.stringify({ portrait: { run: { x: 2, y: 0.5 }, moves: { x: 'a' } } }), FB), { portrait: {}, landscape: {} });
  assert.deepEqual(CP.parsePlaces('nope', FB), { portrait: {}, landscape: {} });
  assert.deepEqual(CP.parsePlaces(null, FB), { portrait: {}, landscape: {} });
  assert.equal(CP.withHudTop(FB, 8), FB);
  assert.equal(CP.withHudTop(FB, 55).safe.portrait.top, 162 + 47);
});

test('engine trio: pad, stick and the camera button above the pad, matching controlSpots, mirrored, apart', () => {
  for (const [w, h] of [[430, 932], [932, 430]]) for (const side of ['stickRight', 'stickLeft']) {
    const at = CP.resolvePlaces(CP.NO_PLACES, w, h, null, side), s = controlSpots(w, h, PAD_LAYOUT, side);
    assert.deepEqual(at.pad, s.pad); assert.deepEqual(at.stick, s.stick);
    assert.ok(Math.abs(at.camera.x - s.camera.x) < 1e-9 && Math.abs(at.camera.y - s.camera.y) < 1e-9);
    for (const id of CP.CONTROL_PLACES.ids) assert.equal(CP.overlaps(id, at[id], at), false);
  }
  const moved = CP.dropControl(CP.NO_PLACES, 'camera', { x: 400, y: 300 }, 430, 932);
  assert.ok(CP.resolvePlaces(moved, 430, 932).camera.x > 380);
  assert.throws(() => CP.defaultPlaces(430, 932, null, 'stickRight', { ...CP.CONTROL_PLACES, layouts: { x: { pad: 'pad', stick: 'stick', camera: 'nowhere' } } }));
});

test('nothing saved yet (null) drops like no places', () => {
  assert.deepEqual(CP.dropControl(null, 'camera', { x: 400, y: 300 }, 430, 932), CP.dropControl({ portrait: {}, landscape: {} }, 'camera', { x: 400, y: 300 }, 430, 932));
});
