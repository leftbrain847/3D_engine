// src/flame.js: config shape, all three sizes build within budget, the origin/dir contract, setFlameState (out, telegraph,
// burn), burstCycle matches tomb's jetOn/warn, updateFlames allocates nothing, shared caches, dispose, no-DOM.
import { test } from 'node:test';
import { PerformanceObserver } from 'node:perf_hooks';
import v8 from 'node:v8';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLAME, flame, setFlameState, updateFlames, disposeFlame, disposeFlames, flameStats, flameProfile, burstCycle, roomLight, disposeRoomLight } from '../src/flame.js';
import { motesLiveCount, updateMotes } from '../src/motes.js';

const SIZES = ['burst', 'torch', 'brazier'];
const parts = (g) => { const o = {}; g.traverse((c) => { if (c.name) o[c.name] = c; }); return o; };
function cost(g) {
  let draws = 0, tris = 0;
  g.traverse((o) => { if (o.isMesh) { draws++; tris += o.geometry.index.count / 3; } else if (o.isPoints) draws++; });
  return { draws, tris };
}

test('config: every size has the documented keys; colours are hex; no textures over 64 px (there are none)', () => {
  for (const k of ['ember', 'outer', 'mid', 'hot', 'core']) assert.match(FLAME.colours[k], /^#[0-9a-f]{6}$/i);
  const R = FLAME.ramp; assert.ok(R.outerAt < R.midAt && R.midAt < R.hotAt && R.hotAt < R.coreAt);
  for (const s of SIZES) {
    const S = FLAME.sizes[s];
    for (const k of ['dir', 'length', 'radius', 'profile', 'segments', 'particles', 'light', 'telegraph', 'holder', 'glow']) assert.ok(k in S, `${s}.${k}`);
    for (const k of ['colour', 'intensity', 'distance', 'decay', 'enabled']) assert.ok(k in S.light, `${s}.light.${k}`);
    for (const k of ['colour', 'lead']) assert.ok(k in S.telegraph, `${s}.telegraph.${k}`);
    assert.equal(typeof S.holder.enabled, 'boolean');
  }
  assert.equal(FLAME.sizes.burst.telegraph.lead, 0.5, "tomb's FAIR.TELEGRAPH");
  assert.deepEqual(FLAME.sizes.burst.dir, [1, 0, 0]);
  assert.deepEqual(FLAME.sizes.torch.dir, [0, 1, 0]);
});

test('all three sizes build: body, holder, puffs (burst) or sparks (torch, brazier), light', () => {
  for (const s of SIZES) {
    const g = flame(s), p = parts(g);
    assert.ok(g.isGroup && p.flame_body && p.flame_holder, s);
    assert.equal(!!p.flame_light, s !== 'torch', `${s} owns a light by default only if not a torch`);
    assert.equal(!!p.flame_puffs, s === 'burst', `${s} puffs`);
    assert.equal(!!p.flame_sparks, s !== 'burst', `${s} sparks`);
    disposeFlame(g);
  }
  const lit = flame('torch', { light: true }); assert.ok(parts(lit).flame_light, 'torch light on request'); disposeFlame(lit);
  assert.equal(FLAME.sizes.torch.light.enabled, false);
  assert.throws(() => flame('bonfire'));
});

test('phone budget: a torch is <= 3 draws and <= 150 triangles; burst and brazier <= 3 draws', () => {
  for (const s of SIZES) {
    const g = flame(s), c = cost(g);
    assert.ok(c.draws <= 3, `${s} draws ${c.draws}`);
    if (s === 'torch') assert.ok(c.tris <= 150, `torch tris ${c.tris}`);
    assert.ok(c.tris <= 300, `${s} tris ${c.tris}`);
    disposeFlame(g);
  }
  const bare = flame('torch', { light: false, holder: false });
  assert.equal(parts(bare).flame_light, undefined); assert.equal(parts(bare).flame_holder, undefined);
  disposeFlame(bare);
});

test('origin and dir: the body starts at the origin and extends along +dir (default up; burst along +x)', () => {
  const cases = [['torch', undefined, [0, 1, 0]], ['brazier', undefined, [0, 1, 0]], ['burst', undefined, [1, 0, 0]], ['burst', [0, 0, -1], [0, 0, -1]], ['torch', new THREE.Vector3(1, 1, 0), [Math.SQRT1_2, Math.SQRT1_2, 0]]];
  for (const [s, dir, want] of cases) {
    const g = flame(s, { dir }); g.position.set(3, 2, 1); g.updateMatrixWorld(true);
    const body = parts(g).flame_body, pos = body.geometry.attributes.position, kind = body.geometry.attributes.aKind;
    const w = new THREE.Vector3(...want), o = new THREE.Vector3(3, 2, 1), v = new THREE.Vector3();
    let maxAlong = -Infinity, minAlong = Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (kind.getX(i) !== 0) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld).sub(o);
      const a = v.dot(w); maxAlong = Math.max(maxAlong, a); minAlong = Math.min(minAlong, a);
      assert.ok(v.clone().addScaledVector(w, -a).length() <= FLAME.sizes[s].radius + 1e-6, `${s} radial`);
    }
    assert.ok(Math.abs(maxAlong - FLAME.sizes[s].length) < 1e-6, `${s} tip at length (${maxAlong})`);
    assert.ok(minAlong >= -FLAME.sizes[s].profile.bottom - 1e-6, `${s} nothing behind the base (${minAlong})`);
    disposeFlame(g);
  }
});

