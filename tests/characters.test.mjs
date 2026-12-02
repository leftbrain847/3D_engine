// Characters: the control set and schema (defaults, validation, clamping, migration), and applyCharacter on a tiny
// synthetic skinned mesh (morph influences, CPU sparse morphs, bone shapes through the inverse binds, joint moves,
// colours), plus a seeded randomiser that stays in range.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CHARACTER, CHARACTER_CONTROLS, controlCounts, controlTargets, controlGroups, characterDefaults, clampCharacter, characterDiff,
  morphWeights, boneShapes, applyCharacter, bakeMorphs, randomCharacter, setTint, tintable, resetBones,
} from '../src/index.js';
import { newSpec, validate, migrate, fieldsOf } from '../src/specs.js';

test('the default control set has 100+ sliders over every tab, each in range with a plain label', () => {
  const n = controlCounts();
  assert.ok(n.kind.morph >= 100, `${n.kind.morph} morph sliders`);
  assert.ok(n.kind.bone >= 12);
  for (const [g] of CHARACTER.groups) assert.ok(n.group[g] > 0, `tab ${g} has controls`);
  const ids = new Set();
  for (const c of CHARACTER_CONTROLS) {
    assert.ok(!ids.has(c.id), `duplicate id ${c.id}`); ids.add(c.id);
    assert.match(c.label, /^[A-Z]/, c.id);
    if (c.kind !== 'color' && c.kind !== 'choice') assert.ok(c.min <= c.default && c.default <= c.max, c.id);
    if (c.kind === 'morph') assert.ok(c.pos.length && !c.pos.some((t) => t.includes('{s}')), c.id);
  }
  // past human on both sides
  assert.ok(CHARACTER.morphRange[0] <= -3 && CHARACTER.morphRange[1] >= 3);
  assert.ok(controlTargets().length > 150);
  assert.deepEqual(controlGroups().map((g) => g.id), CHARACTER.groups.map(([g]) => g));
});

test('character specs: defaults, validation in plain words, clamping, diff and migration from the stub', () => {
  const s = newSpec('character');
  assert.equal(s.version, 2);
  assert.equal(validate(s).ok, true);
  assert.equal(Object.keys(s.values).length, CHARACTER_CONTROLS.filter((c) => !['color', 'choice'].includes(c.kind)).length);
  const bad = validate({ ...s, values: { ...s.values, height: 7 }, colors: { ...s.colors, skin: 'blue-ish' } });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.path === 'values.height' && /between -3 and 3/.test(e.message)));
  assert.ok(bad.errors.some((e) => e.path === 'colors.skin' && /hex code/.test(e.message)));
  assert.match(validate({ kind: 'character', values: { heigth: 1 } }).errors[0].message, /Did you mean "values.height"/);
  const c = clampCharacter({ values: { height: 99, b_head: -4, nope: 1 }, colors: { skin: '#ZZZ' }, choices: { suit_pattern: 'tartan' } });
  assert.equal(c.values.height, 3); assert.equal(c.values.b_head, CHARACTER.sizeRange[0]); assert.equal(c.values.nope, undefined);
  assert.equal(c.colors.skin, characterDefaults().colors.skin); assert.equal(c.choices.suit_pattern, 'plain');
  assert.deepEqual(characterDiff(c).values, { height: 3, b_head: CHARACTER.sizeRange[0] });
  const m = migrate({ kind: 'character', version: 1, id: 'old', body: { height: 1.84, build: 'heavy', skin: '#5a3d2b' } });
  assert.equal(m.version, 2); assert.equal(m.values.height, 1); assert.equal(m.values.weight, 1); assert.equal(m.colors.skin, '#5a3d2b');
  assert.equal(validate(m).ok, true, JSON.stringify(validate(m).errors));
  assert.ok(fieldsOf('outfit').every((f) => /^(id|name|seed|notes)$|^(values|colors|choices)\.(suit|shirt|hat|shoes)/.test(f.path)));
});

