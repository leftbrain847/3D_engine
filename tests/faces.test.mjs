// Faces: the seeded face spec (determinism, ranges, plausible correlations, a league's mix, uniqueness over 2,000
// seeds), its fit with the character controls and the shipped morph set, and the face geometry on the real body
// (baked shape, hair and beard shells, locs) within budget and deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FACES, faceSpec, faceKey, faceFeatures, faceDistance, skinTone, faceSeed } from '../src/faces.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { clampCharacter, morphWeights } from '../src/character_spec.js';
import { loadFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { skinSites } from '../src/face_skin.js';
import { bakeFace, hairMeshes, hairEdgeY, beardReach, FACE_RENDER } from '../src/face_render.js';
import { footballKit, bodySpec, footballOutfit, withUniformDefaults, footballPortraitOutfit } from '../kits/football/index.js';
import { portraitKey, PORTRAIT } from '../src/portrait.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const N = 2000, faces = Array.from({ length: N }, (_, i) => faceSpec(i));
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255); };
const cheekL = (f) => skinSites(f).lab.cheek[0];
const ctl = new Map(CHARACTER_CONTROLS.map((c) => [c.id, c]));

test('a seed gives the same face every time; numbers and strings both seed', () => {
  assert.deepEqual(faceSpec(42), faceSpec(42));
  assert.deepEqual(faceSpec('p000042'), faceSpec(faceSeed('p000042')));
  assert.notDeepEqual(faceSpec(42).values, faceSpec(43).values);
  assert.equal(faceKey(faceSpec(7)), faceKey(faceSpec(7)));
  assert.notEqual(faceKey(faceSpec(7)), faceKey(faceSpec(8)));
  assert.equal(faceSpec(7).version, FACES.version);
});

