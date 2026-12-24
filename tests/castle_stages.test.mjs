// What stands round a thing while it goes up: scaffolding for everything tall, within its triangle budget at each level, and buildings that are open inside until the roof is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { castleLibrary } from '../kits/castle/index.js';
import { buildingSite, wallSite, SITE } from '../kits/castle/site.js';
import { BUILDINGS } from '../kits/castle/buildings.js';

const d = { shapePen }, tris = (g) => g.index.count / 3, top = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };

test('stages: towers, gatehouse and keeps get scaffolding at every level, within budget and no taller than nine metres or so', () => {
  const lib = castleLibrary(THREE, d), most = [420, 200, 40];
  for (const kind of ['tower', 'watchtower', 'gatehouse', 'keep', 'great']) for (const level of [0, 1, 2]) {
    const g = lib.site(kind, level); assert.ok(g && tris(g) > 10 && tris(g) <= most[level], `${kind} level ${level}: ${g && tris(g)}`);
    assert.ok(top(g) <= SITE.tall * 1.04 && g.boundingBox.min.y < -1 && g.attributes.position.array.every(Number.isFinite), `${kind} level ${level}`);
    assert.equal(lib.site(kind, level), g, 'made once');
  }
});
test('stages: a round building\'s scaffold keeps the building budget', () => {
  for (const [kind, spec] of Object.entries(BUILDINGS).filter(([, s]) => s.round)) [250, 120, 0].forEach((most, level) => { const n = tris(buildingSite(THREE, d, { ...spec, level })); assert.ok(n <= most, `${kind} level ${level}: ${n}`); });
});
test('stages: a wall\'s scaffold stands behind the wall and climbs in two stages', () => {
  for (const level of [0, 1, 2]) {
    const g = wallSite(THREE, d, { length: 14, h: 7.2, level }), S = g.userData.steps; assert.equal(S.length, SITE.climb.steps); assert.equal(S.at(-1), g.index.count);
    assert.ok(S[0] > 0 && S[0] < g.index.count, 'a lower stage first'); assert.ok(top(g) > 6); assert.ok(g.boundingBox.max.z < -0.85, 'clear of the wall');
    if (level === 2) assert.ok(tris(g) <= 40, `${tris(g)}`);
  }
  assert.deepEqual(wallSite(THREE, d, { length: 9 }).attributes.position.array, wallSite(THREE, d, { length: 9 }).attributes.position.array);
});
