// The detailed horse and what it pulls (kits/street_1924/fine_horse.js, fine_carriage.js): the file is small enough for a
// phone, planted hooves stay put in every gait, detail follows distance, tack and pins are where they should be, coats
// share textures, reins reach, wheels roll with the ground, and everything is freed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { gltfMeshoptBytes } from '../src/asset_urls.js';
import { createPropSets } from '../src/prop_sets.js';
import { street1924Kit } from '../kits/street_1924/index.js';
import { FINE_HORSE, fineGait, fineRate, loadFineHorse, makeFineHorse, makeReins } from '../kits/street_1924/fine_horse.js';
import { FINE_HORSE_DATA as D } from '../kits/street_1924/fine_horse_data.js';
import { FINE_CARRIAGES, makeFineCarriage } from '../kits/street_1924/fine_carriage.js';

const T = { THREE, SkeletonUtils }, BUDGET = { near: 20000, middle: 6000, far: 3000, phoneBytes: 1.1e6 };
const gltf = (u) => { const b = readFileSync(fileURLToPath(u)); return gltfMeshoptBytes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }, texture = async (u) => { statSync(fileURLToPath(u)); return new THREE.Texture(); };
const model = await loadFineHorse(T, { gltf, texture, phone: true });
const shown = (h) => { const out = []; h.root.traverse((m) => m.isMesh && m.visible && out.push(m)); return out; }, tris = (h) => shown(h).reduce((a, m) => a + m.geometry.index.count / 3, 0);
const bone = (h, n) => { const o = h.root.getObjectByName(n), v = new THREE.Vector3(); h.root.updateMatrixWorld(true); return o.getWorldPosition(v); };

test('the gait follows the speed, with a margin, and its pace covers the ground', () => {
  assert.deepEqual([0, 1.6, 3.5, 6].map((s) => fineGait(s)), ['stand', 'walk', 'trot', 'canter']); assert.equal(fineGait(2.1, 'trot'), 'trot'); assert.equal(fineGait(1.5, 'trot'), 'walk'); assert.equal(fineGait(-1), 'walk');
  assert.equal(fineRate('walk', D.clips.walk.speed), 1); assert.equal(fineRate('walk', 100), FINE_HORSE.gaits.walk.rate[1]); assert.equal(fineRate('stand', 0), 1);
});

test('it stands 1.55 m at the withers, on the ground, facing +z, inside its budget at every distance', () => {
  const h = makeFineHorse(T, model, { tack: 'none' }), b = new THREE.Box3(), v = new THREE.Vector3(); h.root.updateMatrixWorld(true);
  const body = shown(h).find((m) => m.material.name === 'horse_bay'); for (let i = 0; i < body.geometry.attributes.position.count; i++) b.expandByPoint(body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld));
  assert.ok(Math.abs(b.min.y) < 0.03, `lowest ${b.min.y}`); assert.ok(b.max.y > 1.75 && b.max.y < 2.05, `ears ${b.max.y}`); assert.ok(b.max.z > 1.2 && b.min.z < -0.8, 'head toward +z'); assert.ok(bone(h, 'head').z > bone(h, 'pelvis').z);
  const g = makeFineHorse(T, model, { tack: 'harness' }); const at = [1, 15, 40, 200].map((d) => { g.update(0.01, 0, d); return tris(g); }); assert.ok(at[0] <= BUDGET.near && at[1] <= BUDGET.middle && at[2] <= BUDGET.far && at[3] === 0, `${at}`); g.update(0.01, 0, 1); assert.ok(shown(g).length <= 3, 'three draws'); g.dispose(); h.dispose();
  assert.ok(Object.entries(D.bytes).filter(([k]) => k.endsWith('.s') || k === 'mesh' || k === 'hair').reduce((a, [, n]) => a + n, 0) <= BUDGET.phoneBytes);
});

// the toe of a hoof (it stays down while the heel lifts): the hoof bone's point that rests on the ground when standing
function toe(h, rest, f) { const o = h.root.getObjectByName(f), q = new THREE.Quaternion(), p = new THREE.Vector3(); h.root.updateMatrixWorld(true); o.getWorldPosition(p); o.getWorldQuaternion(q); return p.add(new THREE.Vector3(0, -D.bones[f][1], 0.06).applyQuaternion(q.multiply(rest[f].clone().invert()))); }
const HOOVES = ['fhoof_L', 'fhoof_R', 'hhoof_L', 'hhoof_R'];

test('a planted hoof stays on its spot of ground in every gait, and no hoof goes through it', () => {
  const rest = {}; model.scene.updateMatrixWorld(true); for (const f of HOOVES) rest[f] = model.scene.getObjectByName(f).getWorldQuaternion(new THREE.Quaternion());
  for (const gait of ['walk', 'trot', 'canter']) {
    const h = makeFineHorse(T, model, { tack: 'none' }), c = D.clips[gait], dt = c.seconds / 60; for (let i = 0; i < 240; i++) h.update(1 / 60, c.speed); // settle into the gait
    for (const f of HOOVES) {
      const y = [], z = []; for (let i = 0; i <= 60; i++) { h.update(dt, c.speed); const p = toe(h, rest, f); y.push(p.y); z.push(p.z + c.speed * dt * i); }
      const low = Math.min(...y); assert.ok(low > -0.012, `${gait} ${f} sinks to ${low.toFixed(3)}`); let slide = 0, n = 0; for (let i = 1; i <= 60; i++) if (y[i] < 0.008 && y[i - 1] < 0.008) { slide += Math.abs(z[i] - z[i - 1]); n++; }
      assert.ok(n > 12, `${gait} ${f} is planted for ${n} of 60`); assert.ok(slide / n < 0.004, `${gait} ${f} slides ${((slide / n) * 1000).toFixed(1)} mm a frame`);
    }
    h.dispose();
  }
});

