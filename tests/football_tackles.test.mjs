// The tackles beside the form tackle (kits/football/motion/contact_tackles.js): the big hit, the drag, the second man in
// and the man who lands on the pile. tests/football_contact.test.mjs holds every pair to the shared bounds (grabs land,
// bodies stay out of each other and on top of the turf); these check what each is for, and that nothing older changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPoser, grabPoint, windowWeight } from '../src/motion_author.js';
import { capsules, lowest, overlap, pairAt } from '../src/motion_contact_check.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballClipDefs, relativeAlign } from '../tools/football/motions.mjs';
import { footballKit, FOOTBALL_ACTIONS, CONTACT, CONTACT_PAIRS, pairedContact, joinContact, pileContact, dragAt, alignedRoot, placeAt } from '../kits/football/index.js';
import { DRAG_SPEED } from '../kits/football/motion/index.js';

const meta = JSON.parse(await readFile(new URL('../kits/football/assets/players/motions.json', import.meta.url), 'utf8'));
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const poser = createPoser((await loadFigureAssets({ body: footballKit.figures.body, read, textures: false })).skeleton);
const defs = Object.fromEntries(footballClipDefs().map((d) => [d.name, d]));
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps, DEG = Math.PI / 180;
const carrier = { x: 10, z: 20, heading: 0.4 }, from = (deg, d = 1.4) => ({ x: carrier.x + d * Math.sin(0.4 + deg * DEG), z: carrier.z + d * Math.cos(0.4 + deg * DEG), heading: 0.4 + deg * DEG + Math.PI });
const joints = (name, t) => { poser.pose(defs[name].sample(t)); return poser.joints(); };

test('a big hit is asked for (o.hit), from the front or a side; a dive, a hit from behind and every other call are as before', () => {
  const pair = (deg, o) => pairedContact('tackle', from(deg), carrier, o).pair;
  assert.deepEqual([pair(0, { hit: true }), pair(90, { hit: true }), pair(-90, { hit: true })], ['hit_front', 'hit_side_l', 'hit_side_r']);
  assert.equal(pair(180, { hit: true }), 'tackle_behind'); assert.equal(pair(0, { hit: true, dive: true }), 'tackle_dive');
  for (const deg of [0, 90, -90, 180]) assert.equal(pair(deg), CONTACT.tackles[{ 0: 'front', 90: 'left', '-90': 'right', 180: 'behind' }[deg]]);
});

test('hit square, he goes back over a metre with both feet off the turf and ends on his back; from the side he is knocked across', () => {
  let air = 0; for (let t = 0; t <= defs.blown_back.duration; t += 1 / 30) { const J = joints('blown_back', t); if (Math.min(J.LeftToeBase[1], J.RightToeBase[1]) > 0.12 && J.Hips[1] > 0.5) air += 1 / 30; }
  assert.ok(air > 0.1, `airborne ${air.toFixed(2)} s`);
  assert.ok(meta.clips.blown_back.end.hips[1] < -1 && meta.clips.blown_back.end.lying === 'back');
  assert.ok(meta.clips.blown_right.end.hips[0] < -1 && meta.clips.blown_left.end.hips[0] > 1);
  // well past where the plain tackle leaves him
  assert.ok(Math.abs(meta.clips.blown_right.end.hips[0]) > Math.abs(meta.clips.fall_right.end.hips[0]) + 0.4);
});

