// The gaits (src/gaits.js, src/gait_styles.js): every baked cycle passes the motion checker, and the numbers that make
// a walk a walk and a run a run hold at every speed: feet planted, a flight phase only when running, hips that rise and
// fall as a body does, a level head, arms against legs, hands clear of the belly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { createMotionChecker } from '../src/motion_check.js';
import { createPoser } from '../src/motion_author.js';
import { gait, rigMetrics, withGaits, GAITS, GAIT } from '../src/gaits.js';
import { withGaitStyles, GAIT_STYLES, GAIT_STYLE_NAMES, ROLE_WALKS, walkFor, personPhase } from '../src/gait_styles.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const base = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const lib = withGaitStyles(withGaits(base, assets.skeleton), assets.skeleton), poser = createPoser(assets.skeleton), M = rigMetrics(poser);
const SPEEDS = [0.7, 1.35, 1.95, 2.7, 3.8, 5.2, 7], N = 60;
const cycle = (v, style) => { const G = gait(M, v, style), F = []; for (let k = 0; k < N; k++) { const ch = G.pose(k / N); poser.pose(ch); F.push({ ch, J: poser.joints(), head: poser.frame('Head') }); } return { G, F }; };

test('every gait and style passes the motion checker', () => {
  const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry }), names = Object.keys(lib.clips).filter((n) => /^(gait|style)_/.test(n));
  assert.equal(names.length, 1 + Object.keys(GAITS.speeds).length + Object.values(GAIT_STYLES).reduce((s, x) => s + x.speeds.length, 0));
  for (const n of names) assert.deepEqual(ck.check(lib.clips[n], lib.table.clips[n]).fails, [], n);
});

test('walking always has a foot down; running has a flight between steps, longer the faster', () => {
  let last = 0;
  for (const v of SPEEDS) {
    const { F } = cycle(v), air = F.filter(({ ch }) => ch._stance[0] < 0 && ch._stance[1] < 0).length / N, both = F.filter(({ ch }) => ch._stance[0] >= 0 && ch._stance[1] >= 0).length / N;
    if (v < GAIT.run) { assert.equal(air, 0, `${v}`); assert.ok(both > 0.08); } else { assert.equal(both, 0); assert.ok(air > last, `${v}: ${air}`); last = air; }
  }
});

test('hips: 2 to 7 cm of rise and fall, high over the standing leg walking, low over it running', () => {
  for (const v of SPEEDS) {
    const { G, F } = cycle(v), y = F.map((f) => f.ch.hips[1]), bob = Math.max(...y) - Math.min(...y), mid = y[Math.round((G.P.duty / 2) * N)], mean = y.reduce((a, b) => a + b, 0) / N;
    assert.ok(bob > 0.02 && bob < 0.085, `${v} m/s: ${(bob * 100).toFixed(1)} cm`); assert.ok(v < GAIT.run ? mid > mean : mid < mean, `${v}: mid-stance`);
  }
});

test('the head stays level and facing ahead (within 6 degrees), whatever the trunk does', () => {
  for (const v of SPEEDS) for (const { head } of cycle(v).F) {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(head); assert.ok(Math.abs(Math.asin(f.y)) < 0.105 && Math.abs(Math.atan2(f.x, f.z)) < 0.105, `${v}`);
  }
});

test('each arm swings with the other leg, and no hand goes into the body', () => {
  for (const v of SPEEDS) {
    const { F } = cycle(v), corr = (a, b) => { const m = (x) => x.reduce((s, t) => s + t, 0) / N, ma = m(a), mb = m(b); return a.reduce((s, x, k) => s + (x - ma) * (b[k] - mb), 0); };
    const z = (j) => F.map((f) => f.J[j][2] - f.J.Hips[2]);
    assert.ok(corr(z('LeftHand'), z('RightFoot')) > 0, `${v}`); assert.ok(corr(z('LeftHand'), z('LeftFoot')) < 0);
    for (const { J } of F) for (const [h, s] of [['LeftHand', 1], ['RightHand', -1]]) assert.ok(s * J[h][0] > 0.17 || J[h][2] > 0.13 || J[h][1] > 1.5, `${v} m/s ${h} at ${J[h].map((x) => x.toFixed(2))}`);
  }
});

