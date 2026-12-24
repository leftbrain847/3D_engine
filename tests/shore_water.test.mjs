// src/shore_water.js: each kind of body is wet where it should be, the one mesh covers the water without holes or
// overlaps and faces up, rivers only fall, digging floods, the shader patch lands, update() allocates nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { assertNoAlloc } from './no_alloc.mjs';
import { createShoreWater, SHORE_WATER } from '../src/shore_water.js';
import { sampleGround, SAMPLE } from '../tools/land_lab/ground.js';
import { carve, RIVER as SAMPLE_RIVER } from '../tools/land_lab/use_water.js';

// a 160 m map, flat at 5 m, with a square pit (lake), a ring ditch and a sloping trench (river)
function map() {
  const size = 160, cell = 2, n = size / cell + 1, h = new Float32Array(n * n).fill(5);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * cell - 80, z = j * cell - 80, d = Math.hypot(x - 30, z - 30);
    if (Math.abs(x + 40) <= 20 && Math.abs(z + 40) <= 20) h[j * n + i] = 1;       // pit
    if (d >= 18 && d <= 28) h[j * n + i] = 2;                                     // ditch
    if (x >= -70 && x <= 0 && Math.abs(z - 40) <= 6) h[j * n + i] = -x * 0.02;    // trench
  }
  return { n, cell, size, h };
}
const LAKE = { kind: 'lake', level: 3, x: -40, z: -40 };
const RING = { kind: 'ring', x: 30, z: 30, r0: 16, r1: 30, level: 4 };
const RIVER = { kind: 'river', points: [{ x: -66, z: 40, level: 3, w: 10 }, { x: -40, z: 40, level: 2.2, w: 10 }, { x: -20, z: 40, level: 2.8, w: 10 }, { x: -4, z: 40, level: 1.2, w: 10 }] };

/** the drawn triangles as [a, b, c] points */
function triangles(water) {
  const g = water.group.children[0].geometry, p = g.attributes.position.array, idx = g.index.array, out = [];
  for (let i = 0; i < g.drawRange.count; i += 3) out.push([0, 1, 2].map((k) => { const v = idx[i + k] * 3; return [p[v], p[v + 1], p[v + 2]]; }));
  return out;
}
const upness = ([a, b, c]) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
/** how many triangles lie over x,z */
const cover = (tris, x, z) => tris.filter((t) => {
  const s = [0, 1, 2].map((k) => { const a = t[k], b = t[(k + 1) % 3]; return (b[2] - a[2]) * (x - a[0]) - (b[0] - a[0]) * (z - a[2]); });
  return s.every((v) => v > 0) || s.every((v) => v < 0);
}).length;

test('isWater, level and depth for a lake, a ring and a river', () => {
  const w = createShoreWater(map(), [LAKE, RING, RIVER]);
  assert.equal(w.level(-40, -40), 3); assert.equal(w.depth(-40, -40), 2); assert.ok(w.isWater(-52, -30));
  assert.equal(w.level(30, 53), 4); assert.equal(w.depth(30, 53), 2);
  assert.equal(w.level(30, 30), null, 'the middle of a ring is dry');
  assert.equal(w.level(0, -60), null); assert.equal(w.depth(0, -60), 0); assert.equal(w.isWater(999, 0), false);
  assert.ok(w.isWater(-40, 40)); assert.ok(Math.abs(w.level(-40, 40) - 2.2) < 1e-6);
  w.dispose();
});

test('a lake only floods what is joined to its seed, and r limits it', () => {
  const G = map(), w = createShoreWater(G, [LAKE]);
  assert.equal(w.isWater(30, 52), false, 'the ditch is below level but not joined');
  w.setBodies([{ ...LAKE, r: 8 }]);
  assert.ok(w.isWater(-40, -40)); assert.equal(w.isWater(-24, -40), false);
  w.dispose();
});

test('a closed outline makes a moat round any shape', () => {
  const G = map(); G.h.fill(1);
  const pts = [{ x: -20, z: -20 }, { x: 20, z: -20 }, { x: 0, z: 24 }];
  const w = createShoreWater(G, [{ kind: 'ring', points: pts, w: 8, level: 2 }], { config: { spill: 0 } });
  assert.ok(w.isWater(0, -20)); assert.ok(w.isWater(-10, 2), 'the closing side'); assert.equal(w.isWater(0, -2), false);
  w.dispose();
  // here all the ground is under the level, so with the usual spill the water runs on past the outline's width
  const spilt = createShoreWater(G, [{ kind: 'ring', points: pts, w: 8, level: 2 }]);
  assert.ok(spilt.isWater(0, -2)); spilt.dispose();
});