test('a face is a character spec: every value a known control in range, so the sliders can edit it', () => {
  for (const f of faces.slice(0, 300)) {
    for (const [id, v] of Object.entries(f.values)) { const c = ctl.get(id); assert.ok(c, `unknown control ${id}`); assert.ok(v >= c.min && v <= c.max, `${id} ${v}`); }
    for (const [id, v] of Object.entries(f.colors)) assert.match(v, /^#[0-9a-f]{6}$/, id);
    assert.deepEqual(clampCharacter(f).values, f.values);
    assert.ok(FACES.hairStyles[f.choices.hair] && FACES.beardStyles[f.choices.beard]);
    assert.ok(f.age >= FACES.age.min && f.age <= FACES.age.max);
    // the shape stays human: no slider past the MakeHuman range
    for (const [id, v] of Object.entries(f.values)) if (ctl.get(id).kind === 'morph') assert.ok(Math.abs(v) <= 1.6, `${id} ${v}`);
  }
});

test('the shipped morph set carries every target a face moves (and every face slider), under its size budget', async () => {
  const json = JSON.parse(await readFile(new URL('../kits/football/assets/players/body.morphs.json', import.meta.url)));
  const have = new Set(json.targets);
  for (const f of faces.slice(0, 200)) for (const t of morphWeights(f).keys()) assert.ok(have.has(t), t);
  const faceTabs = CHARACTER_CONTROLS.filter((c) => c.kind === 'morph' && ['head', 'face', 'eyes', 'nose', 'mouth', 'ears'].includes(c.group));
  const missing = faceTabs.flatMap((c) => [...c.pos, ...c.neg]).filter((t) => !have.has(t) && !/^(animal|synth)\/|elvs_flap/.test(t));
  assert.deepEqual(missing, []);
  const bin = await readFile(new URL('../kits/football/assets/players/body.morphs.bin', import.meta.url));
  assert.ok(bin.length < 1024 * 1024, `${bin.length} bytes`);
  assert.ok(json.meshes.eyes, 'the eyes move with the face');
});

test('plausible, not random: skin, eyes, hair and freckles follow ancestry', () => {
  const by = (pred) => faces.filter(pred);
  const meanL = (fs) => fs.reduce((s, f) => s + cheekL(f), 0) / fs.length; // the rendered cheek's L* (face_skin.js skinSites)
  const wa = by((f) => f.ancestry.west_african === 1), eu = by((f) => f.ancestry.european === 1);
  assert.ok(wa.length > 500 && eu.length > 250, `${wa.length} ${eu.length}`);
  assert.ok(meanL(wa) + 15 < meanL(eu), `${meanL(wa)} vs ${meanL(eu)}`); // ISSA's african and caucasian cheeks differ by about 22 L*
  // light eyes and red or blond hair only come with lighter skin
  for (const f of wa) assert.ok(lum(f.colors.iris) < 80, `dark eyes: ${f.colors.iris}`);
  assert.ok(eu.filter((f) => lum(f.colors.iris) > 90).length > eu.length * 0.25, 'light eyes are common in the European profile');
  assert.equal(wa.filter((f) => f.choices.hair === 'side_part' || f.choices.hair === 'slick').length, 0, 'coily hair: no side parts');
  assert.ok(eu.filter((f) => f.choices.hair === 'locs').length < eu.length * 0.03);
  const freckled = by((f) => f.values.freckles > 0);
  assert.ok(freckled.length > 20 && meanL(freckled) > meanL(faces) + 8); // cheek L*
  // stronger (and a little fuller) faces on linemen, leaner on receivers (same seeds); FACES.shapeCap keeps them from swelling
  const avgOf = (b, k) => Array.from({ length: 300 }, (_, i) => faceSpec(i, { build: b }).values[k] || 0).reduce((s, v) => s + v, 0) / 300;
  assert.ok(avgOf('lineman', 'cheek_fullness') > avgOf('skill', 'cheek_fullness') + 0.1);
  assert.ok(avgOf('lineman', 'jaw_width') > avgOf('skill', 'jaw_width') + 0.2);
  // age: older faces grey and recede more (at 50: greying starts in the mid-30s to mid-40s, FACES.grey)
  const old = Array.from({ length: 200 }, (_, i) => faceSpec(i, { age: 50 })), young = Array.from({ length: 200 }, (_, i) => faceSpec(i, { age: 22 }));
  const avg = (fs, k) => fs.reduce((s, f) => s + (f.values[k] || 0), 0) / fs.length;
  assert.ok(avg(old, 'hair_grey') > avg(young, 'hair_grey') + 0.1 && avg(old, 'hairline') > avg(young, 'hairline'));
});

test("the league's mix: every profile appears near its share; styles and beards spread", () => {
  const n = {}; for (const f of faces) for (const [k, w] of Object.entries(f.ancestry)) n[k] = (n[k] || 0) + w;
  const tot = Object.values(FACES.mix).reduce((s, v) => s + v, 0);
  for (const [k, w] of Object.entries(FACES.mix)) assert.ok(Math.abs(n[k] / N - w / tot) < 0.04, `${k} ${n[k] / N}`);
  const styles = new Set(faces.map((f) => f.choices.hair)), beards = new Set(faces.map((f) => f.choices.beard));
  assert.equal(styles.size, Object.keys(FACES.hairStyles).length);
  assert.equal(beards.size, Object.keys(FACES.beardStyles).length);
  // the full skin range is used
  const L = faces.map((f) => cheekL(f)).sort((a, b) => a - b); // the rendered cheek's L*
  assert.ok(L[0] < 33 && L[L.length - 1] > 64, `${L[0]} ${L[L.length - 1]}`); // deeper than ISSA's darkest p10 (L* 33), fair near caucasian p90 (66), not paper-white
  assert.ok(lum(skinTone(0)) > lum(skinTone(0.5)) && lum(skinTone(0.5)) > lum(skinTone(1)));
});

test('uniqueness: across 2,000 seeds no two faces are close (min pairwise distance well above zero)', () => {
  const F = faces.map((f) => faceFeatures(f));
  let min = Infinity, sum = 0, pairs = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = faceDistance(F[i], F[j]); if (d < min) min = d; if (j === i + 1) { sum += d; pairs++; } }
  const mean = sum / pairs;
  assert.ok(min > 1.5, `closest pair ${min.toFixed(2)}`);
  assert.ok(min > mean * 0.3, `closest ${min.toFixed(2)} vs typical ${mean.toFixed(2)}`);
  assert.equal(new Set(faces.map(faceKey)).size, N);
});

