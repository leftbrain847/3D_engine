// Reuse first (queue 0.0.06, J 02:17): cheap variants of what the engine already has, for a 1924 town. Lantern and
// ember flames, smoke motes, wine and soup spills build with the same modules and keep the flame budget; every period
// furniture piece names a real modern recipe and builds in its 1924 colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { useKit, clearContent, buildFurniture, CONTENT } from '../src/index.js';
import { FLAME, flame, disposeFlame, updateFlames } from '../src/flame.js';
import { MOTES, motesEmitter, disposeMotesEmitter, moteEmberColour, moteDerive } from '../src/motes.js';
import { LIQUID, liquidSurface, disposeLiquids } from '../src/liquid.js';
import { modernKit } from '../kits/modern/index.js';
import { kit1924 } from '../kits/1924/index.js';

const cost = (g) => { let draws = 0, tris = 0; g.traverse((o) => { if (o.isMesh || o.isPoints) { draws++; tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; } }); return { draws, tris }; };

test('lantern and ember flames build small, without holder or sparks, within the torch budget', () => {
  for (const s of ['lantern', 'ember']) {
    const g = flame(s); const c = cost(g);
    assert.ok(c.draws <= 3 && c.tris <= 150, `${s}: ${c.draws} draws, ${c.tris} tris`);
    assert.equal(g.getObjectByName('flame_holder'), undefined, `${s} has no holder`);
    assert.equal(g.getObjectByName('flame_sparks'), undefined, `${s} has no sparks`);
    g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.getObjectByName('flame_body'));
    assert.ok(b.max.y - b.min.y <= FLAME.sizes[s].length * 1.6 + 1e-6, `${s} height ${(b.max.y - b.min.y).toFixed(3)}`);
    disposeFlame(g);
  }
  assert.ok(FLAME.sizes.ember.length < FLAME.sizes.lantern.length && FLAME.sizes.lantern.length < FLAME.sizes.torch.length);
  updateFlames(1, 1 / 60, 1165); // still steps with the new sizes registered
});

test('smoke rises like embers but in greys, normal-blended and slower', () => {
  const S = MOTES.presets.smoke, E = MOTES.presets.embers;
  assert.equal(S.kind, 'embers'); assert.equal(S.blending, 'normal');
  assert.ok(S.life[0] > E.life[1] && S.size > E.size && S.count <= 40);
  for (const p of [0, 0.5, 0.99]) { const [r, g, b] = moteEmberColour(moteDerive('embers', S.volume, S), p); assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 0.12, `grey at ${p}`); }
  const m = motesEmitter('smoke', { seed: 3 }); assert.ok(m.isPoints); disposeMotesEmitter(m);
});

test('wine and soup are still, foamless water: same shader shape, their own colours', () => {
  for (const k of ['wine', 'soup']) {
    const P = LIQUID.presets[k], W = LIQUID.presets.water;
    assert.equal(P.pattern.mode, W.pattern.mode); assert.notEqual(P.base, W.base);
    assert.ok(P.pattern.amount < W.pattern.amount && P.flow.speed[0] < W.flow.speed[0]);
    const g = liquidSurface(k, { len: 0.6, wid: 0.4, seed: 1 }); assert.ok(g.isGroup);
  }
  disposeLiquids();
});

test('period furniture: every piece is a real modern recipe and builds in its 1924 colour', () => {
  clearContent(); useKit(modernKit); useKit(kit1924);
  const P = kit1924.periodFurniture;
  assert.ok(Object.keys(P).length >= 12);
  for (const [name, f] of Object.entries(P)) {
    assert.ok(CONTENT.furniture[f.recipe], `${name}: modern recipe ${f.recipe}`);
    assert.match(f.color, /^#[0-9a-f]{6}$/i, name);
    const g = buildFurniture(f.recipe, { color: f.color, device: 'phone' }); assert.ok(g.isObject3D, name);
  }
  assert.ok(Object.values(P).some((f) => f.hide), 'at least one doubles as a hiding place');
});
