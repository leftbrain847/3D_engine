// The asset lab's pure parts: every listed item has a module with build(), link parsing clamps, frame stats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ASSET_LAB, itemKeys, parseLabQuery, frameStats, stillSteps } from '../tools/asset_lab_math.js';

test('link parsing: unknown items and bad numbers fall back; t only when given', () => {
  const s = parseLabQuery('item=nope&view=99&bench=1&device=phone');
  assert.equal(s.item, itemKeys()[0]); assert.equal(s.view, 31); assert.equal(s.t, null); assert.equal(s.bench, true); assert.equal(s.device, 'phone');
  assert.equal(parseLabQuery('item=water&t=2.5').t, 2.5);
  assert.equal(parseLabQuery('').device, 'auto');
});

test('frame stats: median, p95 and the 60/30 fps verdicts', () => {
  const st = frameStats(Array.from({ length: 100 }, () => 16.6));
  assert.ok(Math.abs(st.p50 - 16.6) < 1e-9); assert.equal(st.verdict, 'meets 60 fps');
  assert.equal(frameStats(Array(100).fill(25)).verdict, 'above the 30 fps floor');
  assert.equal(frameStats(Array(100).fill(40)).verdict, 'below the 30 fps floor');
  assert.equal(frameStats([]).n, 0);
  // vsync jitter: a steady 30 fps p95 of 33.6 ms is still at the floor; 35.5 ms is below it
  assert.equal(frameStats(Array(100).fill(33.6)).verdict, 'above the 30 fps floor');
  assert.equal(frameStats(Array(100).fill(35.5)).verdict, 'below the 30 fps floor');
  assert.equal(frameStats(Array(100).fill(17.4)).verdict, 'meets 60 fps');
});

test('every listed item that has a module exports build()', async () => {
  for (const k of itemKeys()) {
    const f = new URL(`../tools/asset_lab/${k}.js`, import.meta.url);
    if (!existsSync(f)) continue; // items land one PR at a time
    const m = await import(f); assert.equal(typeof m.build, 'function', k);
  }
});

test('looks: tomb by default, engine on request; each look has the renderer keys the page reads', () => {
  assert.equal(parseLabQuery('').look, 'tomb'); assert.equal(parseLabQuery('look=engine').look, 'engine');
  for (const [k, L] of Object.entries(ASSET_LAB.looks))
    for (const key of ['toneMapping', 'output', 'colorManagement', 'legacyLights', 'antialias', 'ambient', 'key']) assert.ok(key in L, `${k}.${key}`);
});

test('still steps reach t exactly, at 1/60 s, so stateful items show the right moment', () => {
  const st = stillSteps(0.5);
  assert.equal(st.length, 30); assert.ok(Math.abs(st.at(-1)[0] - 0.5) < 1e-12);
  assert.ok(Math.abs(st.reduce((a, [, dt]) => a + dt, 0) - 0.5) < 1e-9);
  assert.deepEqual(stillSteps(0), [[0, 0]]);
});
