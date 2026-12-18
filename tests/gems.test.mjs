import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PerformanceObserver } from 'node:perf_hooks';
import v8 from 'node:v8';
import vm from 'node:vm';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GEM, GEM_KINDS, gemMaterial, gemGeometry, gemMesh, updateGems, disposeGems, disposeGem, disposeGemMaterial, gemCacheInfo, gemTriangles, gemFlash, gemStarAlpha } from '../src/index.js';

// tomb_run's GEMS.kinds colours (ref gems_cfg.js)
const TOMB = { topaz: 0xffc23a, emerald: 0x2fd27a, sapphire: 0x3a7bff, diamond: 0xe8f6ff, ruby_shard: 0xff2a4a, pearl: 0xf4ead5 };

test('no DOM: everything builds (data textures, no canvas)', () => {
  assert.equal(typeof document, 'undefined');
  const g = gemMesh('diamond');
  assert.ok(g.userData.mesh.material.uniforms.uGemEnv.value instanceof THREE.DataTexture);
  assert.ok(g.userData.sparkle.material.map instanceof THREE.DataTexture);
  disposeGems();
});

test('every tomb kind exists with tomb colours; config shape', () => {
  assert.deepEqual(GEM_KINDS, Object.keys(TOMB));
  for (const [k, c] of Object.entries(TOMB)) {
    const K = GEM.kinds[k];
    assert.equal(K.color, c, k);
    assert.ok(K.cut && typeof K.cut.type === 'string' && K.scale > 0, k);
    if (K.sparkle) for (const key of ['period', 'duration', 'size', 'opacity']) assert.ok(K.sparkle[key] > 0, `${k}.${key}`);
    assert.equal(gemMaterial(k).uniforms.uColor.value.getHex(), c, k);
  }
  assert.equal(GEM.kinds.pearl.sparkle, null, 'pearl: no sparkle');
  for (const key of ['ior', 'bodyBase', 'envGain', 'centreDark', 'fire', 'fresnelPower', 'glintPower']) assert.ok(key in GEM.look, key);
  disposeGems();
});

test('cuts differ by shape: distinct cut types and bounding proportions', () => {
  const types = new Set(GEM_KINDS.map((k) => GEM.kinds[k].cut.type + (GEM.kinds[k].cut.upright ? '_up' : '') + (GEM.kinds[k].cut.rz ?? '')));
  assert.equal(types.size, GEM_KINDS.length);
  const size = (k) => gemGeometry(k).boundingBox.getSize(new THREE.Vector3());
  const t = size('topaz'), e = size('emerald'), d = size('diamond'), s = size('sapphire'), r = size('ruby_shard');
  assert.ok(t.y > 1.5 * t.x, 'topaz stands tall');
  assert.ok(e.x > 1.2 * e.z && e.x > e.y, 'emerald is a wide flat rectangle');
  assert.ok(Math.abs(d.x - d.z) < 0.01, 'diamond is round');
  assert.ok(s.x > 1.2 * s.z, 'sapphire is oval');
  assert.ok(r.y > r.x, 'shard is tall');
  disposeGems();
});

test('geometry: centred, bounding radius, triangle budget', () => {
  for (const k of GEM_KINDS) {
    const g = gemGeometry(k), R = GEM.size * GEM.kinds[k].scale;
    assert.ok(gemTriangles(k) <= GEM.maxTriangles, `${k} ${gemTriangles(k)}`);
    assert.ok(gemTriangles(k) >= 40, `${k} has facets`);
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    assert.ok(c.length() < 1e-6, `${k} centred`);
    let m = 0; const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) m = Math.max(m, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
    assert.ok(Math.abs(m - R) < 1e-5, `${k} radius ${m}`);
  }
  disposeGems();
});

test('faceted cuts: non-indexed, each triangle carries its own outward face normal', () => {
  for (const k of GEM_KINDS.filter((k) => k !== 'pearl')) {
    const g = gemGeometry(k), p = g.attributes.position, n = g.attributes.normal;
    assert.equal(g.index, null, k);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), v = new THREE.Vector3();
    let outward = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      f.subVectors(c, b).cross(v.subVectors(a, b)).normalize();
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(n, i + j); assert.ok(v.distanceTo(f) < 1e-4, `${k} tri ${i / 3} normal`); }
      if (f.dot(a.add(b).add(c)) > 0) outward++;
    }
    if (k !== 'ruby_shard') assert.equal(outward, p.count / 3, `${k}: every facet faces out (convex cut)`);
    // closed and consistently wound: every directed edge a->b has its twin b->a (the shard's crystals are each closed)
    const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(5)).join(','), edges = new Map();
    for (let i = 0; i < p.count; i += 3) for (let j = 0; j < 3; j++) { const e = key(i + j) + '>' + key(i + (j + 1) % 3); edges.set(e, (edges.get(e) || 0) + 1); }
    for (const [e, n] of edges) { const [a, b] = e.split('>'); assert.equal(edges.get(b + '>' + a), n, `${k}: open or flipped edge`); }
  }
  const pearl = gemGeometry('pearl');
  assert.ok(pearl.index, 'pearl is smooth (indexed, shared normals)');
  assert.ok(!('GEM_FLAT' in gemMaterial('pearl').defines), 'pearl uses the smooth path');
  assert.ok('GEM_FLAT' in gemMaterial('diamond').defines);
  disposeGems();
});

