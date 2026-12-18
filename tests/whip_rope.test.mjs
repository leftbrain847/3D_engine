import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WHIP_ROPE, whipAnchor, setAnchorHighlight, whipRope, updateWhipRope, disposeWhipRopes } from '../src/index.js';

const PRESETS = Object.keys(WHIP_ROPE.anchors);
const ring = WHIP_ROPE.rope.sides + 1;
const centre = (rope, i) => {
  const p = rope.geometry.attributes.position.array, n = WHIP_ROPE.rope.sides;
  let x = 0, y = 0, z = 0;
  for (let j = 0; j < n; j++) { const o = (i * ring + j) * 3; x += p[o]; y += p[o + 1]; z += p[o + 2]; }
  return { x: x / n, y: y / n, z: z / n };
};
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;

test('no DOM: builds with plain colours', () => {
  assert.equal(typeof document, 'undefined');
  const a = whipAnchor('post'), r = whipRope();
  assert.equal(a.userData.stone.material.map, null);
  assert.equal(r.material.map, null);
});

test('config shape and rope budget', () => {
  assert.deepEqual(PRESETS.sort(), ['post', 'ring_corbel']);
  assert.ok(WHIP_ROPE.rope.segments <= 16 && WHIP_ROPE.rope.sides === 4);
  assert.ok(WHIP_ROPE.rope.texture.size <= 128);
  const r = whipRope();
  assert.ok(r.geometry.index.count / 3 <= 16 * 4 * 2);
});

test('anchor: catch point at origin, ring around it, stone above, two draws', () => {
  for (const p of PRESETS) {
    const a = whipAnchor(p), ib = new THREE.Box3().setFromObject(a.userData.iron), sb = new THREE.Box3().setFromObject(a.userData.stone);
    const A = WHIP_ROPE.anchors[p];
    assert.ok(near(ib.min.y, -(A.ringRadius + A.ringTube), 6e-3), `${p} ring bottom ${ib.min.y}`);
    assert.ok(ib.min.x < -A.ringRadius && ib.max.x > A.ringRadius && ib.min.x > -0.25 && ib.max.x < 0.25);
    assert.ok(sb.min.y > 0.1, `${p} stone above the ring`);
    assert.ok(sb.max.y < 1.2 && sb.max.x - sb.min.x < 1.2 && sb.max.z - sb.min.z < 1.2, `${p} bounds`);
    assert.equal(a.children.length, 2);
    // nothing hangs below the ring: nothing under the origin to float on
    assert.ok(new THREE.Box3().setFromObject(a).min.y >= ib.min.y - 1e-6);
  }
  assert.throws(() => whipAnchor('nope'));
});

test('anchor presets share geometry and the stone material; iron material is per anchor', () => {
  const a = whipAnchor('ring_corbel'), b = whipAnchor('ring_corbel');
  assert.equal(a.userData.iron.geometry, b.userData.iron.geometry);
  assert.equal(a.userData.stone.material, b.userData.stone.material);
  assert.notEqual(a.userData.iron.material, b.userData.iron.material);
  assert.notEqual(whipAnchor('post').userData.iron.geometry, a.userData.iron.geometry);
});

test('highlight drives the glint between idle and active, clamped, no allocation of uniforms', () => {
  const G = WHIP_ROPE.glint, a = whipAnchor('post', { highlight: 0 }), u = a.userData.ironMaterial.userData.glint;
  assert.equal(u.value, G.idle);
  setAnchorHighlight(a, 1); assert.ok(near(u.value, G.active));
  setAnchorHighlight(a, 5); assert.ok(near(u.value, G.active));
  setAnchorHighlight(a, -2); assert.equal(u.value, G.idle);
  setAnchorHighlight(a, 0.5); assert.ok(near(u.value, (G.idle + G.active) / 2));
  assert.equal(a.userData.ironMaterial.userData.glint, u);
  assert.ok(near(whipAnchor('post', { highlight: 1 }).userData.ironMaterial.userData.glint.value, G.active));
  assert.equal(whipAnchor('post', { glint: false }).userData.ironMaterial.onBeforeCompile.toString().includes('uGlint'), false);
});

test('rope endpoints are exactly at from and to, for any sag', () => {
  const r = whipRope(), S = WHIP_ROPE.rope.segments;
  for (const [f, t, sag] of [[{ x: 0, y: 0, z: 0 }, { x: 3, y: 2, z: -1 }, 1], [{ x: -4, y: 1.5, z: 9 }, { x: 2, y: 3.2, z: 4 }, 2.5], [{ x: 1, y: 1, z: 1 }, { x: 1, y: 5, z: 1 }, 0]]) {
    updateWhipRope(r, f, t, { sag });
    const a = centre(r, 0), b = centre(r, S);
    for (const k of ['x', 'y', 'z']) { assert.ok(near(a[k], f[k]), `from ${k}`); assert.ok(near(b[k], t[k]), `to ${k}`); }
  }
});

