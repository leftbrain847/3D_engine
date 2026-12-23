// The base pieces (kits/street_1924/base): every set's files are there and inside the byte budget, and every item has its
// data, three detail levels inside the triangle budget, its stated size, and stands on the floor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { gltfMeshoptBytes } from '../src/asset_urls.js';
import { PROP_SETS, createPropSets, propItems, propSetUrls } from '../src/prop_sets.js';
import { street1924Kit } from '../kits/street_1924/index.js';

const { sets, assets } = street1924Kit.base, items = propItems(sets), B = PROP_SETS.budget, file = (u) => fileURLToPath(u), size = (u) => statSync(file(u)).size;
const gltf = (u) => { const b = readFileSync(file(u)); return gltfMeshoptBytes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const props = createPropSets(sets, { base: assets, gltf, texture: async () => new THREE.Texture(), phone: true }); await Promise.all(Object.keys(sets).map((s) => props.load(s)));

test('every set has its files, full size and phone, inside the byte budget, at the sizes it states', () => {
  for (const [n, s] of Object.entries(sets)) {
    assert.equal(s.name, n); const sum = (u) => PROP_SETS.maps.reduce((a, m) => a + size(u[m]), 0), full = propSetUrls(assets, n), phone = propSetUrls(assets, n, { phone: true });
    assert.ok(s.bytes.mesh <= B.meshBytes && s.bytes.sheet <= B.sheetBytes && s.bytes.phone <= B.phoneSheetBytes, `${n} ${JSON.stringify(s.bytes)}`); assert.deepEqual(s.bytes, { mesh: size(full.mesh), sheet: sum(full), phone: sum(phone) }, n);
  }
});

test('no two sets share an item name', () => { const all = Object.values(sets).flatMap((s) => Object.keys(s.items)); assert.equal(new Set(all).size, all.length); });

test('every item: label, size, spots, parts, and three levels inside the triangle budget', () => {
  for (const [n, d] of Object.entries(items)) {
    assert.ok(d.label && d.size.length === 3 && d.size.every((x) => x > 0), n); for (const s of d.spots ?? []) assert.ok(s.verb && s.at.length === 3 && Number.isFinite(s.face), `${n} spot`);
    for (const p of Object.values(d.parts ?? {})) assert.equal(items[p.item]?.partOf, n, `${n} part ${p.item}`); if (d.variantOf) assert.ok(items[d.variantOf], `${n} is a variant of nothing`);
    const L = props.make(n, { gone: false }).children.find((c) => c.isLOD && c.name === n), t = L.levels.map((l) => l.object.geometry.index.count / 3); assert.deepEqual(t, d.tris, `${n}: the listed triangles are the mesh's`);
    assert.ok(t[0] <= (d.hero ? B.hero : B.tris), `${n} near ${t[0]}`); assert.ok(t[1] <= B.lod1, `${n} middle ${t[1]}`); assert.ok(t[2] <= B.lod2 && t[2] <= t[1], `${n} far ${t[2]}`);
    const m = L.levels[0].object, P = m.geometry.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(m.matrix)); const s = b.getSize(v);
    for (const [i, k] of ['x', 'y', 'z'].entries()) assert.ok(Math.abs(s[k] - d.size[i]) < 0.02 + d.size[i] * 0.02, `${n} ${k}: ${s[k].toFixed(3)} against ${d.size[i]}`);
    if (!d.partOf) { // it stands on the floor on whatever reaches down: its own body, or its parts (a cart stands on its wheels)
      const o = props.make(n, { gone: false }), f = new THREE.Box3(); o.updateMatrixWorld(true); o.traverse((c) => { if (!c.isLOD) return; const g = c.levels[0].object, Q = g.geometry.attributes.position; for (let i = 0; i < Q.count; i++) f.expandByPoint(v.fromBufferAttribute(Q, i).applyMatrix4(g.matrixWorld)); }); assert.ok(Math.abs(f.min.y) < 0.01, `${n} stands on the floor (${f.min.y})`);
    }
    for (const a of ['normal', 'uv']) assert.ok(m.geometry.attributes[a], `${n} ${a}`);
  }
});
