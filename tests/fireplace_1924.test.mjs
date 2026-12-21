// kits/1924/fireplace.js: the fireplace builds (masonry, a flame from src/flame.js, one room light), keeps to its
// budget, rooms reserve a spot for it on request, and dispose frees everything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as flames from '../src/flame.js';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';
import { FIREPLACE, buildFireplace, fireplaceFootprint } from '../kits/1924/fireplace.js';

useKit(kit1924);
import { buildInterior } from '../src/interiors.js';

test('a fireplace has a hearth, a mantel, a chimney breast, a flame and a light', () => {
  const fp = buildFireplace(THREE, flames);
  assert.equal(kit1924.fireplace.build, buildFireplace);
  for (const n of ['fireplace_brick', 'fireplace_stone', 'fireplace_wood', 'fireplace_soot', 'fireplace_fire']) assert.ok(fp.group.getObjectByName(n), n);
  assert.ok(fp.flame.getObjectByName('flame_body'), 'flame from flame.js');
  assert.equal(fp.flame.parent, fp.group);
  assert.ok(fp.light?.isPointLight && fp.light.parent === fp.group, 'one room light');
  assert.equal(flames.flameStats().roomLights >= 1, true);
  // the fire sits inside the firebox, over the floor
  const b = new THREE.Box3(); fp.group.updateMatrixWorld(true);
  for (const n of ['fireplace_brick', 'fireplace_stone', 'fireplace_wood', 'fireplace_soot']) b.expandByObject(fp.group.getObjectByName(n));
  const F = fireplaceFootprint();
  assert.ok(b.max.x - b.min.x <= F.w + 1e-6 && b.max.z - b.min.z <= F.d + 1e-6 && b.max.y <= F.h + 1e-6, 'masonry inside the footprint');
  assert.deepEqual(fp.footprint, F);
  assert.ok(fp.flame.position.y >= 0 && fp.flame.position.y < FIREPLACE.opening.h && Math.abs(fp.flame.position.x) < FIREPLACE.opening.w / 2);
  fp.dispose();
});

test('the masonry keeps to its budget; light: false gives no light', () => {
  const fp = buildFireplace(THREE, flames, { light: false });
  let draws = 0, tris = 0;
  for (const m of fp.group.children) if (m.isMesh && m.name.startsWith('fireplace_')) { draws++; tris += m.geometry.attributes.position.count / 3; }
  assert.ok(draws <= FIREPLACE.budget.draws && tris <= FIREPLACE.budget.tris, `${draws} draws ${tris} tris`);
  assert.equal(fp.light, null);
  fp.dispose();
});

test('dispose frees the flame, the light and the masonry; twice is safe', () => {
  const before = flames.flameStats();
  const fp = buildFireplace(THREE, flames);
  assert.equal(flames.flameStats().live, before.live + 1);
  let freed = 0; fp.group.getObjectByName('fireplace_brick').geometry.addEventListener('dispose', () => freed++);
  fp.dispose(); fp.dispose();
  assert.equal(freed, 1);
  assert.deepEqual(flames.flameStats(), before);
  assert.equal(fp.group.children.length, 0);
});

test('kitchens and dining rooms reserve a fireplace on request, and not otherwise', () => {
  for (const kind of ['kitchen', 'dining']) {
    const r = buildInterior(kind, { w: 8, d: 10, h: 3.4, fireplace: true }, {}, 11), f = r.furniture.find((x) => x.kind === 'fireplace');
    assert.ok(f, `${kind} has a fireplace`);
    assert.ok(r.spots.some((s) => s.name === 'hearth'), `${kind} hearth spot`);
    assert.ok(!buildInterior(kind, { w: 8, d: 10, h: 3.4 }, {}, 11).furniture.some((x) => x.kind === 'fireplace'), `${kind} plain`);
    // a fireplace built at the record stands against the wall, inside the room
    const fp = buildFireplace(THREE, flames, { h: 3.4 }); fp.group.position.set(f.x, 0, f.z); fp.group.rotation.y = f.heading; fp.group.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(fp.group.getObjectByName('fireplace_brick'));
    assert.ok(b.min.x >= -r.size.w / 2 && b.max.x <= r.size.w / 2, `${kind} inside the walls`);
    fp.dispose();
  }
});
