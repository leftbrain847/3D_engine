// Looks a designer sets on a face: skin tone shifts, blush, eye make-up and nails, the eyes' whites and iris size,
// hair tips and the shell and card hair's shaping (volume, wave, lift, fringe), horns and a tail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { FACES, faceSpec } from '../src/faces.js';
import { loadFigureAssets, makeFigure, skinMaterial } from '../src/figures.js';
import { bakeFace, hairMeshes, hairThin, hairMaterial, faceSkinMaterial, eyeMaterial, shiftTone, prepareNails, FACE_RENDER } from '../src/face_render.js';
import { creatureParts, hornCurve, tailCurve, CREATURE } from '../src/creature_parts.js';
import { footballKit, bodySpec } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let assetsP = null;
const realAssets = () => (assetsP ||= loadFigureAssets({ body: footballKit.figures.body, read, textures: false }));
// OKLab lightness of a linear colour (the same transform shiftTone uses)
const okL = (c) => { const cb = Math.cbrt; return 0.2104542553 * cb(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b) + 0.793617785 * cb(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b) - 0.0040720468 * cb(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b); };
const skinU = (face) => faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, values: {}, colors: {}, ...face }, () => skinMaterial(new THREE.Texture(), null)).userData.faceUniforms;
const face = (values = {}, choices = {}, colors = {}) => { const f = faceSpec(11); return { ...f, values: { ...f.values, ...values }, choices: { ...f.choices, ...choices }, colors: { ...f.colors, ...colors } }; };
const posOf = (meshes, name) => meshes.find((m) => m.name === name)?.geometry.attributes.position.array;

test('skin tone shifts turn the tone perceptually: a hue turn keeps its lightness, no saturation is grey, lightness scales', () => {
  const base = '#c68e65', c0 = new THREE.Color(base);
  assert.equal(shiftTone(base).getHex(), c0.getHex(), 'no shift: the tone as it is');
  const green = shiftTone(base, 1 / 3);
  assert.ok(Math.abs(okL(green) - okL(c0)) < 0.02, 'a hue turn keeps the lightness');
  assert.ok(green.g > green.r, 'a third of a turn from a warm tone is greenish');
  const grey = shiftTone(base, 0, 0); assert.ok(Math.abs(grey.r - grey.g) < 0.01 && Math.abs(grey.g - grey.b) < 0.01, 'no saturation: grey');
  assert.ok(okL(shiftTone(base, 0, 1, 1.4)) > okL(c0) + 0.1 && okL(shiftTone(base, 0, 1, 0.5)) < okL(c0) - 0.1);
  assert.ok(okL(shiftTone(base, 0, 1, 2)) <= FACE_RENDER.tone.maxL + 1e-6, 'lightness capped');
  for (const c of [shiftTone(base, 0.5, 2.5, 1.8), shiftTone(base, -0.2, 2.5, 0.2)]) for (const x of c.toArray()) assert.ok(x >= 0 && x <= 1, 'in gamut');
  // the face's tone (the whole body's skin: one material) and the brows' blend follow it
  const U = skinU({ colors: { skin: base }, values: { skin_hue: 0.25, skin_sat: 1.2, skin_light: 0.9 } });
  assert.deepEqual(U.fTone.value.toArray(), shiftTone(base, 0.25, 1.2, 0.9).toArray());
  assert.deepEqual(skinU({ colors: { skin: base } }).fTone.value.toArray(), c0.toArray());
});

test('blush, eye make-up and nail polish reach the skin layer with their colours; none by default', () => {
  const none = skinU({});
  for (const k of ['fBlush', 'fMakeup', 'fNail']) assert.equal(none[k].value.w, 0, `${k} off by default`);
  const U = skinU({ values: { blush: 0.6, makeup_eyes: 0.8, nails_mix: 1 }, colors: { blush_color: '#ff0000', makeup_color: '#0000ff', nails: '#00ff00' } });
  assert.equal(U.fBlush.value.w, 0.6); assert.equal(U.fMakeup.value.w, 0.8); assert.equal(U.fNail.value.w, 1);
  assert.ok(U.fBlush.value.x > 0.99 && U.fBlush.value.y < 0.01, 'blush colour'); assert.ok(U.fMakeup.value.z > 0.99, 'make-up colour'); assert.ok(U.fNail.value.y > 0.99, 'nail colour');
  // the shader is built and names every layer (it compiles in the lab; here: the pieces are in place)
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  for (const s of ['fBlush.w', 'fMakeup.w', 'fNailK', 'attribute vec2 fnail', 'skPore *= 1.0 - fNailK']) assert.ok((sh.vertexShader + sh.fragmentShader).includes(s), s);
});

