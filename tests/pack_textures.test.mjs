import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createPacker, packable, packPlan } from '../src/pack_textures.js'; import { unpackBlock, unpackImage } from '../scripts/fake_astc.js'; import { PRIME, primeJobs } from '../src/prime.js';
const pic = (width = 512, height = 512) => ({ width, height, close() {} });

test('every size of a picture has its rows, down to one dot', () => {
  const p = packPlan(922, 300); assert.deepEqual(p[0], { w: 922, h: 300, bw: 231, bh: 75, row: 0 }); assert.deepEqual([p.at(-1).w, p.at(-1).h, p.at(-1).bw], [1, 1, 1]); assert.equal(p.length, 10); for (let i = 1; i < p.length; i++) assert.equal(p[i].row, p[i - 1].row + p[i - 1].bh); assert.equal(packPlan(512, 512, false).length, 1);
});
test('only real pictures are packed: not small ones, canvases, data, ones already packed, or ones already let go of', () => {
  const t = (im, f = {}) => Object.assign(new THREE.Texture(im), f); assert.ok(packable(t(pic()))); assert.ok(!packable(t(pic(64, 512)))); assert.ok(!packable(t({ width: 512, height: 512 }))); assert.ok(!packable(new THREE.DataTexture(new Uint8Array(4), 1, 1))); assert.ok(!packable(t(pic(), { isCompressedTexture: true }))); assert.ok(!packable(t(null)));
  assert.ok(!packable(Object.assign(new THREE.CanvasTexture(pic()), {})));
});
test('where the chip has no such format nothing changes', async () => { const p = createPacker({ extensions: { has: () => false }, readRenderTargetPixelsAsync() {} }), t = new THREE.Texture(pic()); assert.equal(p.on, false); assert.equal(await p.pack(t), false); assert.equal(await p.packAll(new THREE.Group()), 0); assert.ok(!t.isCompressedTexture); });
test('a block reads back: ends, steps, and see-through ones', () => {
  const put = (d, v, at, n) => { for (let i = 0; i < n; i++) if ((v >> i) & 1) d[(at + i) >> 3] |= 1 << ((at + i) & 7); }, back = (d, i, bits, v) => { for (let j = 0; j < bits; j++) if ((v >> j) & 1) d[(127 - i * bits - j) >> 3] |= 1 << ((127 - i * bits - j) & 7); };
  const a = new Uint8Array(16), out = new Uint8Array(64); put(a, 0x53, 0, 11); put(a, 8, 13, 4); [10, 200, 20, 210, 30, 220].forEach((v, i) => put(a, v, 17 + i * 8, 8)); back(a, 3, 3, 7); unpackBlock(a, 0, out); assert.deepEqual([...out.slice(0, 4)], [10, 20, 30, 255]); assert.deepEqual([...out.slice(12, 16)], [200, 210, 220, 255]);
  const b = new Uint8Array(16); put(b, 0x42, 0, 11); put(b, 12, 13, 4); [0, 90, 0, 90, 0, 90, 0, 90].forEach((v, i) => put(b, v, 17 + i * 8, 8)); back(b, 0, 2, 3); assert.equal(unpackImage(b, 2, 2)[3], 90); assert.throws(() => unpackBlock(new Uint8Array(16), 0, out));
});
test('what streams in is packed, and sent plainly when it cannot be', async () => {
  const yes = new THREE.Texture(pic()), no = new THREE.Texture(pic()), sent = [], packed = [], m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: yes, normalMap: no })), r = { compileAsync: async () => {}, initTexture: (t) => sent.push(t), getRenderTarget: () => null, setRenderTarget() {}, render() {} };
  const jobs = primeJobs(r, () => m, new THREE.Scene(), null, { ...PRIME, wait: (f) => f(), pack: async (t) => { packed.push(t); return t === yes; } }); let v; for (const j of jobs) v = await j(v); assert.equal(v, m); assert.deepEqual(packed, [yes, no]); assert.deepEqual(sent, [no]);
});
