// #10 auto camera v2 (src/auto_cam.js), from tomb_run's AUTO_CAM_CFG: follows the street the hero moves along (road
// axes from the town plan), eases with 0.45 s, returns 2 s after the last touch, pulls back with speed, a quick swipe
// at a crossroads snaps 90° while a slow drag lingers, and blends toward the game's focus point.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../src/auto_cam.js';
import * as engine from '../src/index.js';
import { planTown } from '../src/town_plan.js';

// a plus-shaped town of 2 m cells, 2-cell-wide roads: an east-west street along z = 0 and a north-south one along x = 0,
// crossing at the origin (the grid is offset so the crossing sits at 0, 0)
function plusPlan() {
  const w = 40, h = 40, tiles = Array(w * h).fill('lot');
  for (let i = 0; i < w; i++) for (const j of [19, 20]) { tiles[j * w + i] = 'road'; tiles[i * w + j] = 'road'; }
  return { grid: { cell: 2, w, h }, tiles };
}
const shift = (a) => ({ segs: a.segs.map((g) => ({ ...g, x0: g.x0 - 40, x1: g.x1 - 40, z0: g.z0 - 40, z1: g.z1 - 40 })), crossings: a.crossings.map((c) => ({ ...c, x: c.x - 40, z: c.z - 40 })) });
const axes = shift(A.roadAxes(plusPlan()));
const EAST = A.yawAlong(1, 0), NORTH = A.yawAlong(0, -1), SOUTH = A.yawAlong(0, 1);
const near = (a, b, eps = 0.02) => Math.abs(A.yawGap(a, b)) < eps;
const run = (cam, s, hero, opts = {}) => { let v; for (let t = 0; t < s; t += 1 / 60) v = cam.step(1 / 60, (opts.t0 ?? 0) + t * 1000, hero, axes, opts.focus ?? null); return v; };

test('exported from the engine index', () => { assert.equal(engine.createAutoCam, A.createAutoCam); assert.equal(engine.roadAxes, A.roadAxes); });

const PRESETS = new URL('../kits/1924/presets/', import.meta.url);
const loadP = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, PRESETS)));
const LIB = Object.fromEntries(loadP('index').building.map((n) => { const s = loadP(n); return [s.id, s]; }));
const planOf = (n) => planTown(loadP(n), { library: LIB });

test('road axes: one centreline per street, however wide, and only real crossings', () => {
  assert.equal(axes.segs.length, 2);
  assert.deepEqual(axes.crossings, [{ x: 0, z: 0, degree: 4, arms: { w: true, e: true, n: true, s: true }, hx: 2, hz: 2 }]);
  for (const g of axes.segs) assert.equal(g.width, 4);
  // Boomtown: one straight 2-wide street, no crossroads (graph nodes would have made 52 "crossings")
  const boom = A.roadAxes(planOf('boomtown'));
  assert.equal(boom.segs.length, 1); assert.equal(boom.crossings.length, 0);
  assert.equal(boom.segs[0].uz, 0); assert.equal(boom.segs[0].width, 6);
  // the crossroads preset: two streets, one four-way crossing in the middle
  const cr = A.roadAxes(planOf('crossroads'));
  assert.equal(cr.segs.length, 2); assert.equal(cr.crossings.length, 1); assert.equal(cr.crossings[0].degree, 4);
  // a 3-cell-wide road is still one street (its width runs are not streets of their own)
  const p = plusPlan(); for (let i = 0; i < 40; i++) p.tiles[21 * 40 + i] = 'road';
  const wide = A.roadAxes(p); assert.equal(wide.segs.length, 2); assert.equal(wide.crossings.length, 1);
  assert.deepEqual(A.roadAxes(null), { segs: [], crossings: [] });
});

test('a quick swipe mid-street on Boomtown is a drag, never a snap into the buildings', () => {
  const ax = A.roadAxes(planOf('boomtown')), s = ax.segs[0];
  const cam = A.createAutoCam({ yaw: A.yawAlong(1, 0) });
  for (const x of [5, 20, 39, 60, 75]) assert.equal(cam.swipe(150, 100, { x, z: s.z0, vx: 1.4, vz: 0 }, ax, 0), 'drag', `x ${x}`);
});

