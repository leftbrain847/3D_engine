// Body weight: the fat layer (src/body_fat.js) puts weight where it goes by sex and age, and the casual clothes grade
// with it: rebuilt over the new body with the same ease, the shirt hanging from the furthest-forward point, a level hem,
// the waistband under a belly, cloth capsules that grow, and no skin through the cloth at any weight, for both sexes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, bodyFor, gearFor, makeFigure, teamCache } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';
import { withWeights } from '../src/gear.js';
import { FAT, fatAmounts, fatDisplacement, fatMorphs } from '../src/body_fat.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
// the full morph set: the gender macro (female bodies) is in it
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const SEXES = { M: 0, F: 1 }, WEIGHTS = [-0.6, 0, 0.6, 1.2];
const specOf = (sex, w, age, height = 0) => ({ kind: 'character', values: { weight: w, gender: SEXES[sex], ...(height ? { height } : {}) }, ...(age ? { age } : {}) });

test('fat regions scale as configured: by weight, sex and age', () => {
  const R = FAT.regions;
  const m1 = fatAmounts({ weight: 1, gender: 0 }, 25), f1 = fatAmounts({ weight: 1, gender: 1 }, 25);
  for (const k of Object.keys(R)) {
    assert.ok(Math.abs(m1[k] - R[k].amp.m) < 1e-9, `${k}: a young man at weight 1 gets amp.m`);
    assert.ok(Math.abs(f1[k] - R[k].amp.f) < 1e-9, `${k}: a young woman at weight 1 gets amp.f`);
    const h = fatAmounts({ weight: 0.5, gender: 0 }, 25)[k];
    assert.ok(Math.abs(h - R[k].amp.m * 0.5 ** R[k].curve) < 1e-9, `${k}: weight^curve`);
    assert.equal(fatAmounts({ weight: 0, gender: 0 }, 25)[k], 0, `${k}: nothing at average weight`);
    assert.ok(fatAmounts({ weight: -1, gender: 0 }, 25)[k] <= 0, `${k}: thinner loses`);
  }
  // android men, gynoid women
  assert.ok(m1.belly > 1.5 * f1.belly && m1.flanks > f1.flanks, 'men gain more on the belly and flanks');
  assert.ok(f1.buttocks > 1.5 * m1.buttocks && f1.hips > 2 * m1.hips && f1.thighs > m1.thighs, 'women gain more on the hips, buttocks and thighs');
  // with age the trunk gains and the limbs lose; after menopause a woman's belly gains more
  const old = fatAmounts({ weight: 1, gender: 0 }, 75);
  assert.ok(old.belly > m1.belly && old.thighs < m1.thighs, 'older: trunk up, limbs down');
  const fOld = fatAmounts({ weight: 1, gender: 1 }, 65);
  assert.ok(fOld.belly > f1.belly * (1 + FAT.ageTrunk * 0.5), 'after menopause the belly gains past the age shift alone');
  // the age control stands in for years
  assert.ok(fatAmounts({ weight: 1, gender: 0, age: 0.8 }).belly > m1.belly, 'age control: older');
  // chin and face fat only above average weight
  assert.equal(fatMorphs({ weight: -1 }).size, 0); assert.ok(fatMorphs({ weight: 1 }).get('neck/neck-double-incr') > 0);
});

