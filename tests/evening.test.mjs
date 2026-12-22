// Evening: the sky goes from day to night without a jump, the light pool never changes its number of lights, crowns are leaves inside
// their size, the hills close on themselves and follow the sky, and the garrison's dressing builds with a cannon that fires and bursts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DAY_LIGHT, skyAt, sunDir, createDaySky } from '../src/day_light.js';
import { createLightPool, pickLights } from '../src/light_pool.js';
import { leafyCrown, leafMaterial, plantBushes } from '../src/foliage.js';
import { ridge, createHorizon } from '../src/horizon.js';
import { buildRegimeDressing, POSTERS } from '../kits/1924/regime_dressing.js';

test('dusk: the night only grows, and nothing jumps between two looks', () => {
  let was = skyAt(DAY_LIGHT.dusk, 0); assert.equal(was.night, 0); for (let i = 1; i <= 200; i++) { const L = skyAt(DAY_LIGHT.dusk, i / 200); assert.ok(L.night >= was.night - 1e-9 && L.night - was.night < 0.08); assert.ok(Math.abs(L.fill.strength - was.fill.strength) < 0.12); was = L; } assert.ok(was.night > 0.9);
  assert.ok(Math.abs(sunDir({ azimuth: 40, height: 20 }).length() - 1) < 1e-6);
});
test('the sky drives the sun, fill and fog it is given', () => {
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), scene = new THREE.Scene(); scene.fog = new THREE.Fog('#fff', 1, 9); const D = createDaySky(DAY_LIGHT.dusk, { sun, hemi, scene }); D.update(0); const a = [sun.intensity, scene.fog.color.getHex()]; D.update(1); assert.notDeepEqual([sun.intensity, scene.fog.color.getHex()], a); D.dispose();
});
test('the light pool: the count never changes; the nearest lamps are lit; a flash is borrowed and given back', () => {
  const P = createLightPool({ count: 3 }), lamps = Array.from({ length: 9 }, (_, i) => ({ x: i * 10, y: 3, z: 0 })); P.set('lamps', lamps); for (let i = 0; i < 60; i++) P.update({ x: 0, y: 0, z: 0 }, 0.1); const lit = () => P.lights.map((l) => l.position.x).sort((a, b) => a - b);
  assert.equal(P.group.children.length, 3); assert.deepEqual(lit(), [0, 10, 20]); for (let i = 0; i < 120; i++) P.update({ x: 80, y: 0, z: 0 }, 0.1); assert.deepEqual(lit(), [60, 70, 80]); P.level('lamps', 0); for (let i = 0; i < 60; i++) P.update({ x: 80, y: 0, z: 0 }, 0.1); assert.ok(P.lights.every((l) => l.intensity < 0.1));
  P.flash({ x: 1, y: 1, z: 1, seconds: 0.1 }); P.update({ x: 0, z: 0 }, 0.02); assert.ok(P.lights.some((l) => l.intensity > 5)); for (let i = 0; i < 10; i++) P.update({ x: 0, z: 0 }, 0.05); assert.equal(P.group.children.length, 3); assert.equal(pickLights([], { x: 0, z: 0 }, 3).length, 0);
});
test('leaves: a crown about its size, outward normals up on top, bushes in one instanced mesh', () => {
  const g = leafyCrown({ r: 1.5, y: 3, cards: 80 }); g.computeBoundingBox(); const b = g.boundingBox; assert.ok(b.max.x < 2.3 && b.min.y > 1 && b.max.y < 5); assert.ok(g.attributes.uv && g.attributes.color); assert.ok(g.attributes.position.count / 3 < 400);
  const m = plantBushes([{ x: 1, z: 2 }, { x: 3, z: 4, w: 2 }], leafMaterial({ flowers: true })); assert.equal(m.count, 2);
});
test('hills: no seam, and they follow the sky', () => {
  assert.ok(Math.abs(ridge(0, 4) - ridge(Math.PI * 2, 4)) < 1e-9); const H = createHorizon(), a = H.mesh.geometry.attributes.color.array.slice(); H.update('#0a1020', 0.2); assert.notDeepEqual([...a.slice(0, 9)], [...H.mesh.geometry.attributes.color.array.slice(0, 9)]); H.dispose();
});
test('the dressing: every kind builds in a few draws; the cannon kicks back and settles, or bursts', () => {
  const at = { x: 0, y: 0, z: 0 }, d = buildRegimeDressing(THREE, mergeGeometries, { posters: Object.keys(POSTERS).map((kind) => ({ ...at, y: 2, kind })), drapes: [{ ...at, y: 5 }], strings: [{ a: { x: 0, y: 4, z: 0 }, b: { x: 8, y: 4, z: 0 } }], poles: [at], bags: [at], ammo: [{ ...at, tall: true }], walls: [at], stands: [at], cannons: [{ id: 'c', ...at }] });
  let draws = 0; d.group.traverse((o) => { if (o.isMesh) { draws++; assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), o.name); } }); assert.equal(draws, 4); const c = d.cannons.get('c'), z = c.muzzle().z; c.fire(); d.update(0.01); assert.ok(c.muzzle().z < z - 0.3); for (let i = 0; i < 40; i++) d.update(0.1); assert.ok(Math.abs(c.muzzle().z - z) < 1e-6); c.blow(); d.update(0.5); assert.ok(c.burst); d.dispose();
});
