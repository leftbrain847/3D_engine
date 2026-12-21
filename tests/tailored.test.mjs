// Tailored clothes (src/tailored.js) and the 1924 uniforms (kits/1924/uniforms.js): every cut dresses a figure in any
// palette and rank, the colours come only from the five slots, rank marks stay on the sleeves, shoulder boards lie on
// the shoulders across bodies, the cap fits each head (band on the head's own section, crown clear of the skull), the
// collar stands off the neck, and a dressed figure fits the phone's draw budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile, readdir } from 'node:fs/promises';
import { loadFigureAssets, bodyFor, makeFigure, teamCache, gearFor } from '../src/figures.js';
import { bodyProfile, GEAR } from '../src/gear.js';
import { footballKit } from '../kits/football/index.js';
import { kit1924 } from '../kits/1924/index.js';
import { uniforms } from '../kits/1924/uniforms.js';
import { TAILORED, tailoredOutfit, tailoredGarments, tailoredMaterial, tailoredAtlas, tailoredPrints, boardPlaces, rankParts, tailoredCut, hemOf, capFrame, capMesh, buttonPlaces, tailoredPieces, sashEnds } from '../src/tailored.js';
import { CASUAL, casualGarments } from '../src/casual_outfit.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const outfitOf = (id, pal, rank) => { const c = uniforms.cuts[id]; return tailoredOutfit(c, { colors: uniforms.palettes[pal || c.palette], rank: uniforms.ranks[rank || c.rank] }); };
const LIMBS = ['LeftArm', 'LeftForeArm', 'LeftHand', 'LThumb', 'LeftFingerBase', 'LeftHandFinger1', 'RightArm', 'RightForeArm', 'RightHand', 'RThumb', 'RightFingerBase', 'RightHandFinger1'];

