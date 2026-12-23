// Baked prop sets (src/prop_sets.js) on a made-up set: loading once, one shared material, detail by distance, copies in
// one draw, moving parts, the full-size sheet coming and going, and freeing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROP_SETS, grainTile, createPropSets, propItems, propSetUrls, propSetObjectKinds, propLodDistances } from '../src/prop_sets.js';

const SETS = { den: { name: 'den', bytes: { mesh: 1, sheet: 9, phone: 3 }, items: {
  chest: { label: 'Chest', size: [1, 0.6, 0.5], tris: [12, 12, 12], spots: [{ verb: 'open', at: [0, 0, 0.6], face: 180 }], parts: { lid: { item: 'chest_lid', at: [0, 0.6, -0.25] } } },
  chest_lid: { label: 'Lid', size: [1, 0.1, 0.5], tris: [12, 12, 12], partOf: 'chest' }, cup: { label: 'Cup', size: [0.1, 0.1, 0.1], tris: [12, 12, 12], solid: false } } } };
function world(o = {}) {
  const asked = [], textures = [], gltf = async (u) => { asked.push(u); const scene = new THREE.Group(); for (const [n, d] of Object.entries(SETS.den.items)) for (let i = 0; i < 3; i++) { const node = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(...d.size)); node.name = `${n}_lod${i}`; m.scale.setScalar(0.5); node.add(m); scene.add(node); } return { scene }; };
  const texture = async (u) => { asked.push(u); const t = new THREE.Texture(); t.name = u; textures.push(t); return t; }; return { asked, textures, props: createPropSets(SETS, { base: '/a/', gltf, texture, phone: true, ...o }) };
}
const meshes = (g) => { const out = []; g.traverse((m) => m.isMesh && out.push(m)); return out; };

test('a set loads once, on a phone with the small sheet, and every item shares its material', async () => {
  const { asked, props } = world(); assert.throws(() => props.make('cup'), /load\('den'\)/); await Promise.all([props.load('den'), props.load('cup')]);
  assert.deepEqual(asked, ['/a/den/den.glb', '/a/den/den_color.s.webp', '/a/den/den_normal.s.webp', '/a/den/den_orm.s.webp']); assert.equal(propSetUrls('/a/', 'den').color, '/a/den/den_color.webp');
  const a = props.make('chest'), b = props.make('cup'), c = props.make('cup', { tint: '#884422' }); assert.equal(meshes(a)[0].material, meshes(b)[0].material); assert.notEqual(meshes(c)[0].material, meshes(b)[0].material); assert.equal(meshes(a)[0].material.map.colorSpace, THREE.SRGBColorSpace);
  assert.deepEqual(props.loaded(), ['den']); assert.throws(() => props.make('moon'), /no item/); assert.throws(() => props.load('moon'), /no item/);
});

test('an item carries its data and its moving parts, placed at their hinge', async () => {
  const { props } = world(); await props.load('den'); const g = props.make('chest'), P = g.userData.prop;
  assert.deepEqual(P.footprint, { w: 1, d: 0.5, h: 0.6 }); assert.equal(P.spots[0].verb, 'open'); assert.equal(P.solid, true); assert.deepEqual(g.userData.parts.lid.position.toArray(), [0, 0.6, -0.25]);
  const K = propSetObjectKinds(SETS); assert.deepEqual(Object.keys(K).sort(), ['chest', 'cup']); assert.equal(K.cup.solid, false); assert.equal(propItems(SETS).cup.set, 'den');
});

test('detail follows distance, a part with its whole', async () => {
  const { props } = world(); await props.load('den'); const g = props.make('chest'), [, d1, d2, gone] = propLodDistances([1, 0.6, 0.5]); assert.ok(d1 < d2 && d2 < gone);
  const cam = new THREE.PerspectiveCamera(), at = (z) => { cam.position.set(0, 0, z); cam.updateMatrixWorld(); g.updateMatrixWorld(true); const out = []; g.traverse((L) => { if (L.isLOD) { L.update(cam); out.push(L.levels.findIndex((l) => l.object.visible)); } }); return out; };
  assert.deepEqual([1, d1 + 1, d2 + 2, gone * 1.2].map(at), [[0, 0], [1, 1], [2, 2], [3, 3]]); const cheap = propLodDistances([0.05, 0.05, 0.05]); assert.equal(cheap[1], PROP_SETS.lod.lod1.floor);
});

