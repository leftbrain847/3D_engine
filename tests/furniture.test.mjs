// Furniture: the modern kit's recipes build without a DOM, inside their footprint and triangle budget; placement,
// colours, states and the registry work; the kit stays plain data that imports neither src/ nor three.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import {
  useKit, clearContent, CONTENT, buildFurniture, furnitureIds, furnitureRecipe, furnitureColor, furnitureTransform, triangleCount,
  furnitureState, animateFurniture, setLightBudget, ghostOf, FURNITURE, registerFurnitureRecipes, registerFurnitureTextures, defaultVerbs,
} from '../src/index.js';
import { modernKit, SHAPES } from '../kits/modern/index.js';

useKit(modernKit);
const B = (id, o = {}) => buildFurniture(id, { device: 'phone', animate: false, ...o });
const bounds = (o) => { o.updateMatrixWorld(true); const b = new THREE.Box3(); o.traverse((m) => { if (m.isMesh && m.visible && !m.material.transparent) b.expandByObject(m); }); return b; };
const vis = (o, n) => (o.userData.parts[n] || []).some((m) => m.visible);

test('the modern kit registers a hundred recipes with shapes, verbs and a palette', () => {
  assert.equal(furnitureIds().length, 100);
  assert.deepEqual(furnitureIds(), Object.keys(SHAPES));
  for (const id of furnitureIds()) {
    const r = furnitureRecipe(id);
    assert.equal(typeof r.build, 'function', id); assert.ok(r.kind && r.mount && r.colors.length, id);
  }
  assert.ok(CONTENT.palettes.modern.length >= 8 && CONTENT.colors.oak === '#c49a6c');
  const verbs = defaultVerbs();
  assert.deepEqual(verbs.menuFor({ id: 1 }, { kind: 'sofa' }).map((v) => v.id), ['sit', 'lie']);
  assert.deepEqual(verbs.menuFor({ id: 1 }, { kind: 'lamp', on: true }).map((v) => v.id), ['switch_off']);
  assert.deepEqual(verbs.menuFor({ id: 1 }, { kind: 'stove', broken: true }), []);
  // every verb key is a kind some recipe has
  const kinds = new Set(Object.values(SHAPES).map((s) => s.kind));
  for (const k of Object.keys(modernKit.furnitureVerbs)) assert.ok(kinds.has(k), `verbs for unknown kind ${k}`);
});

test('every recipe builds on phone and desktop within its triangle and draw-call budget', () => {
  for (const id of furnitureIds()) for (const device of ['phone', 'desktop']) {
    const o = buildFurniture(id, { device, animate: false }), n = triangleCount(o);
    assert.ok(n > 10, `${id} is empty`);
    assert.ok(n <= FURNITURE.quality[device].maxTris, `${id} ${device}: ${n} triangles`);
    let meshes = 0; o.traverse((m) => { if (m.isMesh) meshes++; });
    assert.ok(meshes <= FURNITURE.maxDrawCalls, `${id}: ${meshes} draw calls`);
  }
});

test('origin at the footprint NW corner, inside the footprint, mounted where its shape says', () => {
  const t = 0.07;
  for (const id of furnitureIds()) {
    const s = furnitureRecipe(id);
    if (s.mount === 'opening') continue;
    const b = bounds(B(id)), [w, d] = s.footprint;
    assert.ok(b.min.y > -0.012, `${id} goes below the floor`);
    if (!s.overhang) assert.ok(b.min.x > -t && b.min.z > -t && b.max.x < w + t && b.max.z < d + t, `${id} leaves its footprint`);
    const top = s.mount === 'wall' ? s.mountHeight + s.height : s.mount === 'ceiling' ? FURNITURE.ceilingHeight : s.height;
    if (s.kind !== 'stairs') assert.ok(b.max.y < top + 0.3, `${id} taller than its height (${b.max.y.toFixed(2)} > ${top})`);
    if (s.mount === 'wall') assert.ok(b.min.z >= FURNITURE.wallGap - 0.01 && b.max.z < 0.45, `${id} should hang on the north wall`);
    if (s.mount === 'ceiling') assert.ok(b.max.y > FURNITURE.ceilingHeight - 0.05, `${id} should hang from the ceiling`);
  }
  // a lower ceiling moves ceiling pieces down
  assert.ok(bounds(B('chandelier', { ceilingHeight: 2.4 })).max.y < 2.45);
});

