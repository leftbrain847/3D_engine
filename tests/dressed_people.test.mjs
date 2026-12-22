// Townspeople: every person and hair in the kit loads on the engine's rig, copies share geometry and material, the motion library moves them,
// hair rides the head and trims under a cap, the kit stays phone sized and credited, and the standing loops are actions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion, setAction } from '../src/motion.js';
import { withMoves } from '../src/moves.js';
import { readDressedPeople, makeDressedPerson, wearHair } from '../src/dressed_person.js';
import { withStandMoves, STAND_MOVES } from '../src/stand_moves.js';
import { people1924 } from '../kits/street_1924/people/index.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const buf = async (u) => { const b = await readFile(u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, KITS = new URL('../kits/', import.meta.url);
const read = (p) => buf(new URL(p, KITS)), names = Object.keys(people1924.people), hair = Object.keys(people1924.hair);
const kit = await readDressedPeople(people1924, names, { read, hair, decode: async () => null });
const assets = await readFigureAssets({ body: footballKit.figures.body, read: (u) => buf(new URL(u)), textures: false });
const lib = await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read: (u) => buf(new URL(u)) });
const body = () => makeFigure(assets, { spec: { kind: 'character', values: {} }, team: teamCache(), level: 2 });

test('ten people, one mesh each, within the street budget; two copies share what they can', () => {
  assert.equal(names.length, 10); for (const n of names) { const p = makeDressedPerson(kit, n); assert.ok(p.mesh.isSkinnedMesh && p.skeleton.bones.some((b) => b.name === 'Head'), n); assert.ok(p.mesh.geometry.index.count / 3 < 8000, n); }
  const a = makeDressedPerson(kit, 'jake'), b = makeDressedPerson(kit, 'jake'); assert.equal(a.mesh.geometry, b.mesh.geometry); assert.equal(a.mesh.material, b.mesh.material); assert.notEqual(a.skeleton, b.skeleton); assert.throws(() => makeDressedPerson(kit, 'nobody'));
});
test("the engine's walk moves them", () => {
  const p = makeDressedPerson(kit, 'hattie'), m = createMotion(p, withMoves(lib, p.skeleton)), foot = p.skeleton.bones.find((b) => b.name === 'LeftFoot'), at = () => { p.root.updateMatrixWorld(true); return foot.getWorldPosition(new THREE.Vector3()).z; }; setAction(m, 'move', { speed: 1.4 }); let lo = Infinity, hi = -Infinity; for (let i = 0; i < 90; i++) { m.update(1 / 30); lo = Math.min(lo, at()); hi = Math.max(hi, at()); } assert.ok(hi - lo > 0.15, `${hi - lo}`);
});
test('hair sits on the head; under a cap only the low part is left', () => {
  const f = body(), all = wearHair(f, kit, 'crop'); assert.equal(all.mesh.parent.name, 'Head'); f.root.updateMatrixWorld(true); const c = new THREE.Box3().setFromObject(all.mesh).getCenter(new THREE.Vector3()); assert.ok(c.y > 1.5 && c.y < 1.9, `${c.y}`); const low = wearHair(f, kit, 'crop', { below: 0.1 }); assert.ok(low.mesh.geometry.index.count < all.mesh.geometry.index.count); all.remove(); assert.equal(all.mesh.parent, null);
});
test('the kit is phone sized and says whose work it is', () => {
  const d = new URL('street_1924/people/assets/', KITS), kb = readdirSync(d).reduce((n, f) => n + statSync(new URL(f, d)).size, 0) / 1024; assert.ok(kb < 3000, `${kb} KB`); assert.match(readFileSync(new URL('street_1924/people/CREDITS.md', KITS), 'utf8'), /CC0/);
});
test('standing loops: every name is an action that poses; sitting lowers the hips', () => {
  const f = body(), L = withStandMoves(lib, f.skeleton); for (const n of STAND_MOVES.names) assert.ok(L.table.actions[n], n); assert.equal(withStandMoves(L, f.skeleton), L); const m = createMotion(f, L), hips = () => { f.root.updateMatrixWorld(true); return f.skeleton.bones.find((b) => b.name === 'Hips').getWorldPosition(new THREE.Vector3()).y; }; setAction(m, 'guard_ease'); for (let i = 0; i < 40; i++) m.update(1 / 30); const up = hips(); setAction(m, 'sit'); for (let i = 0; i < 40; i++) m.update(1 / 30); assert.ok(hips() < up - 0.25);
});
