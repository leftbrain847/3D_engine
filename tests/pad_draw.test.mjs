// src/pad_draw.js: the pad and stick drawn with plain canvas calls (a recording fake context, no DOM): arm words only
// inside arms that can act, dimming, the fired arm's streak and word, football's diagonal and out-and-back marks,
// system fonts only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/flick_pad.js';
import { drawPad, drawStick, armWordSpots } from '../src/pad_draw.js';
import * as engine from '../src/index.js';

function fakeCtx() {
  const log = [], st = { globalAlpha: 1 }, stack = [];
  const grad = { addColorStop() {} };
  const ctx = new Proxy(st, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'save') return () => { stack.push({ ...t }); };
      if (k === 'restore') return () => { Object.assign(t, stack.pop()); };
      if (k === 'createLinearGradient') return () => grad;
      if (k === 'fillText') return (s, x, y) => log.push({ op: 'text', s, x, y, alpha: t.globalAlpha, font: t.font });
      if (k === 'stroke') return () => log.push({ op: 'stroke', alpha: t.globalAlpha, color: t.strokeStyle, width: t.lineWidth });
      if (k === 'fill') return () => log.push({ op: 'fill', alpha: t.globalAlpha });
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return { ctx, log };
}

const ARMS = P.padArms([
  { arm: 'up', label: 'Tackle', types: ['knockout'] }, { arm: 'down', label: 'Engage', types: ['drag'] },
  { arm: 'left', label: 'Take outfit', types: ['take_outfit'] }, { arm: 'right', label: 'Use', types: ['enter'] },
]);

test('exported from the engine index', () => { assert.equal(engine.drawPad, drawPad); assert.equal(engine.drawStick, drawStick); });

test('arm words: drawn only inside the arms that can act, past each chevron; a two-word word stacks', () => {
  const { ctx, log } = fakeCtx();
  drawPad(ctx, { x: 80, y: 828 }, { arms: ARMS, ready: { up: true, left: true }, words: { up: 'Tackle', left: 'Take outfit' } });
  const texts = log.filter((e) => e.op === 'text').map((e) => e.s);
  assert.deepEqual(texts.sort(), ['Tackle', 'Take', 'outfit'].sort());
  const s = armWordSpots(ARMS[2], 'Take outfit');
  assert.equal(s.length, 2); assert.ok(s[0].x < -P.FLICK_PAD.outerR + 20 && s[0].y < s[1].y);
  assert.ok(Math.abs(armWordSpots(ARMS[0], 'Tackle')[0].y + P.FLICK_PAD.armWordAt) < 1e-9); // up: above the centre
});

test('dimming: arms with nothing to do draw dim; with nothing ready the whole pad dims; the fired arm lights', () => {
  const D = P.FLICK_PAD.dimAlpha;
  let { ctx, log } = fakeCtx();
  drawPad(ctx, { x: 0, y: 0 }, { arms: ARMS, ready: { up: true } });
  const chev = log.filter((e) => e.op === 'stroke' && e.width === 2);
  assert.equal(chev.length, 4);
  assert.equal(chev.filter((e) => Math.abs(e.alpha - D) < 1e-9).length, 3, 'three dim arms');
  ({ ctx, log } = fakeCtx());
  drawPad(ctx, { x: 0, y: 0 }, { arms: ARMS, ready: {} });
  assert.ok(log.filter((e) => e.op === 'stroke' && e.width === 2).every((e) => Math.abs(e.alpha - D) < 1e-9));
  ({ ctx, log } = fakeCtx());
  drawPad(ctx, { x: 0, y: 0 }, { arms: ARMS, ready: {}, lit: { arm: 'down', t: 0.2 }, word: 'Hide' });
  assert.equal(log.filter((e) => e.op === 'stroke' && e.width === 3.5).length, 1, 'one lit chevron');
  assert.ok(log.some((e) => e.op === 'text' && e.s === 'Hide' && e.y < -P.FLICK_PAD.outerR), 'fired word above the pad');
});

test("football's ten marks: diagonals use the corner colour, out-and-back draws its return tick", () => {
  const all = P.padArms(Object.keys(P.PAD_SPOTS).map((arm) => ({ arm, label: arm })));
  const { ctx, log } = fakeCtx();
  drawPad(ctx, { x: 0, y: 0 }, { arms: all, ready: Object.fromEntries(all.map((a) => [a.arm, true])) });
  const strokes = log.filter((e) => e.op === 'stroke' && e.width === 2);
  assert.equal(strokes.length, 10 + 2); // a chevron each, plus a tick on the two out-and-back marks
  assert.equal(strokes.filter((e) => e.color === P.FLICK_PAD.colors.diagonal).length, 4);
});

test('labels for a help card; the stick draws base and knob; fonts are system fonts', () => {
  let { ctx, log } = fakeCtx();
  drawPad(ctx, { x: 0, y: 0 }, { arms: ARMS, labels: true });
  assert.deepEqual(log.filter((e) => e.op === 'text').map((e) => e.s).sort(), ['Engage', 'Tackle', 'Take outfit', 'Use']);
  ({ ctx, log } = fakeCtx());
  drawStick(ctx, { x: 348, y: 828 }, { x: 10, y: -20 }, { label: 'Steer' });
  assert.equal(log.filter((e) => e.op === 'fill').length, 2);
  assert.ok(log.some((e) => e.op === 'text' && e.s === 'Steer'));
  for (const f of [P.FLICK_PAD.font, P.FLICK_PAD.armFont]) assert.match(f, /-apple-system, system-ui, sans-serif$/);
});