test('length option scales the shared geometry along dir (tomb per-hazard h.len)', () => {
  const g = flame('burst', { length: 3.6 });
  assert.equal(parts(g).flame_body.scale.y, 2);
  assert.equal(parts(g).flame_light.position.y, FLAME.sizes.burst.light.at * 3.6);
  disposeFlame(g);
});

test('profile: base width, widest at peakAt, closes at the tip', () => {
  for (const s of SIZES) {
    const P = FLAME.sizes[s].profile;
    assert.equal(flameProfile(P, 0), P.base);
    assert.ok(Math.abs(flameProfile(P, P.peakAt) - 1) < 1e-9);
    assert.equal(flameProfile(P, 1), 0);
  }
});

test('setFlameState: on 0 puts the burn and light out; warn 1 lights the telegraph; on 1 burns', () => {
  const g = flame('burst'), st = g.userData.flame, p = parts(g), S = FLAME.sizes.burst;
  const draw = () => p.flame_body.onBeforeRender(null, null, null, p.flame_body.geometry, p.flame_body.material);
  setFlameState(g, { on: 0, warn: 0 }, { snap: true }); updateFlames(1, 1 / 60); draw();
  assert.equal(p.flame_body.material.uniforms.uOn.value, 0);
  assert.equal(p.flame_light.intensity, 0, 'out: no light');
  assert.ok(S.offScale.length < 0.1, 'out: body shrinks to a stub');
  setFlameState(g, { on: false, warn: true }); for (let i = 0; i < 60; i++) updateFlames(1 + i / 60, 1 / 60); draw();
  assert.ok(st.warn > 0.99 && st.on < 1e-6);
  assert.ok(p.flame_body.material.uniforms.uWarn.value > 0.99, 'telegraph uniform reaches the shader');
  assert.ok(p.flame_light.intensity > 0, 'telegraph: some light');
  const tele = new THREE.Color(S.telegraph.colour);
  for (const k of ['r', 'g', 'b']) assert.ok(Math.abs(p.flame_light.color[k] - tele[k]) < 1e-3, `telegraph light colour ${k}`);
  setFlameState(g, { on: 1, warn: 0 }); for (let i = 0; i < 60; i++) updateFlames(2 + i / 60, 1 / 60);
  assert.ok(st.on > 0.99);
  assert.ok(p.flame_light.intensity >= S.light.intensity - S.light.flicker * 4 / 3 - 1e-9);
  // sparks follow the burn on a torch
  const t = flame('torch', { light: true }); setFlameState(t, { on: 0 }, { snap: true }); updateFlames(3, 1 / 60);
  assert.equal(parts(t).flame_sparks.visible, false);
  setFlameState(t, { on: 1 }, { snap: true }); updateFlames(3.1, 1 / 60);
  assert.equal(parts(t).flame_sparks.visible, true);
  disposeFlames();
});

test("burstCycle matches tomb's jetOn and warn (period 2.4, on 1.2, lead 0.5)", () => {
  const C = { period: 2.4, on: 1.2, lead: 0.5 };
  const jetOn = (t) => (t % C.period) < C.on;
  const warn = (t) => !jetOn(t) && ((C.period - (t % C.period)) % C.period) < C.lead;
  for (let t = 0; t < 10; t += 0.013) {
    const r = burstCycle(t, C);
    assert.equal(r.on, jetOn(t) ? 1 : 0, `on at ${t}`);
    assert.equal(r.warn, warn(t) ? 1 : 0, `warn at ${t}`);
  }
  assert.equal(burstCycle(0, C), burstCycle(1, C), 'one reused object');
});

