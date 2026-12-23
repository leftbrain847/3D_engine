// The castle's plan: where something tall already stands beside a corner, the corner is a plain low join.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { planCastle, PLAN } from '../kits/castle/plan.js';
import { WALLS, castleCorner } from '../kits/castle/walls.js';

const castle = (buildings = [], wall = 'stone') => ({ x: 0, z: 0, rings: [{ r: 28, wall, gates: [0], hpMax: 100, hp: 100 }], buildings, town: {} });
const corners = (c) => planCastle(c).filter((p) => p.make === 'corner');
const B = (kind, x, z, done = 1) => ({ kind, x, z, ry: 0, done, hp: 100 });

test('a bare ring has no plain corners', () => assert.ok(corners(castle()).every((p) => p.o.plain === undefined)));
test('a finished tower a few metres off makes its corner a plain join; an unfinished or far one does not', () => {
  const c = corners(castle())[2], off = PLAN.join.near - 1, at = (b) => corners(castle([b])).find((p) => p.x === c.x && p.z === c.z);
  assert.equal(at(B('tower', c.x + off, c.z)).o.plain, true);
  assert.equal(at(B('tower', c.x + off, c.z, 0.5)).o.plain, undefined);
  assert.equal(at(B('tower', c.x + PLAN.join.near + 1, c.z)).o.plain, undefined);
  assert.equal(at(B('house', c.x + off, c.z)).o.plain, undefined);
});
test('corners beside a finished gatehouse are plain, those away from it are not', () => {
  const P = corners(castle([B('gatehouse', 0, 28)])), plain = P.filter((p) => p.o.plain);
  assert.ok(plain.length >= 2 && plain.length < P.length); for (const p of plain) assert.ok(Math.hypot(p.x, p.z - 28) < PLAN.join.near + PLAN.join.gate);
});
test('a plain stone join is flush with the wall top, a turreted one stands above it, at every level', () => {
  const S = WALLS.stone, flush = S.walk + S.parapet.sill;
  for (const level of [0, 1, 2]) {
    const top = (plain) => castleCorner(THREE, { shapePen }, { level, plain }).boundingBox.max.y;
    assert.ok(Math.abs(top(true) - flush) < 0.05, `level ${level}: ${top(true)}`); assert.ok(top(false) > flush + 0.8);
  }
});

test('plan: towers stand on every nth corner of a stone ring when asked, never beside the gate, never on wood, and hurt as the wall is', () => {
  const of = (wall, towers, segs) => planCastle({ x: 0, z: 0, rings: [{ r: 30, wall, gates: [0.7], hpMax: 100, hp: 2400, segs: segs ?? new Array(24).fill(100) }], buildings: [], town: {} }, { towers }), T = (P) => P.filter((p) => p.make === 'tower'), joins = (P) => P.filter((p) => p.make === 'tower' || p.make === 'corner').length;
  const none = of('stone', 0), two = of('stone', 2), gate = two.find((p) => p.make === 'gate'); assert.equal(T(none).length, 0); assert.ok(T(two).length >= 4, `${T(two).length}`); assert.equal(joins(two), joins(none)); assert.equal(T(of('palisade', 2)).length, 0);
  for (const t of T(two)) assert.ok(Math.hypot(t.x - gate.x, t.z - gate.z) > 12); assert.ok(T(of('stone', 2, new Array(24).fill(0))).every((t) => t.o.damage === 2)); assert.ok(T(of('stone', 1)).length > T(two).length);
});
