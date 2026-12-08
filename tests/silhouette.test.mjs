// "No polygons" on close-up figures: the ear's rim, a bald skull and the shoulders' tops (the faceting sheet's three
// spots) trace smooth outlines, measured on the baked close-up body for a woman of 61 and a man of 55. The close-up
// bake splits those regions (FACE_SUBDIV.outline), evens out the coarse mesh's kinks first (FACE_SUBDIV.relax), blurs
// the thin-tissue glow by distance (SKIN_THICK.smooth) and gives the skin shader a per-vertex curvature (curvAttribute),
// so the red light under the skin no longer shows each triangle. Each measure fails on the old bake (outline off).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { FACE_SUBDIV, relaxRegion } from '../src/face_subdiv.js';
import { SKIN_THICK, thinAttribute, curvAttribute } from '../src/skin_thickness.js';
import { bakeFace, faceSkinMaterial } from '../src/face_render.js';
import { loadFigureAssets, skinMaterial } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { SPOTS, spotKinks } from './silhouette_util.mjs';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const look = async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url), 'utf8')).spec;
/** The most a smooth outline may kink (deg) per spot: the old bake's worst were ear 32-36, skull 21-23, shoulder 15-21. */
const LIMIT = { ear: 18, skull: 9, shoulder: 10 };

test('the close-up outlines are smooth at the ear, the skull and the shoulders (a woman of 61, a man of 55); the old bake was not', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const off = { outline: FACE_SUBDIV.outline, relax: FACE_SUBDIV.relax };
  for (const id of ['f_bun_61', 'm_crew_55']) {
    const spec = await look(id);
    const c0 = process.cpuUsage(); const { body } = bakeFace(assets, spec, spec, { detail: true }); const u = process.cpuUsage(c0), ms = (u.user + u.system) / 1000;
    assert.ok(ms < 8000, `${id}: close-up bake ${ms.toFixed(0)} ms`);
    assert.ok(body.index.count / 3 <= FACE_SUBDIV.maxTris, 'within the triangle budget');
    Object.assign(FACE_SUBDIV, { outline: { ...off.outline, passes: 0 }, relax: { ...off.relax, iterations: {} } });
    let old; try { old = bakeFace(assets, spec, spec, { detail: true }).body; } finally { Object.assign(FACE_SUBDIV, off); }
    for (const [k, spot] of Object.entries(SPOTS)) {
      const now = spotKinks(body, spot), was = spotKinks(old, spot);
      assert.ok(now.n > 100, `${id} ${k}: the outline is measured (${now.n} steps)`);
      assert.ok(now.max < LIMIT[k], `${id} ${k}: worst kink ${now.max.toFixed(1)} deg (limit ${LIMIT[k]})`);
      assert.ok(was.max > LIMIT[k], `${id} ${k}: the old bake kinked ${was.max.toFixed(1)} deg (the measure sees facets)`);
    }
  }
});

test('the measure: a fine sphere\'s outline has no kinks, a coarse one\'s has one at every corner', () => {
  const at = (seg) => { const g = new THREE.SphereGeometry(0.1, seg, seg); g.translate(0, 1.85, -0.05); g.setAttribute('frest', g.attributes.position.clone()); return g; };
  const spot = { region: () => true, views: [{ dir: [0, 0, -1], centre: [0, 1.85, -0.05], from: 20, to: 160 }] };
  const fine = spotKinks(at(160), spot), coarse = spotKinks(at(16), spot);
  assert.ok(fine.max < 2, `fine ${fine.max.toFixed(2)}`); assert.ok(coarse.max > 8, `coarse (22.5 deg corners, a step either side may share one) ${coarse.max.toFixed(1)}`);
});

