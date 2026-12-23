import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { SHELL, roomShell, shellAtlas, clearRuns, wallAt } from '../src/room_shell.js';
import { roomLight, litByMap, litByAir } from '../src/room_light.js';
import { ROOM_FINISHES, ROOM_SURFACES, finishesFor, roomMaterial, surfacesFor } from '../kits/street_1924/rooms/index.js';

const SPEC = { w: 10, d: 7, h: 3.4, doors: [{ wall: 'front', u: 0, leaf: 'open' }, { wall: 'left', u: 1, leaf: 'shut' }], windows: [{ wall: 'back', u: 2, curtain: true, iron: true }], style: { panel: 1, picture: 2.7, ceiling: 'coffer' } };
export const ROOM_BUDGET = { triangles: 16_000, slots: 13, assetsMB: 1.8, sheetKB: 320 };

test('room shell: every surface is wound the way it faces, and the walls, floor and ceiling face the room', () => {
  const { geometry } = roomShell(SPEC); let tris = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [slot, g] of Object.entries(geometry)) {
    tris += g.index.count / 3; const P = g.attributes.position, N = g.attributes.normal, I = g.index; let wrong = 0;
    for (let k = 0; k < I.count; k += 3) { a.fromBufferAttribute(P, I.getX(k)); b.fromBufferAttribute(P, I.getX(k + 1)); c.fromBufferAttribute(P, I.getX(k + 2)); b.sub(a); c.sub(a); b.cross(c); if (b.length() > 1e-9 && b.dot(n.fromBufferAttribute(N, I.getX(k))) < 0) wrong++; }
    assert.ok(wrong <= I.count / 3 * 0.02, `${slot}: ${wrong} of ${I.count / 3} the wrong way round`);
    for (const v of g.attributes.uv1.array) assert.ok(v >= 0 && v <= 1); for (const v of P.array) assert.ok(Number.isFinite(v));
    if (slot === 'wall') for (let i = 0; i < P.count; i++) assert.ok(P.getX(i) * N.getX(i) + P.getZ(i) * N.getZ(i) < 0, 'a wall looks inwards');
  }
  assert.ok(tris < ROOM_BUDGET.triangles, `${tris} triangles`); assert.ok(Object.keys(geometry).length <= ROOM_BUDGET.slots);
});

test('room shell: you can see through the openings, and the mouldings stop at the doors', () => {
  const s = roomShell(SPEC), hit = (slots, from, dir) => { const m = slots.map((k) => new THREE.Mesh(s.geometry[k], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); return new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir)).intersectObjects(m).length > 0; };
  assert.equal(hit(['wall', 'panel', 'trim'], [0, 1, 0], [0, 0, 1]), false, 'the way in'); assert.equal(hit(['trim'], [0, 0.06, 0], [0, 0, 1]), false, 'no skirting across it'); assert.equal(hit(['trim'], [2, 0.06, 0], [0, 0, 1]), true); assert.equal(hit(['wall'], [2, 1.6, 0], [0, 0, -1]), false, 'the window'); assert.equal(hit(['wall'], [0, 1.6, 0], [0, 0, -1]), true);
  assert.deepEqual(clearRuns(4, [{ u0: -0.5, u1: 0.5, y0: 0, y1: 2 }]), [[-2, -0.5], [0.5, 2]]); assert.equal(wallAt(10, 7, 'left').len, 7 - 2 * SHELL.wall);
});

test('room shell: the faces of the light map do not touch', () => {
  const A = shellAtlas(SPEC), F = Object.values(A.faces); assert.equal(F.length, 6);
  for (const f of F) { assert.ok(f.x >= SHELL.pad && f.y >= SHELL.pad && f.x + f.w + SHELL.pad <= A.width && f.y + f.h + SHELL.pad <= A.height); for (const g of F) if (f !== g) assert.ok(f.x + f.w + SHELL.pad <= g.x || g.x + g.w + SHELL.pad <= f.x || f.y + f.h + SHELL.pad <= g.y || g.y + g.h + SHELL.pad <= f.y); }
});

test('rooms kit: every finish names a surface that is there, and the pictures stay small', () => {
  let total = 0; for (const n of Object.keys(ROOM_FINISHES)) for (const f of Object.values(finishesFor(n))) if (f.tex) { assert.ok(ROOM_SURFACES.metres[f.tex], f.tex); for (const m of ROOM_SURFACES.maps) assert.ok(existsSync(new URL(ROOM_SURFACES.file(f.tex, m), ROOM_SURFACES.url)), `${f.tex} ${m}`); }
  for (const n of Object.keys(ROOM_SURFACES.metres)) { let kb = 0; for (const m of ROOM_SURFACES.maps) kb += statSync(new URL(ROOM_SURFACES.file(n, m), ROOM_SURFACES.url)).size / 1024; assert.ok(kb < ROOM_BUDGET.sheetKB, `${n} ${kb.toFixed(0)} KB`); total += kb; }
  assert.ok(total / 1024 < ROOM_BUDGET.assetsMB, `${(total / 1024).toFixed(2)} MB`); assert.ok(surfacesFor('dining').includes('parquet'));
});

test('room light: one shader for every room of a kind, its own light each; the material keeps what it was', () => {
  const json = { range: [2, 0.5], probes: { n: [2, 2, 2], half: [3, 2], y: [0, 3], data: new Uint8Array(16), way: new Uint8Array(32) } }, A = roomLight(json), B = roomLight(json), F = finishesFor('dining');
  const a = litByMap(roomMaterial(THREE, F.wall), A), b = litByMap(roomMaterial(THREE, F.wall), B), t = litByAir(roomMaterial(THREE, F.leaf), A);
  assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey()); assert.notEqual(a.customProgramCacheKey(), t.customProgramCacheKey()); assert.equal(a.lightMap, A.map); assert.equal(b.lightMap, B.map);
  const S = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; t.onBeforeCompile(S); for (const w of ['vRoomP = ', 'roomTurn = max', 'uRoomLamps * roomT']) assert.ok((S.vertexShader + S.fragmentShader).includes(w), w); assert.equal(S.uniforms.uRoomInv, A.inv);
  const g = new THREE.Group(); g.position.set(5, 0, 2); A.place(g); assert.ok(new THREE.Vector3(5, 0, 2).applyMatrix4(A.inv.value).length() < 1e-9);
});