test('fat displacement lands in its regions on the real body and scales with weight', async () => {
  const a = await assetsP, geo = a.meshes.body.geometry, J = a.joints, P = geo.userData.sparseMorphs.rest;
  const mean = (d, sel) => { let s = 0, c = 0; for (let i = 0; i < d.length; i++) if (sel(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) { s += d[i]; c++; } return s / c; };
  const belly = (x, y, z) => Math.abs(x) < 0.05 && z > 0.08 && y > J.Hips.y + 0.03 && y < J.Spine.y - 0.04;
  const seat = (x, y, z) => Math.abs(x) > 0.04 && Math.abs(x) < 0.14 && z < -0.06 && y > J.Hips.y - 0.12 && y < J.Hips.y - 0.02;
  const shin = (x, y) => y < J.LeftLeg.y - 0.1 && y > 0.2;
  const dm = fatDisplacement(geo, { weight: 1, gender: 0 }, J, 25), df = fatDisplacement(geo, { weight: 1, gender: 1 }, J, 25);
  const dh = fatDisplacement(geo, { weight: 0.5, gender: 0 }, J, 25);
  assert.ok(mean(dm, belly) > 0.6 * FAT.regions.belly.amp.m, `a man's belly moves out (${mean(dm, belly).toFixed(3)} m)`);
  assert.ok(mean(dm, belly) > 1.5 * mean(df, belly), 'more on a man\'s belly than a woman\'s');
  assert.ok(mean(df, seat) > 1.5 * mean(dm, seat), 'more on a woman\'s seat than a man\'s');
  assert.ok(Math.abs(mean(dm, shin)) < 1e-4 && Math.abs(mean(df, shin)) < 1e-4, 'the shins stay');
  const r = mean(dh, belly) / mean(dm, belly), want = 0.5 ** FAT.regions.belly.curve;
  assert.ok(Math.abs(r - want) < 0.02, `half the weight: ${r.toFixed(3)} of the belly (want ${want.toFixed(3)})`);
  assert.equal(fatDisplacement(geo, { weight: 0 }, J, 25), null, 'nothing at average weight');
});

// garment-to-skin gaps along the skin's normal, and skin the cloth covers that pokes through it
function fitReport(a, spec) {
  const outfit = casualOutfit(), body = bodyFor(a, spec), gear = gearFor(a, spec, outfit), geo = body.geos.body, G = gear.body.gear, J = body.joints;
  const mesh = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  const P = geo.attributes.position, N = geo.attributes.normal, p = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), m = new THREE.Vector3();
  const hit = (o, d, far) => { ray.set(o, d); ray.far = far; return ray.intersectObject(mesh, false)[0] || null; };
  const boneIndex = Object.fromEntries(a.skeleton.bones.map((b, i) => [b.name, i]));
  const ctx = withWeights({ ...body.ctx, profile: body.profile, measures: body.measures }, geo, boneIndex);
  const kept = new Uint8Array(P.count); for (const i of gear.body.bodyIndex.array) kept[i] = 1;
  const gap = (sel, at = 0.5) => {
    const g = [];
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i).normalize(); if (!sel(p, n)) continue;
      const h = hit(q.copy(p).addScaledVector(n, -0.0005), n, 0.25); if (h) g.push(h.distance);
    }
    g.sort((x, y) => x - y); return g.length ? g[Math.floor((g.length - 1) * at)] : NaN;
  };
  const gaps = {
    hipSide: gap((v) => Math.abs(v.y - J.Hips.y + 0.07) < 0.015 && Math.abs(v.z) < 0.03 && Math.abs(v.x) > 0.1),
    seat: gap((v) => Math.abs(v.y - J.Hips.y + 0.08) < 0.015 && v.z < -0.04 && Math.abs(v.x) > 0.03 && Math.abs(v.x) < 0.12),
    thigh: gap((v) => Math.abs(v.y - (J.LeftUpLeg.y * 0.65 + J.LeftLeg.y * 0.35)) < 0.015 && v.x > 0.03, 0.1), // where the denim rests on the thigh (it spans the hollows)
    shoulder: gap((v, u) => Math.abs(v.x - J.LeftArm.x * 0.7) < 0.03 && u.y > 0.5 && Math.abs(v.z - J.LeftArm.z) < 0.03), // the top of the shoulder
  };
  // clipping: drawn skin a garment covers whose outward ray misses the cloth while the cloth lies under it
  let clip = 0, worst = 0;
  for (let i = 0; i < P.count; i += 2) {
    if (!kept[i]) continue; p.fromBufferAttribute(P, i); if (p.y > J.Neck.y) continue;
    if (!outfit.garments.some((g) => !g.loft && g.field(p, ctx, i) >= 0)) continue;
    n.fromBufferAttribute(N, i).normalize(); m.copy(n).negate();
    const under = hit(q.copy(p).addScaledVector(n, 0.0005), m, 0.04); if (!under) continue;
    if (!hit(q.copy(p).addScaledVector(n, 0.0005), n, 0.04)) { clip++; worst = Math.max(worst, under.distance); }
  }
  // the shirt and jeans themselves: the shirt's hem (its lowest open edge) and the front of the shirt; the jeans' top
  const slot = G.attributes.gslot, GP = G.attributes.position, I = G.index.array, edges = new Map();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const x = I[t + e], y = I[t + (e + 1) % 3], k = x < y ? `${x},${y}` : `${y},${x}`; edges.set(k, (edges.get(k) || 0) + 1); }
  const open = new Set(); for (const [k, c] of edges) if (c === 1) for (const v of k.split(',')) open.add(+v);
  const hemY = J.Hips.y + CASUAL.shirt.hemBelowHip, hem = [], waist = { front: -Infinity, side: -Infinity };
  let shirtFront = -Infinity, bodyFront = -Infinity;
  for (const v of open) {
    const x = GP.getX(v), y = GP.getY(v), z = GP.getZ(v), s = Math.round(slot.getX(v));
    if (s === CASUAL.slots.shirt && Math.abs(y - hemY) < 0.06 && Math.abs(x) < J.LeftArm.x - 0.03) hem.push(y);
    if (s === CASUAL.slots.jeans && y > J.Hips.y - 0.12) { if (Math.abs(x) < 0.03 && z > 0) waist.front = Math.max(waist.front, y); if (Math.abs(z - J.Hips.z) < 0.03) waist.side = Math.max(waist.side, y); }
  }
  for (let i = 0; i < GP.count; i++) if (Math.round(slot.getX(i)) === CASUAL.slots.shirt && Math.abs(GP.getY(i) - hemY) < 0.03 && Math.abs(GP.getX(i)) < 0.05) shirtFront = Math.max(shirtFront, GP.getZ(i));
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > hemY && y < J.LeftArm.y - 0.05 && Math.abs(P.getX(i)) < 0.12) bodyFront = Math.max(bodyFront, P.getZ(i)); }
  hem.sort((x, y) => x - y);
  return { gaps, clip, worst, hemSpread: hem.length ? hem[hem.length - 1] - hem[0] : NaN, hemN: hem.length, waistDrop: waist.side - waist.front, shirtFront, bodyFront, body };
}