test('aged skin: crepe lines, coarser pores, uneven colour and soft light ride on the sag, so a young face keeps its look', () => {
  assert.equal(skinU({ age: 25 }).fSag.value, 0, 'a young face: no aged skin');
  assert.ok(skinU({ age: 70 }).fSag.value > 0.5, 'an old face: most of it');
  assert.equal(skinU({ age: 25, values: { skin_sag: 0.8 } }).fSag.value, 0.8, 'the skin_sag control sets it');
  const AG = FACE_RENDER.aged;
  assert.ok(AG.lines.fine < AG.lines.coarse && AG.lines.coarse < 0.003, 'fine lines at sub-mm to mm spacing');
  assert.ok(AG.soft[0] >= AG.soft[1] && AG.soft[1] >= AG.soft[2], 'red light blurs the relief most');
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 70, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); const f = sh.fragmentShader;
  // every aged layer is gated or scaled by fSag (0 on a young face: the shader's old result)
  assert.equal((f.match(/if \(fSag > 0\.0\)/g) || []).length, 2, 'colour and lines are gated');
  for (const s of ['* fSag; }', '* fSag * head; // aged: the even orange-peel', 'fSoftN = nonPerturbedNormal', 'fCrepeFar *', 'fCav * ']) assert.ok(f.includes(s), s);
  if (THREE.ShaderChunk.lights_physical_pars_fragment.includes('vec3 irradiance = dotNL * directLight.color;')) assert.ok(f.includes('fSoftK()') && f.includes('fCurvW()'), 'the diffuse light uses the per-channel soft normals');
});

test('aged skin texture: dapple and relief octaves between the pores and the blotches, each gone before its cell is a pixel, all × the sag', () => {
  const TX = FACE_RENDER.aged.texture;
  assert.ok(TX.fade[0] < TX.fade[1] && TX.fade[1] <= 1, 'an octave is gone once its cell is a pixel (no sparkle)');
  assert.equal(TX.dapple.cells.length, TX.dapple.weight.length); assert.equal(TX.relief.cells.length, TX.relief.height.length);
  for (const F of [...TX.dapple.cells, ...TX.relief.cells]) assert.ok(1 / F > 0.0005 && 1 / F < 0.01, 'patches between ~0.5 mm and 1 cm');
  assert.ok(TX.relief.height.every((h) => h < 0.0001), 'lumps of tens of microns: texture, not pebbles');
  assert.ok(TX.dapple.far[0] < TX.dapple.far[1] && TX.dapple.far[2] > 0, 'the dapple gathers the shade of what is under a pixel');
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 70, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); const f = sh.fragmentShader;
  for (const F of TX.dapple.cells) assert.ok(f.includes(`fN(q * ${F.toFixed(1)} +`), `dapple octave ${F}`);
  for (const F of TX.relief.cells) assert.ok(f.includes(`fPix * ${F.toFixed(1)}); fHairH += fSag * head * fTexZ * rv`), `relief octave ${F}, × the sag`);
  assert.ok(f.includes('dp /= 1.0 + abs(dp)'), 'soft-clipped (odd, so the tone keeps its mean)');
  assert.ok(f.includes('fReliefFar * '), 'relief under a pixel becomes roughness');
  // both live inside the sag-gated blocks: a young face renders as before
  const gate = f.indexOf('if (fSag > 0.0)'), gate2 = f.indexOf('if (fSag > 0.0)', gate + 1);
  assert.ok(gate > 0 && f.indexOf('dp *=') > gate && f.indexOf('fReliefFar = 0.0;', gate2) > gate2);
});

test('aged lips: colour toward the skin, thinner, furrows and lines above the lip, all × the sag; closed lips meet in a dark line', () => {
  const LA = FACE_RENDER.lipsAged;
  assert.ok(LA.colour.toward > 0 && LA.upper > 0 && LA.upper < 1 && LA.lower < LA.upper, 'the upper lip thins most');
  assert.ok(LA.perioral[0] > LA.furrows[0], 'lines above the lip are wider apart than the lips\' own furrows');
  assert.ok(LA.perioral[1] <= 0.0003 && LA.perioralLower > 0 && LA.perioralLower < 1, 'perioral lines are fine, and fainter below the lower lip');
  assert.ok(LA.seam[1] >= LA.seam[0], 'an old face\'s lip line is darker');
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 70, choices: {}, values: {}, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); const f = sh.fragmentShader;
  for (const s of ['float fLipsA(vec3 q)', 'float fVLine(', 'fSag > 0.0 ? fLipsA(q) : lp', '* fSag) * lipTex', 'fLipK * fSag)', 'hk *= 1.0 - fSeamK', 'and down from the lower lip']) assert.ok(f.includes(s), s);
  // the lips' new layers are all scaled by fSag: a young face's lips keep their colour and shape
  assert.ok(f.includes('c = mix(c, lc, la)') && f.includes('min(1.0, ' + LA.colour.toward.toFixed(3) + ' * fSag)'));
});

