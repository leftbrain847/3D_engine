import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WALLCAM, WALL_COLLIDE, wallLines, wallsCrossed, wallCutSet, wallCamTargets, easeWall, easeWalls, wallCutHold,
  wallsAtCamera, pullIn, pullInStep, cameraClearSubject, collideCircle, circleClear, wallCamStep, segDistPt,
} from '../src/index.js';
import * as lotCut from '../src/lot_cutaway.js';

// a 6 x 6 room, corners at (0,0) and (6,6); the south wall (z = 0) is in two touching pieces
const room = () => [
  { id: 's1', x0: 0, z0: 0, x1: 3, z1: 0 },
  { id: 's2', x0: 3, z0: 0, x1: 6, z1: 0 },
  { id: 'e', x0: 6, z0: 0, x1: 6, z1: 6 },
  { id: 'n', x0: 6, z0: 6, x1: 0, z1: 6 },
  { id: 'w', x0: 0, z0: 6, x1: 0, z1: 0 },
];
const subject = { x: 3, z: 3, y: 1.6 };

test('config objects carry the tomb_run values', () => {
  assert.equal(WALLCAM.cut.radius, 0.25);
  assert.equal(WALLCAM.cut.skirt, lotCut.WALLS.skirt);
  assert.equal(WALLCAM.pullIn.margin, 0.1);
  assert.equal(WALL_COLLIDE.radius, 0.3);
  assert.ok(WALLCAM.cut.radius < WALL_COLLIDE.radius, 'capsule thinner than the body, so the wall at the back is not touched');
});

test('wallLines joins collinear touching pieces and finds corners', () => {
  const L = wallLines(room());
  assert.equal(L.lines.length, 4);
  assert.equal(L.lineOf.get('s1'), L.lineOf.get('s2'));
  const s = L.lines[L.lineOf.get('s1')];
  assert.equal(s.ends[0].length + s.ends[1].length, 2);
  // a different floor height is another line
  const L2 = wallLines([{ id: 'a', x0: 0, z0: 0, x1: 1, z1: 0 }, { id: 'b', x0: 1, z0: 0, x1: 2, z1: 0, base: 1 }]);
  assert.equal(L2.lines.length, 2);
});

test('wallsCrossed: only walls the camera-to-subject capsule touches', () => {
  const cam = { x: 2, z: -3, y: 3 };
  assert.deepEqual(wallsCrossed(room(), cam, subject), ['s1']);
  assert.deepEqual(wallsCrossed(room(), { x: 3, z: 1, y: 3 }, subject), []); // camera inside the room
  // the capsule radius counts: a camera path passing 0.2 m beside a wall end touches it
  const stub = [{ id: 'x', x0: 0, z0: 0, x1: 0, z1: 1 }];
  assert.deepEqual(wallsCrossed(stub, { x: 0.2, z: 5 }, { x: 0.2, z: -5 }), ['x']);
  assert.deepEqual(wallsCrossed(stub, { x: 0.4, z: 5 }, { x: 0.4, z: -5 }), []);
  // height: a camera path well over a low wall misses it
  assert.deepEqual(wallsCrossed([{ id: 'low', x0: -1, z0: 0, x1: 1, z1: 0, h: 1 }], { x: 0, z: -2, y: 5 }, { x: 0, z: 2, y: 5 }), []);
  // uncuttable walls are never in the list
  assert.deepEqual(wallsCrossed(room().map((w) => ({ ...w, cuttable: false })), cam, subject), []);
});

test('wallCutSet: the whole line drops, every piece', () => {
  const cut = wallCutSet(room(), { x: 1.5, z: -3, y: 3 }, { x: 1.5, z: 3, y: 1.6 });
  assert.deepEqual([...cut.ids].sort(), ['s1', 's2']);
});