test('openings are centred on the wall line and at least as wide as the opening', () => {
  for (const id of furnitureIds().filter((i) => furnitureRecipe(i).mount === 'opening')) {
    const s = furnitureRecipe(id), b = bounds(B(id));
    assert.ok(Math.abs(b.min.x + b.max.x) < 0.02 && Math.abs(b.min.z + b.max.z) < 0.12, `${id} not centred`);
    assert.ok(b.max.x - b.min.x >= s.opening.width, `${id} narrower than its opening`);
  }
});

test('clones share geometry, colours pick swatches, the transform lands on the tiles', () => {
  const s = furnitureRecipe('sofa_3');
  const a = B('sofa_3', { color: 1 }), b = B('sofa_3', { color: 1 });
  const ga = [], gb = []; a.traverse((m) => m.isMesh && ga.push(m.geometry)); b.traverse((m) => m.isMesh && gb.push(m.geometry));
  assert.equal(ga[0], gb[0]); assert.notEqual(a, b);
  assert.equal(a.userData.furniture, 'sofa_3'); assert.equal(a.userData.kind, 'sofa'); assert.equal(a.userData.color, s.colors[1]);
  assert.equal(furnitureColor(s.colors, -1), s.colors.at(-1)); assert.equal(furnitureColor(s.colors, '#ABCDEF'), '#abcdef'); assert.equal(furnitureColor(s.colors), s.colors[0]);
  for (let r = 0; r < 4; r++) {
    const o = B('sofa_3'), p = furnitureTransform(s.footprint, 5, 7, r);
    o.position.set(p.px, 0, p.pz); o.rotation.y = p.ry;
    const bb = bounds(o), [w, d] = r % 2 ? [s.footprint[1], s.footprint[0]] : s.footprint;
    assert.ok(bb.min.x > 5 - 0.07 && bb.max.x < 5 + w + 0.07 && bb.min.z > 7 - 0.07 && bb.max.z < 7 + d + 0.07, `rot ${r}`);
  }
  // a game's own shape overrides the registered one (a wider bench)
  const wide = bounds(B('bench_outdoor', { shape: { footprint: [3, 1] } }));
  assert.ok(wide.max.x > furnitureRecipe('bench_outdoor').footprint[0] + 0.2);
  assert.throws(() => B('no_such_piece'), /unknown furniture/);
});

test('states toggle what the recipes name, lights stay within the budget, animation is deterministic', () => {
  const bed = B('bed_double');
  assert.ok(vis(bed, 'duvet') && !vis(bed, 'duvet_unmade'));
  furnitureState(bed, { unmade: true });
  assert.ok(!vis(bed, 'duvet') && vis(bed, 'duvet_unmade') && vis(bed, 'pillows_unmade'));
  const tv = B('tv_flat'), off = tv.userData.parts.screen[0].material;
  furnitureState(tv, { on: true }); assert.notEqual(tv.userData.parts.screen[0].material, off);
  furnitureState(tv, { on: false }); assert.equal(tv.userData.parts.screen[0].material, off);
  const tub = B('bathtub');
  assert.ok(!vis(tub, 'water')); furnitureState(tub, { water: true }); assert.ok(vis(tub, 'water'));
  const fridge = B('fridge_basic');
  furnitureState(fridge, { broken: true, fire: true, dirty: true });
  for (const n of ['state:broken', 'state:fire', 'state:dirty']) assert.ok(fridge.getObjectByName(n), n);
  furnitureState(fridge, { broken: false, fire: false, dirty: false });
  for (const n of ['state:broken', 'state:fire', 'state:dirty']) assert.ok(!fridge.getObjectByName(n), n);
  // dirty tables get dishes on top
  const table = B('table_dining_4'); furnitureState(table, { dirty: true });
  assert.ok(bounds(table.getObjectByName('state:dirty')).min.y >= furnitureRecipe('table_dining_4').surfaceHeight - 0.02);
  // five lamps on, a budget of two: only the two nearest shine
  const scene = new THREE.Scene(), lamps = [];
  for (let i = 0; i < 5; i++) { const l = B('lamp_floor'); l.position.x = i * 3; scene.add(l); furnitureState(l, { on: true }); lamps.push(l); }
  setLightBudget(2);
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 1, 0); scene.add(cam);
  animateFurniture(1, cam);
  const shining = lamps.map((l) => { let on = false; l.traverse((o) => { if (o.isPointLight && o.visible) on = true; }); return on; });
  assert.deepEqual(shining, [true, true, false, false, false]);
  // fire flicker depends only on time
  const f1 = B('stove_basic'), f2 = B('stove_basic'); scene.add(f1, f2);
  furnitureState(f1, { fire: true }); furnitureState(f2, { fire: true });
  animateFurniture(2.5, cam);
  const fl = (o) => { let v; o.traverse((x) => { if (x.isPointLight && x.userData.fire) v = x.intensity; }); return v; };
  assert.equal(fl(f1), fl(f2));
  setLightBudget(FURNITURE.lights.max.desktop);
});

