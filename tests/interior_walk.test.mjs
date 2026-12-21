// Walkable interiors (UAT #7) and rooms framed for a phone (UAT #6), 2026-12-21. Every 1924 room kind exposes its floor,
// door gap, walls and solid furniture as a walk grid; people route round furniture, walls stop them, the door gap lets
// them out; the camera fit keeps every corner on a portrait or landscape screen and fills it as far as the room's shape
// allows, and phoneRoomShape gives rooms that fill a portrait phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit, clearContent, buildInterior, townFindPath, townWalkable, collideCircle, INTERIOR } from '../src/index.js';
import { INTERIOR_WALK, interiorWalk, interiorExit, inRoom, roomWalls } from '../src/interior_walk.js';
import { roomCameraFit, phoneRoomShape } from '../src/room_camera.js';
import { kit1924 } from '../kits/1924/index.js';

clearContent(); useKit(kit1924);
const KINDS = ['shop', 'diner', 'bar', 'office', 'home', 'church', 'workshop', 'tribunal', 'jail_cell', 'kitchen', 'dining', 'balcony'];
const SIZES = { jail_cell: { w: 4, d: 4 }, balcony: { w: 6, d: 4 } };
const rooms = Object.fromEntries(KINDS.map((k) => [k, buildInterior(k, { w: 8, d: 10, h: 3.4, device: 'phone', ...(SIZES[k] || {}) }, {}, 7)]));
const onGrid = (G, path) => path.every((p) => townWalkable(G, p.x, p.z));

test('every room kind has a walk grid with its floor, door gap, walls and furniture', () => {
  for (const [k, room] of Object.entries(rooms)) {
    const W = room.walk;
    assert.ok(W && W.grid.blocked.length === W.grid.w * W.grid.h, k);
    assert.ok(W.floor.maxX - W.floor.minX > 3 && W.floor.maxZ - W.floor.minZ > 3, k);
    assert.equal(W.walls.length, 5, `${k}: back, left, right and the front wall either side of the door`);
    assert.equal(W.solids.length, room.furniture.length, `${k}: every recorded piece is solid`);
    for (const f of W.solids) assert.equal(townWalkable(W.grid, (f.minX + f.maxX) / 2, (f.minZ + f.maxZ) / 2), false, `${k}: ${f.kind} blocks its middle`);
    assert.equal(townWalkable(W.grid, W.door.x, W.door.gap.z), true, `${k}: the door gap is open`);
    assert.equal(townWalkable(W.grid, W.floor.minX - 0.05, 0), false, `${k}: the left wall is solid`);
    assert.equal(townWalkable(W.grid, W.door.x + W.door.width / 2 + 0.3, W.door.gap.z), false, `${k}: the front wall beside the door is solid`);
  }
});

test('people get from the door to every spot round the furniture, and back out through the door gap', () => {
  for (const [k, room] of Object.entries(rooms)) {
    const W = room.walk;
    for (const s of room.spots) {
      if (s.raised) continue; // a bar's stage
      const path = townFindPath(W.grid, W.door.outside, s);
      assert.ok(path, `${k}: a route to ${s.name}`);
      assert.ok(onGrid(W.grid, path), `${k}: the route to ${s.name} stays on open cells`);
      const end = path.at(-1);
      assert.ok(Math.hypot(end.x - s.x, end.z - s.z) <= INTERIOR_WALK.snap + 1e-9, `${k}: ends at ${s.name}`);
      const out = interiorExit(W, s);
      assert.ok(out && Math.hypot(out.at(-1).x - W.door.outside.x, out.at(-1).z - W.door.outside.z) < 1e-6, `${k}: out from ${s.name}`);
    }
  }
});

