// The skyline kit: the light of an hour, a city that is the same every time and leaves the stadium room, and shaders that build without a screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStadium } from '../src/stadiums.js';
import { buildField } from '../src/fields.js';
import { SKYLINE, DAYLIGHT, CLOCK, daylightAt, sunAt, hourOf, hourFor, planCity, createAir, buildCity, farStadium } from '../kits/skyline/index.js';

test('every hour has a light, and it never jumps', () => {
  let was = daylightAt(0); const flat = (L) => [...L.zenith, ...L.horizon, L.lit, L.lamps, L.flood, L.room];
  for (let h = 0; h <= 24; h += 0.05) { const L = daylightAt(h); for (const v of [...flat(L), ...L.sun.dir, L.sunS]) assert.ok(Number.isFinite(v)); flat(L).forEach((v, i) => assert.ok(Math.abs(v - flat(was)[i]) < 0.12, `jump at ${h.toFixed(2)}`)); was = L; }
  assert.deepEqual(flat(daylightAt(0)), flat(daylightAt(24)));
});
test('named lights are what they say', () => {
  for (const n of Object.keys(DAYLIGHT)) assert.equal(daylightAt(n).name, n);
  assert.ok(daylightAt('night').lamps === 1 && daylightAt('day').lamps === 0); assert.ok(daylightAt('dusk').flood > 0.9, 'floodlights are on at dusk'); assert.throws(() => hourFor('teatime')); assert.throws(() => daylightAt(NaN));
  assert.equal(hourOf(new Date(2026, 0, 1, 18, 30)), 18.5);
});
test('the sun is up by day, sets ahead of the window and gives nothing from under the horizon', () => {
  assert.ok(sunAt(12).el > 45); assert.ok(Math.abs(sunAt(CLOCK.sun.set).el) < 0.01); assert.ok(sunAt(18).dir[2] < -0.9); assert.ok(sunAt(7).dir[2] > 0, 'behind you in the morning');
  assert.ok(Math.abs(Math.hypot(...sunAt(15).dir) - 1) < 1e-9); assert.equal(daylightAt(19.2).sunS, 0);
});
test('the city is the same every time, has an outline, and keeps clear of the stadium and of us', () => {
  const a = planCity(), b = planCity(); assert.deepEqual(a.boxes, b.boxes); assert.ok(a.boxes.length > 3000 && a.boxes.length < 16000, `${a.boxes.length} boxes`);
  assert.ok(a.boxes.some((q) => q.y + q.h > SKYLINE.eye + 60), 'towers stand over the horizon'); assert.notDeepEqual(planCity(SKYLINE, 99).boxes, a.boxes);
  const [sx, sz] = SKYLINE.stadium.at; for (const q of a.boxes) { for (const v of [q.x, q.y, q.z, q.w, q.h, q.d]) assert.ok(Number.isFinite(v)); assert.ok(q.w > 0 && q.h > 0 && q.d > 0); const [x, z] = a.toWorld(q.x, q.z); assert.ok(Math.hypot(x - sx, z - sz) > 130, 'on the stadium'); assert.ok(Math.hypot(x, z) > 40, 'in our lap'); const [gx, gz] = a.toGrid(x, z); assert.ok(Math.abs(gx - q.x) + Math.abs(gz - q.z) < 1e-6); }
});
test('the city is one draw and its streets another; the stadium leaves shared materials alone', () => {
  const air = createAir(); air.set(daylightAt('dusk')); const city = buildCity(planCity(), air); assert.equal(city.group.children.length, 2); assert.equal(city.towers.count, city.plan.boxes.length); assert.equal(city.towers.geometry.index.count, 30);
  const s = farStadium(air, { engine: { buildStadium, buildField } }); s.set(daylightAt('dusk')); let seen = 0; s.group.traverse((o) => { if (o.isMesh && /^far_stadium/.test(o.material.name)) { seen++; assert.ok(o.material.customProgramCacheKey().includes('pit')); } }); assert.ok(seen >= 3, `${seen} copied materials`); s.dispose(); city.dispose(); air.dispose();
});
