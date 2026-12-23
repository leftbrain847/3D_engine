// Sewn clothes (src/garments.js, kits/1924/outfits.js): the garments load, fit every body, follow the pose, never let the
// skin through in any clip of the library, and stay inside their own budgets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, makeFigure, teamCache, bodyFor } from '../src/figures.js';
import { readClothes, jointDrive, swayStep, GARMENTS } from '../src/garments.js';
import { CLOTHS, WEAVE, clothLayer, drawCloth } from '../src/cloth_weave.js';
import { readMotionLibrary, createMotion, setAction } from '../src/motion.js';
import { withMoves } from '../src/moves.js';
import { withGunMoves } from '../src/gun_moves.js';
import { withStandMoves } from '../src/stand_moves.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { outfits } from '../kits/1924/outfits.js';

const BUDGET = {
  near: { tris: 7500, kb: 520 }, far: { tris: [2200, 420], kb: 160 }, // one garment
  outfit: { near: 19000, mid: 5200, far: 1500 },                       // a whole outfit's cloth triangles by level
  poke: { depth: 0.006, share: 0.004 },                                // cloth more than this (m) under drawn skin, as a share of a garment's points
};
const read = async (u) => { const b = await readFile(/^file:/.test(u) ? new URL(u) : u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const clothesP = assetsP.then(async (a) => { const c = await readClothes(a, { path: outfits.clothes, read, textures: false }); return c.load(c.names); });
const wear = (c, k) => c.outfit({ key: k, ...outfits.sets[k] });
const SHAPES = { base: {}, heavy: { weight: 1.2 }, thin: { weight: -1 }, short_woman: { height: -1, gender: 0 }, tall: { height: 1 } };

test('every outfit names garments that exist and gives each part a cloth the engine knows', async () => {
  const c = await clothesP;
  for (const [k, o] of Object.entries(outfits.sets)) {
    assert.ok(o.label && new Set(o.wear.map((g) => c.doc.garments[g].sheet)).size <= GARMENTS.maxSheets, k);
    for (const g of o.wear) { const H = c.doc.garments[g]; assert.ok(H, `${k}: ${g}`); for (const part of Object.keys(o.looks[g])) assert.ok(H.parts.includes(part), `${k}: ${g} has no part ${part}`); for (const l of Object.values(o.looks[g])) assert.ok(CLOTHS[l.cloth], `${k}: cloth ${l.cloth}`); }
    wear(c, k);
  }
  for (const n of Object.keys(CLOTHS)) assert.ok(clothLayer(n) >= 0, n);
});

test('sizes: each garment and each outfit inside its budget, near and far', async () => {
  const c = await clothesP, dir = new URL(outfits.clothes), kb = async (f) => (await stat(new URL(f, dir))).size / 1024;
  for (const [n, H] of Object.entries(c.doc.garments)) {
    const own = H.sheet === n, near = await kb(`${n}_near.bin`) + (own ? await kb(`${n}_a.webp`) + await kb(`${n}_b.webp`) : 0), far = await kb(`${n}.bin`) + (own ? await kb(`${n}_a_far.webp`) + await kb(`${n}_b_far.webp`) : 0);
    assert.ok(near < BUDGET.near.kb, `${n}: near ${near.toFixed(0)} KB`); assert.ok(far < BUDGET.far.kb, `${n}: far ${far.toFixed(0)} KB`);
    assert.ok(H.lods[0].nt < BUDGET.near.tris && H.lods[1].nt < BUDGET.far.tris[0] && H.lods[2].nt < BUDGET.far.tris[1], `${n}: ${H.lods.map((l) => l.nt)}`);
  }
  for (const [k, o] of Object.entries(outfits.sets)) for (const [i, lv] of ['near', 'mid', 'far'].entries()) { const t = o.wear.reduce((s, g) => s + c.doc.garments[g].lods[i].nt, 0); assert.ok(t < BUDGET.outfit[lv], `${k} ${lv}: ${t}`); }
});

test('fits every body shape: finite, outside the skin it was cut to lie on, and it moves with the body', async () => {
  const a = await assetsP, c = await clothesP;
  for (const k of Object.keys(outfits.sets)) for (const [s, values] of Object.entries(SHAPES)) for (const lev of ['body', 'body_lod1', 'body_lod2']) {
    const o = wear(c, k), geo = bodyFor(a, { kind: 'character', values }).geos[lev];
    geo.computeBoundingBox(); const top = geo.boundingBox.max.y; // a cap or a toque stands a little over the head, nothing else does
    for (const g of o.garments) {
      const m = g.cut(geo), P = m.attributes.position; assert.ok(P.array.every(Number.isFinite) && m.attributes.normal.array.every(Number.isFinite), `${k}/${g.name}/${s}`);
      const L = c.doc.garments[g.name].lods.find((l) => l.nb === geo.attributes.position.count); assert.equal(m.index.count, L.nt * 3);
      m.computeBoundingBox(); const h = m.boundingBox; assert.ok(h.min.y > -0.05 && h.max.y < top + 0.2 && Math.abs(h.max.x) < 1, `${k}/${g.name}/${s}: ${JSON.stringify(h)}`);
    }
  }
});

test('the pose drives the joint shapes: none hanging, a bent elbow, a raised knee', async () => {
  const a = await assetsP, f = makeFigure(a, { spec: { values: {} } }), B = Object.fromEntries(f.skeleton.bones.map((b) => [b.name, b])), turn = (n, ax, deg) => { B[n].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), deg / 57.2958)); f.root.updateMatrixWorld(true); };
  f.root.updateMatrixWorld(true); const at = () => [...jointDrive(f.skeleton)], d0 = at(); assert.ok(d0.every((x) => x >= 0 && x <= GARMENTS.over));
  for (const [n, i] of [['LeftForeArm', 0], ['LeftLeg', 8]]) { let best = 0; for (const ax of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const deg of [70, -70]) { const q = B[n].quaternion.clone(); turn(n, ax, deg); best = Math.max(best, at()[i]); B[n].quaternion.copy(q); } assert.ok(best > d0[i] + 0.4, `${n}: ${best} from ${d0[i]}`); }
  f.dispose();
});

