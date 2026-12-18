import { test } from 'node:test';
import { PerformanceObserver } from 'node:perf_hooks';
import v8 from 'node:v8';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WHIP_ROPE, whipAnchor, setAnchorHighlight, whipRope, updateWhipRope, disposeWhipRopes, disposeWhipAnchor, disposeWhipRope, whipCacheSize } from '../src/index.js';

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
    assert.ok(near(ib.min.y, -2 * A.ringTube, 6e-3), `${p} bottom bar's underside is ${2 * A.ringTube} m under the catch point: ${ib.min.y}`);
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

test('updateWhipRope reuses its buffers and allocates nothing (no GC events over a long loop)', async () => {
  const r = whipRope(), g = r.geometry;
  const arrs = ['position', 'normal', 'uv'].map((n) => g.attributes[n].array), idx = g.index.array, arc = r.userData.arc;
  const f = { x: 0, y: 0, z: 0 }, t = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 200; i++) {
    f.x = Math.sin(i) * 3; f.y = Math.cos(i * 0.7); f.z = i * 0.1; t.x = f.x + (i % 7) * 1.1; t.y = f.y + 3.2 - (i % 5); t.z = f.z - 2 + (i % 3);
    updateWhipRope(r, f, t, { sag: 1 + (i % 4) * 0.5 });
  }
  ['position', 'normal', 'uv'].forEach((n, k) => assert.equal(g.attributes[n].array, arrs[k]));
  assert.equal(g.index.array, idx); assert.equal(r.userData.arc, arc);
  const opts = { sag: 1.2 };
  for (let i = 0; i < 5000; i++) { f.x = i * 0.001; updateWhipRope(r, f, t, opts); } // warm up the JIT so compiled code is not counted
  v8.setFlagsFromString('--expose-gc'); vm.runInNewContext('gc')(); // start from an empty young generation so earlier tests' garbage is not counted
  await new Promise((res) => setTimeout(res, 20));
  let gcs = 0;
  const obs = new PerformanceObserver((l) => { gcs += l.getEntries().length; });
  obs.observe({ entryTypes: ['gc'] });
  for (let i = 0; i < 400000; i++) { f.x = (i % 1000) * 0.001; updateWhipRope(r, f, t, opts); } // an injected Vector3 + array per call makes this collect
  await new Promise((res) => setTimeout(res, 50));
  gcs += obs.takeRecords().length; obs.disconnect();
  assert.equal(gcs, 0, `${gcs} garbage collections during 400k updates`);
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
  const vEnd = (L) => { updateWhipRope(r, { x: 0, y: 0, z: 0 }, { x: L, y: 0, z: 0 }, { sag: 0 }); return g.attributes.uv.array[1]; }; // v is 0 at the `to` end, L/period at `from`
  assert.ok(near(vEnd(4) / vEnd(0.5), 8, 1e-3), 'texture repeats per metre, not per span');
  assert.ok(near(vEnd(1), 1 / WHIP_ROPE.rope.texPeriod, 1e-3));
  assert.equal(g.attributes.uv.array[(WHIP_ROPE.rope.segments * ring) * 2 + 1], 0);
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

const sideOf = (rope, i) => { // normalised vector between two opposite verts of ring i
  const p = rope.geometry.attributes.position.array, a = i * ring * 3, b = (i * ring + 2) * 3;
  const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('tomb-scale pendulum across vertical: no flips, no pinch, no vertex jumps', () => {
  const S = WHIP_ROPE.rope.segments, T = { x: 0, y: 3.2, z: 0 }, hand = { x: 0, y: 0, z: 0 };
  for (const axis of ['x', 'z', 'diag']) {
    const r = whipRope(), p = r.geometry.attributes.position.array;
    let prev = null, prevSide = null;
    for (let k = -90; k <= 90; k++) {
      const th = k * 0.01; // +-0.9 rad in 0.01 steps (2.4 m radius: 2.4 cm per step)
      hand.x = T.x + Math.sin(th) * 2.4 * (axis === 'z' ? 0 : axis === 'diag' ? 0.7071 : 1);
      hand.z = T.z + Math.sin(th) * 2.4 * (axis === 'x' ? 0 : axis === 'diag' ? 0.7071 : 1);
      hand.y = T.y - Math.cos(th) * 2.4;
      updateWhipRope(r, hand, T, { sag: 1 });
      const sides = []; for (let i = 0; i <= S; i++) sides.push(sideOf(r, i));
      for (let i = 1; i <= S; i++) assert.ok(dot3(sides[i], sides[i - 1]) > 0.9, `ring-to-ring twist ${axis} ${k}`);
      if (prev) {
        let mx = 0; for (let i = 0; i < p.length; i++) mx = Math.max(mx, Math.abs(p[i] - prev[i]));
        assert.ok(mx < 0.06, `vertex jump ${mx} at ${axis} ${k}`);
        for (let i = 0; i <= S; i++) assert.ok(dot3(sides[i], prevSide[i]) > 0.9, `frame flip ${axis} ${k} ring ${i}`);
      }
      prev = Float32Array.from(p); prevSide = sides;
      // no hourglass: every ring keeps the configured radius around its centre
      for (let i = 0; i <= S; i++) { const c = centre(r, i); for (let j = 0; j < WHIP_ROPE.rope.sides; j++) { const o = (i * ring + j) * 3; assert.ok(near(Math.hypot(p[o] - c.x, p[o + 1] - c.y, p[o + 2] - c.z), WHIP_ROPE.rope.radius, 1e-4), `ring radius ${axis} ${k} ring ${i}`); } }
    }
  }
});

test('whipAnchor yaw turns the group about the catch point', () => {
  const a = whipAnchor('post', { yaw: Math.PI / 2 }), b = whipAnchor('post');
  assert.ok(near(a.rotation.y, Math.PI / 2) && b.rotation.y === 0);
  a.updateMatrixWorld(true); const ba = new THREE.Box3().setFromObject(a.userData.iron), bb = new THREE.Box3().setFromObject(b.userData.iron);
  assert.ok((ba.max.z - ba.min.z) > (bb.max.z - bb.min.z) * 2, 'ring plane now faces the other way');
  assert.ok(near(ba.min.y, bb.min.y, 1e-4), 'catch height unchanged');
});

test('catch point is inside the bottom bar: the ring centre sits ringRadius - ringTube above it', () => {
  for (const p of PRESETS) {
    const A = WHIP_ROPE.anchors[p], a = whipAnchor(p), pos = a.userData.iron.geometry.attributes.position;
    // the ring's lowest vertices (the bar's underside) are 2 * tube under the origin, its inner top 0
    let inner = -1e9; for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getX(i)) < 0.06 && pos.getY(i) < 0.01 && Math.abs(pos.getZ(i)) < 0.05) inner = Math.max(inner, pos.getY(i));
    assert.ok(Math.abs(inner) < 0.02, `${p} bar inner surface at origin (${inner})`);
  }
});

