// Guns: the poses are baked and raise the hands, the gun sits in them, a tap finds the right person and stops at walls, a shot kicks and
// settles, the effects use a fixed pool, distance quiets a bang, and without WebAudio nothing breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion, setAction } from '../src/motion.js';
import { withMoves } from '../src/moves.js';
import { withGunMoves, gunAction, GUN_MOVES } from '../src/gun_moves.js';
import { createHeldGun } from '../src/held_gun.js';
import { tapRay, shotHit, hitChance, restRecoil, kickRecoil, stepRecoil } from '../src/shooter.js';
import { createShotFx, SHOT_FX } from '../src/shot_fx.js';
import { heardAt, createBang, BANGS } from '../src/bang.js';
import { firearms } from '../kits/1924/firearms.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const base = await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read });
const fig = makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache(), level: 2 });
const L = withGunMoves(withMoves(base, fig.skeleton), fig.skeleton);
const hand = (n) => { fig.root.updateMatrixWorld(true); return fig.skeleton.bones.find((b) => b.name === n).getWorldPosition(new THREE.Vector3()); };

test('every hold and state is an action, moving or not; adding them twice changes nothing', () => {
  for (const h of GUN_MOVES.holds) for (const s of GUN_MOVES.states) for (const v of [0, 1.4]) assert.ok(L.table.actions[gunAction(h, s, v)], gunAction(h, s, v));
  assert.equal(withGunMoves(L, fig.skeleton), L);
});

test('aiming brings the hands up to the eye line, and the gun is in the right hand pointing ahead', () => {
  const m = createMotion(fig, L), run = (a) => { setAction(m, a, { speed: 0 }); for (let i = 0; i < 60; i++) m.update(1 / 60); };
  run(gunAction('long', 'ready')); const low = hand('RightHand').y; run(gunAction('long', 'aim')); const up = hand('RightHand'); assert.ok(up.y > low + 0.1, `${low} -> ${up.y}`);
  new THREE.Scene().add(fig.root); const g = createHeldGun(firearms.build(THREE, 'rifle')); g.hold(fig, { aim: true, pitch: 0 }); const z = g.muzzle();
  assert.ok(z.z > up.z + 0.4 && Math.abs(z.y - up.y) < 0.25, 'the muzzle is ahead of the hand, about level'); g.stow(fig); assert.ok(g.stowed); assert.ok(g.muzzle().distanceTo(z) > 0.2, 'slung');
});

test('a tap hits who is under it, in the right place, unless a wall is nearer', () => {
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100); cam.position.set(0, 1.2, 0); cam.lookAt(0, 1.2, -10); const r = tapRay(cam, { x: 0, y: 0 }), who = [{ id: 'far', x: 0, z: -9 }, { id: 'near', x: 0.1, z: -5 }, { id: 'side', x: 3, z: -5 }];
  assert.deepEqual([shotHit(r, who).id, shotHit(r, who).zone], ['near', 'body']); assert.equal(shotHit(r, who, { ignore: ['near'] }).id, 'far');
  const w = shotHit(r, who, { blocked: (x, z) => z < -2 && z > -3 }); assert.ok(w.wall && w.id === null && w.dist < 3); assert.equal(shotHit(tapRay(cam, { x: 0, y: 0.17 }), who).zone, 'head');
});

test('odds fall with distance, speed and cover; recoil kicks up and settles', () => {
  const o = { accuracy: 0.6, dist: 5, range: 30 }; assert.ok(hitChance(o) > hitChance({ ...o, dist: 25 })); assert.ok(hitChance(o) > hitChance({ ...o, speed: 5 })); assert.equal(hitChance({ ...o, cover: 1 }), 0);
  let k = kickRecoil(restRecoil()); assert.ok(k.pitch > 0); for (let i = 0; i < 120; i++) k = stepRecoil(k, 1 / 60); assert.ok(k.pitch < 1e-4);
});

test('shot effects: a fixed pool with no lights, spent after a second', () => {
  const fx = createShotFx(), n = fx.group.children.length; for (let i = 0; i < SHOT_FX.pool * 2; i++) fx.fire({ x: 0, y: 1, z: 0 }, { x: 5, y: 1, z: 0 }, { hit: 'wall' }); assert.equal(fx.group.children.length, n);
  let lit = 0; fx.group.traverse((o) => { if (o.isLight) lit++; }); assert.equal(lit, 0); for (let i = 0; i < 70; i++) fx.update(1 / 60); let seen = 0; fx.group.traverse((o) => { if ((o.isMesh || o.isSprite) && o.visible) seen++; }); assert.equal(seen, 0);
});

test('bangs: louder near, silent past the far edge, and quiet without WebAudio', () => {
  assert.equal(heardAt(0).gain, 1); assert.ok(heardAt(10).gain > heardAt(40).gain); assert.equal(heardAt(BANGS.far).gain, 0); const b = createBang(BANGS, undefined); b.resume(); assert.equal(b.play('rifle'), false);
});

test('a steep shot from above goes in through the head or shoulders, not between the zones', () => {
  for (const [x, y] of [[-5, 6.45], [-2, 5], [-9, 6]]) { const d = { x: -x, y: 1.2 - y, z: 0 }, L = Math.hypot(d.x, d.y), h = shotHit({ o: { x, y, z: 0 }, d: { x: d.x / L, y: d.y / L, z: 0 } }, [{ id: 'a', x: 0, z: 0 }]); assert.equal(h.id, 'a', `from ${x}, ${y}`); assert.ok(h.at.y > 1); }
  assert.equal(shotHit({ o: { x: -5, y: 6, z: 0 }, d: { x: 0.6, y: 0.8, z: 0 } }, [{ id: 'a', x: 0, z: 0 }]).id, null, 'over his head');
});