test('loose hems trail a runner and settle after a stop, never further than their leash', () => {
  const st = {}, p = new THREE.Vector3(); let most = 0; for (let i = 0; i < 60; i++) { p.z += 4.6 / 60; most = Math.max(most, swayStep(st, p, 1 / 60).length()); }
  assert.ok(st.lag.z < -0.02 && most <= GARMENTS.sway.max * 1.8, `${st.lag.z} ${most}`);
  let swings = 0, last = Math.sign(st.lag.z); for (let i = 0; i < 180; i++) { swayStep(st, p, 1 / 60); if (Math.sign(st.lag.z) !== last) { swings++; last = Math.sign(st.lag.z); } }
  assert.ok(st.lag.length() < 0.002 && swings >= 1, `settled ${st.lag.length()}, swings ${swings}`);
});

test('clothes change at runtime: hero, prisoner and back, the skin put back in between', async () => {
  const a = await assetsP, c = await clothesP, f = makeFigure(a, { spec: { values: {} }, outfit: wear(c, 'hero'), team: teamCache(), lazyLevels: true, level: 0 }), tris = () => f.meshes.body.geometry.index.count, hero = tris();
  f.setOutfit(null); const bare = tris(); assert.ok(hero < bare * 0.68, `the clothes hide the skin under them (${hero} of ${bare})`);
  f.setOutfit(wear(c, 'prisoner'), { team: teamCache() }); assert.ok(f.meshes.body_gear.visible && tris() < bare); for (const k of [0, 1, 2]) { f.setLevel(k); assert.ok(f.cost().draws <= 4, `level ${k}: ${JSON.stringify(f.cost())}`); }
  f.dispose();
});

test('a near level that is not here yet: the middle one serves, and it can be let go', async () => {
  const a = await assetsP, c = await readClothes(a, { path: outfits.clothes, read, textures: false }), w = outfits.sets.hero.wear; await c.load(w, { near: false }); assert.equal(c.hasNear(w), false);
  const f = makeFigure(a, { spec: { values: {} }, outfit: wear(c, 'hero'), team: teamCache(), lazyLevels: true, level: 1 }); assert.equal(f.level, 1); f.setLevel(2);
  await c.load(w); assert.equal(c.hasNear(w), true); f.setLevel(0); assert.equal(f.level, 0); c.unloadNear(w); assert.equal(c.hasNear(w), false); f.dispose();
});