test('every triangle faces up, and the mesh covers every wet cell exactly once, ring and merged lake alike', () => {
  const G = map(), w = createShoreWater(G, [LAKE, RING, RIVER]), tris = triangles(w);
  assert.ok(tris.length > 0 && tris.every((t) => upness(t) > 0));
  const area = tris.reduce((s, t) => s + upness(t) / 2, 0);
  assert.ok(Math.abs(area - w.stats.cells * G.cell * G.cell) < 1e-3, `area ${area} for ${w.stats.cells} cells: a hole or an overlap`);
  let wetPoints = 0;
  for (let z = -79.3; z < 80; z += 1.7) for (let x = -79.1; x < 80; x += 1.7) {
    const c = cover(tris, x, z); assert.ok(c <= 1, `overlap at ${x},${z}`);
    if (w.isWater(x, z)) { wetPoints++; assert.equal(c, 1, `water with no surface at ${x},${z}`); }
  }
  assert.ok(wetPoints > 500);
  assert.ok(w.stats.triangles < w.stats.cells * 2 * 0.8, 'flat water is merged');
  w.dispose();
});

test('a river only falls and runs downstream', () => {
  const w = createShoreWater(map(), [RIVER]); // one point of it asks to climb
  let last = Infinity;
  for (let x = -66; x <= -6; x += 1) { const y = w.level(x, 40); assert.ok(y !== null && y <= last + 1e-6, `at ${x}: ${y} after ${last}`); last = y; }
  const g = w.group.children[0].geometry, f = g.attributes.aFlow;
  for (let v = 0; v < w.stats.vertices; v++) assert.ok(f.getX(v) > 0 && Math.abs(f.getY(v)) < 1e-6);
  assert.throws(() => createShoreWater(map(), [{ kind: 'river', points: [{ x: 0, z: 0 }, { x: 9, z: 0 }] }]));
  assert.throws(() => createShoreWater(map(), [{ kind: 'sea' }]));
  w.dispose();
});

test('a river or moat dug wider than its shape fills the whole bed, so no open edge shows', () => {
  const G = map(); // the trench is 12 m wide and the river says 4
  const w = createShoreWater(G, [{ kind: 'river', points: [{ x: -60, z: 40, level: 3, w: 4 }, { x: -10, z: 40, level: 3, w: 4 }] }]);
  assert.ok(w.isWater(-30, 45) && w.isWater(-30, 35), 'the bed beyond the width');
  assert.equal(w.isWater(-30, 52), false);
  w.setBodies([{ ...RING, r0: 22, r1: 24 }]);
  assert.ok(w.isWater(30, 49) && w.isWater(30, 57), 'the ditch either side of the ring');
  w.dispose();
});

test('where a river runs into a lake at the lake\'s level, the water there is the still lake', () => {
  const G = map(); G.h.fill(1);
  const mouth = { kind: 'river', points: [{ x: 40, z: -40, level: -0.3 + 3, w: 8 }, { x: -30, z: -40, level: 1.8 + 0.6, w: 8 }] };
  const w = createShoreWater(G, [{ kind: 'lake', level: 2.4, x: -40, z: -40, r: 20 }, mouth]);
  const g = w.group.children[0].geometry, p = g.attributes.position, f = g.attributes.aFlow;
  let still = 0;
  for (let v = 0; v < w.stats.vertices; v++) if (Math.hypot(p.getX(v) + 40, p.getZ(v) + 40) < 18) { still++; assert.equal(Math.hypot(f.getX(v), f.getY(v)), 0, `current in the lake at ${p.getX(v)},${p.getZ(v)}`); }
  assert.ok(still > 5);
  w.dispose();
});

test('on the sample map the lake, pond, river and moat are wet and the edge of the mesh is under the shores', () => {
  const G = sampleGround(); carve(G, SAMPLE_RIVER);
  const w = createShoreWater(G, [{ kind: 'river', points: SAMPLE_RIVER }, { kind: 'lake', level: SAMPLE.level, x: -92, z: 8 }, { kind: 'lake', level: SAMPLE.level, x: 70, z: 86 }, { kind: 'ring', ...SAMPLE.moat }]);
  assert.ok(w.isWater(-92, 8) && w.isWater(70, 86));
  for (let a = 0; a < 6.28; a += 0.05) assert.ok(w.isWater(Math.cos(a) * 37, Math.sin(a) * 37), `moat dry at ${a}`);
  const edges = new Map();
  for (const t of triangles(w)) for (let k = 0; k < 3; k++) {
    const a = t[k], b = t[(k + 1) % 3], key = [a, b].map((p) => `${p[0]},${p[2]}`).sort().join('|');
    if (!edges.delete(key)) edges.set(key, a);
  }
  const at = (x, z) => G.h[Math.round((z + G.size / 2) / G.cell) * G.n + Math.round((x + G.size / 2) / G.cell)];
  for (const [x, y, z] of edges.values()) assert.ok(at(x, z) >= y - 1e-4, `open water edge at ${x},${z}`);
  w.dispose();
});

