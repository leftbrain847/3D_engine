// Stepping stone: the flat top matches the slab exactly, nothing pokes outside the footprint or above the top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPPING_STONE, steppingStoneGeometry, steppingStone, stoneFootprint, steppingStoneMaterial, disposeSteppingStones, steppingStoneCacheInfo } from '../src/stepping_stone.js';
import * as engine from '../src/index.js';

const EPS = 1e-6;
const slabAt = (cu, cz, y, w = 0.7, d = 0.7) => ({ x0: cu - w / 2, x1: cu + w / 2, z0: cz - d / 2, z1: cz + d / 2, y });
const tris = (g) => g.index.count / 3;

test('config shape and exports', () => {
  assert.equal(STEPPING_STONE.footprint, 0.7);
  for (const k of ['thickness', 'bevel', 'rings', 'chip', 'tint', 'texture', 'crumble', 'variants', 'color', 'roughness']) assert.ok(k in STEPPING_STONE, k);
  assert.equal(typeof engine.steppingStone, 'function');
  assert.ok(STEPPING_STONE.texture.size <= 128);
});

test('tomb slab: every vertex inside the footprint and at or below the top; top face exact', () => {
  for (const crumble of [false, true]) for (let seed = 0; seed < 12; seed++) {
    const s = slabAt(3.4, -1.15, 0.85);
    const m = steppingStone(s, { seed, crumble }), f = stoneFootprint(m);
    assert.ok(f.x0 >= s.x0 - EPS && f.x1 <= s.x1 + EPS && f.z0 >= s.z0 - EPS && f.z1 <= s.z1 + EPS, 'inside the rectangle');
    assert.ok(f.top <= s.y + EPS && f.top >= s.y - EPS, 'top at slab.y');
    // the top face fills the rectangle edge to edge
    assert.ok(Math.abs(f.topFace.x0 - s.x0) < EPS && Math.abs(f.topFace.x1 - s.x1) < EPS && Math.abs(f.topFace.z0 - s.z0) < EPS && Math.abs(f.topFace.z1 - s.z1) < EPS);
    assert.ok(f.bottom < s.y - 0.3 && f.bottom > s.y - 0.5);
  }
});

test('the four corners are vertices of the flat top face', () => {
  const s = slabAt(0.35, 0.35, 1.2), m = steppingStone(s, { seed: 3 }), p = m.geometry.attributes.position;
  for (const [x, z] of [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]]) {
    let found = false;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) + m.position.x - x) < EPS && Math.abs(p.getZ(i) + m.position.z - z) < EPS && Math.abs(p.getY(i) + m.position.y - s.y) < EPS) found = true;
    assert.ok(found, `corner ${x},${z}`);
  }
});

test('top face is flat: all top vertices at exactly y, normals straight up, and it faces up', () => {
  const g = steppingStoneGeometry({ seed: 2 }), p = g.attributes.position, n = g.attributes.normal;
  let top = 0;
  for (let i = 0; i < p.count; i++) if (n.getY(i) === 1) { top++; assert.equal(p.getY(i), 0); }
  assert.ok(top >= 4 + 1);
  // geometric winding agrees with the stored normals on every triangle (nothing inside out)
  const ix = g.index.array;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
    const e1 = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)], e2 = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const dot = fn[0] * (n.getX(a) + n.getX(b) + n.getX(c)) + fn[1] * (n.getY(a) + n.getY(b) + n.getY(c)) + fn[2] * (n.getZ(a) + n.getZ(b) + n.getZ(c));
    assert.ok(dot > 0, `triangle ${t / 3} faces outward`);
  }
});

test('non-square slabs keep their exact footprint', () => {
  for (const [w, d] of [[1.4, 0.7], [0.7, 1.9], [0.5, 0.5], [2.2, 0.4]]) for (const seed of [0, 1, 5]) {
    const s = slabAt(-2, 4, -0.3, w, d), m = steppingStone(s, { seed }), f = stoneFootprint(m);
    assert.ok(f.x0 >= s.x0 - EPS && f.x1 <= s.x1 + EPS && f.z0 >= s.z0 - EPS && f.z1 <= s.z1 + EPS);
    assert.ok(Math.abs(f.topFace.x0 - s.x0) < EPS && Math.abs(f.topFace.x1 - s.x1) < EPS && Math.abs(f.topFace.z0 - s.z0) < EPS && Math.abs(f.topFace.z1 - s.z1) < EPS);
    assert.ok(Math.abs(f.top - s.y) < EPS);
  }
});