test('material cache, shared time uniform, reuse on foreign geometry', () => {
  const a = gemMaterial('ruby_shard'), b = gemMaterial('ruby_shard');
  assert.equal(a, b);
  const deep = gemMaterial('ruby_shard', { color: 0xd0102e });
  assert.notEqual(deep, a); assert.equal(deep, gemMaterial('ruby_shard', { color: 0xd0102e }));
  assert.equal(deep.uniforms.uColor.value.getHex(), 0xd0102e);
  assert.equal(a.uniforms.uTime, gemMaterial('diamond').uniforms.uTime, 'one shared time uniform');
  assert.equal(a.uniforms.uGemEnv.value, gemMaterial('diamond').uniforms.uGemEnv.value, 'one shared env');
  // foreign geometry: a three polyhedron (non-indexed) and a truly indexed, smooth-normal one; the shader takes facet
  // normals from screen derivatives, so the material needs nothing from the geometry but positions
  const dode = new THREE.DodecahedronGeometry(0.4, 0), ico = mergeVertices(new THREE.IcosahedronGeometry(0.4, 1).deleteAttribute('normal').deleteAttribute('uv'));
  ico.computeVertexNormals();
  assert.equal(dode.index, null); assert.ok(ico.index && ico.attributes.position.count < ico.index.count, 'indexed, shared vertices');
  for (const geo of [dode, ico]) {
    const relic = new THREE.Mesh(geo, gemMaterial('ruby_shard', { color: 0xd0102e }));
    assert.ok(relic.material.isShaderMaterial && 'GEM_FLAT' in relic.material.defines);
    geo.dispose();
  }
  assert.match(deep.vertexShader, /USE_INSTANCING/, 'instancing-ready');
  assert.ok(deep.extensions.derivatives, 'WebGL1: derivatives extension requested');
  assert.match(deep.vertexShader, /__VERSION__ >= 300/, 'WebGL1: flat varying only where GLSL 3 has it');
  assert.doesNotMatch(deep.vertexShader + deep.fragmentShader, /vGemO/, 'no unused varyings');
  // instancing: an InstancedMesh shares the cached geometry and material
  const im = new THREE.InstancedMesh(gemGeometry('topaz'), gemMaterial('topaz'), 8);
  assert.equal(im.geometry, gemGeometry('topaz'));
  disposeGems();
});

test('owned material (relic style) survives disposeGems; disposeGemMaterial frees it and then the env', () => {
  let freed = 0;
  const relicMat = gemMaterial('ruby_shard', { color: 0xd0102e, owned: true });
  relicMat.addEventListener('dispose', () => freed++);
  assert.notEqual(relicMat, gemMaterial('ruby_shard', { color: 0xd0102e }), 'owned: not the cached one');
  const second = gemMaterial('ruby_shard', { color: 0xd0102e, owned: true });
  assert.notEqual(relicMat, second, 'owned: new every call'); disposeGemMaterial(second);
  const env = relicMat.uniforms.uGemEnv.value; let envFreed = 0; env.addEventListener('dispose', () => envFreed++);
  gemMesh('diamond'); disposeGems(); // a gem reset while the relic is on screen
  assert.equal(freed, 0, 'the relic material is not freed by a gem reset');
  assert.equal(envFreed, 0, 'nor is the env it samples');
  assert.equal(relicMat.uniforms.uGemEnv.value, gemMaterial('diamond').uniforms.uGemEnv.value, 'new gems share the same env');
  disposeGems();
  const other = gemMaterial('ruby_shard', { owned: true });
  disposeGemMaterial(relicMat); assert.equal(freed, 1); assert.equal(envFreed, 0, 'env stays while another owned material uses it');
  disposeGemMaterial(other); assert.equal(envFreed, 1, 'env goes with the last user');
  disposeGemMaterial(other); // twice is harmless
  assert.deepEqual(gemCacheInfo(), { geometries: 0, materials: 0, owned: 0, textures: 0, gems: 0 });
});

test('disposeGem: removes one gem; live list and caches return to where they were', () => {
  const scene = new THREE.Scene(), keep = gemMesh('topaz', { seed: 1 }); scene.add(keep);
  const before = gemCacheInfo();
  const g = gemMesh('topaz', { seed: 2 }); scene.add(g);
  assert.equal(gemCacheInfo().gems, before.gems + 1);
  disposeGem(g);
  assert.deepEqual(gemCacheInfo(), before);
  assert.equal(g.parent, null); assert.equal(keep.parent, scene);
  disposeGem(g); // twice is harmless
  assert.deepEqual(gemCacheInfo(), before);
  disposeGems();
});