test('morph weights: positive pushes pos targets, negative pushes neg, both sides of the face at once', () => {
  const w = morphWeights({ values: { height: 2.5, eye_size: -1.5, cat_ears: 0.7 } });
  assert.equal(w.get('macro/height-incr'), 2.5);
  assert.equal(w.get('eyes/l-eye-scale-decr'), 1.5); assert.equal(w.get('eyes/r-eye-scale-decr'), 1.5);
  assert.equal(w.get('eyes/l-eye-scale-incr'), undefined);
  assert.equal(w.get('animal/titleknown_catgirl_ears'), 0.7);
  const b = boneShapes({ values: { b_head: 2, b_upperarm: 1.5, b_arm_girth: 0.5 } });
  assert.deepEqual(b.get('Head'), { length: 1, girth: 1, size: 2 });
  assert.deepEqual(b.get('LeftArm'), { length: 1.5, girth: 0.5, size: 1 });
});

/** Two bones (A at the origin, B 1 m above it), a three-vertex skinned mesh with one morph target. */
function tiny() {
  const A = new THREE.Bone(), B = new THREE.Bone(), H = new THREE.Bone(); A.name = 'A'; B.name = 'B'; H.name = 'H';
  B.position.set(0, 1, 0); H.position.set(0, 0.5, 0); A.add(B); B.add(H);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 0.5, 0.5, 0, 0, 1.2, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  g.morphTargetsRelative = true; g.morphAttributes.position = [new THREE.Float32BufferAttribute([0, 0, 0, 0, 0.1, 0, 0, 0, 0, 0, 0, 0], 3)];
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); mesh.name = 'body';
  mesh.morphTargetDictionary = { 'test/grow-incr': 0 }; mesh.morphTargetInfluences = [0];
  const root = new THREE.Group(); root.add(mesh); mesh.add(A);
  mesh.bind(new THREE.Skeleton([A, B, H]));
  root.updateMatrixWorld(true);
  return { root, mesh, A, B, H };
}
const CTRL = [
  { id: 'grow', group: 'body', label: 'Grow', kind: 'morph', pos: ['test/grow-incr'], neg: [], min: -3, max: 3, default: 0 },
  { id: 'stretch', group: 'body', label: 'Stretch', kind: 'bone', bones: ['A'], mode: 'length', min: 0.25, max: 3, default: 1 },
  { id: 'fat', group: 'body', label: 'Fat', kind: 'bone', bones: ['A'], mode: 'girth', min: 0.25, max: 3, default: 1 },
  { id: 'big', group: 'head', label: 'Big', kind: 'bone', bones: ['B'], mode: 'size', min: 0.3, max: 3, default: 1 },
  { id: 'skin', group: 'skin', label: 'Skin', kind: 'color', slot: 'skin', default: '#c68e65' },
];
const at = (mesh, i) => { mesh.updateMatrixWorld(true); mesh.skeleton.update(); return mesh.getVertexPosition(i, new THREE.Vector3()); };
const near = (v, x, y, z, eps = 1e-5) => assert.ok(Math.abs(v.x - x) < eps && Math.abs(v.y - y) < eps && Math.abs(v.z - z) < eps, `(${v.x}, ${v.y}, ${v.z}) vs (${x}, ${y}, ${z})`);

test('applyCharacter sets morph influences and shapes bones through the inverse binds; defaults put it back', () => {
  const { root, mesh, B, H } = tiny();
  const r = applyCharacter(root, { values: { grow: 2, stretch: 2 } }, { controls: CTRL });
  assert.equal(mesh.morphTargetInfluences[0], 2); assert.equal(r.influences, 1); assert.equal(r.bones, 1);
  assert.equal(B.position.y, 2); // the child joint follows the stretched bone
  near(at(mesh, 2), 0.5, 1, 0); // A's vertex halfway up stretches with A
  near(at(mesh, 1), 0, 2.2, 0); // B's vertex (plus its morph) rides on B
  near(at(mesh, 3), 0, 2.2, 0); // H's vertex (1.2 m) stays 0.2 m over B: H is not stretched
  applyCharacter(root, { values: { fat: 3 } }, { controls: CTRL });
  near(at(mesh, 2), 1.5, 0.5, 0); // girth: across the bone only
  assert.equal(B.position.y, 1);
  applyCharacter(root, { values: { big: 2 } }, { controls: CTRL });
  near(at(mesh, 3), 0, 1.4, 0); // size: H's vertex 0.2 m above B grows to 0.4 m, and H's own joint moved with it
  assert.equal(H.position.y, 1);
  applyCharacter(root, {}, { controls: CTRL });
  near(at(mesh, 2), 0.5, 0.5, 0); near(at(mesh, 3), 0, 1.2, 0); assert.equal(mesh.morphTargetInfluences[0], 0);
  resetBones(root);
});