test('portrait keys change with the face, the options and the studio version', () => {
  const f = faces[3], o = { size: 'card', helmet: false, team: { primary: '#123456', secondary: '#ffffff' }, number: 12 };
  assert.equal(portraitKey(f, o), portraitKey(f, { ...o }));
  assert.notEqual(portraitKey(f, o), portraitKey(f, { ...o, helmet: true }));
  assert.notEqual(portraitKey(f, o), portraitKey(faces[4], o));
  assert.match(portraitKey(f, o), new RegExp(`-p${PORTRAIT.version}-`));
});

test('the portrait outfit: the game kit with the helmet on or off', () => {
  assert.equal(footballPortraitOutfit({}, { number: 9 }, true).headwear, 'helmet');
  assert.equal(footballPortraitOutfit({}, { number: 9 }, false).headwear, 'none');
});

test('scalp and beard regions: hairline from the forehead down to the nape; beards never on the lips or the neck', () => {
  const A = FACE_RENDER.at;
  assert.ok(hairEdgeY(0, 0.15) > hairEdgeY(0.08, 0.04) && hairEdgeY(0.08, 0.04) > hairEdgeY(0, -0.08));
  assert.ok(hairEdgeY(0.03, 0.14, 0.8) > hairEdgeY(0.03, 0.14, 0), 'receding moves the front up');
  const full = FACES.beardStyles.full;
  assert.ok(beardReach(0.045, 1.68, 0.12, full) > 0.5, 'cheek');
  assert.equal(beardReach(0, A.mouth[1], 0.165, full), 0, 'lips');
  assert.equal(beardReach(0.02, 1.55, 0.08, full), 0, 'neck');
  assert.equal(beardReach(0.045, 1.68, 0.12, FACES.beardStyles.clean), 0);
  // the cheek line slopes up from the moustache: bare beside the nose, grown on the outer cheek (FACE_RENDER.beardLine)
  assert.ok(beardReach(0.034, 1.706, 0.15, full) < 0.05, 'not up beside the nose');
  assert.ok(beardReach(0.064, 1.69, 0.09, full) > 0.5, 'the outer cheek');
});

test('on the real body: a face bakes the full body and eyes, hair and beards stay in budget and are deterministic', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const pickSeed = (pred) => faces.findIndex(pred);
  const cases = [pickSeed((f) => f.choices.hair === 'locs' && f.choices.beard === 'full'), pickSeed((f) => f.choices.hair === 'afro'), pickSeed((f) => f.choices.hair === 'long'), pickSeed((f) => f.choices.hair === 'shaved')].filter((i) => i >= 0);
  assert.ok(cases.length >= 3);
  for (const i of cases) {
    const f = faces[i], spec = bodySpec('big');
    const a = bakeFace(assets, spec, f), b = bakeFace(assets, spec, f);
    assert.deepEqual(a.body.attributes.position.array, b.body.attributes.position.array);
    assert.notDeepEqual(a.body.attributes.position.array, bakeFace(assets, spec, faces[i + 1]).body.attributes.position.array);
    const h1 = hairMeshes(a.body, f), h2 = hairMeshes(a.body, f);
    assert.deepEqual(h1.map((m) => m.geometry.attributes.position.array), h2.map((m) => m.geometry.attributes.position.array));
    const tris = h1.reduce((s, m) => s + m.geometry.index.count / 3, 0);
    assert.ok(tris < 60000, `${f.choices.hair}/${f.choices.beard}: ${tris} hair triangles`);
    // under a helmet only what shows below it: no scalp shell
    assert.ok(!hairMeshes(a.body, f, { helmet: true }).some((m) => m.name === 'hair'));
  }
  // a whole figure with a face: the body spec alone keys the shared geometry (gear is not rebuilt per face)
  const before = assets.cache.size;
  const fig1 = makeFigure(assets, { spec: bodySpec('qb'), face: faces[1], outfit: footballOutfit(withUniformDefaults({ headwear: 'none' }), { number: 1 }), team: teamCache() });
  const after1 = assets.cache.size;
  const fig2 = makeFigure(assets, { spec: bodySpec('qb'), face: faces[2], outfit: footballOutfit(withUniformDefaults({ headwear: 'none' }), { number: 1 }), team: teamCache() });
  assert.equal(assets.cache.size, after1); assert.ok(after1 > before);
  assert.ok(fig1.hair.length >= 0 && fig1.face === faces[1]);
  fig1.dispose(); fig2.dispose();
});

