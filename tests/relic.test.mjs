import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PerformanceObserver } from 'node:perf_hooks';
import v8 from 'node:v8';
import vm from 'node:vm';
import { RELIC, relic, setRelicTaken, updateRelics, disposeRelic, disposeRelics, relicCacheInfo, relicTriangles, relicDraws,
  disposeGems, gemMesh, gemCacheInfo, motesLiveCount } from '../src/index.js';

const PRESETS = Object.keys(RELIC.presets);
const box = (o) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o); };
const gemBox = (g) => { g.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(g.userData.gem); };

test('no DOM: both presets build (no canvas, vertex colours only)', () => {
  assert.equal(typeof document, 'undefined');
  assert.deepEqual(PRESETS, ['ruby', 'idol']);
  for (const p of PRESETS) {
    const g = relic(p);
    assert.ok(g.isGroup && g.userData.relic && g.userData.preset === p);
    assert.equal(g.userData.pedestal.material.map, null, 'no canvas texture without a DOM');
    assert.ok(g.userData.pedestal.geometry.attributes.color && g.userData.pedestal.geometry.attributes.aRelicGold);
  }
  assert.throws(() => relic('nope'));
  disposeRelics();
});

test('config shape: presets, pedestal profile rising, shaft, light', () => {
  for (const p of PRESETS) {
    const P = RELIC.presets[p];
    for (const k of ['prize', 'gem', 'hover', 'spin', 'halo', 'shaftHole']) assert.ok(k in P, `${p}.${k}`);
    assert.ok(P.gem.cut.n >= 8 && P.gem.cut.rings.length >= 4 && P.gem.height > 0);
  }
  const prof = RELIC.pedestal.profile;
  for (let i = 1; i < prof.length; i++) assert.ok(prof[i][0] >= prof[i - 1][0], 'profile y never goes down');
  assert.equal(prof.at(-1)[0], RELIC.pedestal.top);
  for (const [, , tag] of prof) assert.ok(tag in RELIC.colors, tag);
  assert.ok(RELIC.shaft.height > 0 && RELIC.light.intensity > 0);
});

test('origin at the floor, topY contract: pedestal spans 0..topY, gem above topY', () => {
  for (const p of PRESETS) {
    const r = 0.85, g = relic(p, { r });
    g.position.set(27.5, -3.5, -10);
    const d = g.userData;
    assert.ok(Math.abs(d.topY - RELIC.pedestal.top * r) < 1e-9);
    const pb = box(d.pedestal);
    assert.ok(Math.abs(pb.min.y - -3.5) < 1e-3, `${p} pedestal starts at the floor (${pb.min.y})`);
    assert.ok(Math.abs(pb.max.y - (-3.5 + d.topY)) < 1e-3, `${p} pedestal top = topY (${pb.max.y})`);
    const c = pb.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(c.x - 27.5) < 0.05 && Math.abs(c.z + 10) < 0.05, 'centred on x, z');
    for (const t of [0, 0.7, 1.9, 3.3]) { updateRelics(t, 1 / 60); assert.ok(gemBox(g).min.y > -3.5 + d.topY, `${p} gem above topY at t ${t}`); }
    // tomb's placement: floorY = level.ruby.top - topY
    const top = -2.7; g.position.y = top - d.topY; assert.ok(Math.abs(box(d.pedestal).max.y - top) < 1e-3);
  }
  const bare = relic('ruby', { pedestal: false });
  assert.equal(bare.userData.topY, 0); assert.equal(bare.userData.pedestal, null);
  assert.ok(gemBox(bare).min.y > 0);
  disposeRelics();
});

test('scale follows r', () => {
  for (const p of PRESETS) {
    const a = relic(p, { r: 0.5 }), b = relic(p, { r: 1 });
    const sa = box(a).getSize(new THREE.Vector3()), sb = box(b).getSize(new THREE.Vector3());
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(sb[k] / sa[k] - 2) < 0.02, `${p} ${k} ${sb[k] / sa[k]}`);
    assert.ok(Math.abs(b.userData.topY / a.userData.topY - 2) < 1e-9);
    assert.ok(Math.abs(b.userData.light.distance / a.userData.light.distance - 2) < 1e-9, 'light reach scales');
    const ga = gemBox(a).getSize(new THREE.Vector3()), gb = gemBox(b).getSize(new THREE.Vector3());
    assert.ok(Math.abs(gb.y / ga.y - 2) < 0.02, 'gem scales');
  }
  disposeRelics();
});

test('presets differ: ruby is a big hovering gem; idol is a figure holding a smaller one', () => {
  const ruby = relic('ruby'), idol = relic('idol');
  assert.equal(ruby.userData.idol, null);
  assert.ok(idol.userData.idol?.isMesh);
  assert.ok(gemBox(ruby).getSize(new THREE.Vector3()).y > 3 * gemBox(idol).getSize(new THREE.Vector3()).y);
  // the ruby hovers; the idol's gem stays in its hands
  updateRelics(0, 0); const y0 = ruby.userData.gem.position.y, i0 = idol.userData.gem.position.y;
  updateRelics(1, 0); assert.notEqual(ruby.userData.gem.position.y, y0); assert.equal(idol.userData.gem.position.y, i0);
  disposeRelics();
});

