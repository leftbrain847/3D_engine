import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import { buildInterior, interiorFor, seededRng, countStats, INTERIOR } from '../src/interiors.js';
import { defaultVerbs } from '../src/verbs.js';

const SIZES = [{ w: 8, d: 10, h: 3.4 }, { w: 4, d: 4, h: 2.6 }, { w: 14, d: 22, h: 6 }, { w: 6, d: 12, h: 3, floors: 2 }];
const CASES = [];
for (const kind of INTERIOR.kinds) for (const s of SIZES) for (const variant of kind === 'office' ? [null, 'bank', 'precinct', 'newspaper'] : [null]) CASES.push({ kind, spec: { ...s, variant } });
const label = (c) => `${c.kind}${c.spec.variant ? `/${c.spec.variant}` : ''} ${c.spec.w}x${c.spec.d}`;
const inside = (p, b, eps = 1e-6) => p.x > b.minX + eps && p.x < b.maxX - eps && p.z > b.minZ + eps && p.z < b.maxZ - eps;

test('every kind builds without a DOM and fills the group', () => {
  assert.equal(typeof document, 'undefined');
  for (const c of CASES) {
    const r = buildInterior(c.kind, c.spec, {}, 3);
    assert.ok(r.group.children.length > 5, label(c));
    for (const name of ['floor', 'ceiling', 'wall_front', 'wall_back', 'wall_left', 'wall_right']) assert.ok(r.group.getObjectByName(name), `${label(c)} ${name}`);
  }
});

test('bounds are inside the walls and the door is on the front wall', () => {
  for (const c of CASES) {
    const r = buildInterior(c.kind, c.spec, {}, 3), ix = r.size.w / 2 - INTERIOR.wall, iz = r.size.d / 2 - INTERIOR.wall;
    for (const b of r.bounds) { assert.ok(b.minX > -ix && b.maxX < ix && b.minZ > -iz && b.maxZ < iz, label(c)); assert.ok(b.minX < b.maxX && b.minZ < b.maxZ); }
    assert.ok(Math.abs(r.door.z - iz) < 1e-9, `${label(c)} door on the wall plane`);
    assert.ok(r.door.x - r.door.width / 2 > -ix && r.door.x + r.door.width / 2 < ix, `${label(c)} door within the wall`);
    assert.ok(Math.abs(r.door.heading - Math.PI) < 1e-9, 'door faces into the room');
    assert.ok(inside(r.door.inside, r.bounds[0]), `${label(c)} door's inside point is on the floor`);
    // the door gap is really open: no wall geometry at door height in the gap
    const wall = r.group.getObjectByName('wall_front').geometry; wall.computeBoundingBox();
    const pos = wall.attributes.position; let inGap = 0;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); if (Math.abs(x - r.door.x) < r.door.width / 2 - 0.01 && y < r.door.height - 0.01) inGap++; }
    assert.equal(inGap, 0, `${label(c)} wall vertices in the door gap`);
  }
});

test('spots are inside bounds, outside furniture, with a known verb', () => {
  for (const c of CASES) {
    const r = buildInterior(c.kind, c.spec, {}, 3);
    for (const s of r.spots) {
      assert.ok(INTERIOR.verbs.includes(s.verb), `${label(c)} ${s.name} verb ${s.verb}`);
      assert.ok(inside(s, r.bounds[0], -1e-6), `${label(c)} ${s.name} in bounds`);
      for (const f of r.furniture) if (s.y < f.top - 1e-6) assert.ok(!inside(s, f.box), `${label(c)} ${s.name} inside ${f.kind}`);
      assert.ok(Number.isFinite(s.heading));
    }
    assert.equal(new Set(r.spots.map((s) => s.name)).size, r.spots.length, `${label(c)} spot names unique`);
  }
});

test('each kind at a typical size has the spots its people need', () => {
  const need = { shop: ['serve', 'shop'], diner: ['serve', 'sit', 'work'], bar: ['serve', 'drink', 'sit', 'stand'], office: ['work'], home: ['sleep', 'sit', 'work'], church: ['pray', 'stand'], workshop: ['work'] };
  for (const [kind, verbs] of Object.entries(need)) {
    const r = buildInterior(kind, { w: 8, d: 10, h: 3.4 }, {}, 11), have = new Set(r.spots.map((s) => s.verb));
    for (const v of verbs) assert.ok(have.has(v), `${kind} has a ${v} spot`);
  }
  const bank = buildInterior('office', { w: 8, d: 10, h: 3.4, variant: 'bank' }, {}, 11);
  assert.ok(bank.spots.some((s) => s.name.startsWith('teller_')), 'bank has tellers');
  assert.ok(bank.furniture.some((f) => f.kind === 'counter'), 'bank has a teller counter');
});