test('follows the street, not the stick wobble; eases with tau 0.45 s', () => {
  const cam = A.createAutoCam({ yaw: NORTH });
  const hero = { x: -20, z: 1, vx: 3, vz: 0.9 }; // walking east along the street, stick a bit off
  const g0 = Math.abs(A.yawGap(EAST, cam.yaw));
  cam.step(0.45, 0, hero, axes);
  assert.ok(Math.abs(Math.abs(A.yawGap(EAST, cam.yaw)) / g0 - Math.exp(-1)) < 1e-6, 'one tau: e^-1 of the gap left');
  const v = run(cam, 3, hero);
  assert.ok(near(v.yaw, EAST), 'square to the street, not to the velocity');
  assert.equal(v.mode, 'auto');
  // standing still: the yaw holds
  const y = cam.yaw; run(cam, 2, { ...hero, vx: 0, vz: 0 }); assert.ok(near(cam.yaw, y, 1e-9));
});

test('auto returns 2 s after the last touch; until then the game turns the camera', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  const hero = { x: -20, z: 0, vx: 3, vz: 0 };
  cam.touch(0); cam.yaw = NORTH; // the player dragged the view
  let v = run(cam, 1.9, hero);
  assert.equal(v.mode, 'manual'); assert.ok(near(cam.yaw, NORTH, 1e-9));
  v = run(cam, 3, hero, { t0: 2000 });
  assert.equal(v.mode, 'auto'); assert.ok(near(v.yaw, EAST));
});

test('pulls back with speed: x1 at a walk, x1.45 at a sprint, eased', () => {
  assert.equal(A.pullFor(1.4), 1); assert.ok(Math.abs(A.pullFor(5.5) - 1.45) < 1e-9); assert.ok(A.pullFor(3.2) > 1 && A.pullFor(3.2) < 1.45);
  const cam = A.createAutoCam({ yaw: EAST });
  const first = cam.step(1 / 60, 0, { x: -20, z: 0, vx: 5.5, vz: 0 }, axes);
  assert.ok(first.distanceScale < 1.05, 'no jump');
  assert.ok(Math.abs(run(cam, 4, { x: -20, z: 0, vx: 5.5, vz: 0 }).distanceScale - 1.45) < 0.01);
});

test('a quick swipe at the crossroads snaps 90° to the side street; a slow drag lingers', () => {
  const hero = { x: 2, z: 0, vx: 1.4, vz: 0 };
  let cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 100, hero, axes, 0), 'snap'); // 1200 px/s to the right: turn right (east -> south)
  let v = run(cam, 2, hero, { t0: 0 });
  assert.equal(v.mode, 'snap'); assert.ok(near(v.yaw, SOUTH), `snapped to the side street (${v.yaw})`);
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(-120, 100, hero, axes, 0), 'snap');
  v = run(cam, 2, hero); assert.ok(near(v.yaw, NORTH));
  // slow: a drag that leaves the view between streets, held there until idleReturnS
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 900, hero, axes, 0), 'drag');
  cam.yaw = EAST + Math.PI / 4; v = run(cam, 1.5, hero);
  assert.equal(v.mode, 'manual'); assert.ok(near(cam.yaw, EAST + Math.PI / 4, 1e-9));
  // quick but far from any crossing: a drag, not a snap
  cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(120, 100, { x: -30, z: 0, vx: 1.4, vz: 0 }, axes, 0), 'drag');
  assert.equal(A.swipeKind(20, 10), 'slow'); // too short to be a swipe
});

test('after a snap, walking down the side street hands back to street following', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  cam.swipe(120, 100, { x: 1, z: 0, vx: 1.4, vz: 0 }, axes, 0);
  const v = run(cam, 6, { x: 0, z: 15, vx: 0, vz: 3 });
  assert.equal(v.mode, 'auto'); assert.ok(near(v.yaw, SOUTH));
});

