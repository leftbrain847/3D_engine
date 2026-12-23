// The base kit (kits/base_1920s): every item has its data, files and three detail levels, stays inside the kit's budget
// for triangles and bytes, fits its stated size standing on the floor, and loads, copies, swaps and frees properly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { gltfMeshoptBytes } from '../src/packed_assets.js';
import { BASE_KIT, BASE_ITEMS, BASE_SETS, baseSetUrls, baseLodDistances, baseObjectKinds, createBaseKit, base1920sKit } from '../kits/base_1920s/index.js';

const file = (u) => fileURLToPath(u), size = (u) => statSync(file(u)).size, B = BASE_KIT.budget;
const gltf = (u) => { const b = readFileSync(file(u)); return gltfMeshoptBytes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const texture = async (u) => { assert.ok(existsSync(file(u)), u); return new THREE.Texture(); };
const kit = createBaseKit(THREE, { gltf, texture, phone: true });
await Promise.all(Object.keys(BASE_SETS).map((s) => kit.load(s)));
const trisOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('every set has its files, inside the byte budget, full size and phone', () => {
  for (const s of Object.keys(BASE_SETS)) {
    const full = baseSetUrls(s), phone = baseSetUrls(s, { phone: true }), sum = (u) => BASE_KIT.maps.reduce((a, m) => a + size(u[m]), 0);
    assert.ok(size(full.mesh) <= B.meshBytes, `${s} mesh ${size(full.mesh)}`); assert.ok(sum(full) <= B.sheetBytes, `${s} sheet ${sum(full)}`); assert.ok(sum(phone) <= B.phoneSheetBytes, `${s} phone sheet ${sum(phone)}`);
    assert.deepEqual(BASE_SETS[s].bytes, { mesh: size(full.mesh), sheet: sum(full), phone: sum(phone) }, `${s}: the listed sizes are the files' sizes`);
  }
  assert.throws(() => baseSetUrls('attic'), /no set/);
});

test('every item has a label, a size, spots people can use, and three levels inside the triangle budget', () => {
  const near = new THREE.Mesh();
  for (const [n, d] of Object.entries(BASE_ITEMS)) {
    assert.ok(d.label && d.size.length === 3 && d.size.every((x) => x > 0), n);
    for (const s of d.spots ?? []) assert.ok(s.verb && s.at.length === 3 && Number.isFinite(s.face), `${n} spot`);
    for (const p of Object.values(d.parts ?? {})) assert.equal(BASE_ITEMS[p.item]?.partOf, n, `${n} part ${p.item}`);
    const g = kit.make(n, { gone: false }), L = g.children.find((c) => c.isLOD && c.name === n), t = L.levels.slice(0, 3).map((l) => trisOf(l.object.geometry));
    assert.equal(L.levels.length, 3, n); assert.deepEqual(t, d.tris, `${n}: the listed triangles are the mesh's`);
    assert.ok(t[0] <= (d.hero ? B.hero : B.tris), `${n} near ${t[0]}`); assert.ok(t[1] <= B.lod1, `${n} middle ${t[1]}`); assert.ok(t[2] <= B.lod2 && t[2] <= t[1], `${n} far ${t[2]}`);
    near.geometry = L.levels[0].object.geometry; near.matrixAutoUpdate = false; near.matrix.copy(L.levels[0].object.matrix); near.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(near, true), s = b.getSize(new THREE.Vector3());
    for (const [i, k] of ['x', 'y', 'z'].entries()) assert.ok(Math.abs(s[k] - d.size[i]) < 0.02 + d.size[i] * 0.02, `${n} ${k}: ${s[k].toFixed(3)} against ${d.size[i]}`);
    if (!d.partOf) assert.ok(Math.abs(b.min.y) < 0.01, `${n} stands on the floor (${b.min.y})`);
    for (const a of ['normal', 'uv']) assert.ok(near.geometry.attributes[a], `${n} ${a}`);
  }
});

test('an item is one draw, shares its set\'s material, and swaps detail with distance', () => {
  const a = kit.make('iron_range'), b = kit.make('iron_range', { tint: '#a08060' }), meshes = (g) => { const out = []; g.traverse((m) => m.isMesh && out.push(m)); return out; };
  assert.equal(meshes(a)[0].material, meshes(kit.make('army_bunk'))[0].material); assert.notEqual(meshes(b)[0].material, meshes(a)[0].material); assert.equal(meshes(b)[0].geometry, meshes(a)[0].geometry);
  const [, d1, d2, gone] = baseLodDistances(BASE_ITEMS.iron_range.size); assert.ok(d1 < d2 && d2 < gone);
  const cam = new THREE.PerspectiveCamera(), L = a.children[0], shown = (z) => { cam.position.set(0, 0, z); cam.updateMatrixWorld(); a.updateMatrixWorld(true); L.update(cam); return L.levels.findIndex((l) => l.object.visible); };
  assert.deepEqual([1, d1 + 1, d2 + 2, gone * 1.2].map(shown), [0, 1, 2, 3]);
  assert.equal(a.userData.prop.name, 'iron_range'); assert.ok(a.userData.prop.solid);
});

test('many copies are one draw, placed and turned', () => {
  const m = kit.many('copper_pot', [{ x: 1, y: 0.8, z: 2 }, { x: 3, z: -1, ry: 1 }]); assert.ok(m.isInstancedMesh && m.count === 2);
  const M = new THREE.Matrix4(), b = new THREE.Box3(), P = m.geometry.attributes.position, v = new THREE.Vector3(); m.getMatrixAt(0, M); for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(M));
  assert.ok(Math.abs(b.min.y - 0.8) < 0.01 && Math.abs((b.min.x + b.max.x) / 2 - 1) < 0.02);
});

test('town object kinds come with footprints; the kit registers them', () => {
  const K = baseObjectKinds(); assert.deepEqual(K.army_bunk.footprint, [BASE_ITEMS.army_bunk.size[0], BASE_ITEMS.army_bunk.size[2]]); assert.equal(K.copper_pot.solid, false); assert.equal(K.iron_range.solid, true); assert.deepEqual(base1920sKit.objects, K);
});

test('unload frees a set once and takes its items off the scene', async () => {
  const k = createBaseKit(THREE, { gltf, texture, phone: true }); assert.throws(() => k.make('iron_range'), /load\(/); await k.load('iron_range');
  const set = BASE_ITEMS.iron_range.set, g = k.make('iron_range'), scene = new THREE.Scene(); scene.add(g); let freed = 0; g.traverse((m) => m.isMesh && m.geometry.addEventListener('dispose', () => freed++));
  assert.deepEqual(k.loaded(), [set]); assert.equal(k.unload(set), true); assert.equal(freed, 3); assert.equal(g.parent, null); assert.equal(k.unload(set), false); assert.throws(() => k.make('iron_range'), /load\(/); assert.throws(() => k.make('moon'), /no item/); k.dispose();
});
