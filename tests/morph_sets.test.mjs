// The football body's morph sets: the game's (body.morphs, which football_game vendors, kept under its budget) and the
// optional full set (body.morphs_full, every other target the character controls name) that the close-up lab merges in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import * as THREE from 'three';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { loadFigureAssets, bodyFor } from '../src/figures.js';
import { readMorphSet, mergeMorphSets } from '../src/gear.js';
import { drawn } from '../tools/lab_state.js';
import { footballKit } from '../kits/football/index.js';

const MORPH_SETS = {
  // the game's set: 893 344 bytes of .bin when the full set was split off (2026-12-07); a little room, no more
  gameBudget: { bin: 900 * 1024, json: 48 * 1024 },
  // sliders that must move the figure, with the mesh and the least a vertex moves at full value (metres)
  moves: { hips: 0.01, chest: 0.01, age: 0.01, gender: 0.01, foot_size: 0.005, faun: 0.01, cat_ears: 0.005, ear_elf: 0.003, flap_ears: 0.005, pig_nose: 0.003 },
};

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const readSet = async ({ json, bin }) => readMorphSet(JSON.parse(await readFile(new URL(json), 'utf8')), await read(bin));
const gameP = readSet({ json: footballKit.figures.body.replace(/\.gltf$/, '.morphs.json'), bin: footballKit.figures.body.replace(/\.gltf$/, '.morphs.bin') });
const fullP = readSet(footballKit.morphSets.full);
const assetsP = loadFigureAssets({ ...footballKit.figures, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });

test('with the full set merged in, every morph control the lab shows is drawn', async () => {
  const a = await assetsP, have = new Set(a.morphs.targets);
  const undrawn = CHARACTER_CONTROLS.filter((c) => c.kind === 'morph' && !drawn(c, have)).map((c) => c.id);
  assert.deepEqual(undrawn, []);
  for (const t of ['animal/culturalibre_faun_face', 'animal/titleknown_catgirl_ears', 'synth/ear-elf', 'macro/age-incr', 'torso/measure-hips-circ-decr']) assert.ok(a.morphs.meshes.body.targets.has(t), t);
});

test('the game set stays under its budget and the full set adds only what it lacks', async () => {
  const body = footballKit.figures.body.replace(/\.gltf$/, '');
  const bin = (await stat(new URL(`${body}.morphs.bin`))).size, json = (await stat(new URL(`${body}.morphs.json`))).size;
  assert.ok(bin <= MORPH_SETS.gameBudget.bin, `game set ${bin} bytes`);
  assert.ok(json <= MORPH_SETS.gameBudget.json, `game set json ${json} bytes`);
  const [game, full] = await Promise.all([gameP, fullP]);
  assert.deepEqual(full.targets.filter((t) => game.targets.includes(t)), [], 'no target in both sets');
  // the game set still carries no target the lab-only controls added
  for (const t of ['macro/age-incr', 'torso/measure-hips-circ-incr', 'animal/culturalibre_faun_face']) assert.ok(!game.targets.includes(t), t);
});

test('a body slider and a face slider from the full set move the body', async () => {
  const a = await assetsP, rest = bodyFor(a, { values: {} }).geos.body.attributes.position;
  for (const [id, least] of Object.entries(MORPH_SETS.moves)) {
    const c = CHARACTER_CONTROLS.find((x) => x.id === id);
    const p = bodyFor(a, { values: { [id]: Math.min(1, c.max) } }).geos.body.attributes.position;
    let most = 0; for (let i = 0; i < p.count; i++) most = Math.max(most, Math.hypot(p.getX(i) - rest.getX(i), p.getY(i) - rest.getY(i), p.getZ(i) - rest.getZ(i)));
    assert.ok(most >= least, `${id} moves a vertex ${most.toFixed(4)} m`);
  }
  // hips: the skin round the hips (the arms left out) moves out from the body's axis
  const girth = (g) => {
    const v = new THREE.Vector3(); let s = 0, n = 0;
    for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i); if (v.y > 0.85 && v.y < 1.0 && Math.abs(v.x) < 0.17) { s += Math.hypot(v.x, v.z); n++; } }
    return s / n;
  };
  const g0 = girth(rest), g1 = girth(bodyFor(a, { values: { hips: 1 } }).geos.body.attributes.position);
  assert.ok(g1 > g0 + 0.0015, `hips: ${g0.toFixed(4)} -> ${g1.toFixed(4)} m from the axis`);
});

test('mergeMorphSets: earlier sets win, joints follow, sets packed on other meshes are refused', () => {
  const t = (v) => ({ idx: new Uint16Array([0]), d: new Float32Array([v, 0, 0]) });
  const mesh = (targets) => ({ count: 2, unit: [1, 1, 1], offset: [0, 0, 0], targets: new Map(targets) });
  const a = { targets: ['x'], joints: { x: { Head: [0, 1, 0] } }, meshes: { body: mesh([['x', t(1)]]) } };
  const b = { targets: ['x', 'y'], joints: { x: { Head: [9, 9, 9] }, y: { Hips: [0, 0, 1] } }, meshes: { body: mesh([['x', t(2)], ['y', t(3)]]), eyes: mesh([['y', t(4)]]) } };
  const m = mergeMorphSets(a, b);
  assert.deepEqual(m.targets, ['x', 'y']);
  assert.equal(m.meshes.body.targets.get('x').d[0], 1);
  assert.equal(m.meshes.body.targets.get('y').d[0], 3);
  assert.equal(m.meshes.eyes.targets.get('y').d[0], 4);
  assert.deepEqual(m.joints, { x: { Head: [0, 1, 0] }, y: { Hips: [0, 0, 1] } });
  assert.equal(a.meshes.body.targets.size, 1, 'inputs untouched');
  assert.throws(() => mergeMorphSets(a, { ...b, meshes: { body: { ...mesh([]), count: 3 } } }), /different meshes/);
});

test('every community target the build fetches is credited with its licence', async () => {
  const py = await readFile(new URL('../tools/football/players.py', import.meta.url), 'utf8');
  const credits = await readFile(new URL('../kits/bodies/football/CREDITS.md', import.meta.url), 'utf8');
  const files = [...py.slice(py.indexOf('COMMUNITY = {')).matchAll(/'((?:animal|ears)\/[a-z0-9_]+)': '[0-9a-f]{64}'/g)].map((m) => m[1]);
  assert.ok(files.length >= 6, files.join(', '));
  for (const f of files) assert.ok(credits.includes(f.split('/')[1]), `${f} in CREDITS.md`);
  assert.match(credits, /animal01[\s\S]*CC0/);
});