test('eyes: iris size and a tint on the whites make their own texture; the defaults keep the old one', () => {
  const assets = { materials: new Map() };
  const a = eyeMaterial(assets, '#4a3324'), b = eyeMaterial(assets, '#4a3324', { irisSize: 1 }), c = eyeMaterial(assets, '#4a3324', { sclera: '#ffffff' });
  assert.equal(a, b); assert.equal(a, c);
  const big = eyeMaterial(assets, '#4a3324', { irisSize: 1.6 }), pink = eyeMaterial(assets, '#4a3324', { sclera: '#e8b0a0' });
  assert.notEqual(big, a); assert.notEqual(pink, a); assert.notEqual(big, pink);
  assert.equal(eyeMaterial(assets, '#4a3324', { irisSize: 1.601 }), big, 'sizes share a texture per step (the cache stays small)');
  assert.equal(eyeMaterial(assets, '#4a3324', { irisSize: 99 }), eyeMaterial(assets, '#4a3324', { irisSize: FACE_RENDER.eye.irisRange[1] }), 'clamped to the range');
});

test('nails are found on the real body: five tips a hand, nail skin on the back of each tip only', async () => {
  const assets = await realAssets(), body = assets.meshes.body, { tips } = prepareNails(body);
  assert.equal(tips.length, 10);
  assert.equal(tips.filter((p) => p[0] > 0).length, 5);
  const f = body.geometry.attributes.fnail.array, P = body.geometry.attributes.position;
  let nail = 0, far = 0;
  for (let i = 0; i < P.count; i++) {
    if (f[2 * i] >= 1 || f[2 * i + 1] < FACE_RENDER.nails.back) continue; nail++;
    const d = Math.min(...tips.map((t) => Math.hypot(P.getX(i) - t[0], P.getY(i) - t[1], P.getZ(i) - t[2])));
    if (d > FACE_RENDER.nails.thumbLen * 1.3) far++;
  }
  assert.ok(nail >= 40, `${nail} nail vertices`); assert.equal(far, 0, 'every nail vertex is at a finger tip');
  // each tip has nail skin facing its back, and skin facing the other way (the pad) that is not nail
  for (const t of tips) {
    let back = 0, pad = 0;
    for (let i = 0; i < P.count; i++) if (f[2 * i] < 0.8 && Math.hypot(P.getX(i) - t[0], P.getY(i) - t[1], P.getZ(i) - t[2]) < 0.02) { if (f[2 * i + 1] > 0.5) back++; if (f[2 * i + 1] < -0.3) pad++; }
    assert.ok(back > 0 && pad > 0, `tip ${t}: ${back} back, ${pad} pad`);
  }
  // the head and the body are never nail
  for (let i = 0; i < P.count; i++) if (P.getY(i) > 1.2) assert.equal(f[2 * i], 9);
  // five fingers, a nail each: two tips on one (curled) finger lie a few cm apart over its skin, while different fingers'
  // tips are joined only through the webs (FACE_RENDER.nails.apart keeps a finger's far end to one tip)
  const g = body.geometry, I = g.index.array, key = (i) => `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`;
  const weld = new Map(), id = (i) => { const k = key(i); if (!weld.has(k)) weld.set(k, i); return weld.get(k); }, adj = new Map();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = id(I[t + e]), b = id(I[t + (e + 1) % 3]); if (a !== b) { (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); (adj.get(b) || adj.set(b, new Set()).get(b)).add(a); } }
  const near = (p) => { let best = -1, bd = Infinity; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - p[0], P.getY(i) - p[1], P.getZ(i) - p[2]); if (d < bd) { bd = d; best = id(i); } } return best; };
  const geo = (s, limit) => { const d = new Map([[s, 0]]), open = new Set([s]); while (open.size) { let u = -1, du = Infinity; for (const x of open) if (d.get(x) < du) { du = d.get(x); u = x; } open.delete(u); if (du > limit) continue; for (const v of adj.get(u) || []) { const nd = du + Math.hypot(P.getX(u) - P.getX(v), P.getY(u) - P.getY(v), P.getZ(u) - P.getZ(v)); if (nd < (d.get(v) ?? Infinity)) { d.set(v, nd); open.add(v); } } } return d; };
  const at = tips.map(near);
  for (const [k, a] of at.entries()) { const d = geo(a, 0.06); for (const [j, b] of at.entries()) if (j !== k) assert.ok(!(d.get(b) < 0.06), `tips ${k} and ${j} are on one finger (${(d.get(b) * 1000).toFixed(0)} mm apart over the skin)`); }
});