test('digging floods the cell, filling dries it, and the buffers are reused', () => {
  const G = map(), w = createShoreWater(G, [LAKE]), mesh = w.group.children[0], geo = mesh.geometry;
  const tex = w.material.userData.uniforms.uGround.value, k = 20 * G.n + 31; // node at x -18, z -40: beside the pit
  assert.equal(w.isWater(-18, -40), false);
  G.h[k] = 0; const v = tex.version;
  w.setHeights({ x0: -19, z0: -41, x1: -17, z1: -39 });
  assert.equal(w.level(-18, -40), 3); assert.equal(w.depth(-18, -40), 3);
  assert.ok(tex.version > v); assert.equal(tex.image.data[k * 2], THREE.DataUtils.toHalfFloat(0));
  assert.equal(tex.image.data[(k - 1) * 2 + 1], THREE.DataUtils.toHalfFloat(Math.hypot((0 - G.h[k - 2]) / 4, (G.h[k - 1 + G.n] - G.h[k - 1 - G.n]) / 4)), 'the neighbour\'s slope follows the dig');
  assert.equal(mesh.geometry, geo, 'no new geometry for a small dig');
  G.h[k] = 5; w.setHeights(); assert.equal(w.isWater(-18, -40), false);
  G.h.fill(0); w.setHeights(); // a flood far past the headroom
  assert.ok(w.isWater(70, -70)); assert.ok(triangles(w).every((t) => upness(t) > 0));
  w.dispose();
});

test('one mesh, one transparent material, and the shader patch lands in three\'s standard shader', () => {
  const w = createShoreWater(map(), [LAKE, RING]);
  assert.equal(w.group.children.length, 1);
  const m = w.material, mesh = w.group.children[0];
  assert.ok(m.transparent && !m.depthWrite && mesh.receiveShadow && mesh.renderOrder === SHORE_WATER.renderOrder);
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh);
  for (const s of ['vShorePos = position', 'vec4 shLayer(vec2 p, vec4 k)', 'diffuseColor.rgb = col', 'normal = normalize((viewMatrix', 'reflectedLight.indirectSpecular = sky']) assert.ok((sh.vertexShader + sh.fragmentShader).includes(s), s);
  for (const u of Object.keys(sh.uniforms).filter((k) => /^u[A-Z]/.test(k) && k in m.userData.uniforms)) assert.match(sh.fragmentShader, new RegExp(`uniform [^;]*\\b${u}\\b`));
  assert.match(m.customProgramCacheKey(), /^shore_water/);
  // a phone budget: the reads in the source, counting shLayer's once for each time it is called
  const reads = sh.fragmentShader.split('texture2D(').length - 1, layers = sh.fragmentShader.split('shLayer(').length - 2;
  assert.ok(reads - 1 + layers <= 8, `${reads - 1 + layers} texture reads a pixel`);
  // ambient light stays three's own (so it is the same as the ground's); only its reflection reads are switched off
  assert.match(sh.fragmentShader, /#undef RE_IndirectSpecular\s+#include <lights_fragment_maps>\s+#define RE_IndirectSpecular RE_IndirectSpecular_Physical/);
  const other = createShoreWater(map(), [LAKE], { config: { foam: { amount: 0 } } });
  assert.equal(other.material.userData.uniforms.uFoam.value.w, 0); assert.equal(SHORE_WATER.foam.amount > 0, true);
  w.dispose(); other.dispose();
});

test('update() is one uniform write; dispose frees everything', async () => {
  const w = createShoreWater(map(), [LAKE, RING, RIVER]), U = w.material.userData.uniforms;
  w.update(2); assert.equal(U.uTime.value, 2);
  await assertNoAlloc((i) => w.update(i * 0.016), 'shore water update', { floatWrites: 1 });
  let freed = 0;
  for (const o of [w.group.children[0].geometry, w.material, U.uGround.value, U.uRippleMap.value]) o.addEventListener('dispose', () => freed++);
  const scene = new THREE.Scene(); scene.add(w.group); w.dispose();
  assert.equal(freed, 4); assert.equal(scene.children.length, 0);
});

test('a game can start with no water and add it later', () => {
  const G = map(), w = createShoreWater(G, []), mesh = w.group.children[0];
  assert.ok(mesh.geometry.attributes.position && mesh.geometry.index, 'a real geometry, ready to fill');
  assert.equal(mesh.visible, false); assert.equal(w.stats.triangles, 0); assert.equal(w.isWater(-40, -40), false);
  w.update(1); w.setHeights();
  w.setBodies([LAKE]);
  assert.ok(mesh.visible && w.stats.triangles > 0 && w.isWater(-40, -40));
  assert.ok(triangles(w).every((t) => upness(t) > 0));
  w.setBodies([]);
  assert.equal(mesh.visible, false); assert.equal(w.stats.triangles, 0); assert.equal(w.level(-40, -40), null);
  w.dispose();
});