test("blends toward the game's focus point; far or missing focus is ignored", () => {
  const hero = { x: -20, z: 0, vx: 3, vz: 0 };
  const plain = run(A.createAutoCam({ yaw: EAST }), 4, hero);
  const withF = run(A.createAutoCam({ yaw: EAST }), 4, hero, { focus: { x: -10, z: 8 } });
  assert.ok(withF.look.z > plain.look.z + 3, 'look point moves toward the focus');
  assert.ok(A.yawGap(withF.yaw, EAST) !== 0 && Math.abs(A.yawGap(withF.yaw, EAST)) < Math.abs(A.yawGap(A.yawAlong(10, 8), EAST)), 'yaw between street and focus');
  const far = run(A.createAutoCam({ yaw: EAST }), 4, hero, { focus: { x: 200, z: 200 } });
  assert.ok(near(far.yaw, plain.yaw, 1e-9));
  assert.ok(plain.look.x > hero.x, 'look point leads along the street');
});

test('a swipe the game already turned the camera for still snaps 90°, not 180°', () => {
  const hero = { x: 1, z: 0, vx: 1.4, vz: 0 };
  for (const px of [100, 150, 250]) {
    const cam = A.createAutoCam({ yaw: EAST });
    const yaw0 = cam.yaw; cam.yaw -= px * 0.008; // Undercover's live drag: 0.008 rad per px
    assert.equal(cam.swipe(px, 120, hero, axes, 0, yaw0), 'snap');
    const v = run(cam, 3, hero);
    assert.ok(near(v.yaw, SOUTH), `${px} px: ${v.yaw}`);
  }
});

test('the snap hands back as soon as the hero walks the new street, even inside the crossing', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  cam.swipe(120, 100, { x: 1, z: 0, vx: 1.4, vz: 0 }, axes, 0);
  const v = run(cam, 1, { x: 0, z: 1, vx: 0, vz: 1.4 });
  assert.ok(A.crossingNear(axes, { x: 0, z: 1 }), 'still inside the crossing');
  assert.equal(v.mode, 'auto');
});

test('NaN time or position never poisons the camera; a focus on the hero is ignored', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  const hero = { x: -20, z: 0, vx: 3, vz: 0 };
  let v = cam.step(NaN, 0, hero, axes);
  assert.ok(Number.isFinite(v.yaw) && Number.isFinite(v.distanceScale));
  v = cam.step(1 / 60, 16, { x: NaN, z: 0, vx: NaN, vz: 0 }, axes);
  assert.ok(Number.isFinite(v.yaw) && Number.isFinite(v.look.x));
  v = run(cam, 3, hero);
  assert.ok(Number.isFinite(v.yaw) && Number.isFinite(v.look.x) && near(v.yaw, EAST));
  const onHero = run(A.createAutoCam({ yaw: EAST }), 3, hero, { focus: { x: -20.2, z: 0.1 } });
  assert.ok(near(onHero.yaw, EAST));
  const { step } = A.createAutoCam({ yaw: EAST }); // destructured, as a game might
  assert.doesNotThrow(() => step(1 / 60, 0, hero, axes));
});

test('4-wide crossing roads (the widest a town spec allows) are still two streets and one crossing', () => {
  for (const wdt of [1, 2, 3, 4]) {
    const w = 40, tiles = Array(w * w).fill('lot');
    for (let i = 0; i < w; i++) for (let j = 18; j < 18 + wdt; j++) { tiles[j * w + i] = 'road'; tiles[i * w + j] = 'road'; }
    const ax = A.roadAxes({ grid: { cell: 2, w, h: w }, tiles });
    assert.equal(ax.segs.length, 2, `width ${wdt}`); assert.equal(ax.crossings.length, 1, `width ${wdt}`);
  }
});

test('one bad velocity frame never poisons the pull-back', () => {
  const cam = A.createAutoCam({ yaw: EAST });
  cam.step(1 / 60, 0, { x: -20, z: 0, vx: NaN, vz: 0 }, axes);
  const v = run(cam, 2, { x: -20, z: 0, vx: 3, vz: 0 });
  assert.ok(Number.isFinite(v.distanceScale) && Number.isFinite(v.yaw));
});