test('hair shaping: volume thickens the shell, lift raises the crown, wave ripples the cards, the fringe falls; the defaults change nothing', async () => {
  const assets = await realAssets(), base = face({ hair_volume: 0, hair_wave: 0, hair_lift: 0, hair_fringe: 1, hair_length: 1 }, { hair: 'textured', beard: 'clean' });
  const geo = bakeFace(assets, bodySpec('qb'), base).body;
  const h0 = hairMeshes(geo, base), extent = (m, axis, fn) => { const a = m.geometry.attributes.position.array; let v = fn === 'max' ? -Infinity : Infinity; for (let i = axis; i < a.length; i += 3) v = Math[fn](v, a[i]); return v; };
  const shell = (ms) => ms.find((m) => m.name === 'hair'), cards = (ms) => ms.find((m) => m.name === 'hair_cards');
  // leaving the controls out is the same as their defaults
  const bare = { ...base, values: Object.fromEntries(Object.entries(base.values).filter(([k]) => !['hair_volume', 'hair_wave', 'hair_lift', 'hair_fringe'].includes(k))) };
  assert.deepEqual(posOf(hairMeshes(geo, bare), 'hair'), posOf(h0, 'hair')); assert.deepEqual(posOf(hairMeshes(geo, bare), 'hair_cards'), posOf(h0, 'hair_cards'));
  const vol = hairMeshes(geo, face({ ...base.values, hair_volume: 0.05 }, base.choices));
  assert.ok(extent(shell(vol), 1, 'max') > extent(shell(h0), 1, 'max') + 0.02, 'volume: a thicker shell');
  assert.ok(shell(vol).geometry.attributes.fl.count > shell(h0).geometry.attributes.fl.count, 'more layers for thicker hair');
  const thin = hairMeshes(geo, face({ ...base.values, hair_volume: -0.03 }, base.choices));
  assert.ok(extent(shell(thin), 1, 'max') < extent(shell(h0), 1, 'max'), 'negative volume: flatter');
  const lift = hairMeshes(geo, face({ ...base.values, hair_lift: 0.06 }, base.choices));
  assert.ok(extent(shell(lift), 1, 'max') > extent(shell(h0), 1, 'max') + 0.04, 'lift: a higher crown');
  const wave = hairMeshes(geo, face({ ...base.values, hair_wave: 1 }, base.choices));
  assert.notDeepEqual(posOf(wave, 'hair_cards'), posOf(h0, 'hair_cards')); assert.ok(shell(wave).material.userData.hairUniforms.fWave.value.x > 0, 'wave bends the streaks');
  const long = hairMeshes(geo, face({ ...base.values, hair_fringe: 2.5 }, base.choices)), short = hairMeshes(geo, face({ ...base.values, hair_fringe: 0.3 }, base.choices));
  // cards over the middle of the forehead: the long fringe reaches lower in front of the face
  const frontLow = (m) => { const a = m.geometry.attributes.position.array; let lo = Infinity; for (let i = 0; i < a.length; i += 3) if (a[i + 2] > 0.06 && Math.abs(a[i]) < 0.03) lo = Math.min(lo, a[i + 1]); return lo; };
  assert.ok(frontLow(cards(long)) < frontLow(cards(h0)) - 0.03, 'a long fringe falls over the forehead');
  assert.ok(frontLow(cards(short)) > frontLow(cards(h0)) + 0.01, 'a short fringe stays up');
  // long hair waves too
  const lh = face({ ...base.values, hair_wave: 1 }, { hair: 'long' }), lh0 = face({ ...base.values }, { hair: 'long' });
  const gl = bakeFace(assets, bodySpec('qb'), lh).body;
  assert.notDeepEqual(hairMeshes(gl, lh).filter((m) => m.name === 'locs')[0].geometry.attributes.position.array, hairMeshes(gl, lh0).filter((m) => m.name === 'locs')[0].geometry.attributes.position.array);
});

test('hair tips: the tip colour reaches the scalp hair, not the beard', async () => {
  const assets = await realAssets(), f = face({ hair_tip_mix: 0.7 }, { hair: 'textured', beard: 'full' }, { hair_tip: '#ff0000' });
  const ms = hairMeshes(bakeFace(assets, bodySpec('qb'), f).body, f);
  for (const m of ms) {
    if (m.name === 'lashes' || m.name === 'brows') continue; // lashes and brows take no tip colour
    const T = m.material.userData.hairUniforms.fTip.value;
    if (m.name === 'beard') assert.equal(T.w, 0); else { assert.equal(T.w, 0.7, m.name); assert.ok(T.x > 0.99 && T.y < 0.01); }
  }
  assert.ok(ms.some((m) => m.name === 'beard') && ms.some((m) => m.name === 'hair'));
});

