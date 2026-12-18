// src/motes.js: both presets exist with the documented keys, emitter point counts and budgets, seeded starts, bounds
// over 600 frames (through the CPU mirror of the shader), no per-frame allocation, the no-DOM path, and dispose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertNoAlloc, floatWriteBaseline } from './no_alloc.mjs';
import * as THREE from 'three';
import { MOTES, motesEmitter, updateMotes, disposeMotes, disposeMotesEmitter, motesLiveCount, moteDerive, moteSample, moteEmberColour } from '../src/motes.js';

const FRAMES = 600, FPS = 60;
const TAU = 2 * Math.PI;

test('both presets exist with the documented keys and budgets', () => {
  const common = ['count', 'size', 'sizeSpread', 'colour', 'opacity', 'blending', 'volume', 'life', 'fade'];
  const dust = MOTES.presets.dust, embers = MOTES.presets.embers;
  assert.ok(dust && embers);
  for (const k of ['drift']) assert.ok(k in dust, `dust.${k}`);
  for (const k of ['hot', 'mid', 'dark', 'cool', 'spawnFrac', 'wanderFrac', 'ampMin', 'turns', 'wobble', 'flicker']) assert.ok(k in embers, `embers.${k}`);
  for (const k of common) { assert.ok(k in dust, `dust.${k}`); }
  for (const k of ['count', 'size', 'sizeSpread', 'opacity', 'blending', 'volume', 'life', 'fade']) assert.ok(k in embers, `embers.${k}`);
  assert.ok(dust.count <= 80 && embers.count <= 60, 'budget');
  assert.equal(dust.blending, 'normal'); assert.equal(embers.blending, 'additive');
  for (const c of [dust.colour, embers.hot, embers.mid, embers.dark]) assert.match(c, /^#[0-9a-f]{6}$/i);
  assert.ok(embers.spawnFrac + embers.wanderFrac * Math.hypot(1, embers.wobble.ratio) <= 1, 'ember path stays in its cylinder');
  assert.ok(dust.fade > 0 && dust.fade < 0.5 && embers.fade.in > 0 && embers.fade.out > 0);
});

test('an emitter has exactly count points, for each preset', () => {
  assert.equal(motesEmitter('dust').geometry.attributes.position.count, MOTES.presets.dust.count);
  assert.equal(motesEmitter('embers').geometry.attributes.position.count, MOTES.presets.embers.count);
});

test('same seed gives identical starting positions; different seeds differ', () => {
  for (const kind of ['dust', 'embers']) {
    const a = motesEmitter(kind, { seed: 5 }).geometry.attributes.position.array;
    const b = motesEmitter(kind, { seed: 5 }).geometry.attributes.position.array;
    const c = motesEmitter(kind, { seed: 6 }).geometry.attributes.position.array;
    assert.deepEqual(Array.from(a), Array.from(b));
    assert.notDeepEqual(Array.from(a), Array.from(c));
  }
});

test('dust stays inside its box over 600 frames', () => {
  const vol = { w: 3, h: 2, d: 3 };
  const pts = motesEmitter('dust', { seed: 9, volume: vol });
  const { derived: D, data } = pts.geometry.userData.motes;
  const n = MOTES.presets.dust.count;
  for (let f = 0; f < FRAMES; f++) {
    const t = f / FPS;
    for (let i = 0; i < n; i++) {
      const s = moteSample(D, data, i, t);
      assert.ok(Math.abs(s.x) <= vol.w / 2 + 1e-9, `x ${s.x} frame ${f}`);
      assert.ok(Math.abs(s.z) <= vol.d / 2 + 1e-9, `z ${s.z} frame ${f}`);
      assert.ok(s.y >= -1e-9 && s.y <= vol.h + 1e-9, `y ${s.y} frame ${f}`);
      assert.ok(s.alpha >= 0 && s.alpha <= MOTES.presets.dust.opacity + 1e-9);
    }
  }
});

test('embers stay inside their cylinder and rise from the source over 600 frames', () => {
  const vol = { radius: 0.25, height: 1.2 };
  const pts = motesEmitter('embers', { seed: 9, volume: vol });
  const { derived: D, data } = pts.geometry.userData.motes;
  const n = MOTES.presets.embers.count;
  let maxY = 0;
  for (let f = 0; f < FRAMES; f++) {
    const t = f / FPS;
    for (let i = 0; i < n; i++) {
      const s = moteSample(D, data, i, t);
      assert.ok(Math.hypot(s.x, s.z) <= vol.radius + 1e-9, `radius ${Math.hypot(s.x, s.z)} frame ${f}`);
      assert.ok(s.y >= -1e-9 && s.y <= vol.height + 1e-9, `y ${s.y}`);
      assert.ok(s.alpha >= 0 && s.alpha <= MOTES.presets.embers.opacity + 1e-9);
      maxY = Math.max(maxY, s.y);
    }
  }
  assert.ok(maxY > vol.height * 0.9, 'sparks reach the top of the cylinder');
});

test('dust alpha is zero at the start of each life', () => {
  const pts = motesEmitter('dust', { seed: 2 });
  const { derived: D, data } = pts.geometry.userData.motes;
  // a mote's alpha is 0 exactly when its life phase is 0 (t such that fract(t/life + phase) = 0)
  for (let i = 0; i < 5; i++) {
    const phase = data.aA[i * 4 + 3];
    const t = (1 - phase) * D.life; // t/life + phase = 1 => fract = 0
    assert.ok(moteSample(D, data, i, t).alpha < 1e-6);
  }
});

test('updateMotes allocates nothing: same uniform objects and attribute arrays before and after', () => {
  const dust = motesEmitter('dust', { seed: 1 }), emb = motesEmitter('embers', { seed: 1 });
  const before = [dust, emb].map((p) => ({ u: p.material.uniforms, uT: p.material.uniforms.uTime, pos: p.geometry.attributes.position.array }));
  for (let f = 0; f < 120; f++) updateMotes(f / FPS, 1165);
  [dust, emb].forEach((p, k) => {
    assert.equal(p.material.uniforms, before[k].u);
    assert.equal(p.material.uniforms.uTime, before[k].uT);
    assert.equal(p.geometry.attributes.position.array, before[k].pos);
  });
  assert.equal(dust.material.uniforms.uTime.value, 119 / FPS);
  assert.equal(dust.material.uniforms.uHalfH.value, 1165 / 2);
  assert.equal(emb.material.uniforms.uTime.value, dust.material.uniforms.uTime.value, 'one shared time');
});

test('updateMotes triggers no garbage collection over 400k frames (see tests/no_alloc.mjs)', async () => {
  motesEmitter('dust', { seed: 2 });
  await assertNoAlloc((i) => updateMotes(i / FPS, 1165), 'updateMotes', { baseline: floatWriteBaseline() }); // time is a float uniform
});

test('point size in px stays readable on a phone at 8 m (analytic, dpr 1.25, 50 degree lens)', () => {
  const halfH = 1165 / 2, p11 = 1 / Math.tan((50 * Math.PI / 180) / 2), depth = 8;
  for (const k of ['dust', 'embers']) {
    const P = MOTES.presets[k];
    const px = P.size * halfH * p11 / depth;
    const clamped = Math.min(MOTES.maxPx, Math.max(MOTES.minPx, px));
    assert.ok(clamped >= 1.5 && clamped <= 6, `${k} ${px.toFixed(2)} px`);
  }
});

test('no-DOM path: the module imports and builds without document or window', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  const p = motesEmitter('embers', { seed: 3 });
  assert.ok(p.isPoints && p.material.isShaderMaterial);
  assert.equal(p.material.uniforms.uColour, undefined); // embers use hot/mid/dark, dust uses colour
});

