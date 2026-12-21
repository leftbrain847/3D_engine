// The street kit (E1 #12, 2026-12-21): world_builder's Poly Haven props, surfaces and sky, moved into the engine with
// credits and phone copies. Checks every file the kit points at is there (desktop and phone), the phone copies are
// really smaller, the recorded sizes are the models' real boxes, every asset is credited, and picking a prop out of a
// glTF scene centres it on its footprint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { street1924Kit, STREET_PROPS, STREET_TEXTURES, streetPropUrl, streetTexturePaths, pickStreetProp, loadStreetProp } from '../kits/street_1924/index.js';
import { gltfBounds } from '../tools/gltf_bounds.mjs';

const path = (u) => fileURLToPath(u);
const kitDir = new URL('../kits/street_1924/', import.meta.url);
const credits = readFileSync(new URL('CREDITS.md', kitDir), 'utf8');

// JPEG width and height from its SOF marker (no image library needed)
function jpegSize(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error(`${file}: no SOF`);
}

test('the queue\'s props are all there, and no trash bag', () => {
  const want = ['barrel', 'barrel_b', 'drum', 'barrel_stove', 'crate', 'crate_long', 'hand_truck', 'ladder', 'stool', 'bench', 'street_lamp', 'trash_can', 'trash_can_rusty', 'manhole_cover'];
  assert.deepEqual(Object.keys(STREET_PROPS.props).sort(), want.sort());
  assert.ok(!existsSync(new URL('assets/models/trashbag', kitDir)));
  assert.equal(street1924Kit.name, 'street_1924');
});

test('every prop file and its phone copy load their own buffers and textures, and phone textures are 256 px', () => {
  for (const name of Object.keys(STREET_PROPS.props)) for (const phone of [false, true]) {
    const file = path(streetPropUrl(name, { phone }));
    assert.ok(existsSync(file), file);
    const g = JSON.parse(readFileSync(file, 'utf8')), dir = file.replace(/[^/]+$/, '');
    for (const b of g.buffers) assert.ok(existsSync(dir + b.uri), `${name}: ${b.uri}`);
    for (const im of g.images || []) {
      assert.ok(existsSync(dir + im.uri), `${name}: ${im.uri}`);
      const [w, h] = jpegSize(dir + im.uri);
      if (phone) { assert.match(im.uri, /\/s\//, `${name} phone copy uses s/`); assert.ok(Math.max(w, h) <= 256, `${name} ${im.uri} ${w}x${h}`); }
    }
  }
});

test('recorded sizes are the models\' real boxes (tools/gltf_bounds.mjs)', () => {
  for (const [name, p] of Object.entries(STREET_PROPS.props)) {
    const b = gltfBounds(path(streetPropUrl(name)), { nodes: p.nodes });
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(b.size[i] - p.size[i]) < 0.005, `${name} axis ${i}: ${b.size[i]} vs ${p.size[i]}`);
    assert.ok(p.size[1] > 0.05 || !p.solid, `${name}: a flat prop is not solid`);
  }
});

test('surfaces: diff, nor and arm at full size and a 512 px phone copy; the sky is there', () => {
  for (const name of Object.keys(STREET_TEXTURES.surfaces)) for (const phone of [false, true]) {
    for (const [m, u] of Object.entries(streetTexturePaths(name, { phone }))) {
      const f = path(u); assert.ok(existsSync(f), f);
      const [w, h] = jpegSize(f);
      if (phone) assert.ok(Math.max(w, h) <= 512, `${name} ${m} phone ${w}x${h}`);
    }
  }
  assert.deepEqual(readdirSync(new URL('assets/tex/', kitDir)).sort(), Object.keys(STREET_TEXTURES.surfaces).sort(), 'every surface folder is listed');
  assert.ok(existsSync(path(STREET_TEXTURES.sky)));
});

test('every model, surface and the sky are credited', () => {
  for (const d of readdirSync(new URL('assets/models/', kitDir))) assert.ok(credits.includes(d), `CREDITS.md: ${d}`);
  for (const d of readdirSync(new URL('assets/tex/', kitDir))) assert.ok(credits.includes(d), `CREDITS.md: ${d}`);
  assert.match(credits, /kloofendal_48d_partly_cloudy_puresky/);
  assert.match(credits, /CC0/);
});

test('pickStreetProp keeps only the named nodes and centres them on the footprint, base on the ground', () => {
  const scene = new THREE.Group();
  const mesh = (name, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7).translate(0, 0.45, 0)); m.name = name; m.position.set(x, 0.2, z); scene.add(m); return m; };
  mesh('wooden_barrels_01_barrel01', 1.5, -1.5); mesh('wooden_barrels_01_barrel02', -1, -1.5); mesh('wooden_barrels_01_piece01', 0, 0);
  const g = pickStreetProp(THREE, 'barrel', scene);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(Math.abs(box.min.y) < 1e-6 && Math.abs((box.min.x + box.max.x) / 2) < 1e-6 && Math.abs((box.min.z + box.max.z) / 2) < 1e-6);
  let n = 0; g.traverse((m) => { if (m.isMesh) n++; });
  assert.equal(n, 1, 'one barrel, not the set');
  assert.deepEqual(g.userData.prop, { name: 'barrel', footprint: { w: 0.743, d: 0.743, h: 0.917 }, solid: true });
  assert.throws(() => pickStreetProp(THREE, 'trash_bag', scene), /no prop/);
});

test('loadStreetProp loads a file once and picks from it; phone asks for the .s.gltf', async () => {
  const asked = [];
  const scene = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); m.name = 'painted_wooden_bench'; scene.add(m);
  const gltf = async (url) => { asked.push(url); return { scene }; };
  await loadStreetProp(THREE, 'bench', { gltf, phone: true });
  await loadStreetProp(THREE, 'bench', { gltf, phone: true });
  assert.equal(asked.length, 1);
  assert.match(asked[0], /painted_wooden_bench_1k\.s\.gltf$/);
});
