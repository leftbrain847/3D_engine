// The composer's scene draw (src/scene_pass.js): an MSAA target sized by BUDGETS (so alphaToCoverage on hair works
// under post-processing), and still-frame accumulation that jitters the camera, averages, stops when done and starts
// over on any change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ScenePass, jitter, halton, scenePassBytesPerPixel } from '../src/scene_pass.js';
import { makeComposer, LOOK } from '../src/look.js';
import { BUDGETS, BUDGET } from '../src/budget.js';
import { portraitKey, PORTRAIT } from '../src/portrait.js';
import { LAB, defaultState, needsRebuild } from '../tools/lab_state.js';

// a renderer that records draws: which target, and the camera's view offset at the time
function fakeRenderer() {
  const r = { draws: [], target: null, autoClear: true, size: new THREE.Vector2(320, 200), pr: 1,
    getRenderTarget: () => r.target, setRenderTarget: (t) => { r.target = t; },
    render: (scene, cam) => r.draws.push({ scene, target: r.target, view: cam.view?.enabled ? { x: cam.view.offsetX, y: cam.view.offsetY } : null, autoClear: r.autoClear }),
    getPixelRatio: () => r.pr, getSize: (v) => v.copy(r.size), getDrawingBufferSize: (v) => v.copy(r.size).multiplyScalar(r.pr),
    toneMapping: THREE.NoToneMapping, toneMappingExposure: 1, outputColorSpace: THREE.SRGBColorSpace };
  return r;
}
const sceneDraws = (r, scene) => r.draws.filter((d) => d.scene === scene);

test('budgets give the composer MSAA: 4 samples on desktop, 2 on phone', () => {
  assert.equal(BUDGETS.desktop.msaa, 4); assert.equal(BUDGETS.phone.msaa, 2);
  const r = fakeRenderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  const comp = makeComposer(r, scene, cam, 320, 200, { post: false });
  assert.ok(comp.scenePass instanceof ScenePass, 'the scene is drawn by the MSAA pass');
  assert.equal(comp.passes[0], comp.scenePass);
  assert.ok(comp.scenePass.target.samples > 0); assert.equal(comp.scenePass.target.samples, BUDGET.msaa);
  assert.equal(comp.scenePass.target.texture.type, THREE.HalfFloatType);
  assert.equal(comp.renderTarget1.samples, 0, 'the ping-pong targets stay single-sampled (full-screen passes gain nothing)');
  assert.equal(comp.renderTarget1.depthBuffer, false, 'and need no depth: the scene pass has its own');
  assert.equal(makeComposer(r, scene, cam, 320, 200, { post: false, msaa: 2 }).scenePass.target.samples, 2, 'o.msaa overrides');
  comp.setSize(640, 400); assert.deepEqual([comp.scenePass.width, comp.scenePass.height, comp.scenePass.target.width], [640, 400, 640], 'resize reaches the MSAA target');
  assert.equal(comp.scenePass.accumulate, 0, 'games: no accumulation unless asked');
  assert.ok(LOOK.still.frames >= 8 && LOOK.still.frames <= 32);
  assert.equal(scenePassBytesPerPixel(4), 56); assert.equal(scenePassBytesPerPixel(4, 16), 64); assert.equal(scenePassBytesPerPixel(0), 12);
});

test('jitter: the first frame unjittered, then a low-discrepancy spread inside the pixel', () => {
  assert.deepEqual(jitter(0), [0, 0]);
  assert.equal(halton(1, 2), 0.5); assert.ok(Math.abs(halton(2, 3) - 2 / 3) < 1e-12);
  const pts = Array.from({ length: 16 }, (_, k) => jitter(k));
  for (const [x, y] of pts) assert.ok(x >= -0.5 && x < 0.5 && y >= -0.5 && y < 0.5);
  assert.equal(new Set(pts.map((p) => p.join())).size, 16, 'all distinct');
  const mx = pts.reduce((s, p) => s + p[0], 0) / 16, my = pts.reduce((s, p) => s + p[1], 0) / 16;
  assert.ok(Math.abs(mx) < 0.08 && Math.abs(my) < 0.08, 'centred on the pixel');
});

