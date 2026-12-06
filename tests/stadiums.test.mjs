// Stadiums: the pure plan (stadium_plan.js) round a field plan, the presets, the checks, and the builder in node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useKit, validate, planField, planStadium, bowlPath, runLength, buildStadium, lightVenue, STADIUM, VENUE_LIGHT, SCHEMAS } from '../src/index.js';
import { footballKit } from '../kits/football/index.js';
import { soccerKit } from '../kits/soccer/index.js';

useKit(footballKit); useKit(soccerKit);
const load = (kit, n) => JSON.parse(readFileSync(new URL(`../kits/${kit}/presets/${n}.json`, import.meta.url)));
const index = (kit) => JSON.parse(readFileSync(new URL(`../kits/${kit}/presets/index.json`, import.meta.url)));
const all = [...index('football').stadium.map((n) => ['football', n]), ...index('soccer').stadium.map((n) => ['soccer', n])];
const withField = (kit, n) => { const s = load(kit, n); return { s, f: planField(load(kit, s.field)) }; };

test('stadium presets validate round their fields and plan as plain JSON, deterministically', () => {
  assert.equal(typeof document, 'undefined');
  assert.ok(all.length >= 5);
  for (const [kit, n] of all) {
    const { s, f } = withField(kit, n);
    assert.deepEqual(validate(s, { field: f }).errors, [], n);
    const p = planStadium(s, f);
    assert.deepEqual(p.issues, [], n);
    assert.deepEqual(JSON.parse(JSON.stringify(p)), p, n);
    assert.deepEqual(planStadium(s, f), p, `${n} deterministic`);
  }
});

test('preset display names carry no league or event marks (ids stay as they are)', () => {
  const kits = ['football', 'soccer'];
  for (const kit of kits) for (const names of Object.values(index(kit)).filter(Array.isArray)) for (const n of names) {
    const { name } = load(kit, n);
    assert.doesNotMatch(String(name ?? ''), /pro ?bowl|super ?bowl|\bnfl\b|\bncaa\b|monday night|red ?zone|colou?r ?rush/i, `${kit}/${n}: ${name}`);
  }
  assert.equal(load('football', 'pro_bowl').name, 'Pro stadium (three tiers, ring lights)');
});

test('capacity and height are those of real venues', () => {
  const cap = Object.fromEntries(all.map(([k, n]) => { const { s, f } = withField(k, n); const p = planStadium(s, f); return [n, [p.capacity, p.height]]; }));
  assert.ok(cap.pro_bowl[0] > 60000 && cap.pro_bowl[0] < 85000, `pro stadium ${cap.pro_bowl[0]}`);
  assert.ok(cap.college_u_shape[0] > 40000, `college ${cap.college_u_shape[0]}`);
  assert.ok(cap.high_school[0] > 2000 && cap.high_school[0] < 10000, `high school ${cap.high_school[0]}`);
  assert.ok(cap.pro_bowl[1] > 30 && cap.pro_bowl[1] < 60 && cap.high_school[1] < 10);
});

test('the bowl wraps the turf: rows step up and back, upper tiers are steeper, shapes open where they should', () => {
  const turf = { minX: -37, maxX: 37, minZ: -64, maxZ: 64 };
  const [bowl] = bowlPath(turf, 4, 20, 'bowl', 6), horse = bowlPath(turf, 4, 20, 'u_shape', 6), sides = bowlPath(turf, 4, 20, 'sides', 6);
  assert.ok(Math.hypot(bowl[0].x - bowl.at(-1).x, bowl[0].z - bowl.at(-1).z) < 1e-6, 'closed');
  for (const p of bowl) assert.ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-3 && (Math.abs(p.x) >= 37 + 4 - 1e-6 - 20 || Math.abs(p.z) >= 64 + 4 - 1e-6 - 20));
  assert.ok(!horse[0].some((p) => p.z > 64 + 1), 'a u_shape has no stand past end B');
  assert.equal(horse[0][0].z, 64); assert.equal(sides.length, 2);
  // a row 10 m back is longer round the corners, the same along straights
  assert.ok(Math.abs(runLength(bowl, 10) - runLength(bowl, 0) - 2 * Math.PI * 10) < 1.5);
  const { s, f } = withField('football', 'pro_bowl'), p = planStadium(s, f);
  assert.equal(p.tiers.length, 3);
  for (let i = 1; i < p.tiers.length; i++) { assert.ok(p.tiers[i].rake > p.tiers[i - 1].rake); assert.ok(p.tiers[i].base > p.tiers[i - 1].top); assert.ok(p.tiers[i].front < p.tiers[i - 1].back, 'overhang'); }
  for (let i = 1; i < p.rows.length; i++) if (p.rows[i].tier === p.rows[i - 1].tier) assert.ok(p.rows[i].y > p.rows[i - 1].y && p.rows[i].offset > p.rows[i - 1].offset);
  assert.ok(p.runs[0].every((q) => Math.abs(q.x) >= f.turf.maxX + s.bowl.setback - 1e-3 - s.bowl.corner || Math.abs(q.z) >= f.turf.maxZ - s.bowl.corner));
});