test('rope from the catch point down the swing plane clears the bar beyond its first ring', () => {
  const A = WHIP_ROPE.anchors.ring_corbel, a = whipAnchor('ring_corbel'), r = whipRope(), S = WHIP_ROPE.rope.segments, p = r.geometry.attributes.position.array;
  const pos = a.userData.iron.geometry.attributes.position, bar = [];
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < A.ringTube * 0.5 && Math.abs(pos.getX(i)) < 0.05) bar.push([pos.getX(i), pos.getY(i), pos.getZ(i)]); // bottom bar verts
  assert.ok(bar.length > 10);
  const barBox = new THREE.Box3().setFromPoints(bar.map((v) => new THREE.Vector3(...v)));
  for (const ang of [0, 0.3, -0.5, 0.9]) { // swing in the YZ plane (default yaw: ring plane is XY)
    for (const L of [1.5, 2.4, 6]) {
      updateWhipRope(r, { x: 0, y: -Math.cos(ang) * L, z: Math.sin(ang) * L }, { x: 0, y: 0, z: 0 });
      for (let i = 0; i < p.length / 3; i++) {
        if (Math.floor(i / ring) > S - 1) continue; // ring S is the end on the bar
        const q = new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
        assert.ok(!barBox.containsPoint(q), `rope vertex inside the bar at ${ang}, ${L} m`);
      }
      // the last segment (ring S-1 to the catch point) crosses the bar only for the bar's own thickness
      const c0 = centre(r, S - 1), c1 = centre(r, S), q = new THREE.Vector3(); let inside = 0; const n = 200;
      for (let m = 0; m <= n; m++) { q.set(c0.x + (c1.x - c0.x) * m / n, c0.y + (c1.y - c0.y) * m / n, c0.z + (c1.z - c0.z) * m / n); if (barBox.containsPoint(q)) inside++; }
      const segLen = Math.hypot(c1.x - c0.x, c1.y - c0.y, c1.z - c0.z);
      assert.ok(inside / n * segLen <= 2 * A.ringTube + 0.01, `rope runs ${inside / n * segLen} m inside the bar at ${ang}, ${L} m`);
      assert.ok(inside > 0, 'the end does reach the bar');
    }
  }
});