test('still frames accumulate with a jittered camera, stop when done, and start over on any change', () => {
  const r = fakeRenderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 10);
  const p = new ScenePass(scene, cam, { samples: 4, accumulate: 8 }); p.setSize(320, 200);
  const rb = new THREE.WebGLRenderTarget(320, 200), frame = () => p.render(r, null, rb);
  for (let i = 0; i < 8; i++) frame();
  const d = sceneDraws(r, scene);
  assert.equal(d.length, 8); assert.ok(d.every((x) => x.target === p.target), 'into the MSAA target');
  assert.equal(d[0].view, null, 'frame 0 unjittered');
  for (let k = 1; k < 8; k++) assert.deepEqual([d[k].view.x, d[k].view.y], jitter(k), `frame ${k} jittered`);
  assert.equal(cam.view?.enabled ?? false, false, 'the camera is given back unjittered');
  assert.ok(p.done); assert.equal(p.frames, 8);
  const blends = r.draws.filter((x) => x.target === p.acc); assert.equal(blends.length, 8); assert.ok(blends.every((x) => x.autoClear === false), 'blends onto the mean, never clears it');
  assert.equal(r.target, rb, 'writes the read buffer');
  frame(); frame(); assert.equal(sceneDraws(r, scene).length, 8, 'done: the scene is not drawn again');

  cam.position.x += 0.01; frame(); assert.equal(p.frames, 1, 'a moved camera starts over'); assert.equal(sceneDraws(r, scene).at(-1).view, null);
  for (let i = 0; i < 3; i++) frame(); p.reset(); frame(); assert.equal(p.frames, 1, 'reset() starts over');
  cam.fov = 40; cam.updateProjectionMatrix(); frame(); assert.equal(p.frames, 1, 'a new lens starts over');
  p.setSize(330, 200); frame(); assert.equal(p.frames, 1, 'a new size starts over');

  // motion: the plain single MSAA frame every frame, no jitter, nothing accumulated
  p.still = false; const n0 = sceneDraws(r, scene).length, a0 = r.draws.filter((x) => x.target === p.acc).length;
  for (let i = 0; i < 4; i++) frame();
  const m = sceneDraws(r, scene).slice(n0); assert.equal(m.length, 4); assert.ok(m.every((x) => x.view === null));
  assert.equal(p.frames, 0); assert.equal(p.done, false); assert.equal(r.draws.filter((x) => x.target === p.acc).length, a0);
  p.still = true; frame(); frame(); assert.equal(p.frames, 2, 'still again: accumulates from the start');
});

test('accumulation keeps a view offset the camera already had (tiles, crops)', () => {
  const r = fakeRenderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  cam.setViewOffset(640, 400, 320, 0, 320, 200);
  const p = new ScenePass(scene, cam, { samples: 0, accumulate: 4 }); p.setSize(320, 200);
  for (let i = 0; i < 2; i++) p.render(r, null, null);
  const d = sceneDraws(r, scene); const [jx, jy] = jitter(1);
  assert.deepEqual([d[0].view.x, d[0].view.y], [320, 0]); assert.deepEqual([d[1].view.x, d[1].view.y], [320 + jx * 2, jy * 2], 'jitter in the target pixels');
  assert.deepEqual([cam.view.enabled, cam.view.offsetX, cam.view.offsetY], [true, 320, 0], 'restored');
});

test('the lab accumulates still frames by default without a rebuild; portraits key on it', () => {
  assert.ok(LAB.techniques.still.choices.includes('off')); assert.notEqual(defaultState().still, 'off', 'on in the lab');
  assert.equal(needsRebuild(defaultState(), { ...defaultState(), still: 'off' }), false);
  assert.equal(PORTRAIT.still, 0, 'portraits: one frame unless asked (rosters draw many)');
  const f = { seed: 3, age: 30, choices: {}, values: {}, colors: {} };
  assert.equal(portraitKey(f, { size: 'card' }), portraitKey(f, { size: 'card', still: 0 }), 'old keys unchanged');
  assert.notEqual(portraitKey(f, { size: 'card' }), portraitKey(f, { size: 'card', still: 16 }));
});
