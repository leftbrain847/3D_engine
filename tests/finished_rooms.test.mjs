// Rooms as finished scenes (queue 0.0.06, J 02:17): Undercover's five rooms at the sizes the game uses each have their
// furniture, a hiding place with a reachable 'hide' spot, their stations (the warden's desk, the clerk's desk, the cook,
// the server), every new piece recorded as solid, and the same seed still gives the same room.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit, clearContent, buildInterior, defaultVerbs } from '../src/index.js';
import { kit1924 } from '../kits/1924/index.js';
import { FINISH } from '../kits/1924/interiors.js';

clearContent(); useKit(kit1924);
// Undercover src/render/interiors.js sizes (the balcony: a small terrace)
const ROOMS = { tribunal: [12, 9], jail_cell: [10, 8], kitchen: [8, 6], dining: [10, 7], balcony: [6, 4.5] };
const WANT = {
  tribunal: { furniture: ['judge_bench', 'witness_box', 'dock', 'flag', 'table'], spots: ['judge', 'accused', 'witness', 'clerk'] },
  jail_cell: { furniture: ['bars', 'cot', 'cabinet', 'table'], spots: ['guard', 'warden'] },
  kitchen: { furniture: ['stove', 'counter', 'shelf', 'sink', 'crates'], spots: ['cook', 'sink'] },
  dining: { furniture: ['sideboard', 'table', 'chair'], spots: ['server', 'seat_head', 'seat_foot'] },
  balcony: { furniture: ['railing', 'bushes', 'trolley'], spots: ['view'] },
};
const build = (k, seed = 11) => buildInterior(k, { w: ROOMS[k][0], d: ROOMS[k][1], h: 3.4 }, {}, seed);

test('each game room at its game size has its pieces and stations', () => {
  for (const [k, want] of Object.entries(WANT)) {
    const r = build(k), kinds = new Set(r.furniture.map((f) => f.kind)), names = new Set(r.spots.map((s) => s.name));
    for (const f of want.furniture) assert.ok(kinds.has(f), `${k}: a ${f}`);
    for (const s of want.spots) assert.ok(names.has(s), `${k}: the ${s} station`);
  }
});

test('every game room has a hiding place: a wardrobe or screen with a hide spot people can reach', () => {
  for (const k of Object.keys(ROOMS)) {
    const r = build(k), hides = r.spots.filter((s) => s.verb === 'hide');
    assert.ok(hides.length >= 1, `${k}: a hiding spot`);
    for (const h of hides) {
      const at = h.seat ?? h, dist = (f) => Math.hypot(Math.max(f.box.minX - at.x, 0, at.x - f.box.maxX), Math.max(f.box.minZ - at.z, 0, at.z - f.box.maxZ));
      const near = r.furniture.filter((f) => f.kind === 'wardrobe' || f.kind === 'screen').sort((a, b) => dist(a) - dist(b))[0];
      assert.ok(near && dist(near) < 0.8, `${k}: ${h.name} is beside a wardrobe or screen (${near ? dist(near).toFixed(2) : 'none'} m)`);
      const inside = h.x > -ROOMS[k][0] / 2 && h.x < ROOMS[k][0] / 2 && h.z > -ROOMS[k][1] / 2 && h.z < ROOMS[k][1] / 2;
      assert.ok(inside, `${k}: ${h.name} is in the room`);
    }
  }
  assert.ok(defaultVerbs({ furniture: kit1924.furnitureVerbs }).kinds().includes('wardrobe'), 'wardrobes offer Hide');
});

test('new pieces are solid, inside the walls and clear of each other; the same seed gives the same room', () => {
  for (const k of Object.keys(ROOMS)) {
    const r = build(k), [w, d] = ROOMS[k];
    for (const f of r.furniture.filter((x) => ['wardrobe', 'screen', 'cabinet', 'sink', 'crates', 'trolley', 'flag'].includes(x.kind))) {
      assert.ok(f.box.minX >= -w / 2 && f.box.maxX <= w / 2 && f.box.minZ >= -d / 2 && f.box.maxZ <= d / 2, `${k}: ${f.kind} inside`);
      for (const g of r.furniture) if (g !== f && g.kind !== 'stairs') {
        const o = f.box.minX < g.box.maxX - 1e-6 && f.box.maxX > g.box.minX + 1e-6 && f.box.minZ < g.box.maxZ - 1e-6 && f.box.maxZ > g.box.minZ + 1e-6;
        assert.ok(!o, `${k}: ${f.kind} overlaps ${g.kind}`);
      }
    }
    assert.deepEqual(build(k).furniture.map((f) => f.box), r.furniture.map((f) => f.box), `${k}: deterministic`);
  }
  assert.ok(FINISH.wardrobe.h > 1.8, 'a wardrobe tall enough to stand in');
});

test('a shallow dining room gets a shorter table, not none', () => {
  const r = build('dining'), t = r.furniture.find((f) => f.kind === 'table');
  assert.ok(t && t.box.maxZ - t.box.minZ >= 0.9, 'a table');
  assert.ok(r.spots.filter((s) => s.name.startsWith('seat_')).length >= 6, 'room for the dinner');
});