test('casual clothes grade with weight, both sexes: same ease, a straight hang, a level hem, no skin through', async () => {
  const a = await assetsP;
  for (const sex of Object.keys(SEXES)) {
    const base = fitReport(a, specOf(sex, 0));
    for (const w of WEIGHTS) {
      const r = w === 0 ? base : fitReport(a, specOf(sex, w)), tag = `${sex} weight ${w}`;
      if (process.env.FIT_LOG) console.log(tag, JSON.stringify({ ...r, body: undefined }));
      assert.equal(r.clip, 0, `${tag}: covered skin through the cloth at ${r.clip} points (worst ${(r.worst * 1000).toFixed(1)} mm)`);
      for (const [k, g] of Object.entries(r.gaps)) {
        assert.ok(Number.isFinite(g), `${tag}: a ${k} gap`);
        assert.ok(Math.abs(g - base.gaps[k]) < 0.005, `${tag}: ${k} ease ${(g * 1000).toFixed(1)} mm vs ${(base.gaps[k] * 1000).toFixed(1)} mm at average`);
      }
      assert.ok(r.hemN > 10 && r.hemSpread < 0.015, `${tag}: the hem is level (${(r.hemSpread * 100).toFixed(1)} cm over ${r.hemN} points)`);
      assert.ok(r.shirtFront >= r.bodyFront, `${tag}: the shirt hangs from the furthest-forward point (hem front ${r.shirtFront.toFixed(3)} vs body ${r.bodyFront.toFixed(3)})`);
    }
  }
  // a heavy man's waistband drops in front under his belly; an average man's runs level
  const heavy = fitReport(a, specOf('M', 1.2)), avg = base0(a);
  assert.ok(heavy.waistDrop > 0.02, `heavy: the waistband dips under the belly (${(heavy.waistDrop * 100).toFixed(1)} cm)`);
  assert.ok(Math.abs(avg.waistDrop) < 0.015, `average: the waistband is level (${(avg.waistDrop * 100).toFixed(1)} cm)`);
});
const base0 = (a) => fitReport(a, specOf('M', 0));

test('casual clothes grade with height too: tall and short, thin and heavy, the same ease and hang', async () => {
  const a = await assetsP;
  for (const sex of Object.keys(SEXES)) for (const h of [-1, 1]) {
    const base = fitReport(a, specOf(sex, 0, undefined, h));
    for (const w of [-0.6, 1.2]) {
      const r = fitReport(a, specOf(sex, w, undefined, h)), tag = `${sex} height ${h} weight ${w}`;
      if (process.env.FIT_LOG) console.log(tag, JSON.stringify({ ...r, body: undefined }));
      assert.equal(r.clip, 0, `${tag}: covered skin through the cloth at ${r.clip} points (worst ${(r.worst * 1000).toFixed(1)} mm)`);
      for (const [k, g] of Object.entries(r.gaps)) assert.ok(Math.abs(g - base.gaps[k]) < 0.005, `${tag}: ${k} ease ${(g * 1000).toFixed(1)} mm vs ${(base.gaps[k] * 1000).toFixed(1)} mm at average`);
      assert.ok(r.hemN > 10 && r.hemSpread < 0.015, `${tag}: the hem is level (${(r.hemSpread * 100).toFixed(1)} cm over ${r.hemN} points)`);
      assert.ok(r.shirtFront >= r.bodyFront, `${tag}: the shirt hangs from the furthest-forward point`);
    }
  }
});