test('the 1924 kit: cuts name known choices, palettes fill every slot, ranks are ordered data; the kit imports nothing from src/', async () => {
  assert.equal(kit1924.uniforms, uniforms);
  const choices = { tunic: ['shirt', 'jacket'], collar: Object.keys(TAILORED.tunic.collars), trousers: ['straight', 'slim', 'bloused'], cloth: Object.keys(TAILORED.cloth), feet: ['shoes', 'boots'], cap: ['peaked', 'soft', 'none'] };
  for (const [id, c] of Object.entries(uniforms.cuts)) {
    for (const [k, list] of Object.entries(choices)) assert.ok(list.includes(c[k]), `${id}.${k} = ${c[k]}`);
    for (const k of ['collarColor', 'stripe', 'belt']) if (c[k] && c[k] !== 'leather' && c[k] !== 'metal') assert.ok(TAILORED.colorSlots.includes(c[k]), `${id}.${k} names a slot`);
    assert.ok(uniforms.palettes[c.palette] && uniforms.ranks[c.rank], `${id}'s own palette and rank exist`);
  }
  assert.deepEqual(uniforms.slots, TAILORED.colorSlots);
  for (const [id, p] of Object.entries(uniforms.palettes)) for (const s of TAILORED.colorSlots) assert.ok(hex(p[s]), `${id}.${s}`);
  const ranks = Object.values(uniforms.ranks);
  assert.ok(ranks.length >= 12 && ranks.every((r) => r.label));
  const top = ranks.slice(-3); assert.ok(top.every((r) => r.gold && (r.batons || r.sun)), 'the highest ranks carry batons or the sun badge');
  assert.ok(ranks.slice(0, 3).every((r) => !rankParts(r).board), 'enlisted ranks wear no rank boards');
  const dir = new URL('../kits/1924/', import.meta.url);
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.js'))) {
    const src = await readFile(new URL(f, dir), 'utf8');
    assert.ok(!/from\s+['"](\.\.\/)+src\//.test(src) && !/from\s+['"]three/.test(src), `${f} imports only the kit`);
  }
});

test('casual clothes keep their settings: the garments run with CASUAL by default, no bloused legs', () => {
  assert.equal(CASUAL.jeans.blouse, null);
  assert.equal(casualGarments().key, casualGarments(CASUAL).key);
});

test('every cut dresses a figure: its garments (collar, boards, pockets as cloth), the cap on the head, buttons on the chest, within the phone draw budget', async () => {
  const a = await assetsP;
  for (const id of Object.keys(uniforms.cuts)) {
    const o = outfitOf(id), c = tailoredCut(uniforms.cuts[id]), f = makeFigure(a, { spec: { kind: 'character', values: {} }, outfit: o, team: teamCache() });
    const slots = new Set(gearFor(a, { kind: 'character', values: {} }, o).body.gear.attributes.gslot.array), S = TAILORED.slots;
    for (const s of [S.tunic, S.trousers, S.shoes]) assert.ok(slots.has(s), `${id}: slot ${s}`);
    assert.equal(slots.has(S.belt), !!c.belt, `${id}: belt`); assert.equal(slots.has(S.gloves), !!c.gloves, `${id}: gloves`);
    const bone = (n) => f.skeleton.bones.find((b) => b.name === n);
    assert.ok(bone('Head').children.some((x) => x.name.startsWith('cap')), `${id}: a cap`);
    assert.ok(bone('Spine1').children.some((x) => x.name === 'buttons_near'), `${id}: buttons`);
    const names = o.garments.map((g) => g.name);
    assert.ok(names.includes('boards') && names.some((n) => n.startsWith('collar_')), `${id}: boards and a collar`);
    assert.equal(names.includes('pockets') && names.includes('flaps'), c.pockets >= 2, `${id}: pockets`);
    assert.ok(o.fitsHead, `${id}: the cap fits each figure's own head`);
    for (const k of [0, 1, 2]) { f.setLevel(k); const cost = f.cost(); assert.ok(cost.draws <= 7, `${id} level ${k}: ${JSON.stringify(cost)}`); }
    assert.equal(o.headwear, 'hat');
  }
});

test('palettes and ranks change colours and marks; the cloth only by a sash: at most two gear keys per cut', () => {
  for (const [id, cut] of Object.entries(uniforms.cuts)) {
    const keys = new Set();
    for (const pal of Object.keys(uniforms.palettes)) for (const [rid, rank] of Object.entries(uniforms.ranks)) {
      const k = outfitOf(id, pal, rid).key; keys.add(k);
      assert.equal(k.endsWith('|sash'), !!rank.sash, `${id}/${rid}: the sash is a garment`);
    }
    assert.equal(keys.size, 2, id);
    assert.ok(keys.has(tailoredGarments(cut).key));
  }
  // every colour in the material is a slot's colour, the primary's darker seam shade (pocket stitching) or one of the
  // fixed ones (sole, gloves, shirt)
  const P = uniforms.palettes.feldgrau, fixed = Object.values(TAILORED.colors).filter(hex);
  const seamHex = `#${new THREE.Color(P.primary).multiplyScalar(TAILORED.colors.seam).getHexString()}`, seam = (x) => x === seamHex;
  for (const cut of Object.values(uniforms.cuts)) {
    const m = tailoredMaterial(cut, P), used = [...m.slots.filter(Boolean).map((s) => s.color), ...m.palette];
    for (const c of used) assert.ok(Object.values(P).includes(c) || fixed.includes(c) || seam(c), `${c} comes from a slot`);
  }
  // a different palette recolours the tunic and trousers
  const a = tailoredMaterial(uniforms.cuts.officer, uniforms.palettes.khaki), b = tailoredMaterial(uniforms.cuts.officer, uniforms.palettes.navy);
  assert.notEqual(a.slots[TAILORED.slots.tunic].color, b.slots[TAILORED.slots.tunic].color);
  assert.equal(b.slots[TAILORED.slots.trousers].color, uniforms.palettes.navy.secondary);
});

test('rank marks: every rank fits the print budget, has its atlas cells, and sleeve marks only print on the sleeves', async () => {
  const a = await assetsP, b = bodyFor(a, { kind: 'character', values: {} });
  for (const [id, cut] of Object.entries(uniforms.cuts)) for (const [rid, rank] of Object.entries(uniforms.ranks)) {
    const items = tailoredAtlas(cut, uniforms.palettes[cut.palette], rank), cells = Object.fromEntries(items.map((it) => [it.key, [0, 0, 1, 1]]));
    assert.equal(new Set(items.map((i) => i.key)).size, items.length, `${id}/${rid}: atlas keys are unique`);
    const prints = tailoredPrints(cut, rank, cells, b.ctx), r = rankParts(rank);
    assert.ok(prints.length <= GEAR.maxPrints, `${id}/${rid}: ${prints.length} prints`);
    assert.equal(prints.filter((p) => p.frame === 'aux').length, (r.chevrons ? 1 : 0) + (r.cuff ? 1 : 0) + 1, `${id}/${rid}: sleeve marks and the boards`);
  }
  // aux prints draw only where gaux.z > 0: the tunic's sleeves, never its torso
  const tunic = tailoredGarments(uniforms.cuts.officer).garments.find((g) => g.name === 'tunic'), J = b.joints;
  const chest = { x: 0.05, y: J.Spine1.y, z: 0.12 }, forearm = { x: (J.LeftForeArm.x + J.LeftHand.x) / 2, y: (J.LeftForeArm.y + J.LeftHand.y) / 2, z: (J.LeftForeArm.z + J.LeftHand.z) / 2 + 0.03 };
  assert.ok(tunic.coords(chest, b.ctx, 0.1)[2] < 0 && tunic.coords(forearm, b.ctx, 0.1)[2] > 0);
  // the cuff print sits at the cuff: its band holds the sleeve's own gaux.y a little above the hand
  const cuffs = tailoredPrints(uniforms.cuts.general, uniforms.ranks.colonel, { front: [0, 0, 1, 1], cuffs: [0, 0, 1, 1] }, b.ctx).find((p) => p.frame === 'aux');
  const E = J.LeftForeArm, W = J.LeftHand, f = TAILORED.tunic.cuff - 0.05, nearCuff = { x: E.x + (W.x - E.x) * f, y: E.y + (W.y - E.y) * f, z: E.z + (W.z - E.z) * f }; // on the forearm's line
  const y = tunic.coords(nearCuff, b.ctx, 0.1)[1];
  assert.ok(Math.abs(y - cuffs.at[1]) < cuffs.size[1] / 2, `cuff rings at the cuff (${y.toFixed(3)} in ${cuffs.at[1].toFixed(3)} ± ${cuffs.size[1] / 2})`);
});

test('shoulder boards lie on the shoulders, sloping down to the arm, across height and sex', async () => {
  const a = await assetsP, bi = Object.fromEntries(a.skeleton.bones.map((x, i) => [x.name, i]));
  for (const gender of [0, 1]) for (const height of [-1, 0, 1]) for (const weight of [0, 1.5]) {
    const b = bodyFor(a, { kind: 'character', values: { gender, height, weight } }), J = b.joints, tag = `sex ${gender} height ${height} weight ${weight}`;
    const ctx = { ...b.ctx, profile: bodyProfile(b.geos.body, bi, LIMBS) };
    for (const pl of boardPlaces(ctx)) {
      const arm = J[pl.side > 0 ? 'LeftArm' : 'RightArm'], slope = Math.tan(pl.angle) * pl.side;
      assert.ok(pl.at[1] > arm.y && pl.at[1] < J.Neck.y + 0.02, `${tag}: on the shoulder's top (${pl.at[1].toFixed(3)}; arm ${arm.y.toFixed(3)}, neck ${J.Neck.y.toFixed(3)})`);
      assert.ok(slope < -0.1 && slope > -1, `${tag}: slopes down to the arm (${slope.toFixed(2)})`);
      assert.ok(Math.abs(pl.at[0]) < Math.abs(arm.x) && Math.abs(pl.at[2] - J.Neck.z) < 0.06, `${tag}: over the shoulder (${pl.at.map((v) => v.toFixed(3))})`);
    }
  }
});

test('the cap fits each head like a waistband: its band on the head\'s own section at the brow, its crown clear of the skull', async () => {
  const a = await assetsP, bi = Object.fromEntries(a.skeleton.bones.map((x, i) => [x.name, i]));
  for (const gender of [0, 1]) for (const height of [-1, 1]) for (const weight of [0, 1.5]) {
    const b = bodyFor(a, { kind: 'character', values: { gender, height, weight } }), tag = `sex ${gender} height ${height} weight ${weight}`;
    const ctx = { ...b.ctx, profile: bodyProfile(b.geos.body, bi, LIMBS) }, P = b.geos.body.attributes.position;
    // the head's box (as figures.js headFit): from the skin over the Neck1 joint
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < b.joints.Neck1.y) continue; const v = [P.getX(i), y, P.getZ(i)]; lo = lo.map((m, k) => Math.min(m, v[k])); hi = hi.map((m, k) => Math.max(m, v[k])); }
    const fit = { center: lo.map((m, k) => (m + hi[k]) / 2), size: lo.map((m, k) => hi[k] - m) }, F = capFrame(fit, ctx);
    const head = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > F.y0 - 0.02) { const x = P.getX(i) - F.cx, z = P.getZ(i) - F.cz; head.push([y, Math.atan2(x, z), Math.hypot(x, z)]); } }
    for (const kind of ['peaked', 'soft']) {
      const g = capMesh(kind, fit, ctx), pos = g.attributes.position, slot = g.attributes.gslot;
      // a cap point is inside the head where the head's skin near it (same height and direction) reaches further out
      let bad = 0, n = 0;
      for (let i = 0; i < pos.count; i++) {
        if (slot.getX(i) === 2) continue; // the peak reaches out over the brow by design
        const x = pos.getX(i) - F.cx, z = pos.getZ(i) - F.cz, y = pos.getY(i), th = Math.atan2(x, z), r = Math.hypot(x, z); n++;
        if (y < F.yb(th) + 0.008 || r < 0.01) continue; // the band's bottom edge rests on the skin; at the top's middle a direction means nothing
        if (head.some(([sy, sth, sr]) => Math.abs(sy - y) < 0.004 && Math.abs(Math.atan2(Math.sin(sth - th), Math.cos(sth - th))) < 0.08 && sr > r + 0.001)) bad++;
      }
      assert.ok(bad / n < 0.02, `${tag} ${kind}: ${bad} of ${n} cap points inside the head`);
      // the band hugs the head: within 2 cm of its section all round (not a loose ring; at the sides it rests on the ears' tops)
      for (const th of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const y = F.yb(th) + 0.01, gap = F.R(th) - F.skullR(y, th);
        assert.ok(gap > -0.002 && gap < 0.02, `${tag} ${kind}: band gap ${gap.toFixed(4)} at ${th.toFixed(2)}`);
      }
      // its bottom high on the head: a tenth to a third of the way down from the skull's top to the Head joint
      const at = (F.top - F.y0) / (F.top - b.joints.Head.y);
      assert.ok(at > 0.1 && at < 0.33, `${tag}: band at ${F.y0.toFixed(3)} (${at.toFixed(2)} down; head joint ${b.joints.Head.y.toFixed(3)}, top ${F.top.toFixed(3)})`);
      // and low: the cap's front, from the band's bottom to its crown, under 0.2 x the head's height (chin to crown)
      const front = g.userData.crownTop(0) - F.yb(0);
      assert.ok(front < 0.2 * fit.size[1], `${tag} ${kind}: ${front.toFixed(3)} m tall in front (head ${fit.size[1].toFixed(3)})`);
    }
  }
});