test('updateFlames allocates nothing: same uniform objects, light colours and state objects', () => {
  const fl = SIZES.map((s, i) => flame(s, { seed: i + 1, light: true }));
  const before = fl.map((g) => { const p = parts(g); return { st: g.userData.flame, u: p.flame_body.material.uniforms, ut: p.flame_body.material.uniforms.uTime, col: p.flame_light.color }; });
  for (let f = 0; f < 300; f++) { const c = burstCycle(f / 60, { period: 2.4, on: 1.2 }); setFlameState(fl[0], c); updateFlames(f / 60, 1 / 60, 1165); }
  fl.forEach((g, k) => {
    const p = parts(g);
    assert.equal(g.userData.flame, before[k].st);
    assert.equal(p.flame_body.material.uniforms, before[k].u);
    assert.equal(p.flame_body.material.uniforms.uTime, before[k].ut);
    assert.equal(p.flame_light.color, before[k].col);
  });
  assert.equal(before[1].ut.value, 299 / 60);
  assert.equal(before[0].ut, before[2].ut, 'one shared time uniform');
  disposeFlames();
});

test('shared caches: flames of a size share geometry and material; instances do not grow the caches', () => {
  const a = flame('torch', { seed: 1 }), b = flame('torch', { seed: 2 });
  const pa = parts(a), pb = parts(b);
  assert.equal(pa.flame_body.geometry, pb.flame_body.geometry);
  assert.equal(pa.flame_body.material, pb.flame_body.material);
  assert.equal(pa.flame_holder.material, pb.flame_holder.material);
  assert.notEqual(a.userData.flame.seedPhase, b.userData.flame.seedPhase, 'seeds differ per instance');
  const s1 = flameStats();
  const more = [3, 4, 5, 6, 7, 8].map((seed) => flame('torch', { seed }));
  const s2 = flameStats();
  assert.equal(s2.geometries, s1.geometries); assert.equal(s2.materials, s1.materials);
  assert.equal(s2.live, s1.live + 6);
  more.forEach(disposeFlame); disposeFlame(a); disposeFlame(b);
});

test('per-instance dispose returns the caches, lights and spark emitters to their starting size', () => {
  disposeFlames();
  const s0 = flameStats(), m0 = motesLiveCount();
  const fl = [flame('burst'), flame('torch'), flame('torch'), flame('brazier')];
  const mats = fl.map((g) => parts(g).flame_body.material);
  let disposed = 0; mats[1].addEventListener('dispose', () => disposed++);
  const parent = new THREE.Group(); fl.forEach((g) => parent.add(g));
  assert.ok(flameStats().geometries > s0.geometries && motesLiveCount() === m0 + 3);
  disposeFlame(fl[1]);
  assert.equal(disposed, 0, 'still shared by the other torch');
  for (const g of fl.slice(2).concat(fl[0])) disposeFlame(g);
  assert.equal(disposed, 1, 'freed with the last torch');
  assert.deepEqual(flameStats(), s0);
  assert.equal(motesLiveCount(), m0);
  assert.equal(parent.children.length, 0, 'detached');
  assert.equal(disposeFlame(fl[0]), false, 'twice is a no-op');
});

test('no-DOM path: builds and updates without document or window', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  const g = flame('brazier'); updateFlames(0.5, 1 / 60);
  assert.ok(g.userData.flame);
  disposeFlames();
});

// count garbage collections while fn runs n times (after a JIT warm-up and a forced GC)
async function gcsDuring(fn, n) {
  for (let i = 0; i < 20000; i++) fn(i); // warm up the JIT so compiled code is not counted
  v8.setFlagsFromString('--expose-gc'); vm.runInNewContext('gc')(); // start from an empty young generation
  await new Promise((res) => setTimeout(res, 20));
  let gcs = 0;
  const obs = new PerformanceObserver((l) => { gcs += l.getEntries().length; });
  obs.observe({ entryTypes: ['gc'] });
  for (let i = 0; i < n; i++) fn(i);
  await new Promise((res) => setTimeout(res, 50));
  gcs += obs.takeRecords().length; obs.disconnect();
  return gcs;
}

test('updateFlames allocates nothing: no more garbage collections over 200k frames than a bare float-write loop', async () => {
  disposeFlames();
  const fl = [flame('burst', { seed: 1 }), flame('burst', { seed: 2 }), flame('brazier'), ...[1, 2, 3, 4].map((seed) => flame('torch', { seed }))];
  const room = roomLight(fl.slice(3));
  const cyc = { period: 2.4, on: 1.2, lead: 0.5, phase: 0 };
  // baseline: the same loop, the same per-frame float (t) handed to a function that stores it in a uniform-like object
  const sink = { value: 0 }, bare = (t) => { sink.value = t; };
  const base = await gcsDuring((i) => bare((i % 100000) / 60), 200000);
  const step = (i) => { const t = (i % 100000) / 60, c = burstCycle(t, cyc); setFlameState(fl[0], c); setFlameState(fl[1], c); updateFlames(t, 1 / 60, 1165); };
  // an injected [t, dt] per flame per call (fl[k].userData.flame.junk = [t, dt] in the loop) made this fail; removed
  const gcs = await gcsDuring(step, 200000);
  assert.ok(gcs <= base, `${gcs} garbage collections during 200k updates (bare float-write loop: ${base})`);
  disposeRoomLight(room); disposeFlames();
});

