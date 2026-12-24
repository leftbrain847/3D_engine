// A castle's plan (which piece stands where, how built and how hit) and the view that keeps one packed mesh in step with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { planCastle, ringSides, castleLibrary, castleView, castlePen, PLAN, VIEW, bakeShade } from '../kits/castle/index.js';

const ring = (wall = 'stone', r = 28, o = {}) => ({ r, wall, gates: [0], hpMax: 100, hp: 2400, segs: new Array(24).fill(100), ...o });
const castle = (o = {}) => ({ x: 5, z: -3, rings: [ring()], buildings: [], town: {}, ...o });
const walls = (P) => P.filter((p) => p.make === 'wall'), box = (h) => (T, d, o) => ({ geometry: castlePen(d.shapePen, o).step(0).block('stone', 0, 0, 0, 2, h, 2).step(1).block('roof', 0, h, 0, 2, 1, 2).geometry(T) });
const view = () => { const lib = castleLibrary(THREE, { shapePen }, { house: box(3), tower: box(12), gatehouse: box(9) }); return castleView(THREE, lib, { material: new THREE.MeshBasicMaterial(), full: { house: 180, tower: 900 } }); };

test('plan: a ring is walls, corners and a gate that close all the way round, at the gate angle asked for', () => {
  for (const g of [0, 1.234, -2.5]) for (const r of [12, 20, 28, 45]) {
    const P = planCastle(castle({ rings: [ring('stone', r, { gates: [g] })] })), gate = P.find((p) => p.make === 'gate'); assert.equal(P.filter((p) => p.make === 'corner').length, ringSides(r));
    const a = Math.atan2(gate.x - 5, gate.z + 3); assert.ok(Math.abs(Math.sin((a - g) / 2)) < 1e-6, `gate at ${a}, asked ${g}`);
    for (const p of P) { const d = Math.hypot(p.x - 5, p.z + 3); assert.ok(Math.abs(d - r) < r * 0.08, /* a hexagon's corners stand 7% out */ `${p.make} at ${d}, ring ${r}`); }
  }
});
test('plan: a hole in the ring is a breached piece in that very place, and the walls beside it still meet it', () => {
  for (const hit of [5, 9, 14]) {
    const segs = new Array(24).fill(100); segs[hit] = 0; const whole = walls(planCastle(castle())), P = walls(planCastle(castle({ rings: [ring('stone', 28, { segs })] }))), holes = P.filter((p) => p.o.damage === 2), want = ((hit + 0.5) / 24) * Math.PI * 2;
    assert.ok(holes.length >= 1); let near = 9; for (const h of holes) { const a = Math.atan2(h.x - 5, h.z + 3); near = Math.min(near, Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want))) * 28); } assert.ok(near < 3.2, `hole ${near} m off`);
    const sum = (W) => W.reduce((t, p) => t + p.o.length, 0); assert.ok(Math.abs(sum(P) - sum(whole)) < 0.2, `${sum(P)} ${sum(whole)}`); assert.ok(P.every((p) => p.o.length > 0));
  }
});
test('plan: battered walls, a new wall rising where the old one stood, towers in a corner\'s place, a gatehouse for a gate', () => {
  assert.ok(walls(planCastle(castle({ rings: [ring('stone', 28, { segs: new Array(24).fill(50) })] }))).every((p) => p.o.damage === 1));
  const job = (done) => planCastle(castle({ rings: [ring('stakes', 16)], town: { work: [{ kind: 'wall', ring: 0, to: 'palisade', done }] } })), kinds = (P) => [...new Set(walls(P).map((p) => p.o.kind))].sort();
  assert.deepEqual(kinds(job(0.1)), ['palisade', 'stakes']); assert.deepEqual(kinds(job(0.6)), ['palisade']); assert.ok(walls(job(0.6)).every((p) => p.done === 0.6));
  const c = planCastle(castle()).find((p) => p.make === 'corner'), b = { kind: 'tower', x: c.x + 0.5, z: c.z, ry: 0, done: 1, hp: 900 }, P = planCastle(castle({ buildings: [b] })); assert.equal(P.filter((p) => p.make === 'corner').length, ringSides(28) - 1); assert.ok(P.some((p) => p.make === 'tower'));
  const g = planCastle(castle({ buildings: [{ kind: 'gatehouse', x: 5, z: 25, ry: 0, done: 1, hp: 1 }] })); assert.ok(!g.some((p) => p.make === 'gate')); const len = (Q) => walls(Q).reduce((t, p) => t + p.o.length, 0); assert.ok(len(g) < len(planCastle(castle())) - 4); assert.ok(g.some((p) => p.make === 'gatehouse'));
});
test('view: everything finished is one mesh; a building under way is its own, then joins it', () => {
  const v = view(), house = { kind: 'house', x: 9, z: 0, ry: 0.5, done: 0.5, hp: 90 }, c = castle({ buildings: [house] }); v.sync(c); while (!v.work(1)); assert.equal(v.level, VIEW.start);
  const meshes = () => v.group.children.filter((m) => m.visible); assert.equal(meshes().length, 1 + 2 + 1, 'packed, house and its scaffolding, the gate'); assert.ok(v.posts.length > 8); const packed = () => meshes()[0].geometry.drawRange.count, before = packed();
  house.done = 0.9; assert.equal(v.sync(c), false, 'progress alone does not repack'); house.done = 1; house.hp = 180; assert.equal(v.sync(c), true); while (!v.work(1)); assert.equal(meshes().length, 2); assert.ok(packed() > before, 'the house is in the packed mesh now');
  const P = v.group.children.find((m) => m.visible).geometry.attributes.position.array; assert.ok(P.every(Number.isFinite)); assert.equal(v.sync(c), false);
});
test('view: work stops at its time and carries on; levels change with distance without flicker; gates swing', () => {
  const v = view(); v.sync(castle()); let t = 0, n = 0; while (!v.work(1, () => (t += 0.6))) assert.ok(++n < 400); assert.ok(n > 3, 'spread over several frames');
  assert.equal(v.look(VIEW.near), 1); assert.equal(v.look(10), 0); assert.equal(v.look(VIEW.near), 0); assert.equal(v.look(400), 2); while (!v.work(5)); assert.equal(v.level, 2);
  const leaf = v.group.children.at(-1).children[0], shut = leaf.rotation.y; v.gate = 1; for (let i = 0; i < 100; i++) v.update(0.05); assert.ok(Math.abs(leaf.rotation.y - shut) > 1); v.dispose();
});
test('view: a breach swaps the wall, and the packed mesh is reused, not rebuilt from nothing', () => {
  const v = view(), c = castle(); v.sync(c); while (!v.work(9)); const G = v.group.children.find((m) => m.visible).geometry, n = v.triangles; c.rings[0].segs[8] = 0; assert.equal(v.sync(c), true); while (!v.work(9)); assert.equal(v.group.children.find((m) => m.visible).geometry, G); assert.notEqual(v.triangles, n); assert.ok(PLAN.hole.min > 0);
});
test('view: a gatehouse lets its bridge down, lifts its portcullis, and the chains reach the bridge', () => {
  const v = castleView(THREE, castleLibrary(THREE, { shapePen }), { material: new THREE.MeshBasicMaterial() }), b = { kind: 'gatehouse', x: 5, z: 25, ry: 0, done: 1, hp: 1400 }; v.sync(castle({ buildings: [b] })); while (!v.work(9));
  const frame = v.group.children.find((m) => m.children.length === 4), [bridge, grille, chain] = frame.children, up = bridge.rotation.x, low = grille.position.y; v.gate = 1; for (let i = 0; i < 60; i++) v.update(0.05); assert.ok(Math.abs(bridge.rotation.x - up) > 1); assert.ok(grille.position.y > low + 2);
  frame.updateMatrixWorld(true); const end = chain.localToWorld(new THREE.Vector3(0, 1, 0)), back = bridge.worldToLocal(end.clone()); assert.ok(Math.abs(back.y - 0.14) < 0.02 && back.z > 3, `chain ends at ${back.toArray()}`);
});
test('makers: every building the game can hold is drawn, at every level and state, inside the limit for a phone', () => {
  const lib = castleLibrary(THREE, { shapePen }), kinds = ['yurt', 'tent', 'house', 'well', 'granary', 'market', 'barracks', 'range', 'stables', 'workshop', 'elephant_yard', 'watchtower', 'tower', 'gatehouse', 'keep', 'great'];
  for (const make of kinds) for (const level of [0, 1, 2]) for (const damage of [0, 1, 2]) { const g = lib.get({ make, o: { damage, seed: 2 } }, level).geometry; assert.ok(g.index.count > 90, `${make} ${level} ${damage}`); assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.equal(g.userData.steps.at(-1), g.index.count); }
});
test('view: a full stone castle stays under its budget at each level', () => {
  const B = (kind, x, z) => ({ kind, x, z, ry: 0, done: 1, hp: 1 }), a = (i, r) => [Math.sin((i + 0.5) * Math.PI / 4) * r, Math.cos((i + 0.5) * Math.PI / 4) * r], c = { x: 0, z: 0, rings: [ring()], town: { great: 1 }, buildings: [B('keep', 0, -4), B('gatehouse', 0, 28), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => B('tower', ...a(i, 29))), ...[0, 1, 2, 3, 4, 5].map((i) => B('house', ...a(i, 19))), B('market', 8, 14), B('barracks', -9, 14), B('stables', 15, 0), B('workshop', -16, 0), B('well', 0, 12)] };
  for (const [d, most] of [[10, 160000], [70, 52000], [500, 8000]]) { const v = view(); const w = castleView(THREE, castleLibrary(THREE, { shapePen }), { material: new THREE.MeshBasicMaterial() }); v.dispose(); w.look(d); w.sync(c); while (!w.work(99)); assert.ok(w.triangles < most, `${w.triangles} triangles at ${d} m, limit ${most}`); assert.ok(w.group.children.filter((m) => m.visible).length <= 3); }
});
test('shade: under a roof and in a corner it is darker than out in the open, and the numbers stay in range', () => {
  const g = castlePen(shapePen, { level: 1 }).block('stone', 0, 0, 0, 4, 3, 4).block('roof', 0, 3.4, 0, 9, 0.2, 9).block('stone', 14, 0, 0, 2, 3, 2).geometry(THREE), P = g.attributes.position, C = g.attributes.paint, before = C.array.slice(); bakeShade(g);
  const at = (f) => { let s = 0, n = 0; for (let i = 0; i < P.count; i++) if (f(P.getX(i), P.getY(i), P.getZ(i))) { s += C.array[i * 4] / before[i * 4]; n++; } assert.ok(n); return s / n; };
  const under = at((x, y) => Math.abs(x) < 2.1 && y > 2.9 && y < 3.1), open = at((x, y) => x > 12 && y > 2.9), foot = at((x, y) => x > 12 && y < 0.1); assert.ok(under < open - 0.15, `${under} ${open}`); assert.ok(foot < open - 0.05, `${foot} ${open}`); assert.ok(open > 0.9); assert.ok(C.array.every((v, i) => (i % 4 === 3 ? v === before[i] : v <= before[i])));
});
test('view: a wall going up is one mesh that rises as a whole, then gives way to the packed one', () => {
  const v = view(), job = { kind: 'wall', ring: 0, to: 'stone', done: 0.4 }, c = castle({ rings: [ring('none')], town: { work: [job] } }), shown = () => v.group.children.filter((m) => m.visible && (m.geometry?.drawRange.count ?? 1) > 0); v.sync(c); while (!v.work(9));
  assert.equal(shown().length, 1); const P = shown()[0].geometry, top = () => { let y = -9; for (let i = 0; i < P.drawRange.count; i++) y = Math.max(y, P.attributes.position.getY(P.index.array[i])); return y; }, low = top(), n = v.triangles; assert.ok(P.index.array.slice(0, P.drawRange.count).every((i) => i < P.attributes.position.count));
  job.done = 0.8; v.sync(c); v.work(9); assert.ok(v.triangles > n && top() > low, `${top()} ${low}`); c.rings[0] = ring(); c.town.work = []; v.sync(c); while (!v.work(9)); assert.equal(shown().length, 2, 'packed wall and its gate'); assert.ok(v.posts.length > 8);
});
test('view: scaffolding stands round a building while it goes up and is gone when it is done', () => {
  const v = castleView(THREE, castleLibrary(THREE, { shapePen }), { material: new THREE.MeshBasicMaterial() }), h = { kind: 'house', x: 6, z: 2, ry: 0.4, done: 0.5, hp: 90 }, c = castle({ rings: [], buildings: [h] }), shown = () => v.group.children.filter((m) => m.visible); v.sync(c); while (!v.work(9)); assert.equal(shown().length, 2);
  h.done = 1; v.sync(c); while (!v.work(9)); assert.equal(shown().length, 1); v.dispose();
});