test('a boxed-in spot has no way out; walls push a body back inside, the door gap does not', () => {
  const W = interiorWalk({ size: { w: 6, d: 6 }, wall: INTERIOR.wall, door: { x: 0, z: 3, width: 1.1, inside: { x: 0, z: 2.4 }, outside: { x: 0, z: 3.6 } },
    furniture: [{ kind: 'shelf', box: { minX: -1.5, maxX: 1.5, minZ: 0.5, maxZ: 0.8 } }, { kind: 'shelf', box: { minX: -1.5, maxX: -1.2, minZ: -1.5, maxZ: 0.8 } },
      { kind: 'shelf', box: { minX: 1.2, maxX: 1.5, minZ: -1.5, maxZ: 0.8 } }, { kind: 'shelf', box: { minX: -1.5, maxX: 1.5, minZ: -1.5, maxZ: -1.2 } }] });
  assert.equal(interiorExit(W, { x: 0, z: -0.4 }), null, 'shelves all round');
  assert.ok(interiorExit(W, { x: 2.2, z: 2 }));
  assert.ok(inRoom(W, 0, 0) && !inRoom(W, 0, 3.4));
  const p = collideCircle({ x: -2.7, z: 0 }, 0.3, W.walls); // 0.23 m from the left wall's centre line, inside the room
  assert.ok(Math.abs(p.x - (-2.925 + 0.3 + INTERIOR.wall / 2)) < 1e-6, `pushed back into the room (${p.x.toFixed(3)})`);
  const q = collideCircle({ x: 0, z: 2.9 }, 0.3, W.walls);
  assert.ok(Math.abs(q.x) < 1e-9 && Math.abs(q.z - 2.9) < 1e-9, 'the door gap lets a body through');
  assert.equal(roomWalls({ w: 6, d: 6, wall: 0.15, door: { x: 0, width: 1.1 } }).filter((s) => s.id.startsWith('front')).length, 2);
});

const PORTRAIT = 430 / 932, LANDSCAPE = 932 / 430;
test('the camera fit keeps every corner of the room on screen, in portrait and landscape, and fills the limiting side', () => {
  for (const size of [{ w: 8, d: 10 }, { w: 12, d: 6 }, { w: 4, d: 4 }, { w: 6, d: 16 }]) for (const aspect of [PORTRAIT, LANDSCAPE]) {
    const f = roomCameraFit(size, { aspect });
    assert.ok(f.fill.x <= 1 && f.fill.y <= 1, `${JSON.stringify(size)} ${aspect.toFixed(2)} on screen`);
    assert.ok(Math.max(f.fill.x, f.fill.y) >= 0.85, `${JSON.stringify(size)} ${aspect.toFixed(2)} fills ${f.fill.x.toFixed(2)} x ${f.fill.y.toFixed(2)}`);
  }
  assert.equal(roomCameraFit({ w: 6, d: 12 }, { aspect: PORTRAIT }).along, 'd', 'portrait: the deep side runs up the screen');
  assert.equal(roomCameraFit({ w: 12, d: 6 }, { aspect: PORTRAIT }).along, 'w', 'portrait: a wide room is turned so its long side runs up');
  assert.equal(roomCameraFit({ w: 12, d: 6 }, { aspect: LANDSCAPE }).along, 'd', 'landscape: the long side runs across');
  assert.equal(roomCameraFit({ w: 6, d: 12 }, { aspect: PORTRAIT }).nearWall, 'front', 'looking in from the door end');
  const side = roomCameraFit({ w: 8, d: 10 }, { aspect: LANDSCAPE });
  assert.equal(side.nearWall, side.pos.x < 0 ? 'left' : 'right', 'the wall between camera and room is the one to cut');
});

test('phoneRoomShape: rooms deeper than wide that fill a portrait phone both ways', () => {
  for (const area of [36, 80, 120]) {
    const s = phoneRoomShape(area, { aspect: PORTRAIT });
    assert.ok(s.d > s.w * 1.5, `${area} m²: ${s.w} x ${s.d}`);
    assert.ok(Math.abs(s.w * s.d - area) < 0.5);
    assert.ok(s.fit.fill.x >= 0.8 && s.fit.fill.y >= 0.8, `${area} m² fills ${s.fit.fill.x.toFixed(2)} x ${s.fit.fill.y.toFixed(2)}`);
  }
  // a fitted room is framed far better in portrait than the default 8 x 10
  const square = roomCameraFit({ w: 8, d: 10 }, { aspect: PORTRAIT }), deep = phoneRoomShape(80, { aspect: PORTRAIT }).fit;
  assert.ok(deep.fill.x * deep.fill.y > 1.5 * square.fill.x * square.fill.y);
});