test('seed variants differ but stay inside; same seed is cached; seeds wrap to the variant count', () => {
  const a = steppingStoneGeometry({ seed: 0 }), b = steppingStoneGeometry({ seed: 1 });
  assert.notDeepEqual(Array.from(a.attributes.position.array), Array.from(b.attributes.position.array));
  assert.equal(steppingStoneGeometry({ seed: 0 }), a);
  assert.equal(steppingStoneGeometry({ seed: STEPPING_STONE.variants }), a);
  disposeSteppingStones();
  for (let i = 0; i < 50; i++) steppingStoneGeometry({ seed: i });
  assert.equal(steppingStoneCacheInfo().geometries, STEPPING_STONE.variants, 'one footprint caches only the variants');
});

test('40 stones share one geometry set and one material', () => {
  const ms = Array.from({ length: 40 }, (_, i) => steppingStone(slabAt(i * 1.2, 0, 0), { seed: i }));
  assert.equal(new Set(ms.map((m) => m.material)).size, 1);
  assert.ok(new Set(ms.map((m) => m.geometry)).size <= STEPPING_STONE.variants);
  const c = steppingStone(slabAt(0, 0, 0), { crumble: true });
  assert.notEqual(c.material, ms[0].material);
});

test('triangle budget: at most 300 per stone', () => {
  for (const [w, d, cr] of [[0.7, 0.7, false], [0.7, 0.7, true], [2, 0.5, false]]) assert.ok(tris(steppingStoneGeometry({ w, d, crumble: cr })) <= 300);
});

test('no-DOM path: no textures, plain colours', () => {
  assert.equal(typeof document, 'undefined');
  const m = steppingStoneMaterial(false);
  assert.equal(m.map, null); assert.equal(steppingStoneCacheInfo().textures, 0);
  assert.equal(m.color.getHex(), STEPPING_STONE.color);
  assert.ok(steppingStoneMaterial(true).emissive.getHex() === STEPPING_STONE.crumble.emissive);
});

test('dispose frees everything and caches rebuild afterwards', () => {
  const g = steppingStoneGeometry({ seed: 4 }), mat = steppingStoneMaterial(false);
  let gd = 0, md = 0; g.addEventListener('dispose', () => gd++); mat.addEventListener('dispose', () => md++);
  disposeSteppingStones();
  assert.equal(gd, 1); assert.equal(md, 1);
  assert.deepEqual(steppingStoneCacheInfo(), { geometries: 0, materials: 0, textures: 0 });
  assert.notEqual(steppingStoneGeometry({ seed: 4 }), g);
});

test('no underside or side face turns inward on square or 1:3 slabs, any seed, crumbling or not (review fix)', () => {
  for (const [w, d] of [[0.7, 0.7], [0.4, 1.2], [1.2, 0.4]]) for (const crumble of [false, true]) for (let seed = 0; seed < 16; seed++) {
    const g = steppingStoneGeometry({ w, d, seed, crumble }), p = g.attributes.position, ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
      const ys = [p.getY(a), p.getY(b), p.getY(c)], cy = (ys[0] + ys[1] + ys[2]) / 3;
      if (cy > -1e-9) continue; // the flat top is checked elsewhere
      const e1 = [p.getX(b) - p.getX(a), ys[1] - ys[0], p.getZ(b) - p.getZ(a)], e2 = [p.getX(c) - p.getX(a), ys[2] - ys[0], p.getZ(c) - p.getZ(a)];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const flatBottom = Math.max(...ys) - Math.min(...ys) < 1e-9;
      const out = flatBottom ? -fn[1] : fn[0] * (p.getX(a) + p.getX(b) + p.getX(c)) + fn[2] * (p.getZ(a) + p.getZ(b) + p.getZ(c));
      assert.ok(out >= 0, `${w}x${d} seed ${seed} crumble ${crumble} tri ${t / 3} faces inward`);
    }
  }
});

test('a zero or flipped footprint is an error, not NaN geometry', () => {
  assert.throws(() => steppingStoneGeometry({ w: 0, d: 0.7 }), /positive/);
  assert.throws(() => steppingStone({ x0: 1, x1: 0.3, z0: 0, z1: 0.7, y: 0 }), /positive/);
});
