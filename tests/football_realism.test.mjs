// Football realism: the body types read as their positions (heights, bulk, no soft belly), the jersey is a tight
// stretch fit (no tent below the pads, hollows spanned), numbers hold on their side of the torso, sleeves and jersey
// shade as one cloth, fabric settings reach the shader, and the motion layers (a throw's cock, block hands, loops
// that reach all the time) behave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets, bodyFor, gearFor, skinMaterial, FIGURES } from '../src/figures.js';
import { shareSeamNormals, garmentMaterial } from '../src/gear.js';
import { createMotionState, requestAction, stepMotion } from '../src/motion_state.js';
import { footballKit, footballOutfit, footballPrints, footballAtlas, withUniformDefaults, DEFAULT_UNIFORM, BODY_TYPES, bodySpec, OUTFIT, FOOTBALL_ACTIONS, MOTION_POINTS, footballMaterial } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const box = (g) => new THREE.Box3().setFromBufferAttribute(g.attributes.position);

test('body types: heights in order (lineman > QB > receiver > back), linemen the bulkiest, nobody given a soft belly', async () => {
  const a = await assetsP, h = (t) => box(bodyFor(a, bodySpec(t)).geos.body).max.y;
  assert.ok(h('lineman') > h('qb') && h('qb') > h('skill') && h('skill') > h('back'), ['lineman', 'qb', 'skill', 'back'].map((t) => `${t} ${h(t).toFixed(2)}`).join(', '));
  assert.ok(h('lineman') > 1.93 && h('lineman') < 2.0, `lineman ${h('lineman').toFixed(2)} m (6'4"-6'6")`);
  for (const [n, t] of Object.entries(BODY_TYPES)) if (n !== 'official') assert.ok((t.values.belly ?? 0) <= 0.05, `${n}: belly ${t.values.belly}`);
  // the trunk's depth at the waist (front to back, arms aside): the lineman is the thickest player, the receiver the leanest
  const waist = (t) => { const b = bodyFor(a, bodySpec(t)), P = b.geos.body.attributes.position, y = b.joints.Spine.y; let z0 = 0, z1 = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < 0.015 && Math.abs(P.getX(i)) < 0.1) { z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); } return z1 - z0; };
  assert.ok(waist('lineman') > waist('big') && waist('big') > waist('skill'), `waist depth lineman ${waist('lineman').toFixed(3)} > LB ${waist('big').toFixed(3)} > WR ${waist('skill').toFixed(3)}`);
});

test('the jersey is tight below the pads: at the navel the cloth is within a few cm of the skin, with no dip', async () => {
  const a = await assetsP;
  for (const type of ['lineman', 'qb']) {
    const body = bodyFor(a, bodySpec(type)), g = gearFor(a, bodySpec(type), footballOutfit(DEFAULT_UNIFORM)).body.gear;
    const P = g.attributes.position, S = g.attributes.gslot, B = body.geos.body.attributes.position, y = body.joints.Spine.y - 0.02;
    let cloth = -Infinity, skin = -Infinity;
    for (let i = 0; i < P.count; i++) if (S.getX(i) === OUTFIT.slots.jersey && Math.abs(P.getY(i) - y) < 0.012 && Math.abs(P.getX(i)) < 0.05) cloth = Math.max(cloth, P.getZ(i));
    for (let i = 0; i < B.count; i++) if (Math.abs(B.getY(i) - y) < 0.012 && Math.abs(B.getX(i)) < 0.05) skin = Math.max(skin, B.getZ(i));
    assert.ok(cloth - skin < 0.04 && cloth - skin > 0.003, `${type}: jersey ${((cloth - skin) * 100).toFixed(1)} cm off the belly`);
  }
});