test('horns: every style is a pair, mirrored, tapered and curved, sized by horn_size; none under a helmet', async () => {
  const assets = await realAssets(), styles = Object.keys(FACES.hornsStyles).filter((k) => FACES.hornsStyles[k].len);
  assert.ok(styles.length >= 4);
  const f0 = face({}, { horns: 'none' }), geo = bakeFace(assets, bodySpec('qb'), f0).body;
  assert.equal(creatureParts(geo, f0).length, 0);
  for (const s of styles) {
    const f = face({ horn_size: 1 }, { horns: s }, { horn_color: '#806040' }), parts = creatureParts(geo, f);
    assert.equal(parts.length, 2, s); assert.ok(parts.every((p) => p.bone === 'Head'));
    const [l, r] = parts.map((p) => { p.mesh.geometry.computeBoundingBox(); return p.mesh.geometry.boundingBox; });
    assert.ok(l.min.x > 0 && r.max.x < 0, `${s}: one each side`);
    assert.ok(Math.abs(l.max.x + r.min.x) < 0.01 && Math.abs(l.max.y - r.max.y) < 0.01, `${s}: mirrored`);
    assert.ok(l.max.y > 1.8, `${s}: on the head`);
    assert.ok(parts[0].mesh.material.color.getHexString() === new THREE.Color('#806040').getHexString(), 'horn colour');
    // curved: the tip is off the root's starting line; longer with size
    const c1 = hornCurve(FACES.hornsStyles[s], 1), c2 = hornCurve(FACES.hornsStyles[s], 2), len = (c) => c.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - c[i][0], p[1] - c[i][1], p[2] - c[i][2]), 0);
    assert.ok(Math.abs(len(c2) / len(c1) - 2) < 0.01, `${s}: size scales the length`);
    const d0 = c1.at(-1), dir = FACES.hornsStyles[s].dir, dl = Math.hypot(...dir), along = (d0[0] * dir[0] + d0[1] * dir[1] + d0[2] * dir[2]) / dl;
    assert.ok(Math.hypot(...d0) ** 2 - along ** 2 > 1e-6, `${s}: curved`);
  }
  assert.equal(creatureParts(geo, face({}, { horns: 'ram' }), { helmet: true }).length, 0, 'no horns through a helmet');
});

test('tail: grows from the base of the spine, as long as asked, curling up or under', async () => {
  const assets = await realAssets(), f0 = face({ tail: 0 }), geo = bakeFace(assets, bodySpec('qb'), f0).body;
  assert.equal(creatureParts(geo, f0).length, 0);
  const parts = creatureParts(geo, face({ tail: 0.8, tail_curl: 0.3 }, {}, { tail_color: '#204060' }));
  assert.equal(parts.length, 1); assert.equal(parts[0].bone, 'Hips'); assert.equal(parts[0].mesh.material.color.getHexString(), new THREE.Color('#204060').getHexString());
  parts[0].mesh.geometry.computeBoundingBox(); const bb = parts[0].mesh.geometry.boundingBox;
  assert.ok(bb.max.z < 0 && bb.min.z < -0.3, 'behind the body'); assert.ok(Math.abs(bb.min.x + bb.max.x) < 0.1, 'on the midline');
  const len = (c) => c.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - c[i][0], p[1] - c[i][1], p[2] - c[i][2]), 0);
  assert.ok(Math.abs(len(tailCurve(0.8, 0.3)) - 0.8) < 0.02, 'the length asked (m)');
  assert.ok(tailCurve(0.8, 0.6).at(-1)[1] > tailCurve(0.8, 0).at(-1)[1] + 0.1 && tailCurve(0.8, -0.4).at(-1)[1] < tailCurve(0.8, 0).at(-1)[1] - 0.1, 'curl up and under');
  assert.ok(CREATURE.tail.min > 0);
  // a face without tail_curl takes the control's default curl (not straight)
  const noCurl = face({ tail: 0.8 }); delete noCurl.values.tail_curl;
  assert.notDeepEqual(creatureParts(geo, noCurl)[0].mesh.geometry.attributes.position.array, creatureParts(geo, face({ tail: 0.8, tail_curl: 0 }))[0].mesh.geometry.attributes.position.array);
});

test('a figure wears horns and a tail on its Head and Hips bones, at every detail level, and frees them', async () => {
  const assets = await realAssets(), f = face({ tail: 0.6 }, { horns: 'goat' });
  const fig = makeFigure(assets, { spec: bodySpec('qb'), face: f });
  assert.equal(fig.extras.length, 3);
  assert.deepEqual(fig.extras.map((m) => m.parent?.name).sort(), ['Head', 'Head', 'Hips']);
  assert.ok(!fig.hair.some((m) => fig.extras.includes(m)), 'not counted as hair');
  for (const k of [0, 1, 2]) { fig.setLevel(k); assert.ok(fig.extras.every((m) => m.visible), `level ${k}`); }
  let freed = 0; for (const m of fig.extras) m.geometry.addEventListener('dispose', () => { freed++; });
  fig.dispose(); assert.equal(freed, 3);
});