test('moteDerive keeps dust spread and amplitude inside the box for a thin box', () => {
  const D = moteDerive('dust', { w: 0.2, h: 0.1, d: 3 });
  assert.ok(D.amp[0] <= 0.1 + 1e-12 && D.amp[1] <= 0.05 + 1e-12);
  assert.ok(D.spread.every((s) => s >= -1e-12));
});

test('dispose frees each geometry and material and removes emitters from their parents', () => {
  const parent = new THREE.Group();
  const a = motesEmitter('dust', { seed: 1 }), b = motesEmitter('embers', { seed: 2 });
  parent.add(a, b);
  let freed = 0;
  for (const p of [a, b]) {
    const g = p.geometry, m = p.material, gd = g.dispose.bind(g), md = m.dispose.bind(m);
    g.dispose = () => { freed++; gd(); }; m.dispose = () => { freed++; md(); };
  }
  disposeMotes();
  assert.equal(freed, 4);
  assert.equal(parent.children.length, 0);
  assert.equal(a.parent, null); assert.equal(b.parent, null);
});

test('updateMotes reads the height from a renderer (domElement.height) or a number', () => {
  const p = motesEmitter('dust', { seed: 1 });
  updateMotes(0.5, { domElement: { height: 1864 } });
  assert.equal(p.material.uniforms.uHalfH.value, 932);
  updateMotes(0.5, 1000);
  assert.equal(p.material.uniforms.uHalfH.value, 500);
  updateMotes(0.5, 0); // no usable height keeps the last one
  assert.equal(p.material.uniforms.uHalfH.value, 500);
  disposeMotesEmitter(p);
});