test('numbers carry a facing so they never smear round the torso; jersey and pads ride the chest', async () => {
  const a = await assetsP, u = withUniformDefaults(DEFAULT_UNIFORM);
  const cells = Object.fromEntries(footballAtlas(u, ['Reyes']).map((i) => [i.key, [0, 0, 1, 1]]));
  const pr = footballPrints(u, { number: 7, name: 'Reyes' }, cells, bodyFor(a, bodySpec('qb')).ctx);
  for (const p of pr) assert.equal(p.facing, p.frame === 'aux' ? 0 : OUTFIT.prints.facing, `${p.frame} print facing`);
  const g = gearFor(a, bodySpec('qb'), footballOutfit(DEFAULT_UNIFORM)).body.gear, A = g.attributes.gaux, S = g.attributes.gslot, P = g.attributes.position;
  let front = 0, back = 0; for (let i = 0; i < P.count; i++) if (S.getX(i) === OUTFIT.slots.jersey && Math.abs(P.getX(i)) < 0.05) { if (P.getZ(i) > 0.1) front = Math.max(front, A.getZ(i)); if (P.getZ(i) < -0.15) back = Math.min(back, A.getZ(i)); }
  assert.ok(front > 0.8 && back < -0.8, `the jersey's gaux.z is its facing (${front.toFixed(2)}, ${back.toFixed(2)})`);
  const m = garmentMaterial({ slots: footballMaterial(u).slots }); const fab = m.userData.gear.gFab.value[OUTFIT.slots.jersey];
  assert.ok(fab.x > 0 && fab.z === 1, 'the jersey has a knit and raised (tackle twill) numbers');
});

test('seam normals: shells that meet share one normal on the seam', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 0, 1, 0, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), 3));
  shareSeamNormals(g); const N = g.attributes.normal;
  assert.ok(Math.abs(N.getX(0) - N.getX(1)) < 1e-6 && Math.abs(N.getY(0) - Math.SQRT1_2) < 1e-6 && N.getZ(2) === 1);
});

test('skin close-up detail: sharpen and pores are configured, and a material without a map stays plain', () => {
  assert.ok(FIGURES.skin.sharpen > 0 && FIGURES.skin.poreScale > FIGURES.skin.texel);
  assert.equal(skinMaterial(null, null).onBeforeCompile.toString().includes('skDetail'), false);
  assert.equal(skinMaterial(new THREE.Texture(), null).customProgramCacheKey(), 'figure-skin-1');
});

test('motion layers: the throw cocks the ball by the ear then lets go before release; blocks keep their hands up all the time', () => {
  const table = { clips: { throw: { duration: 2, speed: 0, loop: false }, idle: { duration: 3, speed: 0, loop: true }, block: { duration: 2, speed: 0.5, loop: true } }, actions: FOOTBALL_ACTIONS };
  const st = createMotionState(table); requestAction(st, 'throw', {}); const ws = [];
  for (let t = 0; t < 2; t += 0.05) { const p = stepMotion(st, 0.05); if (p.ik) ws.push([t, p.ik.weight, p.ik.at]); }
  const at = (t) => ws.find((w) => w[0] >= t - 1e-9)?.[1] ?? 0;
  assert.equal(at(0.2), 0, 'no reach before the cock');
  assert.ok(at(0.85) > 0.95, `cocked at 0.85 s (${at(0.85)})`);
  assert.ok(at(1.1) === 0, 'let go before the release at 57 %');
  assert.deepEqual(ws.find((w) => w[1] > 0)[2], MOTION_POINTS.cocked);
  const sb = createMotionState(table); requestAction(sb, 'block', { speed: 0.5 }); let p; for (let k = 0; k < 10; k++) p = stepMotion(sb, 0.05);
  assert.ok(p.ik && p.ik.weight > 0.99 && p.ik.hand === 'both' && p.ik.width > 0.1, JSON.stringify(p.ik));
  // deterministic: the same calls give the same plan
  const run = () => { const s = createMotionState(table); requestAction(s, 'throw', {}); const out = []; for (let k = 0; k < 40; k++) out.push(stepMotion(s, 1 / 30)); return JSON.stringify(out); };
  assert.equal(run(), run());
});