test('thinning hair: age, grey and hair_thin thin it; thin hair goes see-through, sheds cards, grows flyaways and fades in at the hairline', async () => {
  assert.equal(hairThin({ age: 25, values: { hair_grey: 0 } }), 0, 'a young dark head keeps full hair');
  const old = { age: 67, values: { hair_grey: 0.95 } };
  assert.ok(hairThin(old) > 0.4 && hairThin(old) < 1, `an old grey head thins: ${hairThin(old)}`);
  assert.ok(hairThin({ age: 25, values: { hair_thin: 0.5 } }) === 0.5 && hairThin({ age: 90, values: { hair_grey: 1, hair_thin: 1 } }) === 1);
  const assets = await realAssets(), young = { ...face({ hair_grey: 0, hair_thin: 0 }, { hair: 'slick', beard: 'clean' }), age: 25 }, aged = { ...young, age: 67, values: { ...young.values, hair_grey: 0.95 } };
  const geo = bakeFace(assets, bodySpec('qb'), young).body, hy = hairMeshes(geo, young), ho = hairMeshes(geo, aged), by = (ms, n) => ms.find((m) => m.name === n);
  // young: opaque shells, as before; old: see-through shells, fewer cards, more flyaways
  assert.equal(by(hy, 'hair').material.alphaToCoverage, false); assert.equal(by(ho, 'hair').material.alphaToCoverage, true);
  assert.equal(by(hy, 'hair').material.userData.hairUniforms.fThinH.value.x, 0);
  assert.ok(by(ho, 'hair').material.userData.hairUniforms.fThinH.value.y < 1, 'thin strands are see-through');
  const quads = (m) => m.geometry.index.count;
  assert.ok(quads(by(ho, 'hair_cards')) < quads(by(hy, 'hair_cards')), 'thin hair: fewer cards');
  assert.ok(quads(by(ho, 'hair_flyaways')) > quads(by(hy, 'hair_flyaways')), 'thin hair: more flyaways');
  // the shell's density at the hairline is lower for thin hair (it fades in over a band, not on a line)
  const edgeDens = (m) => { const d = m.geometry.attributes.fd.array; let t = 0, n = 0; for (const x of d) if (x > 0) { t += x; n++; } return t / n; }; // the mean over the hair
  assert.ok(edgeDens(by(ho, 'hair')) < edgeDens(by(hy, 'hair')));
  // the skin under thin hair knows it (the painted cover thins, the scalp shows)
  assert.equal(skinU({ ...young, values: { hair_grey: 0 }, choices: { hair: 'slick' } }).fThin.value.x, 0);
  assert.ok(skinU({ ...aged, choices: { hair: 'slick' } }).fThin.value.x > 0.4);
  assert.equal(skinU({ ...aged, choices: { hair: 'buzz' } }).fThin.value.x, 0, 'painted cuts keep their own look');
});

test('hair light: its own shadow only partly kept, edge-on shells fill in, card tips soft, lit as fibres (no albedo cap)', () => {
  const m = hairMaterial('#ddd8cf', { grey: 0.95, thin: 0.6 }), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh);
  const f = sh.fragmentShader, HL = FACE_RENDER.hairLight;
  assert.ok(HL.shadow > 0 && HL.shadow < 1 && f.includes('float fHairShadow(') && !/[^r]getShadow\( directionalShadowMap/.test(f.split('float fHairShadow(')[1]), 'directional shadows on hair go through the softened lookup');
  assert.ok(f.includes('fHairShadow( directionalShadowMap'), 'the light loop uses it');
  assert.ok(f.includes('float graze =') && f.includes('a *= 1.0 - '), 'edge-on fill and soft card tips');
  assert.ok(f.includes('#define RE_Direct RE_Direct_Hair') && !f.includes('fGrey)))'), 'fibre light, no grey albedo cap');
});

