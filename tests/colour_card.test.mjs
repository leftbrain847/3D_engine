// The virtual colour card (src/colour_card.js): its published targets, the colour maths it is scored with, and its place
// in the lab (state card=1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOUR_CARD, cardPatches, cardSize, patchCentre, deltaE2000, labD50ToLin, scoreCard, linToSrgb } from '../src/colour_card.js';
import { FACES, linToLab } from '../src/faces.js';
import { LAB, parseState, defaultState } from '../tools/lab_state.js';

test('the card: 24 ColorChecker patches in chart order, then the three ISSA skin patches', () => {
  const ps = cardPatches();
  assert.equal(COLOUR_CARD.patches.length, 24); assert.equal(ps.length, 27);
  assert.deepEqual(ps.slice(0, 24).map((p) => p.kind), Array(24).fill('chart'));
  assert.deepEqual(ps.slice(24).map((p) => p.name), ['skin light', 'skin medium', 'skin deep']);
  // X-Rite's after-November-2014 values (checked against the colour-science dataset: patches 1 and 2)
  assert.deepEqual(COLOUR_CARD.patches[0], ['dark skin', 37.54, 14.37, 14.92]);
  assert.deepEqual(COLOUR_CARD.patches[1], ['light skin', 64.66, 19.27, 17.5]);
  // the grey row runs white to black, near neutral (|a*|, |b*| under 3 at D50)
  const greys = COLOUR_CARD.neutrals.map((i) => COLOUR_CARD.patches[i]);
  for (let i = 1; i < greys.length; i++) assert.ok(greys[i][1] < greys[i - 1][1]);
  for (const g of greys) assert.ok(Math.abs(g[2]) < 3 && Math.abs(g[3]) < 3, g[0]);
  // the skin patches are ISSA's cheek p50 as FACES.skin.target holds them
  for (const [i, m] of [[24, 0.16], [25, 0.55], [26, 0.76]]) assert.deepEqual(ps[i].target, FACES.skin.target.find((t) => t[0] === m).slice(1));
});

test('the card: albedos are in-gamut reflectances that give back their targets (cyan alone lies outside sRGB)', () => {
  for (const p of cardPatches()) {
    for (const x of p.albedo) assert.ok(x >= 0 && x <= 1, p.name);
    const back = linToLab(p.albedo);
    assert.ok(deltaE2000(back, p.reach) < 0.01, `${p.name} reads back`);
    if (!p.clipped) assert.ok(deltaE2000(back, p.target) < 0.01, p.name);
  }
  assert.deepEqual(cardPatches().filter((p) => p.clipped).map((p) => p.name), ['cyan']);
  // a D50 white adapts to the D65 white of sRGB (Bradford), and the familiar sRGB values come out (white 9.5 about 243, black 2 about 52)
  const w = labD50ToLin([100, 0, 0]); for (const x of w) assert.ok(Math.abs(x - 1) < 2e-3);
  const s = (i) => linToSrgb(cardPatches()[i].albedo).map((x) => Math.round(x * 255));
  for (const x of s(18)) assert.ok(x > 230 && x < 248); for (const x of s(23)) assert.ok(x > 45 && x < 56);
});

test('CIEDE2000 matches Sharma, Wu & Dalal 2005 test data', () => {
  // pairs 1, 4, 7 and 34 of the paper's table 1
  const T = [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
    [[50, 0, 0], [50, -1, 2], 2.3669], [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082]];
  for (const [a, b, d] of T) assert.ok(Math.abs(deltaE2000(a, b) - d) < 1e-4, `${a} ${b}: ${deltaE2000(a, b)} vs ${d}`);
  assert.equal(deltaE2000([50, 10, 10], [50, 10, 10]), 0);
});

test('the card is laid out in rows of six, inside its surround, and scored against its targets', () => {
  const [w, h] = cardSize(), ps = cardPatches(), L = COLOUR_CARD.layout;
  for (const p of ps) { const [x, y] = patchCentre(p); assert.ok(Math.abs(x) + L.size / 2 < w / 2 && Math.abs(y) + L.size / 2 < h / 2, p.name); }
  assert.ok(w < 0.2 && h < 0.2, 'small enough to sit beside a head');
  const perfect = scoreCard(ps.map((p) => ({ name: p.name, lab: p.reach })));
  assert.ok(perfect.median < 1e-9 && perfect.skinMax < 1e-9);
  const off = scoreCard(ps.map((p) => ({ name: p.name, lab: [p.reach[0] + 5, p.reach[1], p.reach[2]] })));
  assert.ok(off.median > 2 && off.median < 5);
});

test('the lab: card=1 turns the card on; off by default', () => {
  assert.equal(defaultState().card, '0');
  assert.equal(parseState('card=1').card, '1');
  assert.equal(parseState('card=7').card, '0');
  assert.ok(LAB.techniques.card.choices.includes('1'));
});