test('shape caps: no build pushes fullness, a boxy head or a brow shelf past FACES.shapeCap', () => {
  for (const build of ['lineman', 'big', 'skill', undefined]) for (let s = 0; s < 400; s++) {
    const v = faceSpec(s, { build }).values;
    for (const [id, [lo, hi]] of Object.entries(FACES.shapeCap)) if (v[id] != null) assert.ok(v[id] >= lo - 1e-9 && v[id] <= hi + 1e-9, `${build} ${s} ${id}=${v[id]}`);
  }
});

test('quality layers on the real body: head macros capped above the neck, strand cards, beard density falls at the edge', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const line = bodySpec('lineman'), f = faceSpec(3, { build: 'lineman' });
  const capped = { values: { ...line.values } }; for (const [k, c] of Object.entries(FACE_RENDER.headMacro.cap)) capped.values[k] = Math.min(capped.values[k] ?? 0, c);
  const a = bakeFace(assets, line, f).body, b = bakeFace(assets, capped, f).body, R = a.attributes.frest.array, P = a.attributes.position.array, Q = b.attributes.position.array;
  let head = 0, torso = 0;
  for (let i = 0; i < R.length; i += 3) {
    const d = Math.abs(P[i] - Q[i]) + Math.abs(P[i + 1] - Q[i + 1]) + Math.abs(P[i + 2] - Q[i + 2]);
    if (R[i + 1] > FACE_RENDER.headMacro.to + 0.01) head = Math.max(head, d); else if (R[i + 1] < 1.4 && R[i + 1] > 1.1) torso = Math.max(torso, d);
  }
  assert.ok(head < 1e-6, `head follows the capped macros (${head})`); assert.ok(torso > 0.005, `the body keeps its build (${torso})`);
  // short cuts get strand cards over the shell (not under a helmet, not on a sculpted flat top)
  const crew = faces.find((x) => ['crew', 'textured', 'side_part'].includes(x.choices.hair));
  const body = bakeFace(assets, bodySpec('qb'), crew).body, hm = hairMeshes(body, crew);
  const cards = hm.find((m) => m.name === 'hair_cards');
  assert.ok(cards && cards.geometry.attributes.fuv && cards.geometry.index.count > 0);
  assert.ok(!hairMeshes(body, crew, { helmet: true }).some((m) => m.name === 'hair_cards'));
  const top = faces.find((x) => x.choices.hair === 'high_top'); if (top) assert.ok(!hairMeshes(bakeFace(assets, bodySpec('qb'), top).body, top).some((m) => m.name === 'hair_cards'));
  // lashes: cards along both upper lids, near the eyes, rising no further than their length
  const lashes = hm.find((m) => m.name === 'lashes'); assert.ok(lashes, 'every face has lashes');
  const LP = lashes.geometry.attributes.position; const side = [[], []];
  for (let i = 0; i < LP.count; i++) side[LP.getX(i) > 0 ? 0 : 1].push([LP.getX(i), LP.getY(i)]);
  for (const S of side) {
    assert.ok(S.length > 0, 'both eyes');
    const span = (k) => Math.max(...S.map((p) => p[k])) - Math.min(...S.map((p) => p[k]));
    assert.ok(span(0) < 0.04 && span(1) < 0.02, `one lid's width and a lash's height (${span(0).toFixed(3)} × ${span(1).toFixed(3)} m)`);
  }
  // a full beard: strands thin toward the edge (density attribute spans sparse to full)
  const fb = faces.find((x) => x.choices.beard === 'full');
  const beard = hairMeshes(bakeFace(assets, bodySpec('qb'), fb).body, fb).find((m) => m.name === 'beard');
  const fd = beard.geometry.attributes.fd.array; let lo = 1, hi = 0; for (const x of fd) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  assert.ok(lo < 0.3 && hi > 0.9, `beard density ${lo}..${hi}`);
});