test('lights, boards, benches and goals land where they belong', () => {
  const { s, f } = withField('football', 'college_u_shape'), p = planStadium(s, f);
  assert.equal(p.lights.length, 6); for (const l of p.lights) assert.ok(l.y > p.height + 7);
  assert.equal(p.boards.length, 1); assert.equal(p.boards[0].end, 'b'); assert.ok(p.boards[0].open, 'the board stands in the open end');
  assert.deepEqual(p.goals.map((g) => g.z), [f.play.minZ, f.play.maxZ], 'posts on the end lines');
  assert.ok(p.benches.every((b) => Math.abs(b.x) > f.play.maxX && Math.abs(b.x) < f.turf.maxX));
  const pro = withField('football', 'pro_bowl'), pp = planStadium(pro.s, pro.f);
  assert.equal(pp.lights.length, 24, 'ring: 4 lamps per tower setting'); assert.equal(pp.boards.length, 2);
  for (const b of pp.boards) assert.ok(Math.abs(b.z) > pro.f.turf.maxZ + pp.back && b.y > pp.height, 'over the stands at the ends');
  const soccer = withField('soccer', 'arena'), sp = planStadium(soccer.s, soccer.f);
  assert.deepEqual(sp.goals.map((g) => [g.kind, g.z, g.width]), [['net', -52.5, 7.32], ['net', 52.5, 7.32]]);
});

test('each stadium check fires in plain words', () => {
  const { s, f } = withField('football', 'pro_bowl'), m = (x, path) => validate(x, { field: f }).errors.filter((e) => !path || e.path === path).map((e) => e.message).join('\n');
  assert.match(m({ ...s, lights: { kind: 'towers', towers: 4, height: 30 } }, 'lights.height'), /below the top of the stands/);
  assert.match(m({ ...s, bowl: { ...s.bowl, setback: 0, corner: 60 } }, 'bowl.corner'), /cut into the corners of the field/);
  assert.match(m({ ...s, bowl: { ...s.bowl, tier_gap: -15, rows: 6 } }, 'bowl.tier_gap'), /hangs .* over tier/);
  assert.match(m({ ...s, roof: { on: true, depth: 60 } }, 'roof.depth'), /would cover the field/);
  assert.match(m({ ...s, bowl: { ...s.bowl, rows: 40, rake: 40 } }, 'bowl.rows'), /keep them under/);
  assert.match(m({ ...s, goals: { kind: 'hoop' } }, 'goals.kind'), /isn't one of the choices/);
  assert.doesNotThrow(() => planStadium({ bowl: 'x', crowd: null }, null));
});

test('buildStadium in node: within the phone budget, one crowd draw, cheer eases, dispose frees', () => {
  const { s, f } = withField('football', 'pro_bowl'), st = buildStadium(s, { field: f, device: 'phone' });
  assert.equal(st.stats.over, false); assert.ok(st.stats.tris < STADIUM.budget.phone.tris && st.stats.tris > 5000);
  assert.equal(st.stats.capacity, st.plan.capacity);
  const crowd = st.group.getObjectByName('stadium_crowd');
  assert.ok(crowd && crowd.geometry.attributes.aRow, 'the crowd is one mesh with a row id per vertex');
  assert.equal(st.boards.length, 2); assert.equal(st.boards[0].canvas, null, 'no canvas without a DOM');
  st.cheer(1); for (let i = 0; i < 60; i++) st.update(1 / 30);
  assert.ok(st.crowdUniforms.uCheer.value > 0.9 && st.crowdUniforms.uTime.value > 1.9);
  let freed = 0; st.group.traverse((o) => o.geometry?.addEventListener('dispose', () => freed++));
  const n = []; st.group.traverse((o) => o.geometry && n.push(o)); st.dispose(); assert.equal(freed, n.length);
  assert.deepEqual(Object.keys(VENUE_LIGHT), ['day', 'golden', 'overcast', 'studio', 'night']);
  assert.equal(SCHEMAS.stadium.status, 'ready');
});

test('buildStadium with stands: false builds only the goals, keeps the full plan, and its crowd calls are no-ops', () => {
  const { s, f } = withField('football', 'pro_bowl'), full = buildStadium(s, { field: f, device: 'phone' }), bare = buildStadium(s, { field: f, device: 'phone', stands: false });
  assert.deepEqual(bare.plan, full.plan, 'the camera rig reads the same plan');
  const names = []; bare.group.traverse((o) => o.isMesh && names.push(o.name));
  assert.deepEqual(names, ['stadium_goals']);
  assert.equal(bare.boards.length, 0); assert.equal(bare.crowdUniforms, null); assert.equal(bare.stats.crowd, 0); assert.equal(bare.stands, false); assert.equal(full.stands, true);
  assert.ok(bare.stats.tris < full.stats.tris / 10);
  assert.doesNotThrow(() => { bare.cheer(1, true); bare.update(1 / 30); bare.lampsOn(true); bare.dispose(); });
});

test('the studio light: a flat background color, no environment map, one white key light with shadows', async () => {
  const THREE = await import('three');
  assert.deepEqual(Object.keys(VENUE_LIGHT), ['day', 'golden', 'overcast', 'studio', 'night']);
  const scene = new THREE.Scene(), renderer = { shadowMap: {}, toneMapping: 0, toneMappingExposure: 1 };
  const L = lightVenue(scene, renderer, 'studio', null, { device: 'phone' });
  assert.ok(scene.background.isColor); assert.equal(scene.background.getHex(), VENUE_LIGHT.studio.background);
  assert.equal(scene.environment, null); assert.equal(renderer.toneMappingExposure, VENUE_LIGHT.studio.exposure);
  assert.equal(L.lights.length, 1); assert.ok(L.sun.castShadow); assert.equal(L.sun.color.getHex(), 0xffffff);
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  assert.equal(hemi.color.getHex(), 0xffffff); assert.equal(hemi.groundColor.getHex(), 0xffffff);
  const gray = new THREE.Scene(); lightVenue(gray, renderer, { ...VENUE_LIGHT.studio, background: 0x1b1d21 }); assert.equal(gray.background.getHex(), 0x1b1d21);
  L.dispose(); assert.equal(scene.background, null); assert.equal(scene.children.length, 0);
});
