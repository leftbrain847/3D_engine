// src/motes.js: both presets exist with the documented keys, emitter point counts and budgets, seeded starts, bounds
// over 600 frames (through the CPU mirror of the shader), no per-frame allocation, the no-DOM path, and dispose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOTES, motesEmitter, updateMotes, disposeMotes, moteDerive, moteSample } from '../src/motes.js';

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