test('two flames of one size in different states: each draw gets its own uniforms', () => {
  const a = flame('burst', { seed: 3 }), b = flame('burst', { seed: 9 });
  setFlameState(a, { on: 1, warn: 0 }, { snap: true }); setFlameState(b, { on: 0, warn: 1 }, { snap: true });
  const ba = parts(a).flame_body, bb = parts(b).flame_body, pa = parts(a).flame_puffs, pb = parts(b).flame_puffs, m = ba.material;
  assert.equal(m, bb.material, 'one shared material');
  const seen = [];
  for (const [mesh, want] of [[ba, a], [bb, b], [ba, a]]) {
    m.uniformsNeedUpdate = false;
    mesh.onBeforeRender(null, null, null, mesh.geometry, m);
    seen.push([m.uniforms.uOn.value, m.uniforms.uWarn.value, m.uniforms.uSeed.value, m.uniformsNeedUpdate]);
    assert.equal(m.uniforms.uSeed.value, want.userData.flame.seedPhase);
  }
  assert.deepEqual(seen[0].slice(0, 2), [1, 0]); assert.deepEqual(seen[1].slice(0, 2), [0, 1]); assert.deepEqual(seen[2], seen[0]);
  assert.ok(seen.every((x) => x[3] === true), 'each draw re-uploads');
  pb.onBeforeRender(null, null, null, pb.geometry, pb.material); const sb = pb.material.uniforms.uSeed.value;
  pa.onBeforeRender(null, null, null, pa.geometry, pa.material);
  assert.notEqual(pa.material.uniforms.uSeed.value, sb, 'puffs of two jets are phase-shifted by their seeds');
  disposeFlames();
});

test('updateFlames forwards to updateMotes only when given a renderer or height', () => {
  const t = flame('torch'), u = parts(t).flame_sparks.material.uniforms;
  updateMotes(5, 800); // the game set motes' clock and height
  updateFlames(7, 1 / 60); // no renderer: motes untouched
  assert.equal(u.uTime.value, 5); assert.equal(u.uHalfH.value, 400);
  updateFlames(8, 1 / 60, 600);
  assert.equal(u.uTime.value, 8); assert.equal(u.uHalfH.value, 300);
  updateFlames(9, 1 / 60, { domElement: { height: 1000 } });
  assert.equal(u.uTime.value, 9); assert.equal(u.uHalfH.value, 500);
  disposeFlames();
});

test('roomLight: one light at the torches centroid, flickered by updateFlames, dimmed by their burn, disposed', () => {
  disposeFlames();
  const s0 = flameStats();
  const ts = [[-2, 2, 0], [2, 2, 0], [0, 2, 4]].map((p, i) => { const f = flame('torch', { seed: i + 1 }); f.position.set(...p); return f; });
  const L = roomLight(ts), R = FLAME.roomLight;
  assert.ok(L.isPointLight);
  assert.ok(L.position.distanceTo(new THREE.Vector3(R.offset[0], 2 + R.offset[1], 4 / 3 + R.offset[2])) < 1e-9);
  assert.equal(L.distance, R.distance); assert.equal(L.decay, R.decay);
  assert.equal(flameStats().roomLights, s0.roomLights + 1);
  assert.equal(flameStats().lights, s0.lights, 'torches own no lights');
  const vals = new Set();
  for (let f = 0; f < 30; f++) { updateFlames(f / 60, 1 / 60); vals.add(L.intensity.toFixed(4)); assert.ok(Math.abs(L.intensity - R.intensity) <= R.flicker * (1 + FLAME.lightFlicker.second) + 1e-9); }
  assert.ok(vals.size > 10, 'it flickers');
  for (const f of ts) setFlameState(f, { on: 0 }, { snap: true });
  updateFlames(1, 1 / 60); assert.equal(L.intensity, 0, 'torches out: room light out');
  const parent = new THREE.Group(); parent.add(L);
  assert.equal(disposeRoomLight(L), true); assert.equal(L.parent, null);
  disposeFlames();
  assert.deepEqual(flameStats(), s0);
});
