// kits/1924/props.js: every prop builds, stays inside its configured size, keeps to the phone budget, shares
// geometry and materials, and dispose frees them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROPS, PROP_NAMES, buildProp, disposeProp, propStats } from '../kits/1924/props.js';
import { kit1924 } from '../kits/1924/index.js';

const WANT = ['stash_crate', 'closet', 'bushes', 'soup_pot', 'wine_glass', 'rifle', 'pistol', 'cell_key', 'frying_pan', 'poison_vial', 'firecracker',
  'sandbag_wall', 'checkpoint_barrier', 'sentry_box', 'flagpole', 'barbed_wire'];
const cost = (g) => { let draws = 0, tris = 0; g.traverse((o) => { if (o.isMesh) { draws++; tris += o.geometry.attributes.position.count / 3; } }); return { draws, tris }; };

test('the kit lists every 1924 prop, each with a size and colours', () => {
  assert.deepEqual([...PROP_NAMES].sort(), [...WANT].sort());
  assert.equal(kit1924.props.build, buildProp);
  for (const n of WANT) {
    assert.equal(PROPS[n].size.length, 3, n);
    for (const c of Object.values(PROPS[n].colors)) assert.match(c, /^#[0-9a-f]{6}$/i, n);
  }
});

test('each prop builds a group inside its configured size, with a footprint', () => {
  for (const n of WANT) {
    const g = buildProp(THREE, n), [w, h, d] = PROPS[n].size, b = new THREE.Box3().setFromObject(g), e = 1e-6;
    assert.ok(g.isGroup && g.children.length >= 1, n);
    assert.deepEqual(g.userData.prop.footprint, { w, d, h }, n);
    assert.ok(b.min.x >= -w / 2 - e && b.max.x <= w / 2 + e, `${n} x ${b.min.x}..${b.max.x}`);
    assert.ok(b.min.z >= -d / 2 - e && b.max.z <= d / 2 + e, `${n} z ${b.min.z}..${b.max.z}`);
    assert.ok(b.min.y >= -e && b.max.y <= h + e, `${n} y ${b.min.y}..${b.max.y}`);
    assert.ok(b.max.x - b.min.x > w * 0.7 && b.max.y - b.min.y > h * 0.7, `${n} fills most of its size`);
    for (const m of g.children) for (const v of m.geometry.attributes.normal.array) assert.ok(Number.isFinite(v), n);
    disposeProp(g);
  }
});

test('each prop keeps to the phone draw and triangle budget', () => {
  for (const n of WANT) {
    const g = buildProp(THREE, n), c = cost(g);
    assert.ok(c.draws <= PROPS.budget.draws, `${n} ${c.draws} draws`);
    assert.ok(c.tris <= PROPS.budget.tris, `${n} ${c.tris} tris`);
    disposeProp(g);
  }
});

test('copies share geometry and materials; colour overrides get their own material', () => {
  const a = buildProp(THREE, 'stash_crate'), b = buildProp(THREE, 'stash_crate'), c = buildProp(THREE, 'stash_crate', { colors: { wood: '#123456' } });
  assert.equal(a.children[0].geometry, b.children[0].geometry);
  assert.equal(a.children[0].material, b.children[0].material);
  assert.notEqual(a.children[0].material, c.children[0].material);
  assert.equal(c.children[0].material.color.getHexString(), '123456');
  for (const g of [a, b, c]) disposeProp(g);
});

test('dispose frees shared geometry and materials when the last copy goes; twice is safe', () => {
  const before = propStats();
  const gs = WANT.map((n) => buildProp(THREE, n));
  assert.equal(propStats().live, before.live + WANT.length);
  let freed = 0; const g0 = gs[0].children[0].geometry; g0.addEventListener('dispose', () => freed++);
  disposeProp(gs[0]); disposeProp(gs[0]);
  assert.equal(freed, 1);
  for (const g of gs.slice(1)) disposeProp(g);
  assert.deepEqual(propStats(), before);
  assert.throws(() => buildProp(THREE, 'cannon'), /unknown prop/);
});