test('relaxRegion evens a kink out over its neighbours, moves no vertex past maxMove, keeps the border', () => {
  // a plane with a ridge along one line of vertices (a kink in its profile)
  const g = new THREE.PlaneGeometry(0.2, 0.2, 20, 20); g.translate(0.15, 1.5, 0); const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - 0.15) < 1e-6) P.setZ(i, 0.004);
  g.setAttribute('frest', P.clone()); g.computeVertexNormals();
  const before = P.clone(), R = { ...FACE_SUBDIV.relax, maxMove: 0.002 };
  const most = relaxRegion(g, { box: [[0.06, 0.24], [1.41, 1.59], [-1]] }, 6, R);
  assert.ok(most > 0 && most <= 0.002 + 1e-9, `moved ${most}`);
  let ridge = 0, border = 0;
  for (let i = 0; i < P.count; i++) {
    if (Math.abs(P.getX(i) - 0.15) < 1e-6 && Math.abs(P.getY(i) - 1.5) < 0.05) ridge = Math.max(ridge, P.getZ(i));
    const x = Math.abs(before.getX(i)), y = before.getY(i); if (x < 0.06 || x > 0.24 || y < 1.41 || y > 1.59) border = Math.max(border, Math.abs(P.getZ(i) - before.getZ(i)));
  }
  assert.ok(ridge < 0.0035, `the ridge comes down (${(ridge * 1000).toFixed(2)} mm of 4)`); assert.equal(border, 0, 'outside the region nothing moves');
});

test('curvature per vertex: 1/r on a sphere, about k/2 on a cylinder; the skin shader reads it on close-up bodies', () => {
  const s = new THREE.SphereGeometry(0.05, 64, 48), k = curvAttribute(s); let sum = 0; for (let i = 0; i < k.count; i++) sum += k.getX(i);
  assert.ok(Math.abs(sum / k.count - 20) < 1.5, `sphere ${(sum / k.count).toFixed(1)} (1/r = 20)`);
  const c = new THREE.CylinderGeometry(0.05, 0.05, 0.2, 64, 32, true), kc = curvAttribute(c); let sc = 0, n = 0; for (let i = 0; i < kc.count; i++) { if (Math.abs(c.attributes.position.getY(i)) < 0.08) { sc += kc.getX(i); n++; } }
  assert.ok(sc / n > 6 && sc / n < 14, `cylinder ${(sc / n).toFixed(1)} (k/2 = 10)`);
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 40, choices: {}, values: {}, colors: {} }, (map, nm, S, o) => skinMaterial(new THREE.Texture(), null, undefined, o), { device: 'desktop' });
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh, null);
  assert.ok(sh.vertexShader.includes('attribute float fcurv;') && sh.vertexShader.includes('vCurv = fcurv;'));
  assert.ok(sh.fragmentShader.includes('fCurv = vFine > 0.5 ? vCurv :'), 'close-up bodies: the per-vertex curvature');
  assert.match(m.customProgramCacheKey(), /face-39/);
});

test('the thin-tissue glow is blurred by distance and stays off a surface facing another way', () => {
  // two thin slabs at right angles meeting at an edge: one glows (thin), its glow must not spread onto the other's face
  const g = new THREE.BoxGeometry(0.002, 0.04, 0.04, 1, 20, 20); g.translate(0.09, 1.75, 0); g.setAttribute('frest', g.attributes.position.clone());
  const A = thinAttribute(g, { ...SKIN_THICK, regions: [] }); let lo = 1, hi = 0;
  for (let i = 0; i < A.count; i++) { lo = Math.min(lo, A.getX(i)); hi = Math.max(hi, A.getX(i)); }
  assert.ok(hi > 0.8, `a 2 mm slab glows (${hi.toFixed(2)})`);
  const N = g.attributes.normal; let side = 0; for (let i = 0; i < A.count; i++) if (Math.abs(N.getX(i)) < 0.5) side = Math.max(side, A.getX(i));
  // the slab's thin edges face sideways (y, z): their own rays cross 4 cm, no glow, and the faces' glow stays off them
  assert.ok(side < 0.05, `the edges facing another way: ${side.toFixed(3)}`);
  assert.ok(SKIN_THICK.smooth > 0.001 && SKIN_THICK.smooth < 0.005, 'a few millimetres');
});