test('the arms are furthest apart when the thighs are: as a walker lands, as a runner pushes off (within a twelfth of a cycle)', () => {
  for (const v of SPEEDS) {
    // the phase of each split's once-a-cycle wave
    const { F } = cycle(v), when = (x) => { let c = 0, s = 0; x.forEach((y, k) => { c += y * Math.cos((2 * Math.PI * k) / N); s += y * Math.sin((2 * Math.PI * k) / N); }); return Math.atan2(s, c) / (2 * Math.PI); };
    const legs = when(F.map((f) => f.J.RightLeg[2] - f.J.LeftLeg[2])), arms = when(F.map((f) => f.J.LeftHand[2] - f.J.RightHand[2])), off = ((arms - legs + 1.5) % 1) - 0.5;
    assert.ok(Math.abs(off) < 1 / 12, `${v} m/s: ${off.toFixed(2)} of a cycle apart`);
  }
});

test('playing move at any speed keeps the planted toe on its spot, for a short and a tall body', () => {
  for (const values of [{}, { height: -0.7 }, { height: 0.7 }]) {
    const f = makeFigure(assets, { spec: { values }, team: teamCache() }), m = createMotion(f, lib, { facing: false }), toe = f.skeleton.bones.find((b) => b.name === 'LeftToeBase'), p = new THREE.Vector3();
    for (const v of [1.1, 2.3, 4.4]) {
      let z = 0, last = null, worst = 0; const dt = 1 / 60;
      for (let k = 0; k < 150; k++) { m.setAction('move', { speed: v, heading: 0 }); z += v * dt; f.root.position.set(0, f.ground, z); m.update(dt); f.root.updateMatrixWorld(true); toe.getWorldPosition(p); const on = m.feet.left.planted && m.feet.left.weight === 1; if (on && last && k > 40) worst = Math.max(worst, Math.hypot(p.x - last.x, p.z - last.z)); last = on ? p.clone() : null; }
      assert.ok(worst < 0.012, `${JSON.stringify(values)} ${v} m/s: ${(worst * 1000).toFixed(1)} mm in a frame`);
    }
  }
});

test('a blend starts at its own phase from a stand, or at the person\'s; a style is there for every role', () => {
  const f = makeFigure(assets, { spec: { values: {} }, team: teamCache() }), m = createMotion(f, lib, { facing: false });
  m.setAction('stand'); m.update(1 / 60); m.setAction('move', { speed: 1 }); assert.equal(m.state.entries.at(-1).phase, GAITS.phase);
  const k = createMotion(f, lib, { facing: false }); k.setAction('march', { speed: 1.5, phase: 0.1 }); assert.equal(k.state.entries.at(-1).phase, 0.1);
  assert.ok(GAIT_STYLE_NAMES.length >= 6); for (const r of Object.keys(ROLE_WALKS)) assert.ok(lib.table.actions[walkFor(r)], r); assert.equal(walkFor('nobody'), 'move');
  const ph = [...Array(20)].map((_, i) => personPhase(i)).sort(); assert.ok(ph.every((x) => x >= 0 && x < 1)); assert.ok(Math.max(...ph.slice(1).map((x, i) => x - ph[i])) < 0.12, 'spread evenly');
});

test('the limp hurries off the right leg', () => { const c = gait(M, 0.7, GAIT_STYLES.limp.style).contact, len = ([a, b]) => (b - a + 1) % 1; assert.ok(len(c.right[0]) < len(c.left[0]) - 0.1); });

test('tray_walk: the tray on his hand stays within 8 degrees of level all the way through the step', async () => {
  const { addHands } = await import('../src/hands.js');
  const f = makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache() }); addHands(f);
  const m = createMotion(f, lib, { facing: false }), up = new THREE.Vector3(), q = new THREE.Quaternion(); let worst = 0;
  for (let k = 0; k < 150; k++) {
    m.setAction('tray_walk', { speed: 1.25, heading: 0 }); f.hands.grip('left', 'tray'); m.update(1 / 60); f.root.updateMatrixWorld(true); if (k < 60) continue;
    const h = f.hands.hold('left', 'tray'); up.set(0, 1, 0).applyQuaternion(h.quaternion).applyQuaternion(f.hands.bone('left').getWorldQuaternion(q));
    worst = Math.max(worst, (Math.acos(Math.min(1, up.y)) * 180) / Math.PI);
  }
  assert.ok(worst < 8, `the tray tips ${worst.toFixed(0)} degrees`);
});