test('sag is downward and scales with length and multiplier', () => {
  const r = whipRope(), S = WHIP_ROPE.rope.segments, mid = (L, sag) => {
    updateWhipRope(r, { x: 0, y: 5, z: 0 }, { x: L, y: 5, z: 0 }, { sag });
    return centre(r, S / 2);
  };
  const m2 = mid(2, 1), m6 = mid(6, 1);
  assert.ok(m2.y < 5 && m6.y < 5);
  assert.ok(near(5 - m2.y, WHIP_ROPE.rope.sagFrac * 2, 1e-4));
  assert.ok(near((5 - m6.y) / (5 - m2.y), 3, 1e-3), 'proportional to length');
  assert.ok(near(5 - mid(2, 2).y, 2 * (5 - m2.y), 1e-4), 'multiplier');
  assert.ok(near(mid(2, 0).y, 5, 1e-6), 'taut at 0');
  assert.ok(near(m2.x, 1) && near(m2.z, 0), 'sag is purely vertical on a level span');
  // slanted span: still below the chord, never above
  updateWhipRope(r, { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 0 });
  const c = centre(r, S / 2); assert.ok(c.y < 1.5, 'below the chord midpoint'); // offset is the chord-perpendicular part of down
  assert.ok(near((c.x - 2) * 4 + (c.y - 1.5) * 3, 0, 1e-5), 'offset is perpendicular to the chord');
  // hanging straight down: no sideways sag
  updateWhipRope(r, { x: 0, y: 5, z: 0 }, { x: 0, y: 2, z: 0 });
  const v = centre(r, S / 2); assert.ok(near(v.x, 0) && near(v.z, 0) && near(v.y, 3.5));
});

test('updateWhipRope reuses its buffers (no allocation) and stays finite', () => {
  const r = whipRope(), g = r.geometry;
  const arrs = ['position', 'normal', 'uv'].map((n) => g.attributes[n].array), idx = g.index.array, arc = r.userData.arc;
  const f = { x: 0, y: 0, z: 0 }, t = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 200; i++) {
    f.x = Math.sin(i) * 3; f.y = Math.cos(i * 0.7); f.z = i * 0.1; t.x = f.x + (i % 7) * 1.1; t.y = f.y + 3.2 - (i % 5); t.z = f.z - 2 + (i % 3);
    updateWhipRope(r, f, t, { sag: 1 + (i % 4) * 0.5 });
  }
  ['position', 'normal', 'uv'].forEach((n, k) => assert.equal(g.attributes[n].array, arrs[k]));
  assert.equal(g.index.array, idx); assert.equal(r.userData.arc, arc);
  const before = process.memoryUsage().heapUsed;
  for (let i = 0; i < 20000; i++) { f.x = i * 0.001; updateWhipRope(r, f, t); }
  assert.ok(process.memoryUsage().heapUsed - before < 4e6, 'heap growth during 20k updates');
});

test('very short, long, zero and vertical spans give no NaN; normals unit; uv density constant', () => {
  const r = whipRope(), g = r.geometry;
  const cases = [[0.2, 0, 0], [8, 0, 0], [0, 0, 0], [1e-6, 0, 0], [0, 8, 0], [0, -0.2, 0], [5, 5, 5], [100, 0, 0]];
  for (const [x, y, z] of cases) {
    updateWhipRope(r, { x: 1, y: 1, z: 1 }, { x: 1 + x, y: 1 + y, z: 1 + z }, { sag: 3 });
    for (const n of ['position', 'normal', 'uv']) for (const v of g.attributes[n].array) assert.ok(Number.isFinite(v), `${n} at ${x},${y},${z}`);
    const nr = g.attributes.normal.array;
    for (let i = 0; i < nr.length; i += 3) assert.ok(near(Math.hypot(nr[i], nr[i + 1], nr[i + 2]), 1, 1e-4));
    assert.ok(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius > 0);
  }
  const vEnd = (L) => { updateWhipRope(r, { x: 0, y: 0, z: 0 }, { x: L, y: 0, z: 0 }, { sag: 0 }); return g.attributes.uv.array[(WHIP_ROPE.rope.segments * ring) * 2 + 1]; };
  assert.ok(near(vEnd(4) / vEnd(0.5), 8, 1e-3), 'texture repeats per metre, not per span');
  assert.ok(near(vEnd(1), 1 / WHIP_ROPE.rope.texPeriod, 1e-3));
});

test('bounding sphere contains the whole rope', () => {
  const r = whipRope(), g = r.geometry, p = g.attributes.position.array;
  updateWhipRope(r, { x: -3, y: 4, z: 1 }, { x: 4, y: 1, z: 6 }, { sag: 2 });
  const c = g.boundingSphere.center;
  for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i] - c.x, p[i + 1] - c.y, p[i + 2] - c.z) <= g.boundingSphere.radius + 1e-6);
});

test('dispose frees geometry and materials and a later build works', () => {
  const a = whipAnchor('ring_corbel'), r = whipRope();
  let n = 0; const on = () => n++;
  a.userData.iron.geometry.addEventListener('dispose', on); a.userData.ironMaterial.addEventListener('dispose', on);
  a.userData.stone.material.addEventListener('dispose', on); r.geometry.addEventListener('dispose', on); r.material.addEventListener('dispose', on);
  disposeWhipRopes();
  assert.equal(n, 5);
  const b = whipAnchor('ring_corbel'); assert.notEqual(b.userData.iron.geometry, a.userData.iron.geometry);
  disposeWhipRopes();
});