test('wallCutSet: at a corner both walls drop', () => {
  const cut = wallCutSet(room(), { x: -2, z: -2, y: 3 }, { x: 0.5, z: 0.5, y: 1.6 });
  assert.ok(cut.ids.has('s1') && cut.ids.has('s2') && cut.ids.has('w'));
  assert.ok(!cut.ids.has('n') && !cut.ids.has('e'));
  // a touch mid-wall does not drop the corner lines
  const mid = wallCutSet(room(), { x: 3, z: -3, y: 3 }, subject);
  assert.ok(!mid.ids.has('w') && !mid.ids.has('e'));
});

test('wallCamTargets: skirt height or fade opacity', () => {
  const walls = room(), cut = new Set(['s1']);
  const t = wallCamTargets(walls, cut);
  assert.deepEqual(t.s1, { cut: true, mode: 'skirt', target: WALLCAM.cut.skirt });
  assert.deepEqual(t.n, { cut: false, mode: 'skirt', target: WALLCAM.wall.h });
  const short = wallCamTargets([{ id: 'r', x0: 0, z0: 0, x1: 1, z1: 0, h: 0.3 }], new Set(['r']));
  assert.equal(short.r.target, 0.3); // a wall lower than the skirt keeps its height
  const F = { ...WALLCAM, cut: { ...WALLCAM.cut, mode: 'fade' } };
  const f = wallCamTargets(walls, cut, F);
  assert.deepEqual(f.s1, { cut: true, mode: 'fade', target: WALLCAM.cut.fadeOpacity });
  assert.equal(f.n.target, 1);
});

test('easing: exponential, frame-rate independent, snaps when close; matches lot_cutaway easeTo at its rate', () => {
  const one = easeWall(3, 0.4, 0.2);
  const two = easeWall(easeWall(3, 0.4, 0.1), 0.4, 0.1);
  assert.ok(Math.abs(one - two) < 1e-9);
  assert.ok(one < 3 && one > 0.4);
  assert.equal(easeWall(0.403, 0.4, 0.016), 0.4);
  const LC = { ...WALLCAM, cut: { ...WALLCAM.cut, ease: lotCut.WALLS.ease } };
  assert.ok(Math.abs(easeWall(3, 0.4, 0.1, LC) - lotCut.easeTo(3, 0.4, 0.1)) < 1e-12);
  const targets = wallCamTargets(room(), new Set(['s1']));
  const s0 = easeWalls(null, targets, 0.016);
  assert.equal(s0.s1, WALLCAM.cut.skirt); // a new wall starts at its target
  const up = easeWalls({ ...s0, s1: 3 }, targets, 0.1);
  assert.ok(up.s1 < 3 && up.s1 > WALLCAM.cut.skirt);
  const snapped = easeWalls({ ...s0, s1: 3 }, targets, 0.1, WALLCAM, new Set(['s1']));
  assert.equal(snapped.s1, WALLCAM.cut.skirt);
});

test('wallCutHold keeps a line cut for C.cut.hold after the last touch', () => {
  let h = wallCutHold(null, ['a'], 0.016);
  assert.ok(h.keys.has('a'));
  h = wallCutHold(h.hold, [], 0.1);
  assert.ok(h.keys.has('a'));
  h = wallCutHold(h.hold, [], 0.2);
  assert.ok(!h.keys.has('a'));
});

test('wallsAtCamera: cut walls right at the camera drop at once', () => {
  const s = wallsAtCamera(room(), new Set(['s1', 'n']), { x: 1, z: -0.1 });
  assert.deepEqual([...s], ['s1']);
});