test('ghostOf swaps in the preview material and keeps the real one', () => {
  const o = ghostOf(B('chair_dining'), false);
  o.traverse((m) => { if (m.isMesh) { assert.ok(m.material.transparent); assert.ok(m.userData.realMat); } });
});

test('the registry checks recipes and clears with the rest of the content', () => {
  assert.throws(() => registerFurnitureRecipes({ x: { footprint: [1, 1], height: 1 } }), /build/);
  assert.throws(() => registerFurnitureRecipes({ x: { footprint: [1], height: 1, build() {} } }), /footprint/);
  assert.throws(() => registerFurnitureRecipes({ x: { footprint: [1, 1], height: 1, mount: 'roof', build() {} } }), /mount/);
  assert.throws(() => registerFurnitureTextures({ x: {} }), /paint/);
  registerFurnitureRecipes({ crate: { footprint: [1, 1], height: 0.5, colors: ['#8a5a3b'], build(k) { k.box(k.m('wood'), 0.8, 0.5, 0.8); } } });
  const b = bounds(B('crate'));
  assert.ok(Math.abs(b.max.y - 0.5) < 1e-6 && Math.abs(b.min.x - 0.1) < 1e-6);
  clearContent();
  assert.deepEqual(furnitureIds(), []); assert.deepEqual(CONTENT.furnitureTextures, {});
  useKit(modernKit);
});

test('the modern kit is plain data plus builders: no imports from src/ or three', () => {
  const walk = (u) => readdirSync(u, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, u)) : e.name.endsWith('.js') ? [new URL(e.name, u)] : []));
  for (const f of walk(new URL('../kits/modern/', import.meta.url))) {
    const code = readFileSync(f, 'utf8');
    for (const m of code.matchAll(/^import .* from '([^']+)'/gm)) assert.ok(m[1].startsWith('./') && !m[1].includes('src/'), `${f.pathname}: imports ${m[1]}`);
    assert.doesNotMatch(code, /Math\.random|Date\.now/, f.pathname);
    assert.doesNotMatch(code.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''), /\bprices?\b|\bcost\b|\bhunger\b/, `${f.pathname}: game content`);
  }
  for (const f of ['furniture.js', 'furniture_parts.js', 'furniture_materials.js', 'furniture_state.js']) {
    assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
  }
});

test('recipes get a named list of three classes (FURNITURE_THREE): every one the modern kit uses', async () => {
  const { FURNITURE_THREE } = await import('../src/furniture.js');
  const walk = (u) => readdirSync(u, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, u)) : e.name.endsWith('.js') ? [new URL(e.name, u)] : []));
  for (const f of walk(new URL('../kits/modern/', import.meta.url))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)) {
      const pool = f.pathname.endsWith('textures.js') ? { Color: THREE.Color } : FURNITURE_THREE;
      assert.equal(pool[m[1]], THREE[m[1]], `${f.pathname}: ${m[1]} not in the toolkit`);
    }
  }
});