test('cloth capsules follow the body: they grow with weight', async () => {
  const a = await assetsP, radii = (w) => {
    const f = makeFigure(a, { spec: specOf('M', w), outfit: casualOutfit(), team: teamCache() }); f.root.updateMatrixWorld(true);
    const r = f.stepCloth(0).radii; f.dispose?.(); return r;
  };
  const r0 = radii(0), r1 = radii(1.2);
  assert.ok(r1[0] > r0[0] + 0.002, `the hips-to-spine capsule grows (${r0[0].toFixed(3)} -> ${r1[0].toFixed(3)} m)`);
  assert.ok(r1[3] > r0[3] + 0.005, `the thigh capsule grows (${r0[3].toFixed(3)} -> ${r1[3].toFixed(3)} m)`);
});

test('casual shirt: the collar stays off the chin and the cloth spans the navel, both sexes, heavy', async () => {
  const a = await assetsP;
  for (const sex of Object.keys(SEXES)) for (const w of [0, 1.2]) {
    const spec = specOf(sex, w), body = bodyFor(a, spec), G = gearFor(a, spec, casualOutfit()).body.gear, J = body.joints, tag = `${sex} weight ${w}`;
    const GP = G.attributes.position, slot = G.attributes.gslot, P = body.geos.body.attributes.position;
    let high = 0, dent = 0;
    for (let i = 0; i < GP.count; i++) {
      if (Math.round(slot.getX(i)) !== CASUAL.slots.shirt) continue;
      if (GP.getY(i) > J.Neck.y + 0.012 && GP.getZ(i) > J.Neck.z + 0.03 && Math.abs(GP.getX(i)) < 0.03) high++;
    }
    // the front midline of the shirt from under the chest to above the hem: no hollow (a navel) deeper than 3 mm
    const yTop = J.Spine1.y, yBot = J.Hips.y + 0.02, bins = 24, front = new Array(bins).fill(-Infinity);
    for (let i = 0; i < GP.count; i++) {
      const y = GP.getY(i); if (Math.round(slot.getX(i)) !== CASUAL.slots.shirt || Math.abs(GP.getX(i)) > 0.012 || y > yTop || y < yBot || GP.getZ(i) < J.Hips.z) continue;
      const b = Math.min(bins - 1, Math.floor(((y - yBot) / (yTop - yBot)) * bins)); front[b] = Math.max(front[b], GP.getZ(i));
    }
    const f = front.filter(Number.isFinite);
    for (let k = 1; k < f.length - 1; k++) dent = Math.max(dent, Math.min(f[k - 1], f[k + 1]) - f[k]);
    assert.equal(high, 0, `${tag}: ${high} shirt points above the neck's base in front (a band under the chin)`);
    assert.ok(f.length > bins / 2 && dent < 0.003, `${tag}: a ${(dent * 1000).toFixed(1)} mm hollow in the shirt front (over ${f.length} bins)`);
    void P;
  }
});

test('jeans: the thigh is a smooth denim tube, no lumps or hollows, heavy and average, both sexes', async () => {
  const a = await assetsP, K = 12, bins = 10, ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
  for (const sex of Object.keys(SEXES)) for (const w of [0, 1.2]) {
    const spec = specOf(sex, w), body = bodyFor(a, spec), G = gearFor(a, spec, casualOutfit()).body.gear, J = body.joints, tag = `${sex} weight ${w}`;
    const mesh = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), top = body.measures.crotch - 0.03, bot = J.LeftLeg.y + 0.03;
    // the left thigh's outer cloth surface: rays out level from the leg's axis at K angles and `bins` heights
    const r = Array.from({ length: bins }, (_, b) => {
      const y = bot + ((top - bot) * b) / (bins - 1), t = (J.LeftUpLeg.y - y) / (J.LeftUpLeg.y - J.LeftLeg.y);
      o.set(J.LeftUpLeg.x + (J.LeftLeg.x - J.LeftUpLeg.x) * t, y, J.LeftUpLeg.z + (J.LeftLeg.z - J.LeftUpLeg.z) * t);
      return Array.from({ length: K }, (_, k) => {
        const th = (k / K) * Math.PI * 2; ray.set(o, d.set(Math.sin(th), 0, Math.cos(th))); ray.far = 0.3;
        const h = ray.intersectObject(mesh, false); return h.length ? h[0].distance : NaN; // the nearest: this leg's own cloth (not the other leg's)
      });
    });
    // per angle down the thigh: no height sunk more than 3 mm under the line between its neighbours (a lump's edge)
    let dent = 0, at = '';
    for (let k = 0; k < K; k++) for (let b = 1; b < bins - 1; b++) {
      const v = (r[b - 1][k] + r[b + 1][k]) / 2 - r[b][k]; if (v > dent) { dent = v; at = `angle ${k * 360 / K} deg, band ${b}`; }
    }
    if (process.env.FIT_LOG) console.log(tag, 'thigh hollow', (dent * 1000).toFixed(1), at);
    assert.ok(dent < 0.003, `${tag}: a ${(dent * 1000).toFixed(1)} mm hollow in the thigh's denim (${at})`);
  }
});