test('pullIn: an uncuttable wall pulls the camera in front of it; cuttable ones do not', () => {
  const walls = room().map((w) => (w.id.startsWith('s') ? { ...w, cuttable: false } : w));
  const r = pullIn(walls, { x: 3, z: -4, y: 1.6 }, subject);
  assert.ok(r.hit === 's1' || r.hit === 's2');
  assert.ok(r.pos.z > 0 && r.pos.z <= WALLCAM.pullIn.margin + 0.01, `z ${r.pos.z}`);
  assert.ok(Math.abs(r.pos.x - 3) < 1e-9);
  const none = pullIn(room(), { x: 3, z: -4, y: 1.6 }, subject);
  assert.equal(none.hit, null);
  assert.deepEqual(none.pos, { x: 3, z: -4, y: 1.6 });
  // over the wall's top: no pull-in
  assert.equal(pullIn(walls, { x: 3, z: -4, y: 9 }, { x: 3, z: 3, y: 9 }).hit, null);
});

test('pullInStep snaps in at once and glides back out', () => {
  const block = [{ id: 'b', x0: -5, z0: 0, x1: 5, z1: 0, cuttable: false }];
  const cam = { x: 0, z: -4 }, sub = { x: 0, z: 3 };
  const a = pullInStep(null, block, cam, sub, 0.016);
  assert.ok(a.pos.z > 0);
  const b = pullInStep(a.st, [], cam, sub, 0.1);
  assert.ok(b.pos.z < a.pos.z && b.pos.z > cam.z);
});

test('cameraClearSubject lifts a camera inside the body over the head', () => {
  const p = cameraClearSubject({ x: 0.1, z: 0, y: 1 }, { x: 0, y: 0, z: 0 });
  assert.equal(p.y, WALLCAM.subject.top + WALLCAM.subject.pad);
  const q = { x: 2, z: 0, y: 1 };
  assert.equal(cameraClearSubject(q, { x: 0, y: 0, z: 0 }), q);
});

test('collideCircle keeps the body radius from every wall, corners included', () => {
  const walls = room();
  const p = collideCircle({ x: 3, z: 0.1 }, 0.3, walls);
  assert.ok(Math.abs(p.z - 0.3) < 1e-9 && Math.abs(p.x - 3) < 1e-9);
  const c = collideCircle({ x: 0.05, z: 0.05 }, 0.3, walls);
  assert.ok(c.x >= 0.3 - 1e-6 && c.z >= 0.3 - 1e-6, JSON.stringify(c));
  assert.ok(circleClear(c, 0.3, walls));
  assert.ok(!circleClear({ x: 3, z: 0.1 }, 0.3, walls));
  assert.deepEqual(collideCircle({ x: 3, z: 3 }, 0.3, walls), { x: 3, z: 3 }); // clear: untouched
  const two = collideCircle({ x: 3, z: 0.35 }, 0.3, [{ ...walls[0], x1: 6, twoSided: true }]);
  assert.ok(Math.abs(two.z - (0.3 + WALL_COLLIDE.thickMid / 2)) < 1e-9);
  assert.deepEqual(collideCircle({ x: 3, z: 0.1 }, 0.3, [{ ...walls[0], x1: 6, open: true }]), { x: 3, z: 0.1 });
  assert.ok(segDistPt(c.x, c.z, 0, 0, 6, 0) >= 0.3 - 1e-6);
});

test('wallCamStep: one frame cuts, eases and pulls in together', () => {
  const walls = [...room(), { id: 'crack', x0: -2, z0: 2, x1: -2, z1: 4, cuttable: false }];
  const L = wallLines(walls);
  let r = wallCamStep(null, walls, { x: 3, z: -4, y: 3 }, subject, 0.016, WALLCAM, L, { x: 3, y: 0, z: 3 });
  assert.ok(r.cut.has('s1') && r.cut.has('s2'));
  assert.deepEqual(r.pos, { x: 3, z: -4, y: 3 });
  assert.equal(r.values.s1, WALLCAM.cut.skirt);
  // camera west, behind the uncuttable wall: pulled in in front of it; the room's west wall, still between, is cut
  r = wallCamStep(r.st, walls, { x: -4, z: 3, y: 1.6 }, subject, 0.016, WALLCAM, L);
  assert.ok(r.pos.x > -2, `x ${r.pos.x}`);
  assert.ok(r.cut.has('w'));
});