test('the drag: a loop from every side, both men in the same cycle, the carrier\'s feet planted at DRAG_SPEED', () => {
  for (const [deg, name] of [[0, 'drag_front'], [90, 'drag_side_l'], [-90, 'drag_side_r'], [180, 'drag_behind']]) {
    const pc = pairedContact('drag', from(deg), carrier, { meta, speed: 3 });
    assert.equal(pc.pair, name); assert.ok(pc.loop); assert.equal(pc.lead.s, 0);
    const p = CONTACT_PAIRS[name]; assert.ok(near(defs[p.a].duration, defs[p.b].duration), 'one cycle');
    assert.ok(!FOOTBALL_ACTIONS[pc.a.action].once && !FOOTBALL_ACTIONS[pc.b.action].once);
  }
  // he rides on the carrier's root wherever the game takes it
  const hang = pairedContact('drag', from(180), carrier, { meta }), later = { x: 3, z: -2, heading: -1.2 };
  assert.deepEqual(dragAt(hang, later), alignedRoot(CONTACT_PAIRS.drag_behind.align, later));
  // a planted foot goes back under him at the drag's speed: over the ground it holds still
  const T = defs.drag_carry.duration, slip = [];
  for (const [foot, t0] of [['LeftFoot', 0], ['RightFoot', T / 2]]) {
    const at = (t) => joints('drag_carry', t)[foot][2] + DRAG_SPEED * (t - t0), z0 = at(t0 + 0.04);
    for (let t = t0 + 0.04; t <= t0 + T / 2 - 0.08; t += 0.03) slip.push(Math.abs(at(t) - z0));
  }
  assert.ok(Math.max(...slip) < 0.08, `slides ${Math.max(...slip).toFixed(3)} m in a stance`);
  // the man hanging on from behind is towed: his toes stay by the turf, his hips below the carrier's
  for (let t = 0; t < T; t += 0.1) { const J = joints('tk_drag_b', t); assert.ok(Math.min(J.LeftToeBase[1], J.RightToeBase[1]) < 0.15); assert.ok(J.Hips[1] < joints('drag_carry', t).Hips[1]); }
});

/** As a game places them: at his grab's end the joiner's hands are on the carrier's chest, both roots and both clips as the API says. */
function grabbing(pc, j, name) {
  const p = CONTACT_PAIRS[name], t0 = pc.b.delay;
  for (const c of p.contacts) {
    const u = c.to + 0.02; if (windowWeight(u, c) < 0.99) continue; const t = t0 + u; assert.ok(t >= j.delay - 1e-9, `${name}: there before the grab closes`);
    const world = (r, [x, y, z]) => [r.x + Math.cos(r.heading) * x + Math.sin(r.heading) * z, y, r.z - Math.sin(r.heading) * x + Math.cos(r.heading) * z];
    poser.pose(defs[p.b].sample(t - pc.b.delay)); const want = world(placeAt(pc, t).b, grabPoint(poser, c).toArray());
    poser.pose(defs[p.a].sample(t - j.delay + j.from)); const hand = world(j.place(t), poser.joints()[c.hand === 'L' ? 'LeftHand' : 'RightHand']);
    assert.ok(Math.hypot(...want.map((v, k) => v - hand[k])) < 0.06, `${name}: ${c.hand} hand ${Math.hypot(...want.map((v, k) => v - hand[k])).toFixed(3)} m off`);
  }
}

test('the second man: on the side he comes from, never where he has no clip; he starts where he is and gets there', () => {
  for (const [deg, kind, side, pair] of [[0, 'tackle_front', 90, 'join_front_l'], [0, 'tackle_front', -80, 'join_front_r'], [180, 'tackle_behind', 95, 'join_behind_l'], [180, 'tackle_behind', -60, 'join_behind_r'], [90, 'tackle_side_l', 180, 'join_side_l'], [-90, 'tackle_side_r', -160, 'join_side_r']]) {
    const pc = pairedContact('tackle', from(deg), carrier, { speed: 5, meta }); assert.equal(pc.pair, kind);
    const c = from(side, 1.6), j = joinContact(pc, c, { meta }); assert.equal(j?.pair, pair);
    const p0 = j.place(0); assert.ok(near(p0.x, c.x) && near(p0.z, c.z));
    // once he's there he stays put on the carrier: the skid carries both
    const a = j.place(j.delay + 0.3), b = placeAt(pc, j.delay + 0.3).b, a2 = j.place(1), b2 = placeAt(pc, 1).b;
    assert.ok(near(a.x - b.x, a2.x - b2.x, 1e-9) && near(a.z - b.z, a2.z - b2.z, 1e-9));
    assert.ok(FOOTBALL_ACTIONS[j.action].once);
    // in step with the carrier's fall however late he starts: his clip and the carrier's are always the same time in
    assert.ok(near(j.from, j.delay - pc.b.delay, 1e-9) && j.from <= CONTACT.joinLate + 1e-9);
    grabbing(pc, j, pair);
    // his run there is never a jump
    for (let t = 0; t < 0.6; t += 1 / 60) { const u = j.place(t), v = j.place(t + 1 / 60); assert.ok(Math.hypot(u.x - v.x, u.z - v.z) * 60 < 16, `${pair} @${t.toFixed(2)}`); }
  }
  // too far to be in time: none, rather than a sprint no man runs
  assert.equal(joinContact(pairedContact('tackle', from(0), carrier, { meta }), from(90, 4), { meta }), null);
  const side = pairedContact('tackle', from(90), carrier, { meta }); assert.equal(joinContact(side, from(0, 2), { meta }), null, 'no clip from the front of a side tackle');
  assert.equal(joinContact(pairedContact('tackle', from(0), carrier, { hit: true, meta }), from(90), { meta }), null, 'nobody rides a man who is flying');
});