test('collars stand off the neck, buttons sit on the tunic\'s front', async () => {
  const a = await assetsP, spec = { kind: 'character', values: {} }, b = bodyFor(a, spec), J = b.joints;
  const bi = Object.fromEntries(a.skeleton.bones.map((x, i) => [x.name, i])), ctx = { ...b.ctx, profile: bodyProfile(b.geos.body, bi, LIMBS) };
  for (const id of ['cadet', 'general']) {
    const o = outfitOf(id), gear = gearFor(a, spec, o).body.gear, gp = gear.attributes.position, gs = gear.attributes.gslot, aux = gear.attributes.gaux, P = b.geos.body.attributes.position;
    // in a band of height on the neck: the skin's widest radius per direction, and the collar's (its own coordinates) nearest
    const y0 = J.Neck.y + 0.004, y1 = J.Neck.y + 0.014, bins = 16, skin = new Array(bins).fill(0), collar = new Array(bins).fill(Infinity);
    const bin = (x, z) => Math.floor(((Math.atan2(x - J.Neck.x, z - J.Neck.z) / (2 * Math.PI) + 1) % 1) * bins);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < y0 || y > y1 || Math.hypot(x - J.Neck.x, z - J.Neck.z) > 0.08) continue; const k = bin(x, z); skin[k] = Math.max(skin[k], Math.hypot(x - J.Neck.x, z - J.Neck.z)); }
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i); if (gs.getX(i) !== TAILORED.slots.tunic || y < y0 || y > y1 || Math.abs(aux.getY(i) - TAILORED.coords.collar) > 0.5) continue; const k = bin(x, z); collar[k] = Math.min(collar[k], Math.hypot(x - J.Neck.x, z - J.Neck.z)); }
    const ok = skin.filter((r, k) => r > 0 && Number.isFinite(collar[k]) && collar[k] > r + 0.002).length, seen = skin.filter((r, k) => r > 0 && Number.isFinite(collar[k])).length;
    assert.ok(seen >= bins * 0.75 && ok >= seen - 1, `${id}: the collar round the neck (${seen} of ${bins} directions) stands off it (${ok})`);
  }
  // buttons: on the middle line, down the front, in front of the skin and within 8 cm of it (a jacket's skirt hangs off
  // the belly from the chest)
  for (const id of Object.keys(uniforms.cuts)) {
    const bs = buttonPlaces(uniforms.cuts[id], ctx), placket = bs.filter((x) => x.at[0] === 0);
    assert.equal(placket.length, uniforms.cuts[id].buttons, id);
    for (let k = 1; k < placket.length; k++) assert.ok(placket[k].at[1] < placket[k - 1].at[1], `${id}: buttons run down`);
    for (const p of placket) { const skinZ = ctx.profile.at(p.at[1]).z1; assert.ok(p.at[2] > skinZ && p.at[2] < skinZ + 0.08, `${id}: a button at ${p.at.map((v) => v.toFixed(3))} (skin front ${skinZ.toFixed(3)})`); }
  }
});