test('seat spots point at their seat; furniture kinds have verbs', () => {
  const r = buildInterior('diner', { w: 8, d: 10, h: 3.4 }, {}, 5), verbs = defaultVerbs();
  const sit = r.spots.filter((s) => s.verb === 'sit');
  assert.ok(sit.length && sit.every((s) => s.seat && Math.hypot(s.seat.x - s.x, s.seat.z - s.z) < 1.2));
  for (const k of ['stool', 'bench', 'counter']) assert.ok(verbs.menuFor({ id: 1 }, { kind: k }).length, k);
  assert.deepEqual(verbs.menuFor({ id: 1 }, { kind: 'chair', taken: true }), []);
});

test('the same seed builds the same room; another seed may differ', () => {
  const sig = (r) => {
    let s = JSON.stringify([r.spots, r.furniture, r.door, r.bounds]);
    r.group.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position.array; let h = 0; for (let i = 0; i < p.length; i += 7) h = (h * 31 + Math.round(p[i] * 1000)) | 0; s += `${o.name}:${h}:${o.count ?? 1};`; if (o.isInstancedMesh) s += Array.from(o.instanceMatrix.array.slice(0, 64)).map((v) => v.toFixed(4)).join(','); } });
    return s;
  };
  for (const kind of INTERIOR.kinds) {
    const spec = { w: 9, d: 12, h: 3.5 };
    assert.equal(sig(buildInterior(kind, spec, {}, 42)), sig(buildInterior(kind, spec, {}, 42)), kind);
    assert.equal(sig(buildInterior(kind, spec, {}, seededRng(42))), sig(buildInterior(kind, spec, {}, 42)), `${kind} rng fn = seed`);
  }
  const a = sig(buildInterior('shop', { w: 9, d: 12 }, {}, 1)), b = sig(buildInterior('shop', { w: 9, d: 12 }, {}, 2));
  assert.notEqual(a, b, 'shop goods vary by seed');
});

test('triangles stay under the per-kind phone budget; lights under the device budget', () => {
  for (const c of CASES) {
    const r = buildInterior(c.kind, { ...c.spec, device: 'phone' }, {}, 9);
    assert.ok(r.stats.tris <= INTERIOR.tris[c.kind], `${label(c)} ${r.stats.tris} tris`);
    assert.equal(r.stats.tris, countStats(r.group).tris);
    assert.ok(r.lights.filter((l) => l.light).length <= INTERIOR.budget.phone.lights, `${label(c)} lights`);
    assert.ok(r.lights.length >= 1, `${label(c)} has a fixture`);
  }
  const desk = buildInterior('bar', { w: 14, d: 22, h: 4, device: 'desktop' }, {}, 9);
  assert.equal(desk.lights.filter((l) => l.light).length, INTERIOR.budget.desktop.lights);
});

test('game materials are used by slot; missing slots fall back to default', async () => {
  const THREE = await import('three');
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b }), def = new THREE.MeshStandardMaterial();
  const r = buildInterior('diner', { w: 8, d: 10 }, { wood, default: def }, 1);
  const mats = new Set(); r.group.traverse((o) => { if (o.isMesh) mats.add(o.material); });
  assert.ok(mats.has(wood) && mats.has(def));
  assert.equal(mats.size, 2);
});

test('stairs appear for a second floor when they fit', () => {
  const r = buildInterior('home', { w: 6, d: 12, h: 3, floors: 2 }, {}, 1);
  const st = r.furniture.find((f) => f.kind === 'stairs');
  assert.ok(st && st.up && st.up.y === 3);
  assert.ok(!buildInterior('home', { w: 6, d: 12, h: 3 }, {}, 1).furniture.some((f) => f.kind === 'stairs'));
});

test('interiorFor maps place tags to kinds', () => {
  assert.equal(interiorFor({ props: ['food'] }).kind, 'diner');
  assert.equal(interiorFor({ props: ['leisure'] }).kind, 'bar');
  assert.equal(interiorFor({ props: ['home'] }).kind, 'home');
  assert.equal(interiorFor({ props: ['faith'] }).kind, 'church');
  assert.equal(interiorFor({ props: ['work'] }).kind, 'workshop');
  assert.deepEqual(interiorFor({ name: 'First National Bank' }), { kind: 'office', variant: 'bank' });
  assert.equal(interiorFor({}).kind, 'shop');
  assert.throws(() => buildInterior('castle', {}, {}, 1), /unknown interior kind/);
});