test('updateMotes with no renderer or height warns once and keeps the default', async () => {
  const fresh = await import('../src/motes.js?no-height-warn');
  const warns = []; const orig = console.warn; console.warn = (m) => warns.push(m);
  try {
    const p = fresh.motesEmitter('dust', { seed: 1 });
    fresh.updateMotes(0); fresh.updateMotes(1); fresh.updateMotes(2);
    assert.equal(warns.length, 1);
    assert.equal(p.material.uniforms.uHalfH.value, MOTES.defaultHeightPx / 2);
    fresh.disposeMotes();
  } finally { console.warn = orig; }
});

test('disposeMotesEmitter frees one emitter; the live count returns to its start after dispose', () => {
  disposeMotes();
  const start = motesLiveCount();
  const parent = new THREE.Group();
  const a = motesEmitter('dust', { seed: 1 }), b = motesEmitter('embers', { seed: 2 });
  parent.add(a, b);
  assert.equal(motesLiveCount(), start + 2);
  let freed = 0;
  const g = a.geometry, m = a.material, gd = g.dispose.bind(g), md = m.dispose.bind(m);
  g.dispose = () => { freed++; gd(); }; m.dispose = () => { freed++; md(); };
  assert.equal(disposeMotesEmitter(a), true);
  assert.equal(freed, 2); assert.equal(a.parent, null); assert.equal(b.parent, parent);
  assert.equal(motesLiveCount(), start + 1);
  assert.equal(disposeMotesEmitter(a), false, 'a second call is a no-op');
  disposeMotes();
  assert.equal(motesLiveCount(), start);
  assert.equal(b.parent, null);
});

test('ember colour ramp: hot at birth, mid at cool, dark at death; cool at 0 or 1 gives no NaN', () => {
  const D = moteDerive('embers', { radius: 0.25, height: 1.2 });
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  assert.ok(close(moteEmberColour(D, 0), D.hot));
  assert.ok(close(moteEmberColour(D, D.cool), D.mid));
  assert.ok(close(moteEmberColour(D, 1), D.dark));
  for (const cool of [0, 1]) {
    const E = moteDerive('embers', { radius: 0.25, height: 1.2 }, { ...MOTES.presets.embers, cool });
    assert.ok(E.cool > 0 && E.cool < 1, `cool ${cool} clamped to ${E.cool}`);
    for (const p of [0, 0.25, 0.5, 0.999]) assert.ok(moteEmberColour(E, p).every(Number.isFinite), `cool ${cool} p ${p}`);
  }
});