test('no button shows through the sash: buttons under the ribbon are left off, the rest kept', async () => {
  const a = await assetsP, b = bodyFor(a, { kind: 'character', values: {} });
  const bi = Object.fromEntries(a.skeleton.bones.map((x, i) => [x.name, i])), ctx = { ...b.ctx, profile: bodyProfile(b.geos.body, bi, LIMBS) };
  const cut = { ...uniforms.cuts.officer, cap: 'none' }, Bt = TAILORED.buttons, per = new THREE.SphereGeometry(Bt.r, Bt.seg, Bt.seg / 2, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed().attributes.position.count;
  const count = (rank) => tailoredPieces(cut, uniforms.palettes.sand, rank, null, null, 'near', null, ctx).find((x) => x.name === 'buttons').meshes[0].geometry.attributes.position.count / per;
  const all = buttonPlaces(cut, ctx).length, [[ax, ay], [bx, by]] = sashEnds(ctx), L = Math.hypot(bx - ax, by - ay);
  const under = buttonPlaces(cut, ctx).filter((p) => Math.abs(((p.at[0] - ax) * (by - ay) - (p.at[1] - ay) * (bx - ax)) / L) < TAILORED.sash.w / 2 + Bt.r).length;
  assert.ok(under >= 1 && under < all, `some buttons (${under} of ${all}) lie under the sash`);
  assert.equal(count(uniforms.ranks.president), all - under, 'with a sash');
  assert.equal(count({ ...uniforms.ranks.president, sash: 0 }), all, 'without one');
});

test('the breast medal stays clear of the sash, across height, weight and sex', async () => {
  const a = await assetsP, M = TAILORED.prints.medal, half = TAILORED.sash.w / 2 + Math.SQRT2 * M.s / 2;
  for (const gender of [0, 1]) for (const height of [-1, 0, 1]) for (const weight of [0, 1.5]) {
    const ctx = bodyFor(a, { kind: 'character', values: { gender, height, weight } }).ctx, [[ax, ay], [bx, by]] = sashEnds(ctx), L = Math.hypot(bx - ax, by - ay);
    const y = ctx.j('Spine1').y + M.y + 0.1, d = Math.abs(((M.x - ax) * (by - ay) - (y - ay) * (bx - ax)) / L);
    assert.ok(d > half, `sex ${gender} height ${height} weight ${weight}: the medal ${d.toFixed(3)} m from the sash's middle (needs ${half.toFixed(3)})`);
  }
});

test('the sash rests on top: no tunic, lapel, pocket or belt shows through its face, across bodies', async () => {
  const a = await assetsP, o = outfitOf('officer'), Sh = TAILORED.sash, rc = new THREE.Raycaster();
  const lean = { muscle: 0.8, weight: -0.45, waist: -0.5, belly: -0.4, shoulders: 0.15, neck_girth: 0.25 }; // the close-up lab's man
  for (const values of [{}, lean, { gender: 1, height: -1 }, { weight: 1.5 }, { gender: 1, weight: 1.5 }]) {
    const spec = { kind: 'character', values }, g = gearFor(a, spec, o).body.gear, ctx = bodyFor(a, spec).ctx, slot = g.attributes.gslot;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', g.attributes.position); if (g.index) geo.setIndex(g.index);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const [[ax, ay], [bx, by]] = sashEnds(ctx), L = Math.hypot(bx - ax, by - ay), nx = (by - ay) / L, ny = -(bx - ax) / L, half = Sh.w / 2 - Sh.wall - 0.01; // its face: in from its sloped sides by one body triangle (~1 cm), over which the slope spans
    const through = [];
    for (let t = 0.1; t <= 0.9; t += 0.01) for (let d = -half; d <= half + 1e-9; d += half / 5) { // straight on, the sash's face in from its sides
      const x = ax + t * (bx - ax) + d * nx, y = ay + t * (by - ay) + d * ny;
      rc.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
      const hits = rc.intersectObject(mesh).filter((h) => h.point.z > 0), sash = hits.find((h) => slot.getX(h.face.a) === TAILORED.slots.sash); // its front run
      const under = hits.find((h) => slot.getX(h.face.a) !== TAILORED.slots.sash && Math.floor(g.attributes.gaux.getX(h.face.a)) !== TAILORED.coords.board[0]); // (it tucks under a shoulder board, as worn)
      if (sash && under && sash.point.z - under.point.z < 0.001) through.push(`${x.toFixed(3)},${y.toFixed(3)} (${((sash.point.z - under.point.z) * 1000).toFixed(1)} mm)`); // in front by a millimetre, not level with it (flicker)
    }
    assert.equal(through.length, 0, `${JSON.stringify(values)}: cloth level with or in front of the sash at ${through.slice(0, 5).join(' ')}`);
  }
});

test('a jacket cut with skirt: false ends just under its belt (the general), the others keep their skirt over the seat', async () => {
  const a = await assetsP, spec = { kind: 'character', values: {} }, S = TAILORED.slots;
  assert.equal(uniforms.cuts.general.skirt, false);
  const lowest = (id) => {
    const o = outfitOf(id), g = gearFor(a, spec, o).body.gear, P = g.attributes.position, sl = g.attributes.gslot.array;
    let y = Infinity; for (let i = 0; i < P.count; i++) if (sl[i] === S.tunic && Math.abs(P.getX(i)) < 0.08) y = Math.min(y, P.getY(i));
    return y;
  };
  const hip = bodyFor(a, spec).ctx.j('Hips').y, B = TAILORED.belt;
  assert.equal(hemOf(tailoredCut(uniforms.cuts.general)), TAILORED.tunic.hem.short);
  assert.ok(TAILORED.tunic.hem.short < B.aboveHip.jacket - B.width / 2, 'the short hem is under the belt');
  const gen = lowest('general') - hip, off = lowest('officer') - hip;
  assert.ok(gen > 0.02, `the general's front ends over the hip joint: ${gen.toFixed(3)}`);
  assert.ok(off < -0.05, `the officer's skirt still hangs over the seat: ${off.toFixed(3)}`);
});