test('the second man stays out of the first: moved clear of the tackler as well as the carrier', () => {
  const hands = /Hand|ForeArm|Thumb|Finger/;
  for (const [name, p] of Object.entries(CONTACT_PAIRS)) {
    if (!p.on) continue; const q = CONTACT_PAIRS[p.on], align = relativeAlign(p.align, q.align); let worst = -1, settled = -1;
    const T = Math.max(defs[p.a].duration, defs[q.a].duration);
    for (let t = 0; t <= T; t += 1 / 30) { const { A, B } = pairAt(poser, { a: defs[p.a], b: defs[q.a] }, align, t), d = overlap(A, B, (n) => hands.test(n)).depth; worst = Math.max(worst, d); if (t > T - 0.2) settled = Math.max(settled, d); }
    assert.ok(worst < 0.14, `${name} in ${p.on}: ${worst.toFixed(3)} m`); assert.ok(settled < 0.06, `${name} settles ${settled.toFixed(3)} m into ${p.on}`);
  }
});

test('landing on the pile: his chest comes down on the carrier\'s, after the carrier is down, up off the turf', () => {
  for (const [deg, o] of [[0, {}], [90, {}], [180, {}], [0, { hit: true }], [-90, { hit: true }]]) for (const side of [40, 150, -100]) {
    const pc = pairedContact('tackle', from(deg), carrier, { ...o, speed: 5, meta }), c = from(side, 2), p = pileContact(pc, c, { meta });
    const end = p.place(p.duration), m = meta.clips.pile_on.end, b = placeAt(pc, pc.duration + 1).b, e = meta.clips[CONTACT_PAIRS[pc.pair].b].end;
    const w = (r, [x, z]) => [r.x + Math.cos(r.heading) * x + Math.sin(r.heading) * z, r.z - Math.sin(r.heading) * x + Math.cos(r.heading) * z], A = w(end, m.chest), B = w(b, e.chest);
    assert.ok(Math.hypot(A[0] - B[0], A[1] - B[1]) < 0.01, `${pc.pair} from ${side}`);
    assert.ok(p.contactAt >= 0.6 * pc.duration - 1e-9 && near(p.place(0).x, c.x));
  }
  // never on a man who is still up, and never from too far off
  for (const kind of ['truck', 'broken']) assert.equal(pileContact(pairedContact(kind, from(0), carrier, { meta }), from(90), { meta }), null, kind);
  assert.equal(pileContact(pairedContact('block', from(0), carrier, { winner: 'a', meta }), from(90), { meta }), null);
  assert.equal(pileContact(pairedContact('tackle', from(0), carrier, { meta }), from(90, 12), { meta }), null);
  const J = joints('pile_on', defs.pile_on.duration); assert.ok(J.Hips[1] > 0.4 && lowest(capsules(poser, J)) > -0.03, 'he lies on men, not in the turf');
  assert.equal(pileContact(pairedContact('drag', from(180), carrier, { meta }), from(0), { meta }), null, 'no pile on a man still up');
});
