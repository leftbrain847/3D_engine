import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CROWD, STAND_IN, screenShare, wantedLevel, pickCrowdLevels, runSlice, standInGeometry, createCrowd } from '../src/crowd.js';

test('screen share and wanted level, with a hold band', () => {
  assert.ok(Math.abs(screenShare(1.8, 1.8 / (2 * Math.tan(Math.PI / 8)), 45) - 1) < 1e-9);
  assert.equal(wantedLevel(0.5), 0);
  assert.equal(wantedLevel(0.2), 1);
  assert.equal(wantedLevel(0.05), 2);
  assert.equal(wantedLevel(0.01), STAND_IN);
  assert.equal(wantedLevel(0.31, 0), 0, 'near holds just under its threshold');
  assert.equal(wantedLevel(0.2, 0), 1, 'and drops well under it');
});

test('levels fit one triangle budget, biggest on screen first', () => {
  const cfg = { ...CROWD, trisBudget: { phone: 30_000 } };
  const asks = [{ share: 0.2, prev: null }, { share: 0.5, prev: null }, { share: 0.4, prev: null }];
  // the biggest (0.5) gets near (24k); the next (0.4) can't fit near (6k left) nor mid (9k): far; 0.2 wants mid, far fits
  assert.deepEqual(pickCrowdLevels(asks, cfg), [2, 0, 2]);
  assert.deepEqual(pickCrowdLevels([{ share: 0.001 }]), [STAND_IN]);
});

test('runSlice runs at least one job and stops at its time', () => {
  let t = 0; const ran = []; const jobs = [1, 2, 3, 4].map((n) => () => { ran.push(n); t += 5; });
  assert.equal(runSlice(jobs, () => t, 8), 2);
  assert.equal(runSlice(jobs, () => t, 0), 1);
  assert.deepEqual(ran, [1, 2, 3]);
});

test('the stand-in is cheap and stands on the ground', () => {
  const g = standInGeometry();
  assert.ok(g.index.count / 3 < 100, `${g.index.count / 3} tris`);
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6 && Math.abs(g.boundingBox.max.y - CROWD.heightM) < 1e-6);
});

// a fake lazy figure: each first build of a level costs 10 ms on the fake clock
function fakeFig(clock) {
  const built = new Set(); const root = new THREE.Object3D();
  return { root, builds: 0, level: -1, hasLevel: (k) => built.has(k),
    setLevel(k, o) { if (!built.has(k)) { if (o?.build === false) return false; built.add(k); this.builds++; clock.t += 10; } this.level = k; return true; } };
}

test('a crowd of 24: preload in ticks, then builds within the frame budget, stand-ins until built', () => {
  const clock = { t: 0 }, figs = [];
  const people = Array.from({ length: 24 }, (_, i) => {
    const standIn = new THREE.Object3D(); standIn.position.set((i % 6) * 2, 0, 5 + Math.floor(i / 6) * 10);
    return { standIn, position: standIn.position, make: () => { const f = fakeFig(clock); figs.push(f); return f; } };
  });
  const crowd = createCrowd(people, { now: () => clock.t, device: 'phone' });
  assert.ok(people.every((p) => p.standIn.visible), 'stand-ins before anything is built');
  const load = crowd.preload(); let ticks = 0, progress = 0;
  while (!load.done) { const pr = load.step(); assert.ok(pr >= progress); progress = pr; ticks++; }
  assert.equal(progress, 1); assert.equal(figs.length, 24);
  assert.ok(ticks > 1 && ticks <= 24, `${ticks} ticks of ${CROWD.preloadMs.phone} ms`);
  assert.ok(people.every((p) => !p.standIn.visible));
  // a camera close to the front row: the nearest want near, not built yet: at most one build a frame (10 ms > 6 ms)
  const camera = new THREE.PerspectiveCamera(50); camera.position.set(0, 1.6, 0);
  const s = crowd.update(camera);
  assert.equal(s.built, 1); assert.ok(s.waiting >= 1);
  assert.equal(crowd.levels[0], 0);
  let frames = 0; while (crowd.update(camera).waiting && frames < 50) frames++;
  assert.ok(frames < 50);
  // the back rows far away: stand-ins
  camera.position.set(0, 1.6, -200); crowd.update(camera);
  assert.ok(crowd.levels.every((k) => k === STAND_IN));
  assert.ok(people.every((p, i) => p.standIn.visible && !crowd.figure(i).root.visible));
});