test('the walk has four beats, the trot two', () => {
  const lands = (gait) => { const h = makeFineHorse(T, model, { tack: 'none' }), c = D.clips[gait], n = 48; for (let i = 0; i < 240; i++) h.update(1 / 60, c.speed); const out = {}; for (const f of ['fhoof_L', 'fhoof_R', 'hhoof_L', 'hhoof_R']) out[f] = []; for (let i = 0; i < n; i++) { h.update(c.seconds / n, c.speed); for (const f in out) out[f].push(bone(h, f).z); } h.dispose(); return Object.fromEntries(Object.entries(out).map(([f, z]) => [f, z.indexOf(Math.max(...z)) / n])); };
  const gap = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); }, w = lands('walk'), t = lands('trot'); assert.ok(gap(t.fhoof_L, t.hhoof_R) < 0.12 && gap(t.fhoof_R, t.hhoof_L) < 0.12, JSON.stringify(t)); assert.ok(gap(t.fhoof_L, t.fhoof_R) > 0.4); const s = Object.values(w).sort((a, b) => a - b); for (let i = 1; i < 4; i++) assert.ok(s[i] - s[i - 1] > 0.12, JSON.stringify(w));
});

test('tack: harness and saddle bring their own pins; coats share the same textures', () => {
  const a = makeFineHorse(T, model, { coat: 'bay', tack: 'harness' }), b = makeFineHorse(T, model, { coat: 'grey', tack: 'saddle' }), p = new THREE.Vector3(); a.root.updateMatrixWorld(true); b.root.updateMatrixWorld(true);
  a.pin('harness_bit_L').getWorldPosition(p); const l = p.clone(); a.pin('harness_bit_R').getWorldPosition(p); assert.ok(l.x > 0.03 && p.x < -0.03, 'his left is +x'); assert.ok(l.z > 1 && l.y > 1.1); b.seat.getWorldPosition(p); assert.ok(Math.abs(p.x) < 0.03 && p.y > 1.4 && p.y < 1.7 && Math.abs(p.z) < 0.25, `seat ${p.toArray()}`); assert.equal(a.seat, null); assert.throws(() => a.pin('wing'), /nothing to hold/); assert.throws(() => makeFineHorse(T, model, { coat: 'plaid' }), /no coat/);
  const m = (h) => shown(h).find((q) => /^horse_(bay|grey)$/.test(q.material.name)).material; assert.notEqual(m(a), m(b)); assert.equal(m(a).map, m(b).map); a.dispose(); b.dispose(); assert.equal(a.root.parent, null);
});

test('reins run from the bit through the ring to the hand without making anything new', () => {
  const r = makeReins(T), V = (x, y, z) => new THREE.Vector3(x, y, z), P = r.mesh.geometry.attributes.position, arr = P.array; r.update([V(0.1, 1.4, 3), V(0.1, 1.55, 2), V(0.1, 1.3, 0)], [V(-0.1, 1.4, 3), V(-0.1, 1.55, 2), V(-0.1, 1.3, 0)]); assert.equal(P.array, arr);
  const z = []; for (let i = 0; i < P.count; i++) { assert.ok(Number.isFinite(P.getX(i) + P.getY(i))); z.push(P.getZ(i)); } assert.ok(Math.abs(Math.max(...z) - 3) < 1e-6 && Math.abs(Math.min(...z)) < 1e-6); r.dispose();
});

test('a horse in front of a carriage: wheels roll with the ground, the front turns, the reins are held, all of it goes', async () => {
  const kit = street1924Kit.base, props = createPropSets(kit.sets, { base: kit.assets, gltf, texture, phone: true }); await props.load('carriage');
  for (const kind of Object.keys(FINE_CARRIAGES)) {
    const c = makeFineCarriage(T, props, model, { kind }), K = FINE_CARRIAGES[kind], n = Object.keys(K.wheels)[0], w = c.body.userData.parts[n].children[0]; c.update(0.5, { speed: 2, steer: 0.3, distance: 5 }); assert.ok(Math.abs(Math.abs(w.rotation.x) - 1 / K.wheels[n]) < 1e-6);
    if (kind === 'victoria') assert.ok(Math.abs(c.body.userData.parts.fore.rotation.y - 0.3) < 1e-9); assert.ok(c.seats.some((s) => s.verb === 'drive')); assert.equal(c.horse.gait, 'walk'); const h = c.root.getObjectByName('fine_horse'); assert.ok(h.position.z > 1.5, 'in front'); c.update(0.1, { speed: 2, distance: 50 }); assert.equal(c.root.getObjectByName('reins').visible, false); c.dispose();
  }
  props.dispose();
});