test('many copies are one draw, each placed, turned and sized', async () => {
  const { props } = world(); await props.load('den'); const m = props.many('cup', [{ x: 1, y: 0.8, z: 2 }, { x: 3, ry: Math.PI / 2, s: 2 }]); assert.ok(m.isInstancedMesh && m.count === 2);
  const M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.getMatrixAt(0, M); M.decompose(p, q, s); assert.deepEqual(p.toArray().map((v) => +v.toFixed(4)), [1, 0.8, 2]); assert.ok(Math.abs(s.x - 0.5) < 1e-6); m.getMatrixAt(1, M); M.decompose(p, q, s); assert.ok(Math.abs(s.x - 1) < 1e-6);
});

test('the full-size sheet comes in a texture at a time, is worn by every material, and goes again', async () => {
  const { props, textures, asked } = world(); await props.load('den'); const plain = meshes(props.make('cup'))[0].material, tinted = meshes(props.make('cup', { tint: '#884422' }))[0].material, small = plain.map, sent = [], L = props.fineSheet('den', { initTexture: (t) => sent.push(t) });
  assert.equal(L.bytes, 9); const tex = await L.load(); assert.ok(asked.includes('/a/den/den_orm.webp')); let r; for (const j of L.jobs(tex)) r = j(r); assert.equal(sent.length, 3); assert.equal(plain.map, small);
  L.show(r); assert.equal(plain.map, tex[0]); assert.equal(tinted.roughnessMap, tex[2]); assert.equal(tex[0].colorSpace, THREE.SRGBColorSpace); let gone = 0; for (const t of tex) t.addEventListener('dispose', () => gone++); L.hide(r); assert.equal(plain.map, small); L.free(r); assert.equal(gone, 3); assert.equal(textures.length, 6);
});

test('unload frees everything once and takes its items off the scene; a failed load can be tried again', async () => {
  const { props } = world(); await props.load('den'); const g = props.make('chest'), scene = new THREE.Scene(); scene.add(g); let freed = 0; for (const m of meshes(g)) m.geometry.addEventListener('dispose', () => freed++);
  assert.equal(props.unload('chest'), true); assert.equal(freed, 6); assert.equal(g.parent, null); assert.equal(props.unload('den'), false); assert.throws(() => props.make('chest'), /load/);
  let bad = true; const w = world({ gltf: async () => { if (bad) throw new Error('offline'); return { scene: new THREE.Group() }; } }).props; await assert.rejects(w.load('den'), /offline/); bad = false; await w.load('den'); assert.deepEqual(w.loaded(), ['den']); w.dispose(); assert.deepEqual(w.loaded(), []);
});

test('unloading while it loads throws away what arrives; a missing texture frees the ones that came', async () => {
  const { props, textures } = world(); let gone = 0; const wait = props.load('den'); assert.equal(props.unload('den'), true); const seen = assert.rejects(wait, /unloaded while/); await Promise.resolve(); for (const t of textures) t.addEventListener('dispose', () => gone++); await seen; assert.equal(gone, 3); assert.deepEqual(props.loaded(), []); await props.load('den'); assert.deepEqual(props.loaded(), ['den']);
  let freed = 0; const w = world({ texture: async (u) => { if (/_orm/.test(u)) throw new Error('missing'); const t = new THREE.Texture(); t.addEventListener('dispose', () => freed++); return t; } }).props; await assert.rejects(w.load('den'), /missing/); assert.equal(freed, 2);
});

test('a full-size sheet that half fails keeps none of it; unloading frees the one being worn', async () => {
  let freed = 0, bad = true; const { props } = world({ texture: async (u) => { if (bad && u === '/a/den/den_orm.webp') throw new Error('missing'); const t = new THREE.Texture(); t.addEventListener('dispose', () => freed++); return t; } }); await props.load('den');
  await assert.rejects(props.fineSheet('den', {}).load(), /missing/); assert.equal(freed, 2); bad = false; const L = props.fineSheet('den', { initTexture() {} }), tex = await L.load(); L.show(tex); props.unload('den'); assert.equal(freed, 2 + 3 + 3); assert.throws(() => props.many('cup', []), /load/);
});

test('the grain tile is mid grey on average, so it changes no colour from afar, and one tile serves every set', async () => {
  const t = grainTile(), d = t.image.data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; assert.ok(Math.abs(s / (d.length / 4) - 128) < 2); assert.deepEqual([...grainTile().image.data.slice(0, 40)], [...d.slice(0, 40)]);
  const { props } = world(); await props.load('den'); const m = meshes(props.make('cup'))[0].material, c = meshes(props.make('cup', { tint: '#884422' }))[0].material; const S = (q) => { const s = { uniforms: {}, fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>' }; q.onBeforeCompile(s); return s; };
  assert.match(S(m).fragmentShader, /grainMap/); assert.equal(S(m).uniforms.grainMap.value, S(c).uniforms.grainMap.value); assert.equal(m.customProgramCacheKey(), c.customProgramCacheKey());
});