test('hair from follicles: shaved, buzz and waves cuts and stubble grow strands in the skin, other cuts keep the painted scalp', async () => {
  const THREE = await import('three');
  const { faceSkinMaterial } = await import('../src/face_render.js');
  const { skinMaterial } = await import('../src/figures.js');
  const assets = { skins: {}, normal: null, materials: new Map() };
  const fol = (choices, values = {}) => faceSkinMaterial(assets, { seed: 3, choices, values, colors: {} }, () => skinMaterial(new THREE.Texture(), null)).userData.faceUniforms.fFol.value;
  assert.equal(fol({ hair: 'buzz' }).x, FACES.hairStyles.buzz.len, 'a buzz grows its own length');
  assert.equal(fol({ hair: 'buzz' }, { hair_length: 2 }).x, FACES.hairStyles.buzz.len * 2, 'hair length scales it');
  assert.ok(fol({ hair: 'shaved' }).x > 0 && fol({ hair: 'shaved' }).x < fol({ hair: 'buzz' }).x);
  assert.equal(fol({ hair: 'waves' }).x, FACES.hairStyles.waves.len, 'waves grow strands too (brushed into ripples)');
  for (const h of ['crew', 'cornrows', 'none']) assert.equal(fol({ hair: h }).x, 0, `${h} keeps its own scalp`);
  const B = FACE_RENDER.follicles.beard;
  assert.equal(fol({ beard: 'clean' }, { stubble: 0 }).z, 0, 'clean shaven: no stubble');
  assert.ok(fol({ beard: 'clean' }, { stubble: 1 }).y > fol({ beard: 'clean' }, { stubble: 0.2 }).y, 'more stubble, longer hairs');
  assert.equal(fol({ beard: 'stubble' }, { stubble: 0 }).z, B.styleStubble, 'the stubble style grows some');
  assert.ok(Math.abs(fol({ beard: 'clean' }, { stubble: 1 }).y - B.beardLen[1]) < 1e-9);
});

test('realism pass: skin specular at skin F0, eye ring stays near the iris colour, brows a real height, dense hair fills', async () => {
  const THREE = await import('three');
  const { FIGURES, skinMaterial } = await import('../src/figures.js');
  assert.ok(FIGURES.skin.spec > 0.6 && FIGURES.skin.spec < 0.8, 'F0 about 0.028');
  assert.equal(skinMaterial(new THREE.Texture(), null).userData.skin.skSpec.value, FIGURES.skin.spec);
  assert.ok(FACE_RENDER.brow.height >= 0.004, 'a brow band about a centimetre tall at full thickness');
  assert.ok(FACE_RENDER.eye.ring > 1 && FACE_RENDER.eye.ring < 3);
  const F = FACE_RENDER.follicles; assert.ok(F.fill[2] <= 1 && F.scalp.clump.length === 3);
  assert.ok(FACE_RENDER.hairSpecCut > 0 && FACE_RENDER.hairSpecCut <= 1);
});

test('greying starts by origin (mid-30s white, mid-40s African) and few 50-year-olds are half grey', () => {
  const at = (profile, age) => { const g = []; for (let s = 1; s <= 200; s++) g.push(faceSpec(s, { profile, age }).values.hair_grey || 0); return g; };
  const avg = (a) => a.reduce((p, q) => p + q, 0) / a.length;
  assert.ok(avg(at('west_african', 45)) < avg(at('european', 45)) - 0.1, 'African hair greys later');
  const half = at('european', 50).filter((g) => g >= 0.5).length / 200;
  assert.ok(half < 0.25, `half grey at 50: ${half}`); // the survey: about 6-23%
  assert.ok(avg(at('european', 70)) > 0.6, 'mostly grey by 70');
});