test('hair pigment: melanin from the hair colour (pbrt mapping), grey a share of white strands, Karis lobes, a lite path for phones', async () => {
  const { hairPigment, melaninFromColor, melaninSigma, hairMassColor } = await import('../src/face_render.js');
  const P = (c, grey = 0) => hairPigment({ colors: { hair_color: c }, values: { hair_grey: grey } });
  const black = P('#0f0d0c'), brown = P('#4a3222'), blonde = P('#b08f5e'), red = P('#8a3e1f'), white = P('#ffffff');
  assert.ok(black.ce > brown.ce && brown.ce > blonde.ce, `eumelanin falls from black to blonde: ${black.ce} ${brown.ce} ${blonde.ce}`);
  assert.ok(red.cp > 0.3 && red.cp > red.ce, 'red hair is pheomelanin');
  assert.ok(white.ce < 1e-3 && white.cp < 1e-3, 'white hair: no pigment');
  assert.deepEqual(melaninSigma(1, 0), [0.419, 0.697, 1.37], 'eumelanin absorption (pbrt-v3)');
  assert.ok(hairMassColor([0, 0, 0]).every((x) => x === 1) && hairMassColor(melaninSigma(8, 0)).every((x) => x < 0.01), 'no absorption is white, eumelanin 8 is black');
  for (const hex of ['#4a3222', '#b08f5e', '#ddd8cf']) { // colours inside the melanin gamut come back close
    const c = new THREE.Color(hex), { ce, cp } = melaninFromColor(c), back = hairMassColor(melaninSigma(ce, cp));
    assert.ok([c.r, c.g, c.b].every((x, i) => Math.abs(Math.cbrt(x) - Math.cbrt(back[i])) < 0.06), `${hex} round trip: ${back}`);
  }
  assert.equal(P('#4a3222', 0.4).grey, 0.4, 'grey is a share, the pigment stays');
  assert.equal(P('#4a3222', 0.4).ce, brown.ce);
  const compile = (o) => { const m = hairMaterial('#4a3222', o), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return { m, f: sh.fragmentShader }; };
  const full = compile({}), lite = compile({ lite: true });
  assert.ok(full.f.includes('exp(17.0 * cPhi - 16.78)') && full.f.includes('exp(-3.65 * cPhi - 3.98)') && full.f.includes('Tf = pow('), 'R, TT, TRT and many-fibre scattering');
  assert.ok(!lite.f.includes('exp(17.0 * cPhi - 16.78)') && !lite.f.includes('Tf = pow(') && lite.f.includes('exp(-3.65 * cPhi - 3.98)'), 'phones: no TRT, no global scattering');
  assert.notEqual(full.m.customProgramCacheKey(), lite.m.customProgramCacheKey());
  assert.ok(full.f.includes('fWhiteOf(') && compile({ grey: 1 }).m.userData.hairUniforms.fWhite.value.x > 0.7, 'white strands mixed per strand');
  const salt = compile({ grey: 0.38 }).m.userData.hairUniforms;
  assert.ok(salt.fWhite.value.x < 0.5, 'grey 0.38: a white strand among dark ones shows less than a white mass (hairMixColors)');
  const beard = compile({ mode: 'beard', curl: 1 });
  assert.ok(beard.f.includes('vec3(cos(ca), sin(ca), cos(ca + 2.1))') && beard.m.userData.hairUniforms.fKind.value.x === 1, 'beard hairs coil by hair_curl');
  const assets = await realAssets(), f = face({ hair_grey: 0.5 }, { hair: 'textured', beard: 'clean' }), geo = bakeFace(assets, bodySpec('qb'), f).body;
  const ph = hairMeshes(geo, f, { device: 'phone' }), dt = hairMeshes(geo, f, { device: 'desktop' });
  assert.ok(ph.find((m) => m.name === 'hair').material.customProgramCacheKey().endsWith('lite') && dt.find((m) => m.name === 'hair').material.customProgramCacheKey().endsWith('full'));
  assert.equal(dt.find((m) => m.name === 'hair_flyaways').material.userData.hairUniforms.fHits.value, 0, 'flyaways stand clear: nothing shades them');
  assert.ok(dt.find((m) => m.name === 'hair').material.userData.hairUniforms.fHits.value > 0);
});

