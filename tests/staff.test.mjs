// Restaurant staff dress (kits/1924/staff.js over src/tailored.js): each side of the house has a dressed tier and a plain
// tier (white in the kitchen, black in the dining room); the chef's toque, double-breasted jacket, neckerchief, checked
// trousers and long apron, the waiter's bow tie and apron; the apron hangs in front of the trousers across bodies; every
// look fits the phone's draw budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, bodyFor, makeFigure, teamCache, gearFor } from '../src/figures.js';
import { bodyProfile } from '../src/gear.js';
import { footballKit } from '../kits/football/index.js';
import { kit1924 } from '../kits/1924/index.js';
import { staff } from '../kits/1924/staff.js';
import { TAILORED, tailoredOutfit, tailoredCut, tailoredMaterial, buttonPlaces, tailoredPieces, collarFront, capMesh } from '../src/tailored.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const outfitOf = (id, pal) => { const c = staff.cuts[id]; return tailoredOutfit(c, { colors: staff.palettes[pal || c.palette] }); };
const LIMBS = ['LeftArm', 'LeftForeArm', 'LeftHand', 'LThumb', 'LeftFingerBase', 'LeftHandFinger1', 'RightArm', 'RightForeArm', 'RightHand', 'RThumb', 'RightFingerBase', 'RightHandFinger1'];
const ctxOf = (a, values = {}) => {
  const b = bodyFor(a, { kind: 'character', values }), bi = Object.fromEntries(a.skeleton.bones.map((x, i) => [x.name, i]));
  return { ...b.ctx, profile: bodyProfile(b.geos.body, bi, LIMBS) };
};

test('the staff data: cuts name known choices, palettes fill every slot, each side has a dressed and a plain tier', () => {
  assert.equal(kit1924.staff, staff);
  assert.deepEqual(staff.slots, TAILORED.colorSlots);
  const choices = { tunic: ['shirt', 'jacket'], collar: Object.keys(TAILORED.tunic.collars), trousers: ['straight', 'slim', 'bloused'], cloth: Object.keys(TAILORED.cloth), feet: ['shoes', 'boots'], cap: ['peaked', 'soft', 'toque', 'none'] };
  for (const [id, c] of Object.entries(staff.cuts)) {
    for (const [k, list] of Object.entries(choices)) assert.ok(list.includes(c[k]), `${id}.${k} = ${c[k]}`);
    for (const k of ['apron', 'bowTie', 'kerchief', 'check', 'buttonColor']) if (c[k]) assert.ok(TAILORED.colorSlots.includes(c[k]), `${id}.${k} names a slot`);
    assert.ok(staff.palettes[c.palette], `${id}'s palette`);
    assert.equal(c.boards, false, `${id}: no shoulder boards`);
    assert.ok(!c.rank, `${id}: no rank`);
  }
  for (const [id, p] of Object.entries(staff.palettes)) for (const s of TAILORED.colorSlots) assert.ok(hex(p[s]), `${id}.${s}`);
  for (const [side, [dressed, plain]] of Object.entries(staff.sides)) {
    assert.ok(staff.cuts[dressed].apron, `${side}: the dressed tier wears an apron`);
    const c = staff.cuts[plain], p = staff.palettes[c.palette];
    assert.ok(c.tunic === 'shirt' && c.collar === 'turndown' && c.cap === 'none' && !c.apron, `${side}: the plain tier is a button-down shirt, no jacket, hat or apron`);
    assert.equal(p.primary, p.secondary, `${side}: shirt and trousers one colour`);
    assert.ok(p.accent === p.primary && p[c.buttonColor || 'metal'] === p.primary, `${side}: no other colour on the shirt (its buttons too)`);
  }
  const lum = (h) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
  assert.ok(lum(staff.palettes[staff.cuts[staff.sides.kitchen[1]].palette].primary) > 600, 'the kitchen\'s plain tier is white');
  assert.ok(lum(staff.palettes[staff.cuts[staff.sides.dining[1]].palette].primary) < 120, 'the dining room\'s plain tier is black');
});

test('every staff cut dresses a figure: no shoulder boards, the apron where cut, the toque on the chef, within the draw budget', async () => {
  const a = await assetsP, keys = new Set();
  for (const [id, cut] of Object.entries(staff.cuts)) {
    const o = outfitOf(id), f = makeFigure(a, { spec: { kind: 'character', values: {} }, outfit: o, team: teamCache() });
    const names = o.garments.map((g) => g.name), slots = new Set(gearFor(a, { kind: 'character', values: {} }, o).body.gear.attributes.gslot.array);
    assert.ok(!names.includes('boards'), `${id}: no boards`);
    assert.equal(names.includes('apron'), !!cut.apron, `${id}: apron`);
    assert.equal(slots.has(TAILORED.slots.apron), !!cut.apron, `${id}: the apron is drawn`);
    keys.add(o.key);
    const head = f.skeleton.bones.find((b) => b.name === 'Head');
    assert.equal(head.children.some((x) => x.name.startsWith('cap')), cut.cap !== 'none', `${id}: cap`);
    assert.equal(o.headwear, cut.cap === 'none' ? 'none' : 'hat');
    for (const k of [0, 1, 2]) { f.setLevel(k); const cost = f.cost(); assert.ok(cost.draws <= 7, `${id} level ${k}: ${JSON.stringify(cost)}`); }
  }
  assert.equal(keys.size, Object.keys(staff.cuts).length, 'each cut its own gear (the apron and boards are in the key)');
});