test('joint moves shift the bind and the child offsets, and report how far the feet rose', () => {
  const { root, mesh, B } = tiny();
  const joints = new Map([['B', new THREE.Vector3(0, 0.3, 0)]]);
  applyCharacter(root, {}, { controls: CTRL, joints });
  assert.ok(Math.abs(B.position.y - 1.3) < 1e-6);
  near(at(mesh, 1), 0, 1, 0); // the mesh is the morph build's job; at rest the skinning leaves it where it is
  const r = applyCharacter(root, { values: { stretch: 1.5 } }, { controls: CTRL, joints: new Map(), feet: ['B'] });
  assert.ok(Math.abs(r.lift - 0.5) < 1e-6, `lift ${r.lift}`);
});

test('sparse CPU morphs: only set targets are read, positions and normals follow', () => {
  const sm = { rest: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), targets: new Map([['t/a', { idx: new Uint16Array([1]), d: new Float32Array([0, 0, 0.5]) }], ['t/b', { idx: new Uint16Array([0, 2]), d: new Float32Array([1, 0, 0, 0, 1, 0]) }]]) };
  const out = bakeMorphs(sm, new Map([['t/a', 2], ['t/missing', 1]]));
  assert.deepEqual([...out], [0, 0, 0, 1, 0, 1, 0, 1, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sm.rest.slice(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2]); g.userData.sparseMorphs = sm;
  const root = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
  const r = applyCharacter(root, { values: { tilt: 1 } }, { controls: [{ id: 'tilt', group: 'body', label: 'Tilt', kind: 'morph', pos: ['t/a'], neg: [], min: 0, max: 3, default: 0 }], bones: false });
  assert.equal(r.baked, 1);
  assert.equal(g.attributes.position.getZ(1), 0.5);
  assert.ok(g.attributes.normal.getZ(0) < 0.99, 'the normal turned with the surface');
});

test('colours reach the slot\'s materials, through the tint shader when it has one', () => {
  const { root } = tiny();
  const plain = new THREE.MeshStandardMaterial(), tinted = tintable(new THREE.MeshStandardMaterial());
  const r = applyCharacter(root, { colors: { skin: '#3366ff' } }, { controls: CTRL, materials: { skin: [plain, tinted] }, bones: false });
  assert.equal(r.colors, 2);
  assert.equal(plain.color.getHexString(), '3366ff');
  assert.equal(tinted.userData.tint.color.getHexString(), '3366ff');
  setTint(tinted, { pattern: 'checks', patternScale: 2, decals: [{ at: [0, 1, 0], radius: 0.1, color: '#ff0000', strength: 0.5 }] });
  const u = tinted.userData.tintUniforms;
  assert.equal(u.tPat.value.x, 3); assert.equal(u.tPat.value.y, 2); assert.equal(u.tDec.value[0].w, 0.1); assert.equal(u.tDecC.value[0].w, 0.5);
  assert.match(tinted.customProgramCacheKey(), /tint/);
});

test('randomise: seeded, in range, tame at wildness 0 and reaching past human at 1, only the asked tabs', () => {
  const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const a = randomCharacter(seeded(7), { wildness: 0.5 }), b = randomCharacter(seeded(7), { wildness: 0.5 });
  assert.deepEqual(a, b);
  assert.equal(validate({ kind: 'character', ...a }).ok, true);
  const tame = randomCharacter(seeded(3), { wildness: 0 }), wild = randomCharacter(seeded(3), { wildness: 1 });
  const maxAbs = (s) => Math.max(...CHARACTER_CONTROLS.filter((c) => c.kind === 'morph').map((c) => Math.abs(s.values[c.id] ?? 0)));
  assert.ok(maxAbs(tame) <= CHARACTER.random.tame + 1e-9, `tame ${maxAbs(tame)}`);
  assert.ok(maxAbs(wild) > 1.5, `wild ${maxAbs(wild)}`);
  const eyesOnly = randomCharacter(seeded(5), { wildness: 1, groups: ['eyes'], from: { values: { height: 2 } } });
  assert.equal(eyesOnly.values.height, 2);
  assert.ok(Object.keys(eyesOnly.values).filter((k) => k !== 'height').every((k) => CHARACTER_CONTROLS.find((c) => c.id === k).group === 'eyes'));
});
