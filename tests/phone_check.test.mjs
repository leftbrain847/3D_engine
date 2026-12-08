import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wantsPhoneCheck, fpsMeter, gpuName, phoneLine, PHONE_CHECK } from '../tools/phone_check.js';

test('phone check: ?perf turns it on, off and 0 do not', () => {
  assert.equal(wantsPhoneCheck('?perf=1'), true);
  assert.equal(wantsPhoneCheck('?a=2&perf'), true);
  assert.equal(wantsPhoneCheck('?perf=0'), false);
  assert.equal(wantsPhoneCheck('?perf=off'), false);
  assert.equal(wantsPhoneCheck(''), false);
});

test('phone check: the frame-rate meter reads 60 for 60 even frames a second, nothing before half a window', () => {
  const tick = fpsMeter(); let r = null;
  for (let i = 0; i <= 120; i++) { r = tick(i * (1000 / 60)); if (i === 10) assert.equal(r, null); }
  assert.ok(Math.abs(r - 60) < 1, `got ${r}`);
  const slow = fpsMeter(); for (let i = 0; i <= 40; i++) r = slow(i * 50);
  assert.ok(Math.abs(r - 20) < 1, `got ${r}`);
});

test('phone check: GPU name from WebGL, null when hidden; one screenshot line', () => {
  const gl = { getExtension: (n) => (n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 7 } : null), getParameter: (k) => (k === 7 ? 'Apple GPU' : null) };
  assert.equal(gpuName(gl), 'Apple GPU');
  assert.equal(gpuName({ getExtension: () => null }), null);
  assert.equal(phoneLine({ readyMs: 1234, fps: 59.6, dpr: 3, gpu: 'Apple GPU', heapMb: null }), 'ready 1.23 s · 60 fps · 3× dpr · Apple GPU');
  assert.equal(phoneLine({ readyMs: null, fps: null, dpr: 2, gpu: null }), 'ready … · … fps · 2× dpr · GPU hidden');
  assert.ok(PHONE_CHECK.fpsWindowMs > 0);
});

test('phone check: the lab wires it in (tap the stats line or ?perf=1) and exposes it for scripts', () => {
  const src = readFileSync(new URL('../tools/closeup_lab.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/phone_check\.js'/);
  assert.match(src, /hud\.addEventListener\('click'/);
  assert.match(src, /phone: \(\) =>/);
  const css = readFileSync(new URL('../tools/closeup_lab.css', import.meta.url), 'utf8');
  assert.match(css, /\.hud \{[^}]*pointer-events: auto/);
});
