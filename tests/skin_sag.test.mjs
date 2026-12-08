// Loose skin (skin_sag.js): fat volume that swells and hollows, folds as a broad soft roll, all scaled by age.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SAG, sagAmount, sagAt, liftAt, foldCoord, foldProfile, applySag } from '../src/skin_sag.js';

// a sheet facing +z over the cheek, mouth and jaw (rest space, both sides), 1 mm apart
const sheet = (z = 0.14) => {
  const g = new THREE.PlaneGeometry(0.12, 0.16, 120, 160); g.translate(0, 1.69, z);
  g.setAttribute('frest', g.attributes.position.clone()); return g;
};
const at = (g, x, y) => { const R = g.attributes.frest; let best = -1, bd = Infinity;
  for (let i = 0; i < R.count; i++) { const d = Math.hypot(R.getX(i) - x, R.getY(i) - y); if (d < bd) { bd = d; best = i; } } return best; };

test('a young face is untouched: no sag before the age the skin starts to let go', () => {
  assert.equal(sagAmount({ age: 25 }), 0); assert.equal(sagAmount({ age: SAG.age[0] }), 0);
  assert.ok(sagAmount({ age: 67 }) > 0.5 && sagAmount({ age: 67 }) < 1); assert.equal(sagAmount({ age: 95 }), 1);
  const g = sheet(), before = Float32Array.from(g.attributes.position.array);
  applySag(g, sagAmount({ age: 25 }));
  assert.deepEqual(Array.from(g.attributes.position.array), Array.from(before));
});

test('fat adds volume where pads hold and hollows where they deflate, mirrored, scaling with the amount', () => {
  const malar = SAG.pads[0].c, temple = SAG.pads.find((p) => p.c[0] > 0.058).c, jowl = SAG.pads.find((p) => p.c[1] < 1.64 && p.lift > 0).c;
  assert.ok(liftAt(...malar) > 0.002, 'the malar pad swells'); assert.ok(liftAt(...jowl) > 0.002, 'the jowl swells');
  assert.ok(liftAt(...temple) < -0.001, 'the temple hollows');
  assert.equal(liftAt(-malar[0], malar[1], malar[2]), liftAt(...malar), 'both sides alike');
  const z0 = 0.14, gs = [0.3, 0.6].map((a) => { const g = sheet(z0); applySag(g, a); return g; });
  const i = at(gs[0], malar[0], malar[1]), dz = gs.map((g) => g.attributes.position.getZ(i) - z0);
  assert.ok(dz[0] > 0.0005, 'the cheek comes forward');
  assert.ok(Math.abs(dz[1] / dz[0] - 2) < 0.05, 'twice the sag, twice the volume');
});

test('the nose-to-mouth fold is a broad soft roll: a bulge out on the cheek side, no hard step', () => {
  const F = SAG.rolls[0], mid = [(F.a[0] + F.b[0]) / 2, (F.a[1] + F.b[1]) / 2];
  const [d0, t0] = foldCoord(mid[0], mid[1], F); assert.ok(Math.abs(d0) < 1e-9 && Math.abs(t0 - 0.5) < 1e-9);
  assert.ok(foldProfile(F.at, 0.5, F) > 0.8 * F.bulge, 'the roll peaks out on the cheek side');
  assert.ok(foldProfile(-0.003, 0.5, F) < 0, 'the lip side sits back');
  assert.ok(foldProfile(F.at + 0.006, 0.5, F) > 0.3 * F.bulge, 'wide: still raised 6 mm past the crest');
  let steep = 0; for (let d = -0.015; d < 0.02; d += 0.0002) steep = Math.max(steep, Math.abs(foldProfile(d + 0.0002, 0.5, F) - foldProfile(d, 0.5, F)) / 0.0002);
  assert.ok(steep < 1.0, `no crack: the slope stays under 45 degrees (${steep.toFixed(2)})`);
  assert.equal(foldProfile(F.at, -0.5, F), 0, 'nothing past the line\'s ends');
});

test('aged lips thin: the upper lip rolls back, the lower pouts less, the corners turn down; nothing crosses the lip line', () => {
  const t = [0, 0, 0], y0 = 1.6707; // the lip line (expressions.js EXPRESSIONS.jaw.lip)
  sagAt(0, 1.674, 0.168, t); assert.ok(t[2] < -0.002, `the upper lip goes back (${t[2]})`);
  sagAt(0, 1.6625, 0.165, t); assert.ok(t[2] < -0.003 && t[1] > 0.002, 'the lower lip goes back and its lower edge rises');
  sagAt(0.027, 1.669, 0.155, t); assert.ok(t[1] < -0.002, 'the corners drop');
  // no upper-lip point moves below the line and no lower-lip point above it, at full sag
  for (let y = 1.655; y < 1.69; y += 0.0002) for (const x of [0, 0.01, 0.02]) {
    sagAt(x, y, 0.165, t); if (y > y0 + 0.0006) assert.ok(y + t[1] > y0 - 0.0008, `upper lip ${y.toFixed(4)} stays up`);
    if (y < y0 - 0.0006) assert.ok(y + t[1] < y0, `lower lip ${y.toFixed(4)} stays down`);
  }
  // the moves keep the skin's order down the middle (no fold-over)
  let prev = -Infinity; for (let y = 1.645; y < 1.69; y += 0.0002) { sagAt(0, y, 0.165, t); assert.ok(y + t[1] > prev, 'monotonic'); prev = y + t[1]; }
});

test('aged mouth corners: they turn down a good way, a small knot of skin (the modiolus) beside each, the lower lip soft at its sides', () => {
  const t = [0, 0, 0];
  sagAt(0.027, 1.669, 0.155, t); assert.ok(t[1] < -0.004, `corners drop (${t[1]})`);
  const mod = SAG.pads.find((p) => /modiolus/.test(String(p.note || '')) || (p.c[0] > 0.029 && p.c[0] < 0.034 && Math.abs(p.c[1] - 1.669) < 0.003));
  assert.ok(mod && liftAt(...mod.c) > 0.001 && liftAt(-mod.c[0], mod.c[1], mod.c[2]) === liftAt(...mod.c), 'the modiolus swells, both sides');
  sagAt(0.013, 1.658, 0.159, t); assert.ok(t[2] > 0.002, 'the shelf under the lower lip fills beside the middle too');
});
