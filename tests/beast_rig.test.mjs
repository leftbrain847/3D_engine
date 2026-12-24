// Jointed toys (src/beast_rig.js, src/beast_pack.js) on a made-up crane: shapes, poses, detail levels, and a frame with no garbage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEAST, BEAST_TONES, beastShape, poseWriter, blendPose, createBeasts } from '../src/beast_rig.js';
import { unpackBeast } from '../src/beast_pack.js';
import { assertNoAlloc, NO_ALLOC } from './no_alloc.mjs';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not within ${e} of ${b}`);
const camera = (z = 30) => { const c = new THREE.PerspectiveCamera(45, 1, 0.1, 500); c.position.set(0, 8, z); c.lookAt(0, 2, 0); return c; };
const crane = {
  name: 'crane', radius: 3, joints: [{ name: 'post', parent: null, at: [0, 0, 0] }, { name: 'boom', parent: 'post', at: [0, 3, 0] }, { name: 'rope', parent: null, at: [0, 0, 0] }],
  acts: { still: { seconds: 1, loop: true }, lift: { seconds: 2, fade: 0.2 } }, anchors: { hook: { joint: 'boom', at: [0, 3, 2] } },
  draw(pen, level) { pen.board('post:wood', '#fff', 0, 1.5, 0, 0.3, 3, 0.3, { b: level ? 0 : 0.03 }); pen.board('boom:team', '#fff', 0, 3, 1, 0.2, 0.2, 2, { b: level ? 0 : 0.02 }); pen.rod('rope:rope', '#fff', [0, 0, 0], [0, 1, 0], 0.03, { seg: 8 - level * 2 }); },
  pose(J, c) { const a = c.act === 'lift' ? -c.k : 0; J.turn(1, a); J.span(2, 0, 3 - 2 * Math.sin(a), 2 * Math.cos(a), 0, 0, 2); },
};

test('shapes: slots become joints and tones, and a slot nobody knows is an error', () => {
  const S = beastShape(crane, 0), n = S.position.length / 3; assert.ok(n > 0 && S.index.every((i) => i < n)); assert.deepEqual([...new Set([...S.tone].map((t) => BEAST_TONES[t]))].sort(), ['rope', 'team', 'wood']); for (let i = 0; i < n; i++) assert.equal(S.weight[i * 4], 255);
  assert.throws(() => beastShape({ ...crane, draw: (pen) => pen.board('arm:wood', '#fff', 0, 0, 0, 1, 1, 1) }), /no such part 'arm:wood'/); assert.ok(beastShape(crane, 1).index.length < S.index.length);
});

test('a packed shape reads back, and is drawn together with the kind\'s own', () => {
  const buf = new Uint8Array(3 * 6 + 3 * 2 + 9 + 12 + 12 + 6), q = new Uint16Array(buf.buffer, 0, 9); q.set([0, 0, 0, 65535, 0, 0, 0, 65535, 0]); new Uint16Array(buf.buffer, 18, 3).set([0, 1, 2]); for (let i = 0; i < 3; i++) { buf[24 + i * 3 + 2] = 129; buf[33 + i * 4] = 1; buf[45 + i * 4] = 255; buf[57 + i] = 2; buf[60 + i] = 200; }
  const packed = { n: 3, m: 3, lo: [-1, 0, 5], hi: [1, 2, 5], data: Buffer.from(buf).toString('base64') }, S = unpackBeast(packed); assert.deepEqual([...S.position], [-1, 0, 5, 1, 0, 5, -1, 2, 5]); assert.equal(S.normal[2], -1); assert.deepEqual([...S.index], [0, 1, 2]); assert.equal(S.shade[2], 200);
  const both = beastShape({ ...crane, shapes: [packed] }, 0), own = beastShape(crane, 0); assert.equal(both.index.length, own.index.length + 3); assert.equal(both.index[3], own.index[0] + 3);
});

test('the pose writer: turns match three.js, a span reaches both ends, blends keep unit turns', () => {
  const J = poseWriter({ name: 'q', joints: [{ name: 'a', parent: null, at: [0, 1, 0] }, { name: 'b', parent: 'a', at: [0, 2, 0] }, { name: 'rope', parent: null, at: [0, 0, 0] }] });
  J.turn(0, 0.4, -0.7, 0.2); J.turn(1, 0.3); J.span(2, 1, 2, 3, -2, 0.5, 4); J.solve();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, -0.7, 0.2, 'YXZ')), p = new THREE.Vector3(0, 1, 0).applyQuaternion(q); near(J.P[3], p.x, 1e-6); near(J.P[4], 1 + p.y, 1e-6); near(J.P[5], p.z, 1e-6);
  const e = J.point(2, 0, 1, 0, [0, 0, 0]); near(e[0], -2, 1e-5); near(e[1], 0.5, 1e-5); near(e[2], 4, 1e-5);
  const a = Float32Array.from(J.p); J.reset(); blendPose(a, J.p, 0.5, J.p); for (let j = 0; j < 3; j++) near(Math.hypot(...J.p.subarray(j * 8, j * 8 + 4)), 1, 1e-6);
  assert.throws(() => poseWriter({ name: 'q', joints: [{ name: 'a', parent: 'b', at: [0, 0, 0] }, { name: 'b', parent: null, at: [0, 0, 0] }] }), /must come after/);
});

test('an anchor follows its joint, its owner\'s place, heading and scale; the texture says the same', () => {
  const herd = createBeasts([crane]), b = herd.add('crane', { side: 1, scale: 2 }); b.place(5, 1, -3, Math.PI / 2); b.act('lift', { at: 1 }); herd.update(0);
  const p = herd.anchor(b, 'hook'); near(p[0], 5 + 2 * 2 * Math.cos(0.5), 1e-4); near(p[1], 1 + 2 * (3 + 2 * Math.sin(0.5)), 1e-4); near(p[2], -3, 1e-4);
  const t = herd.material, U = {}; t.onBeforeCompile({ uniforms: U, vertexShader: '', fragmentShader: '' }); const D = U.uJoints.value.image.data, o = b.row * U.uJoints.value.image.width * 4 + 12, m = (r) => D[o + r * 4] * 0 + D[o + r * 4 + 1] * 3 + D[o + r * 4 + 2] * 2 + D[o + r * 4 + 3]; for (let r = 0; r < 3; r++) near(m(r), p[r], 1e-4);
});

test('a herd: levels by distance, off-screen ones left out, a full field says no, sides keep their colour', () => {
  const herd = createBeasts([crane], { cap: 3 }), a = herd.add('crane'), b = herd.add('crane', { side: 1 }), c = herd.add('crane'); assert.equal(herd.add('crane'), null);
  a.place(0, 0, 14, 0); b.place(0, 0, -400, 0); c.place(0, 0, 200, 0); herd.update(0.016, camera());
  assert.equal(a.level, 0); assert.equal(b.level, 2); assert.deepEqual(herd.kinds.crane.levels.map((m) => m.geometry.instanceCount), [1, 0, 1]); assert.equal(herd.kinds.crane.levels[2].geometry.attributes.aWho.array[1], 1);
  herd.remove(c); assert.ok(herd.add('crane')); herd.dispose();
});

test('an act blends in from the last one, and distance follows the ground covered', () => {
  const herd = createBeasts([crane]), b = herd.add('crane'); b.place(0, 0, 0, 0); b.act('lift', { at: 2 }); herd.update(0.001); const was = b.now[8]; b.act('still'); herd.update(0.002); near(b.now[8], was, 0.01); herd.update(0.5); near(b.now[8], 0, 1e-6);
  b.place(0, 0, 2, 0); b.place(1, 0, 2, 0); assert.equal(b.dist, 2); assert.throws(() => b.act('fly'), /no such act/);
});

// Numbers passed to a pose function that the compiler doesn't inline are boxed (about 16 bytes each): allowed for here. No arrays or objects.
test('update makes no garbage but boxed numbers', async () => {
  const herd = createBeasts([crane]), cam = camera(); for (let i = 0; i < 4; i++) herd.add('crane').act('lift');
  await assertNoAlloc(() => { for (const b of herd.live) if (b.t > 2) b.t = 0; herd.update(0.016, cam); }, 'herd.update', { floatWrites: 4 * 8 }, { ...NO_ALLOC, warmup: 6000, iters: 20000 });
});

test('no more than nearMost stand at full detail, however many are close', () => {
  const herd = createBeasts([crane]); for (let i = 0; i < BEAST.nearMost + 3; i++) herd.add('crane').place(i - 4, 0, 14, 0); herd.update(0.016, camera()); assert.deepEqual(herd.kinds.crane.levels.map((m) => m.geometry.instanceCount), [BEAST.nearMost, 3, 0]);
});