test('no skin through the cloth in any clip of the library', async () => {
  const a = await assetsP, c = await clothesP, P = new URL('../kits/football/assets/players/', import.meta.url).href, meta = JSON.parse(new TextDecoder().decode(await read(`${P}motions.json`)));
  const lib = withStandMoves(withGunMoves(withMoves(await readMotionLibrary(`${P}motions.gltf`, footballMotionTable(meta), { read }), a.skeleton), a.skeleton), a.skeleton), actions = Object.keys(lib.table.actions || lib.table), bad = [];
  const speed = { walk: 1.3, move: 4.6, run: 5, jog: 3, sprint: 7, crouch_walk: 0.7 }, v = new THREE.Vector3(), n = new THREE.Vector3(), drive = new Float32Array(12);
  for (const k of Object.keys(outfits.sets)) {
    const f = makeFigure(a, { spec: { values: {} }, outfit: wear(c, k), team: teamCache(), lazyLevels: true, level: 1 }), body = f.meshes.body_lod1, gear = f.meshes.body_lod1_gear, drawn = new Set(body.geometry.index.array), bp = body.geometry.attributes.position, ids = body.geometry.index.array;
    // which drawn skin lies under each cloth point: the garments' own binding
    const G = gear.geometry, off = []; let base = 0; for (const g of outfits.sets[k].wear) { const H = c.doc.garments[g].lods[1]; off.push([base, H.nv, new Uint16Array(c.garment(g).far, H.bind, H.nv * 3), new Uint8Array(c.garment(g).far.bin, H.bary, H.nv * 3), g]); base += H.nv; }
    void bp; void ids; const X = new Float32Array(body.geometry.attributes.position.count * 3), N = body.geometry.attributes.normal, skinAt = (i) => { if (!done[i]) { done[i] = 1; body.getVertexPosition(i, v); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; } }; let done;
    for (const act of actions) {
      const m = createMotion(f, lib, { facing: false }); setAction(m, act, { speed: speed[act] || 0, heading: 0 });
      for (let t = 0; t < 6; t++) {
        m.update(t ? 0.21 : 0.05); f.root.updateMatrixWorld(true); jointDrive(f.skeleton, drive); done = new Uint8Array(X.length / 3);
        for (const [b0, nv, bind, bary, g] of off) {
          let deep = 0;
          for (let i = 0; i < nv; i++) {
            const j = [bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]]; if (!(drawn.has(j[0]) && drawn.has(j[1]) && drawn.has(j[2]))) continue;
            v.fromBufferAttribute(G.attributes.position, b0 + i); for (let s = 0; s < 3; s++) { const q = G.attributes[`gshape${s}`], w = q.getW(b0 + i) * 16, d = drive[Math.floor(w)] * GARMENTS.range; v.x += q.getX(b0 + i) * d; v.y += q.getY(b0 + i) * d; v.z += q.getZ(b0 + i) * d; }
            gear.applyBoneTransform(b0 + i, v); const cx = v.x, cy = v.y, cz = v.z; let sx = 0, sy = 0, sz = 0; n.set(0, 0, 0);
            for (let q = 0; q < 3; q++) { skinAt(j[q]); const w = bary[i * 3 + q] / 255; sx += X[j[q] * 3] * w; sy += X[j[q] * 3 + 1] * w; sz += X[j[q] * 3 + 2] * w; }
            const e = [1, 2].map((q) => new THREE.Vector3(X[j[q] * 3] - X[j[0] * 3], X[j[q] * 3 + 1] - X[j[0] * 3 + 1], X[j[q] * 3 + 2] - X[j[0] * 3 + 2])); n.crossVectors(e[0], e[1]).normalize();
            if ((cx - sx) * n.x + (cy - sy) * n.y + (cz - sz) * n.z < -BUDGET.poke.depth) deep++;
          }
          if (deep / nv > BUDGET.poke.share) bad.push(`${k}/${g} in ${act} at ${t}: ${deep} of ${nv}`);
        }
      }
      m.dispose();
    }
    void N; f.dispose();
  }
  assert.equal(bad.length, 0, `${bad.length}: ${bad.slice(0, 12).join('; ')}`);
});

test('the cloth pictures tile and carry relief', () => {
  for (const d of WEAVE.draws) { const px = drawCloth(d); assert.equal(px.length, WEAVE.size ** 2 * 4); let lo = 255, hi = 0; for (let i = 0; i < px.length; i += 4) { lo = Math.min(lo, px[i]); hi = Math.max(hi, px[i]); } assert.ok(hi - lo > (d === 'smooth' ? 2 : 20), `${d}: ${lo}..${hi}`); }
});

test('the coarser a level, the further in front of the skin it is sorted; the shape itself does not move', async () => {
  const a = await assetsP, c = await clothesP, F = GARMENTS.front, o = wear(c, 'hero'), geos = bodyFor(a, { kind: 'character', values: {} }).geos; assert.ok(F[0] < F[1] && F[1] < F[2]);
  ['body', 'body_lod1', 'body_lod2'].forEach((lev, k) => { for (const g of o.garments) { const w = g.cut(geos[lev]).attributes.gpart; assert.equal(w.normalized, false); assert.equal(w.array[3], Math.round(F[k] * 1000), `${g.name} ${lev}`); } });
});

test('the hero wears his own fatigues: nothing he has on is worn by anyone on the base, and the camouflage is only his', () => {
  const S = outfits.sets, him = S.hero, camo = (o) => Object.values(o.looks).some((g) => Object.values(g).some((p) => p.pattern === 'camo')); assert.ok(camo(him)); assert.ok(him.wear.includes('fatigue_tee') && him.wear.includes('fatigue_trousers'));
  for (const [k, o] of Object.entries(S)) if (k !== 'hero') { assert.ok(!camo(o) || !o.wear.includes('fatigue_trousers'), k); assert.equal(o.wear.filter((n) => him.wear.includes(n)).length, 0, `${k} shares a piece with the hero`); }
});