test('the apron hangs in front of the trousers and the jacket, across bodies', async () => {
  const a = await assetsP, S = TAILORED.slots, BIN = 0.015;
  const bodies = [{}, { muscle: 0.8, weight: -0.45, waist: -0.5, belly: -0.4 }, { weight: 0.8, belly: 0.7 }, { gender: 1 }, { height: -0.8 }];
  for (const id of ['chef', 'waiter']) for (const values of bodies) {
    const g = gearFor(a, { kind: 'character', values }, outfitOf(id)).body.gear, P = g.attributes.position, sl = g.attributes.gslot.array, bins = new Map();
    let x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < P.count; i++) {
      const s = sl[i]; if (s !== S.trousers && s !== S.apron) continue;
      if (s === S.apron) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); }
      const k = `${Math.round(P.getX(i) / BIN)},${Math.round(P.getY(i) / BIN)}`, b = bins.get(k) || { t: -Infinity, a: -Infinity };
      if (s === S.apron) b.a = Math.max(b.a, P.getZ(i)); else b.t = Math.max(b.t, P.getZ(i)); bins.set(k, b);
    }
    const bad = [...bins].filter(([, b]) => b.a > -Infinity && b.t > -Infinity && b.a - b.t < 0.002).map(([k, b]) => `${k} (${((b.a - b.t) * 1000).toFixed(1)} mm)`);
    assert.equal(bad.length, 0, `${id} ${JSON.stringify(values)}: trousers at or in front of the apron at ${bad.slice(0, 5).join(' ')}`);
    const ctx = bodyFor(a, { kind: 'character', values }).ctx, hips = ctx.j('LeftUpLeg').x - ctx.j('RightUpLeg').x;
    assert.ok(x1 - x0 > Math.abs(hips) * 1.6, `${id} ${JSON.stringify(values)}: the apron spans both legs (${(x1 - x0).toFixed(3)} m)`);
  }
});

test('the chef: a double-breasted front, cloth buttons, checked trousers, a neckerchief knot and a toque taller than a peaked cap', async () => {
  const a = await assetsP, ctx = ctxOf(a), chef = tailoredCut(staff.cuts.chef), waiter = tailoredCut(staff.cuts.waiter);
  const xs = [...new Set(buttonPlaces(chef, ctx).map((b) => b.at[0].toFixed(3)))].map(Number).sort((p, q) => p - q);
  assert.deepEqual(xs, [-TAILORED.buttons.double, TAILORED.buttons.double], 'two button columns');
  assert.ok(buttonPlaces(waiter, ctx).every((b) => Math.abs(b.at[0]) < 1e-9), 'the waiter: one column');
  const pal = staff.palettes.kitchen, m = tailoredMaterial(chef, pal);
  assert.equal(m.slots[TAILORED.slots.trousers].pattern, 'check');
  assert.equal(m.slots[TAILORED.slots.trousers].color2, pal[chef.check]);
  assert.equal(tailoredMaterial(waiter, staff.palettes.dining).slots[TAILORED.slots.trousers].pattern, undefined);
  const pieces = tailoredPieces({ ...chef, cap: 'none' }, pal, {}, null, null, 'near', null, ctx), button = pieces.find((p) => p.name === 'buttons').meshes[0].material;
  assert.equal(button.metalness, 0, 'cloth buttons');
  const knot = pieces.find((p) => p.name === 'kerchief'); assert.ok(knot, 'a neckerchief knot');
  const kb = knot.meshes[0].geometry; kb.computeBoundingBox(); const [, , z] = collarFront(chef, ctx, 'knot');
  assert.ok(Math.abs((kb.boundingBox.min.x + kb.boundingBox.max.x) / 2) < 0.005 && (kb.boundingBox.min.z + kb.boundingBox.max.z) / 2 >= z && kb.boundingBox.min.z < z, 'the knot sits on the collar\'s front (its back half sunk in the knotted cloth)');
  const P = bodyFor(a, { kind: 'character', values: {} }).geos.body.attributes.position, neck = ctx.j('Neck1').y;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < neck) continue; const v = [P.getX(i), y, P.getZ(i)]; lo = lo.map((m, k) => Math.min(m, v[k])); hi = hi.map((m, k) => Math.max(m, v[k])); }
  const fit = { center: lo.map((m, k) => (m + hi[k]) / 2), size: lo.map((m, k) => hi[k] - m) }, toque = capMesh('toque', fit, ctx), peaked = capMesh('peaked', fit, ctx);
  assert.ok(toque.userData.crownTop(0) > peaked.userData.crownTop(0) + 0.08, 'the toque stands well over a peaked cap');
});

test('the waiter: a bow tie at the collar\'s front, gold buttons', async () => {
  const a = await assetsP, ctx = ctxOf(a), waiter = tailoredCut(staff.cuts.waiter), pal = staff.palettes.dining;
  const pieces = tailoredPieces(waiter, pal, {}, null, null, 'near', null, ctx), bow = pieces.find((p) => p.name === 'bowtie');
  assert.ok(bow && bow.bone === 'Neck', 'a bow tie on the neck');
  const g = bow.meshes[0].geometry; g.computeBoundingBox(); const [, y, z] = collarFront(waiter, ctx, 'bow'), bb = g.boundingBox;
  assert.ok(Math.abs((bb.min.x + bb.max.x) / 2) < 0.005 && bb.min.y < y && bb.max.y > y && bb.max.z > z, 'centred on the collar\'s front');
  assert.ok(bb.max.x - bb.min.x > 0.06, 'wings either side');
  assert.equal(pieces.find((p) => p.name === 'buttons').meshes[0].material.metalness > 0.5, true, 'metal buttons');
  assert.ok(!pieces.some((p) => p.name === 'kerchief'));
});