test('gemMesh: shared geometry + material, shared per-kind sparkle, optional halo, seeds stagger flashes', () => {
  const g1 = gemMesh('emerald', { seed: 1 }), g2 = gemMesh('emerald', { seed: 2, halo: false });
  assert.equal(g1.userData.mesh.geometry, g2.userData.mesh.geometry);
  assert.equal(g1.userData.mesh.material, g2.userData.mesh.material);
  assert.equal(g1.userData.sparkle.material, g2.userData.sparkle.material, 'one star material per kind');
  assert.equal(g1.userData.sparkle.material.map, gemMesh('diamond').userData.sparkle.material.map, 'one shared star texture');
  assert.equal(gemCacheInfo().materials, 2 + 2 + 2, 'gem + halo + star material for each of the 2 kinds, however many gems');
  assert.ok(g1.userData.halo && g2.userData.halo === null);
  assert.ok(g1.userData.halo.material.opacity <= 0.3, 'halo stays dim: the gem is the read');
  assert.notEqual(g1.userData.phase, g2.userData.phase);
  assert.equal(gemMesh('pearl').userData.sparkle, null);
  const S = GEM.kinds.emerald.sparkle;
  // flash: on for `duration` once per `period`
  let on = 0; for (let i = 0; i < 1000; i++) if (gemFlash(i * S.period / 1000, 0.3, S) > 0) on++;
  assert.ok(Math.abs(on / 1000 - S.duration / S.period) < 0.01);
  assert.ok(gemStarAlpha(0, 0) > 0.95 && gemStarAlpha(0.5, 0) > gemStarAlpha(0.35, 0.35) && gemStarAlpha(1, 1) === 0, 'star: cross rays beat diagonals');
  disposeGems();
});

test('updateGems: time uniform, sparkles twinkle and face the camera, no allocation', async () => {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); cam.position.set(0, 3, 8);
  const gems = GEM_KINDS.map((k, i) => { const g = gemMesh(k, { seed: i }); g.position.x = i; scene.add(g); return g; });
  scene.updateMatrixWorld(true); cam.updateMatrixWorld(); // the renderer does both every frame
  updateGems(1.25, cam);
  assert.equal(gemMaterial('topaz').uniforms.uTime.value, 1.25);
  const d = gems[3], S = GEM.kinds.diamond.sparkle;
  const t = (1 - d.userData.phase + S.duration / (2 * S.period)) * S.period; // the middle of a diamond flash
  updateGems(t, cam);
  assert.ok(d.userData.sparkle.visible && Math.abs(d.userData.sparkle.scale.x - S.size) < 1e-3, 'mid-flash: full size');
  assert.equal(d.userData.sparkle.material.opacity, S.opacity);
  assert.ok(d.userData.sparkle.position.z > 0, 'star sits on the camera side');
  updateGems(t + S.duration * 1.5, cam);
  assert.equal(d.userData.sparkle.visible, false);
  // the times are made (boxed) once up front, so the loop itself allocates nothing; then: no GC at all in 400k frames
  const T = Array.from({ length: 600 }, (_, i) => i / 60 + 0.001); T.push(null); // the null keeps the array tagged: reads return the same boxes
  for (let i = 0; i < 5000; i++) updateGems(T[i % 600], cam);
  v8.setFlagsFromString('--expose-gc'); vm.runInNewContext('gc')(); // start from an empty young generation so earlier tests' garbage is not counted
  await new Promise((res) => setTimeout(res, 20));
  let gcs = 0;
  const obs = new PerformanceObserver((l) => { gcs += l.getEntries().length; });
  obs.observe({ entryTypes: ['gc'] });
  for (let i = 0; i < 400000; i++) updateGems(T[i % 600], cam);
  await new Promise((res) => setTimeout(res, 50));
  gcs += obs.takeRecords().length; obs.disconnect();
  assert.equal(gcs, 0, `${gcs} garbage collections during 400k updates`);
  disposeGems();
  assert.equal(scene.children.length, 0, 'dispose detaches the groups');
});

test('dispose frees geometries, materials and textures', () => {
  let freed = 0; const watch = (o) => o.addEventListener('dispose', () => freed++);
  const g = gemMesh('sapphire'); gemMesh('pearl');
  watch(g.userData.mesh.geometry); watch(g.userData.mesh.material); watch(g.userData.sparkle.material);
  watch(g.userData.sparkle.material.map); watch(g.userData.halo.material); watch(g.userData.mesh.material.uniforms.uGemEnv.value);
  assert.ok(gemCacheInfo().textures === 3 && gemCacheInfo().gems === 2);
  disposeGems();
  assert.equal(freed, 6);
  assert.deepEqual(gemCacheInfo(), { geometries: 0, materials: 0, owned: 0, textures: 0, gems: 0 });
  assert.notEqual(gemGeometry('sapphire'), g.userData.mesh.geometry, 'rebuilds after dispose');
  disposeGems();
});
