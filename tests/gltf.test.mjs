// Loading without request code: src/gltf.js parses the engine's own assets the way three's GLTFLoader does (names,
// bones, binds, geometry, clips), readFigureAssets / readMotionLibrary take bytes, a parsed glTF or a parser from the
// caller, images come from bytes, and no module on that path imports a loader.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { parseGltf, readGlb, dataUriBytes } from '../src/gltf.js';
import { readFigureAssets, loadFigureAssets, textureFrom, glb, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, motionLibrary, createMotion } from '../src/motion.js';
import { footballKit, footballMotionTable, footballOutfit, bodySpec, DEFAULT_UNIFORM } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
async function viaLoader(url) {
  const json = JSON.parse(new TextDecoder().decode(await read(url)));
  const bin = await read(new URL(json.buffers[0].uri, url).href); delete json.buffers[0].uri;
  return new GLTFLoader().parseAsync(glb(json, bin), '');
}
const byName = (root) => { const out = {}; root.traverse((o) => { out[o.name] = o; }); return out; };
const close = (a, b, eps, what) => { assert.equal(a.length, b.length, what); for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) <= eps, `${what}[${i}]: ${a[i]} vs ${b[i]}`); };

test('the body parses as GLTFLoader parses it: names, bones, inverse binds, bind matrices, geometry', async () => {
  const base = footballKit.figures.body.replace(/[^/]*$/, '');
  const lite = await parseGltf(await read(footballKit.figures.body), { read, base }), ref = await viaLoader(footballKit.figures.body);
  const L = byName(lite.scene), R = byName(ref.scene);
  for (const [n, r] of Object.entries(R)) {
    if (!n || r === ref.scene) continue;
    const l = L[n]; assert.ok(l, `node ${n}`);
    assert.equal(!!l.isBone, !!r.isBone, `${n} is a bone`); assert.equal(!!l.isSkinnedMesh, !!r.isSkinnedMesh, `${n} is skinned`);
    close(l.position.toArray(), r.position.toArray(), 1e-7, `${n}.position`); close(l.quaternion.toArray(), r.quaternion.toArray(), 1e-7, `${n}.quaternion`);
    if (!r.isSkinnedMesh) continue;
    assert.deepEqual(l.skeleton.bones.map((b) => b.name), r.skeleton.bones.map((b) => b.name), `${n} joints`);
    l.skeleton.boneInverses.forEach((m, k) => close(m.elements, r.skeleton.boneInverses[k].elements, 1e-6, `${n} inverse bind ${k}`));
    close(l.bindMatrix.elements, r.bindMatrix.elements, 1e-9, `${n} bindMatrix`);
    for (const [a, ra] of Object.entries(r.geometry.attributes)) {
      const la = l.geometry.attributes[a]; assert.ok(la, `${n}.${a}`);
      assert.equal(la.count, ra.count); assert.equal(la.itemSize, ra.itemSize); assert.equal(la.normalized, ra.normalized, `${n}.${a} normalized`);
      for (let i = 0; i < ra.count; i += 97) for (const g of ['getX', 'getY', 'getZ', 'getW'].slice(0, ra.itemSize)) assert.equal(la[g](i), ra[g](i), `${n}.${a}[${i}]`);
    }
    assert.deepEqual(Array.from(l.geometry.index.array), Array.from(r.geometry.index.array), `${n} index`);
  }
});

test('the motion set parses as GLTFLoader parses it: every clip, track name, time and value', async () => {
  const base = footballKit.motions.gltf.replace(/[^/]*$/, '');
  const lite = await parseGltf(await read(footballKit.motions.gltf), { read, base }), ref = await viaLoader(footballKit.motions.gltf);
  assert.deepEqual(lite.animations.map((c) => c.name), ref.animations.map((c) => c.name));
  lite.animations.forEach((c, k) => {
    const r = ref.animations[k]; assert.ok(Math.abs(c.duration - r.duration) < 1e-6, c.name);
    assert.deepEqual(c.tracks.map((t) => t.name), r.tracks.map((t) => t.name), c.name);
    c.tracks.forEach((t, j) => { close(t.times, r.tracks[j].times, 0, `${t.name} times`); close(t.values, r.tracks[j].values, 1e-6, `${c.name} ${t.name}`); assert.equal(t.getInterpolation(), r.tracks[j].getInterpolation()); });
  });
  const bones = []; lite.scene.traverse((o) => { if (o.isBone) bones.push(o.name); });
  assert.ok(bones.includes('Hips') && bones.includes('LeftFoot'), 'joints are bones');
});

test('a GLB, an embedded data: buffer and an object all parse; a buffer with no read or an unknown extension is refused', async () => {
  const json = { asset: { version: '2.0' }, buffers: [{ byteLength: 12 }], bufferViews: [{ buffer: 0, byteLength: 12 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 1, type: 'VEC3' }], nodes: [{ name: 'a.b c', translation: [1, 2, 3], children: [1] }, { name: 'a.b c' }], scenes: [{ nodes: [0] }] };
  const bin = new Float32Array([1, 2, 3]).buffer;
  const g = await parseGltf(glb(json, bin)); const n = g.scene.children[0];
  assert.equal(n.name, 'ab_c'); assert.equal(n.children[0].name, 'ab_c_1', 'names sanitized and unique, as GLTFLoader makes them');
  assert.deepEqual(n.position.toArray(), [1, 2, 3]);
  assert.deepEqual(readGlb(glb(json, bin)).json.nodes.length, 2);
  const uri = `data:application/octet-stream;base64,${Buffer.from(bin).toString('base64')}`;
  assert.deepEqual(Array.from(new Float32Array(dataUriBytes(uri))), [1, 2, 3]);
  await parseGltf({ ...json, buffers: [{ byteLength: 12, uri }] });
  await assert.rejects(parseGltf({ ...json, buffers: [{ byteLength: 12, uri: 'x.bin' }] }), /needs a read function/);
  await assert.rejects(parseGltf({ ...json, extensionsRequired: ['KHR_draco_mesh_compression'] }), /not supported/);
});