test('brow hairs: ribbons in the brow band on both sides, slanting up and out at the head; age adds grey, white and long wiry hairs', async () => {
  const { browGeometry, browBand, hairTone } = await import('../src/face_render.js');
  const assets = await realAssets(), young = face({ skin_sag: 0, brow_thick: 1 }, {}, { brow_color: '#2a1d15' }), old = face({ skin_sag: 1, brow_thick: 1 }, {}, { brow_color: '#5f554d' });
  const geo = bakeFace(assets, bodySpec('qb'), young).body, gy = browGeometry(geo, young), go = browGeometry(bakeFace(assets, bodySpec('qb'), old).body, old);
  assert.ok(gy.userData.hairs > 200, `hairs: ${gy.userData.hairs}`);
  assert.ok(go.userData.hairs > gy.userData.hairs, 'older brows are bushier');
  assert.equal(gy.userData.follow.length, gy.attributes.position.count, 'every vertex follows a body vertex (expressions)');
  const S = FACE_RENDER.brow.cards.segments, per = (S + 1) * 2, stats = (g) => {
    const P = g.attributes.position, Cl = g.attributes.color, out = { L: 0, R: 0, lens: [], grey: 0, up: 0, n: 0 };
    for (let h = 0; h < g.userData.hairs; h++) {
      const a = h * per, b = a + per - 1, x = P.getX(a); out[x > 0 ? 'L' : 'R']++;
      out.lens.push(Math.hypot(P.getX(b) - x, P.getY(b) - P.getY(a), P.getZ(b) - P.getZ(a)));
      const r = Cl.getX(a), bl = Cl.getZ(a); if (r / Math.max(bl, 1e-4) < 1.3) out.grey++; // the brown's red over blue is far higher
      if (Math.abs(x) < 0.02) { out.n++; if (P.getY(b) > P.getY(a) && Math.sign(P.getX(b) - x) === Math.sign(x)) out.up++; }
    }
    out.lens.sort((p, q) => p - q); return out;
  };
  const y = stats(gy), o = stats(go);
  assert.ok(y.L > 50 && y.R > 50 && Math.abs(y.L - y.R) < 0.3 * (y.L + y.R), `both brows: ${y.L}/${y.R}`);
  assert.ok(y.up > 0.7 * y.n, `at the head, hairs slant up and out (${y.up}/${y.n})`);
  assert.ok(o.lens.at(-1) > 1.5 * y.lens.at(-1), `long wiry hairs with age: ${o.lens.at(-1).toFixed(4)} vs ${y.lens.at(-1).toFixed(4)}`);
  assert.ok(o.grey > 0.1 * go.userData.hairs && y.grey === 0, `grey hairs with age: ${o.grey} vs ${y.grey}`);
  // roots lie in the band the skin draws
  const R = geo.attributes.frest; let inBand = 0;
  for (let h = 0; h < gy.userData.hairs; h++) { const i = gy.userData.follow[h * per]; if (browBand(R.getX(i), R.getY(i), R.getZ(i), young.values).m > 0) inBand++; }
  assert.ok(inBand > 0.9 * gy.userData.hairs, `roots in the band: ${inBand}/${gy.userData.hairs}`);
  // brow_thick drives the band's height and the hair count (no cap at a middling value), and the cover fades to the edge
  const at = (t) => browBand(0.025, 1.76, 0.15, { brow_thick: t }), thin = face({ skin_sag: 0, brow_thick: 0.7 }), thick = face({ skin_sag: 0, brow_thick: 2.2 });
  assert.ok(at(2.2).h > 1.3 * at(1.5).h && at(1.5).h > 1.3 * at(0.7).h, 'band height grows with thickness');
  assert.ok(browGeometry(geo, thick).userData.hairs > 1.5 * browGeometry(geo, thin).userData.hairs, 'more hairs with thickness');
  const b = at(1), mid = browBand(0.025, b.y + 0.5 * b.h, 0.15, {}).m; assert.ok(mid > 0.2 && mid < 0.9, `a gradient, not a cut: ${mid}`);
  // brows 'none': no hair mesh; hair is shaded as hair (a brown deepens, a grey stays grey)
  assert.ok(hairMeshes(geo, young).some((m) => m.name === 'brows'));
  assert.ok(!hairMeshes(geo, { ...young, choices: { ...young.choices, brows: 'none' } }).some((m) => m.name === 'brows'));
  const base = new THREE.Color('#5f554d'), br = hairTone(base, 1.5, 1), gr = hairTone(new THREE.Color('#808080'), 1.5, 1);
  assert.ok(br.r / br.b > base.r / base.b, 'brown deepens'); assert.ok(Math.abs(gr.r - gr.b) < 1e-6, 'grey stays grey');
});

test('freckles read as pigment, not pits: soft brown spots of 1-3 mm, no relief; aged vessels a flush, not a rash', () => {
  const F = FACE_RENDER.freckles;
  F.cells.forEach((c, i) => { const d = (2 * F.r[i]) / c; assert.ok(d > 0.0008 && d < 0.003, `size ${i}: ${(d * 1000).toFixed(1)} mm across`); });
  assert.ok(F.tint[2] > F.tint[1] && F.tint[1] > F.tint[0], 'darker in blue than red: brown');
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 30, choices: {}, values: { freckles: 1 }, colors: {} }, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null); const f = sh.fragmentShader, a = f.indexOf('// freckles'), block = f.slice(a, f.indexOf('}', f.indexOf('c *= 1.0 - fr', a)));
  assert.ok(a > 0 && /fSpots\(/.test(block), 'soft spots');
  assert.ok(!/fHairH|fCav/.test(block), 'no relief and no cavity: pigment only');
  assert.equal(m.userData.faceUniforms.fMarks.value.x, 1, 'the control reaches the shader');
  // the aged skin's fine vessels (telangiectasia) stay a faint flush at full age: under a quarter redder at their middle
  assert.ok(FACE_RENDER.aged.colour.telang[2] <= 0.25, 'telangiectasia redness');
});