test('disposeWhipAnchor / disposeWhipRope return the per-instance caches to their start', () => {
  disposeWhipRopes();
  const parent = new THREE.Group(), s0 = whipCacheSize();
  const a = whipAnchor('post'), r = whipRope(); parent.add(a, r);
  assert.equal(whipCacheSize().ironMaterials, s0.ironMaterials + 1); assert.equal(whipCacheSize().ropeGeometries, s0.ropeGeometries + 1);
  disposeWhipAnchor(a); disposeWhipRope(r);
  assert.equal(parent.children.length, 0);
  const s1 = whipCacheSize();
  assert.equal(s1.ironMaterials, s0.ironMaterials); assert.equal(s1.ropeGeometries, s0.ropeGeometries);
  disposeWhipRopes();
});

test('glint colour and power are uniforms refreshed from config', () => {
  const a = whipAnchor('post'), m = a.userData.ironMaterial, old = { ...WHIP_ROPE.glint };
  try {
    WHIP_ROPE.glint.power = 4; WHIP_ROPE.glint.color = 0x112233; setAnchorHighlight(a, 1);
    assert.equal(m.userData.glintPower.value, 4);
    assert.equal(m.userData.glintColor.value.getHex(), 0x112233);
    WHIP_ROPE.glint.idle = 0.1; WHIP_ROPE.glint.active = 0.9; setAnchorHighlight(a, 0);
    assert.ok(near(m.userData.glint.value, 0.1));
  } finally { Object.assign(WHIP_ROPE.glint, old); }
  assert.ok(WHIP_ROPE.glint.idle < WHIP_ROPE.glint.active);
});

test('off-centre swings (tomb: a straight line beside the anchor) do not roll the rope', () => {
  const S = WHIP_ROPE.rope.segments, T = { x: 0, y: 3.2, z: 0 };
  for (const off of [0.02, 0.1, 0.3]) {
    const r = whipRope(); let prev = null, worst = 0;
    for (let k = -90; k <= 90; k++) {
      const th = k * 0.01, hand = { x: Math.sin(th) * 2.4, y: T.y - Math.cos(th) * 2.4, z: off };
      updateWhipRope(r, hand, T);
      const sd = sideOf(r, S >> 1);
      if (prev) worst = Math.max(worst, Math.acos(Math.min(1, dot3(sd, prev))) * 180 / Math.PI);
      prev = sd;
    }
    assert.ok(worst < 5, `roll ${worst} deg per frame at offset ${off}`);
  }
});

test('zero-length chord right after a z swing keeps a round tube', () => {
  const r = whipRope(), S = WHIP_ROPE.rope.segments, p = r.geometry.attributes.position.array;
  updateWhipRope(r, { x: 0, y: 0, z: 3 }, { x: 0, y: 0, z: 0 });
  updateWhipRope(r, { x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 });
  for (let i = 0; i <= S; i++) {
    const c = centre(r, i);
    for (let j = 0; j < WHIP_ROPE.rope.sides; j++) { const o = (i * ring + j) * 3; assert.ok(near(Math.hypot(p[o] - c.x, p[o + 1] - c.y, p[o + 2] - c.z), WHIP_ROPE.rope.radius, 1e-4), `collapsed at ring ${i}`); }
  }
  updateWhipRope(r, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); // and from the very first call
  for (const v of p) assert.ok(Number.isFinite(v));
});