test('readFigureAssets: bytes from the caller, or a parsed glTF and morph set, or the caller\'s own parser; the figure moves', async () => {
  const a = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
  assert.deepEqual(Object.keys(a.meshes).sort(), ['body', 'body_lod1', 'body_lod2', 'eyes']);
  let parsed = 0;
  const b = await readFigureAssets({ body: footballKit.figures.body, read, textures: false, parse: (bytes, o) => { parsed++; return parseGltf(bytes, o); } });
  assert.equal(parsed, 1, 'the injected parser is used');
  const c = await readFigureAssets({ gltf: await parseGltf(await read(footballKit.figures.body), { read, base: footballKit.figures.body.replace(/[^/]*$/, '') }), morphs: { set: a.morphs }, textures: false });
  assert.equal(Object.keys(c.meshes).length, 4, 'no read needed with a glTF and a morph set');
  // loadFigureAssets with read is the same path
  const d = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  assert.equal(d.meshes.body.geometry.attributes.position.count, b.meshes.body.geometry.attributes.position.count);
  const lib = await readMotionLibrary(footballKit.motions.gltf, table, { read });
  assert.ok(lib.clips.sprint && lib.clips.throw, 'clips by name');
  const f = makeFigure(a, { spec: bodySpec('skill'), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 7 }), team: teamCache() });
  const m = createMotion(f, lib); m.setAction('run', { speed: 6 }); m.update(0.1); m.update(0.1);
  const foot = f.skeleton.bones.find((x) => x.name === 'LeftFoot').getWorldPosition(new THREE.Vector3());
  assert.ok(Number.isFinite(foot.y) && foot.y < 0.4, `a foot near the ground: ${foot.y}`);
  assert.equal(motionLibrary({ scene: new THREE.Group(), animations: [] }, table, { restHipsY: 1 }).restHipsY, 1);
});

test('textureFrom: a texture as is, bytes, a data: URL and a path through read decode without a request', async () => {
  const seen = []; const decode = async (bytes, mime) => { seen.push([bytes.byteLength ?? bytes.size, mime]); return { width: 1, height: 1 }; };
  const t = new THREE.Texture(); assert.equal(await textureFrom(t), t);
  const png = new Uint8Array([137, 80, 78, 71]);
  assert.ok((await textureFrom(png.buffer, { decode })).isTexture);
  await textureFrom(`data:image/png;base64,${Buffer.from(png).toString('base64')}`, { decode });
  await textureFrom('players/skin_dark.webp', { decode, read: async () => png.buffer });
  assert.deepEqual(seen, [[4, ''], [4, 'image/png'], [4, 'image/webp']]);
  let viaHook = null; await textureFrom('a.webp', { texture: async (u) => { viaHook = u; return t; } }); assert.equal(viaHook, 'a.webp');
  const img = { width: 2, height: 2 }; assert.equal((await textureFrom(img)).image, img, 'an image or bitmap is wrapped');
});

test('no request code on the bytes path: only src/asset_urls.js imports a loader or names FileLoader / TextureLoader', async () => {
  const dir = new URL('../src/', import.meta.url);
  const offenders = [];
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.js'))) {
    const code = (await readFile(new URL(f, dir), 'utf8')).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (f === 'asset_urls.js') continue;
    if (/addons\/loaders\/|\bFileLoader\b|\bTextureLoader\b|\bImageBitmapLoader\b|\bImageLoader\b|\bfetch\s*\(|XMLHttpRequest/.test(code)) offenders.push(f);
  }
  assert.deepEqual(offenders, []);
  // and the bytes path's own modules never import asset_urls.js
  for (const f of ['gltf.js', 'motion_state.js', 'gear.js', 'face_render.js', 'characters.js']) {
    assert.ok(!/import[^;]*asset_urls/.test(await readFile(new URL(f, dir), 'utf8')), f);
  }
});

test('outfit hooks get a named list of three classes (not the namespace, which pins all of three): every one the kits use', async () => {
  const { KIT_THREE, FIGURE_TOOLKIT } = await import('../src/figures.js');
  assert.equal(FIGURE_TOOLKIT.THREE, KIT_THREE);
  const used = new Set();
  const walk = async (dir) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (e.name !== 'modern') await walk(new URL(`${e.name}/`, dir)); } // furniture recipes get FURNITURE_THREE (furniture.test.mjs)
      else if (e.name.endsWith('.js')) for (const m of (await readFile(new URL(e.name, dir), 'utf8')).matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)) used.add(m[1]);
    }
  };
  await walk(new URL('../kits/', import.meta.url));
  for (const n of used) { assert.ok(n in KIT_THREE, `KIT_THREE lacks ${n}`); assert.equal(KIT_THREE[n], THREE[n]); }
});
