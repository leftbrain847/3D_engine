import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildInterior, registerInteriorKinds } from '../src/interiors.js';
import { shapePen } from '../src/shape_pen.js';
import { interiors } from '../kits/1924/index.js';
import { ART, FURNITURE_SLOTS, furnishRoom, hangPictures } from '../kits/street_1924/rooms/furniture.js';
import { ROOM_SURFACES } from '../kits/street_1924/rooms/index.js';

registerInteriorKinds(interiors.kinds, interiors);
const LIMIT = { triangles: 100000, over: 0.35, artKB: 200 }; // over: how far (m) anything may reach past the furniture's own footprints, below head height
for (const kind of Object.keys(interiors.kinds).filter((k) => k !== 'balcony')) test(`furniture: a furnished ${kind} has every piece, stays on its footprints and in its room`, () => {
  const room = buildInterior(kind, { w: 10, d: 8, h: 3.4 }, {}, 11), pen = shapePen(7), F = furnishRoom(pen, kind, room, { extras: false }); assert.deepEqual(F.missing, []); assert.equal(F.drawn, room.furniture.length);
  assert.ok(pen.triangles < LIMIT.triangles, `${pen.triangles}`); for (const s of Object.keys(pen.S)) assert.ok(FURNITURE_SLOTS[s], s);
  let out = 0, n = 0; for (const G of Object.values(pen.S)) for (let i = 0; i < G.p.length; i += 3) { const [x, y, z] = [G.p[i], G.p[i + 1], G.p[i + 2]]; n++; assert.ok(Number.isFinite(x + y + z) && y > -0.03 && y < 3.45 && Math.abs(x) < 5.05 && Math.abs(z) < 4.05, `${kind} ${x} ${y} ${z}`); if (!room.furniture.some((f) => x > f.box.minX - LIMIT.over && x < f.box.maxX + LIMIT.over && z > f.box.minZ - LIMIT.over && z < f.box.maxZ + LIMIT.over)) out++; } assert.equal(out, 0, `${out} of ${n} points stand where people walk`);
});
test('furniture: the same seed draws the same room; a skipped kind is left out', () => {
  const room = buildInterior('kitchen', { w: 8, d: 6, h: 3.4 }, {}, 11), draw = (o) => { const p = shapePen(7); furnishRoom(p, 'kitchen', room, o); return p; }; assert.deepEqual(draw().S.paint.p.slice(0, 900), draw().S.paint.p.slice(0, 900)); assert.ok(draw({ skip: new Set(['stove']) }).triangles < draw().triangles);
});
test('pictures and rugs: small files, every surface is known, each picture is on the sheet, a portrait takes its frame', () => {
  for (const u of [ART.pictures, ART.rug]) { const f = fileURLToPath(u); assert.ok(existsSync(f)); assert.ok(statSync(f).size < LIMIT.artKB * 1024); }
  for (const [x, y, w, h] of Object.values(ART.at)) assert.ok(x >= 0 && y >= 0 && x + w <= ART.size && y + h <= ART.size); for (const s of Object.values(FURNITURE_SLOTS)) if (s.tex && !s.tex.startsWith('art_')) assert.ok(ROOM_SURFACES.metres[s.tex], s.tex);
  const p = shapePen(1); hangPictures(p, { w: 8, d: 6, h: 3.4 }, { pictures: [{ wall: 'back', u: 0, kind: 'portrait', w: 0.8, h: 1 }], rugs: [{ x: 0, z: 0, w: 3, d: 2 }] }); assert.ok(p.S.art && p.S.rug && p.S.metal); assert.ok(p.S.art.u.every((v) => v >= 0 && v <= 0.5));
});

test('homes: variant "full" adds a wardrobe to hide in, a dresser, a washstand, a bookshelf and an armchair, and you can still walk in and reach every spot', async () => {
  const { townFindPath } = await import('../src/town_walk.js'); for (const [w, d] of [[6.8, 6], [7.2, 6.4], [8, 7]]) for (const seed of [3, 5, 8, 12, 21, 26]) { const r = buildInterior('home', { w, d, h: 3.4, variant: 'full' }, {}, seed), kinds = r.furniture.map((f) => f.kind); for (const k of ['bed', 'stove', 'table', 'wardrobe', 'dresser', 'washstand', 'bookshelf', 'armchair']) assert.ok(kinds.includes(k), `${k} ${w}x${d} ${seed}`); for (const n of ['stove', 'hide_clothes', 'armchair', 'table_a']) { const s = r.spots.find((q) => q.name === n); assert.ok(s, `${n} ${seed}`); assert.ok(townFindPath(r.walk.grid, r.door.inside, s), `${n} ${w}x${d} ${seed}`); } const pen = shapePen(seed); assert.deepEqual(furnishRoom(pen, 'home', r, { variant: 'full' }).missing, []); assert.ok(pen.triangles < LIMIT.triangles); }
  assert.ok(!buildInterior('home', { w: 8, d: 7, h: 3.4 }, {}, 3).furniture.some((f) => f.kind === 'armchair'), 'a plain home stays as it was');
});