test('owned gem material survives gems.disposeGems() and is freed by disposeRelic', () => {
  const g = relic('ruby'), m = g.userData.gem.material;
  let freed = 0; m.addEventListener('dispose', () => freed++);
  assert.ok(m.userData.gemOwned && m.isShaderMaterial);
  gemMesh('topaz'); disposeGems();
  assert.equal(freed, 0, 'disposeGems leaves the relic gem alone');
  assert.ok(m.uniforms.uGemEnv.value, 'env texture kept for the owned material');
  assert.equal(gemCacheInfo().owned, 1);
  disposeRelic(g);
  assert.equal(freed, 1); assert.equal(gemCacheInfo().owned, 0); assert.equal(gemCacheInfo().textures, 0);
  disposeRelics();
});

test('setRelicTaken: the prize lifts, then vanishes at 1; halo, shaft and light dim', () => {
  for (const p of PRESETS) {
    const g = relic(p), d = g.userData; updateRelics(0, 0);
    const y0 = d.prize.position.y, op0 = d.shaft.material.uniforms.uState.value.x, li0 = d.light.intensity, h0 = d.halo.material.opacity;
    setRelicTaken(g, 0.5);
    assert.ok(d.prize.position.y > y0 && d.prize.visible);
    assert.ok(d.shaft.material.uniforms.uState.value.x < op0 && d.light.intensity < li0 && d.halo.material.opacity < h0);
    setRelicTaken(g, 1);
    assert.equal(d.prize.visible, false, 'gem hidden'); assert.equal(d.halo.material.opacity, 0); assert.equal(d.light.visible, false);
    updateRelics(2, 1 / 60); assert.equal(d.prize.visible, false, 'stays hidden through update');
    setRelicTaken(g, 0); assert.ok(d.prize.visible && Math.abs(d.prize.position.y - y0) < 1e-9, 'reset (respawn)');
  }
  disposeRelics();
});

test('budget: <= 1500 triangles, <= 6 draws, one PointLight at most', () => {
  for (const p of PRESETS) {
    const g = relic(p);
    assert.ok(relicTriangles(g) <= RELIC.maxTriangles, `${p} ${relicTriangles(g)} tris`);
    assert.ok(relicDraws(g) <= RELIC.maxDraws, `${p} ${relicDraws(g)} draws`);
    let lights = 0; g.traverse((o) => { if (o.isLight) lights++; }); assert.ok(lights <= 1);
    const noLight = relic(p, { light: false }); let l2 = 0; noLight.traverse((o) => { if (o.isLight) l2++; }); assert.equal(l2, 0);
  }
  disposeRelics();
});

test('updateRelics allocates nothing (no GC over 400k calls)', async () => {
  const a = relic('ruby'), b = relic('idol'); a.position.set(3, -1, 2);
  setRelicTaken(b, 0.3);
  for (let i = 0; i < 5000; i++) updateRelics(i / 60, 1 / 60); // warm up the JIT
  v8.setFlagsFromString('--expose-gc'); vm.runInNewContext('gc')();
  await new Promise((res) => setTimeout(res, 20));
  let gcs = 0;
  const obs = new PerformanceObserver((l) => { gcs += l.getEntries().length; });
  obs.observe({ entryTypes: ['gc'] });
  for (let i = 0; i < 400000; i++) updateRelics((i % 10000) / 60, 1 / 60);
  await new Promise((res) => setTimeout(res, 50));
  gcs += obs.takeRecords().length; obs.disconnect();
  assert.equal(gcs, 0, `${gcs} garbage collections during 400k updates`);
  disposeRelics();
});

test('dispose: disposeRelic frees its own materials and motes; disposeRelics returns caches to the start', () => {
  disposeRelics();
  const start = relicCacheInfo(), motes0 = motesLiveCount();
  assert.deepEqual(start, { geometries: 0, materials: 0, textures: 0, relics: 0 });
  const scene = new THREE.Scene(), g = relic('ruby'), h = relic('idol', { seed: 4 });
  scene.add(g, h);
  assert.equal(motesLiveCount(), motes0 + 2);
  const freed = []; for (const m of [g.userData.halo.material, g.userData.shaft.material]) m.addEventListener('dispose', () => freed.push(m));
  assert.equal(disposeRelic(g), true); assert.equal(disposeRelic(g), false);
  assert.equal(freed.length, 2); assert.equal(g.parent, null); assert.equal(motesLiveCount(), motes0 + 1);
  assert.equal(relicCacheInfo().relics, 1);
  disposeRelics();
  assert.deepEqual(relicCacheInfo(), start); assert.equal(motesLiveCount(), motes0);
  assert.equal(scene.children.length, 0); assert.equal(gemCacheInfo().owned, 0);
});

test('a relic per level with its own seed leaves no pedestal geometry behind (review fix)', () => {
  const start = relicCacheInfo().geometries;
  for (let seed = 0; seed < 100; seed++) disposeRelic(relic('ruby', { seed, shaft: false, light: false }));
  assert.ok(relicCacheInfo().geometries <= start + 4, `cache grew to ${relicCacheInfo().geometries} from ${start}`);
  const a = relic('ruby', { seed: 5 }), b = relic('ruby', { seed: 5 }), ped = b.getObjectByName('relic_pedestal').geometry;
  let freed = false; ped.addEventListener('dispose', () => { freed = true; });
  disposeRelic(a); // b still uses the seed-5 pedestal
  assert.equal(freed, false, 'a pedestal still in use was freed');
  disposeRelic(b);
  assert.equal(freed, true, 'the last user did not free its pedestal');
});