test("a swipe toward a street that isn't there (an L corner) is a drag, not a snap into buildings", () => {
  const w = 40, tiles = Array(w * w).fill('lot');
  for (let i = 0; i < 21; i++) for (const j of [19, 20]) { tiles[j * w + i] = 'road'; tiles[i * w + j] = 'road'; } // west arm + north arm only
  const ax = A.roadAxes({ grid: { cell: 2, w, h: w }, tiles });
  assert.equal(ax.crossings.length, 1); assert.equal(ax.crossings[0].degree, 2);
  const c = ax.crossings[0], hero = { x: c.x - 1, z: c.z, vx: 1.4, vz: 0 };
  // walking east into the corner: the street turns north (left). A right swipe (south) has no street; a left one does.
  assert.equal(A.createAutoCam({ yaw: EAST }).swipe(120, 100, hero, ax, 0), 'drag');
  assert.equal(A.createAutoCam({ yaw: EAST }).swipe(-120, 100, hero, ax, 0), 'snap');
});

test('arms: east and west are told apart; a street widening on one side is no arm; touching corners are no crossing', () => {
  const grid = (paint) => { const w = 40, tiles = Array(w * w).fill('lot'); paint((x, z) => { tiles[z * w + x] = 'road'; }); return A.roadAxes({ grid: { cell: 2, w, h: w }, tiles }); };
  // an L with east and south arms
  let ax = grid((set) => { for (let i = 19; i < 40; i++) for (const j of [19, 20]) { set(i, j); set(j, i); } });
  assert.deepEqual(ax.crossings[0].arms, { w: false, e: true, n: false, s: true });
  const c = ax.crossings[0];
  assert.equal(A.createAutoCam({ yaw: NORTH }).swipe(120, 100, { x: c.x, z: c.z - 1, vx: 0, vz: -1.4 }, ax, 0), 'snap', 'facing north, right = east: an arm');
  assert.equal(A.createAutoCam({ yaw: NORTH }).swipe(-120, 100, { x: c.x, z: c.z - 1, vx: 0, vz: -1.4 }, ax, 0), 'drag', 'left = west: none');
  // a T with the stem north only, its street widened by one row on the south for part of its length
  ax = grid((set) => { for (let x = 0; x < 40; x++) { set(x, 20); set(x, 21); } for (let x = 0; x < 16; x++) set(x, 22); for (let z = 0; z < 20; z++) { set(10, z); set(11, z); } });
  const t = ax.crossings.find((k) => Math.abs(k.x - 22) < 1e-9);
  assert.ok(t && t.arms.n && !t.arms.s, JSON.stringify(ax.crossings));
  // two roads touching only corner to corner
  ax = grid((set) => { for (let x = 0; x < 20; x++) { set(x, 10); set(x, 11); } for (let z = 12; z < 40; z++) { set(20, z); set(21, z); } });
  assert.equal(ax.crossings.length, 0);
});

test('bad touch times and yaws are ignored', () => {
  const cam = A.createAutoCam({ yaw: NaN });
  assert.equal(cam.yaw, 0);
  cam.yaw = NaN; assert.equal(cam.yaw, 0);
  cam.touch(NaN); assert.equal(cam.auto(0), true);
  const v = run(cam, 3, { x: -20, z: 0, vx: Infinity, vz: 0 });
  assert.ok(Number.isFinite(v.yaw));
});

test('a snap needs the hero on the crossing itself: just past a side road a quick swipe is a drag', () => {
  const w = 40, tiles = Array(w * w).fill('lot');
  for (let i = 0; i < w; i++) for (const j of [19, 20]) { tiles[j * w + i] = 'road'; tiles[i * w + j] = 'road'; } // a plus, roads 4 m wide
  const ax = A.roadAxes({ grid: { cell: 2, w, h: w }, tiles }), c = ax.crossings[0];
  const hero = (dx) => ({ x: c.x + dx, z: c.z, vx: 1.4, vz: 0 });
  assert.equal(A.createAutoCam({ yaw: EAST }).swipe(-120, 100, hero(0), ax, 0), 'snap', 'on the crossing');
  assert.equal(A.createAutoCam({ yaw: EAST }).swipe(-120, 100, hero(6), ax, 0), 'drag', '6 m along, 4 m past the side road: no snap');
  const cam = A.createAutoCam({ yaw: EAST });
  assert.equal(cam.swipe(-120, 100, hero(0), ax, NaN), 'snap'); // a bad clock never breaks the camera
  assert.ok(Number.isFinite(cam.yaw));
});
