// Disposal audit: every builder's dispose() frees what it made (geometries, InstancedMesh buffers, lights, materials
// it created for that build alone) and leaves the game's materials and the shared plain caches alone.
// Counted with three's own 'dispose' events.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildInterior, INTERIOR } from '../src/interiors.js';
import { buildBuilding } from '../src/buildings.js';
import { buildTown } from '../src/towns.js';
import { releaseScene } from '../src/budget.js';

const dir = new URL('../kits/1924/presets/', import.meta.url);
const load = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
const index = JSON.parse(readFileSync(new URL('index.json', dir)));
const LIB = Object.fromEntries(index.building.map((n) => { const s = load(n); return [s.id, s]; }));
const KINDS = INTERIOR.kinds;

/** Everything disposable under the given groups, each with a listener counting its dispose events. */
function watch(...groups) {
  const fired = new Map(), all = { geometries: new Set(), instanced: new Set(), lights: new Set(), materials: new Set(), textures: new Set() };
  for (const g of groups) g.traverse((o) => {
    if (o.geometry) all.geometries.add(o.geometry);
    if (o.isInstancedMesh) all.instanced.add(o);
    if (o.isLight) all.lights.add(o);
    for (const m of [].concat(o.material || [])) { all.materials.add(m); for (const v of Object.values(m)) if (v?.isTexture) all.textures.add(v); }
  });
  for (const set of Object.values(all)) for (const x of set) { fired.set(x, 0); x.addEventListener('dispose', () => fired.set(x, fired.get(x) + 1)); }
  // lights send no 'dispose' event (their dispose() frees the shadow map), so count the calls instead
  for (const l of all.lights) { const own = l.dispose.bind(l); l.dispose = () => { fired.set(l, fired.get(l) + 1); own(); }; }
  const missed = (set) => [...set].filter((x) => !fired.get(x)).map((x) => x.name || x.type);
  return { all, fired, missed };
}

test('buildInterior dispose frees geometries, InstancedMeshes, lights and its own fallback material', () => {
  for (const kind of KINDS) {
    const r = buildInterior(kind, { w: 8, d: 10, h: 3.2 }, {}, 3), w = watch(r.group);
    assert.equal(typeof r.dispose, 'function', kind);
    assert.equal(w.all.textures.size, 0, `${kind}: the builder makes no textures`);
    r.dispose();
    assert.deepEqual(w.missed(w.all.geometries), [], `${kind}: geometries`);
    assert.deepEqual(w.missed(w.all.instanced), [], `${kind}: InstancedMeshes`);
    assert.deepEqual(w.missed(w.all.lights), [], `${kind}: lights`);
    const grey = [...w.all.materials].filter((m) => !m.emissive || m.emissive.getHex() === 0);
    assert.ok(grey.length >= 1 && grey.every((m) => w.fired.get(m) === 1), `${kind}: the room's own grey material freed once`);
    const lamp = [...w.all.materials].filter((m) => m.emissive && m.emissive.getHex() !== 0);
    assert.ok(lamp.every((m) => w.fired.get(m) === 0), `${kind}: the shared lamp material is kept`);
  }
});

test("buildInterior dispose leaves the game's materials alone", () => {
  const mine = new THREE.MeshStandardMaterial(), wood = new THREE.MeshStandardMaterial();
  const r = buildInterior('diner', { w: 8, d: 10, h: 3.2 }, { default: mine, wood }, 3), w = watch(r.group);
  r.dispose();
  assert.equal(w.fired.get(mine), 0); assert.equal(w.fired.get(wood) ?? 0, 0);
  assert.deepEqual(w.missed(w.all.geometries), []);
});

test("buildBuilding dispose frees geometries and InstancedMeshes, not the shared or the game's materials", () => {
  for (const n of index.building) {
    const b = buildBuilding(load(n), {}, 7, { device: 'phone' }), w = watch(b.group);
    assert.ok(w.all.instanced.size > 0, n); assert.equal(w.all.textures.size, 0, `${n}: no textures made`);
    b.dispose();
    assert.deepEqual(w.missed(w.all.geometries), [], `${n}: geometries`);
    assert.deepEqual(w.missed(w.all.instanced), [], `${n}: InstancedMeshes`);
    assert.ok([...w.all.materials].every((m) => w.fired.get(m) === 0), `${n}: shared plain materials kept for the next building`);
  }
  const mine = new THREE.MeshStandardMaterial(), b = buildBuilding(load('bank'), { default: mine }, 7, { device: 'phone' }), w = watch(b.group);
  b.dispose(); assert.equal(w.fired.get(mine), 0);
});

test('buildTown dispose frees the town and the building templates it built from', () => {
  const t = buildTown(load('main_street'), {}, null, { device: 'phone', library: LIB });
  const templates = [...new Set(t.placements.map((p) => p.template))];
  const w = watch(t.group, ...templates.map((tp) => tp.built.group));
  assert.equal(w.all.textures.size, 0);
  t.dispose();
  assert.deepEqual(w.missed(w.all.geometries), [], 'geometries');
  assert.deepEqual(w.missed(w.all.instanced), [], 'InstancedMeshes, in the town and in the templates');
  assert.ok([...w.all.materials].every((m) => w.fired.get(m) === 0), 'shared materials kept');
});

test('releaseScene also frees InstancedMesh buffers', () => {
  const scene = new THREE.Scene(), im = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
  scene.add(im); let n = 0; im.addEventListener('dispose', () => n++);
  releaseScene(scene); assert.equal(n, 1);
});
