// A face at rest reads relaxed (src/face_brows.js browLine, src/faces.js brow_angle and the female aging): the brow's
// head sits at or under its apex and the tail ends near the head's level, the drawn brow angle never lifts the inner
// end past level, older women's mouth corners turn down a little, and the stock looks carry those draws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FACES, faceSpec } from '../src/faces.js';
import { browLine, browBand, FACE_RENDER } from '../src/face_render.js';
import { LOOKS, lookSpec } from '../src/looks.js';

test('the brow at rest rises from its head to the apex, droops only past it, and its ends sit near one level', () => {
  const S = FACE_RENDER.brow.shape;
  for (const arch of [0, 0.2, 0.45, 0.9]) {
    let prev = browLine(0, arch);
    for (let t = 0.05; t <= S.apex + 1e-9; t += 0.05) { const y = browLine(t, arch); assert.ok(y >= prev - 1e-9, `no fall before the apex (arch ${arch}, t ${t.toFixed(2)})`); prev = y; }
    const head = browLine(0, arch), apex = browLine(S.apex, arch), tail = browLine(0.85, arch);
    assert.ok(apex - head >= S.rise - 1e-9, `the head sits under the apex (arch ${arch})`);
    assert.ok(Math.abs(tail - head) < 0.002 + S.arch * arch, `the tail ends near the head's level (arch ${arch}: ${((tail - head) * 1000).toFixed(1)} mm)`);
  }
  // the band the hairs and the skin use follows the line
  const x = (t) => S.x0 + t * S.len, b0 = browBand(x(0), 1.77, 0.15, {}), b1 = browBand(x(S.apex), 1.77, 0.15, {});
  assert.ok(b1.y - b0.y > S.rise * 0.99, 'browBand uses browLine');
});

test('the drawn brow angle never lifts the inner end past level, and leans the other way on average', () => {
  const cap = FACES.shapeCap.brow_angle; assert.ok(cap[1] <= 0.1, 'capped near level');
  let sum = 0, n = 0;
  for (let s = 1; s <= 400; s++) for (const sex of [undefined, 'female']) {
    const a = faceSpec(s, sex ? { sex } : {}).values.brow_angle || 0; assert.ok(a <= cap[1] + 1e-9, `seed ${s} ${sex || 'male'}: ${a}`); sum += a; n++;
  }
  assert.ok(sum / n < -0.05, `mean ${(sum / n).toFixed(3)}`);
});

test("older women's mouth corners turn down a little with age (from the female aging), younger faces unchanged", () => {
  const k = FACES.sexes.female.aging.per.mouth_corners; assert.ok(k < 0 && k > -0.02, 'a slight downturn a year');
  for (const s of [3, 44, 404]) {
    const at = (age) => faceSpec(s, { sex: 'female', age }).values.mouth_corners || 0;
    assert.equal(at(40), at(30), 'none before 45');
    assert.ok(Math.abs(at(61) - at(45) - 16 * k) < 0.011, `seed ${s}: ${at(45)} -> ${at(61)}`);
  }
});

test('the stock looks carry the rest draws: their fitted files match lookSpec for the brow angle and mouth corners', async () => {
  for (const L of LOOKS) {
    const d = JSON.parse(await readFile(new URL(`../designs/looks/${L.id}.json`, import.meta.url), 'utf8')), s = lookSpec(L);
    for (const k of ['brow_angle', 'mouth_corners', ...Object.keys(L.values || {})]) assert.equal(d.spec.values[k], s.values[k], `${L.id} ${k}`);
  }
});
