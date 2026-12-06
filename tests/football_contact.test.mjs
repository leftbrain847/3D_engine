// Contact: paired clips (kits/football/motion/contact.js), the pure API that picks a pair and places both players
// (kits/football/contact.js), and the bake-time solve that puts a tackler's hands on the carrier (src/motion_author.js
// pairedClip). These check: the variant follows where the hit comes from and the carrier falls away from it; placement
// and the skid; mirrored pairs are true mirrors; every pair's clips and actions exist; grabbing hands land where they
// grab; and the two bodies stay out of each other within the measured bounds (src/motion_contact_check.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { AUTHOR, createPoser, grabPoint, mirrorChannels, mirrorKeyed, toOwnSpace, windowWeight } from '../src/motion_author.js';
import { pairAt, overlap, lowest, capsules } from '../src/motion_contact_check.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballClipDefs } from '../tools/football/motions.mjs';
import { footballKit, FOOTBALL_ACTIONS, FOOTBALL_BALL_HAND, CONTACT, CONTACT_PAIRS, pairedContact, hitAngle, hitSide, fallAction, alignedRoot, placeAt, skidAt, restAt, pairAction, travelAt } from '../kits/football/index.js';

const meta = JSON.parse(await readFile(new URL('../kits/football/assets/players/motions.json', import.meta.url), 'utf8'));
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const poserP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false }).then((a) => createPoser(a.skeleton));
const defs = Object.fromEntries(footballClipDefs().map((d) => [d.name, d]));
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const DEG = Math.PI / 180;

test('the hit angle: from ahead 0, from his left +90, from his right -90, from behind 180, whichever way he faces', () => {
  for (const h of [0, 1, -2.5]) {
    const on = { x: 3, z: -1, heading: h }, at = (deg) => ({ x: on.x + Math.sin(h + deg * DEG), z: on.z + Math.cos(h + deg * DEG) });
    for (const deg of [0, 90, -90, 30, -150]) assert.ok(near(hitAngle(at(deg), on), deg * DEG, 1e-9), `heading ${h}, ${deg}`);
  }
  assert.equal(hitSide(0), 'front'); assert.equal(hitSide(80 * DEG), 'left'); assert.equal(hitSide(-80 * DEG), 'right'); assert.equal(hitSide(170 * DEG), 'behind'); assert.equal(hitSide(-3.2), 'behind');
});

test('hit-reactive falls: the carrier goes down away from the hit', () => {
  assert.equal(fallAction(0), 'fall_back'); assert.equal(fallAction(Math.PI), 'fall_forward');
  assert.equal(fallAction(Math.PI / 2), 'fall_right'); assert.equal(fallAction(-Math.PI / 2), 'fall_left');
  for (const a of Object.values(CONTACT.falls)) assert.ok(FOOTBALL_ACTIONS[a], a);
  // the side falls end on the side away from the hit (motions.json: where the hips come to rest)
  assert.ok(meta.clips.fall_right.end.hips[0] < -0.3 && meta.clips.fall_left.end.hips[0] > 0.3);
  assert.equal(meta.clips.fall.end.lying, 'back'); assert.equal(meta.clips.fall_forward.end.lying, 'front');
});

test('a tackle picks its pair by where the tackler comes from (head-on, his left, his right, behind) or a dive', () => {
  const carrier = { x: 10, z: 20, heading: 0.4 }, from = (deg) => ({ x: carrier.x + 2 * Math.sin(0.4 + deg * DEG), z: carrier.z + 2 * Math.cos(0.4 + deg * DEG), heading: 0 });
  assert.equal(pairedContact('tackle', from(10), carrier).pair, 'tackle_front');
  assert.equal(pairedContact('tackle', from(90), carrier).pair, 'tackle_side_l');
  assert.equal(pairedContact('tackle', from(-95), carrier).pair, 'tackle_side_r');
  assert.equal(pairedContact('tackle', from(175), carrier).pair, 'tackle_behind');
  assert.equal(pairedContact('tackle', from(175), carrier, { dive: true }).pair, 'tackle_dive');
  assert.equal(pairedContact('tackle', from(0), carrier, { angle: Math.PI / 2 }).pair, 'tackle_side_l', 'an explicit angle wins');
  const pc = pairedContact('tackle', from(90), carrier, { meta });
  assert.deepEqual([pc.a.action, pc.b.action], ['tk_side_l', 'fall_right']);
  assert.equal(pairedContact('truck', from(0), carrier).b.action, 'truck');
  assert.equal(pairedContact('broken', from(90), carrier).b.action, 'stumble');
  assert.ok(pc.duration >= meta.clips.tk_side_l.frames / meta.clips.tk_side_l.fps - 1e-9);
});

test('blocks: locked up both play the lock; a shove goes to the winner, whichever side he is', () => {
  const p = { x: 0, z: 0, heading: 0 }, q = { x: 0, z: 1.1, heading: Math.PI };
  const lock = pairedContact('block', p, q); assert.equal(lock.pair, 'block'); assert.deepEqual([lock.a.action, lock.b.action], ['block_lock', 'block_lock']); assert.ok(lock.loop);
  const aWins = pairedContact('block', p, q, { winner: 'a' }), bWins = pairedContact('block', p, q, { winner: 'b' });
  assert.equal(aWins.a.action, 'block_shove'); assert.equal(aWins.b.action, 'block_shoved'); assert.equal(aWins.swapped, false);
  assert.equal(bWins.swapped, true, 'b won: he plays the shove (the result names him a)');
  assert.ok(near(bWins.b.x, p.x) && near(bWins.b.z, p.z), 'the loser stays where he is');
});

test('placement: a goes where the pair puts him on b; the warp eases from the sim spot; the skid carries and slows', () => {
  const b = { x: 4, z: -2, heading: 1.1 }, align = CONTACT_PAIRS.tackle_side_l.align, r = alignedRoot(align, b);
  // a's root seen from b is the pair's align (the inverse of src/motion_author.js toOwnSpace)
  const c = Math.cos(b.heading), s = Math.sin(b.heading), dx = r.x - b.x, dz = r.z - b.z;
  assert.ok(near(c * dx - s * dz, align.x, 1e-9) && near(s * dx + c * dz, align.z, 1e-9) && near(r.heading, ((b.heading + align.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, 1e-9));
  const own = toOwnSpace([b.x, 1, b.z], { x: 0, z: 0, yaw: 0 }); assert.deepEqual(own, [b.x, 1, b.z]);
  const sim = { x: b.x + 1.6, z: b.z - 0.4, heading: b.heading - 1 };
  // the warp (the lunge lead-in off: see the lunge test)
  const cfg = { ...CONTACT, lunge: null }, pc = pairedContact('tackle', sim, b, { speed: 6, cfg }), still = pairedContact('tackle', sim, b, { speed: 0, cfg });
  const p0 = placeAt(still, 0), p1 = placeAt(still, CONTACT.warp);
  assert.ok(near(p0.a.x, sim.x) && near(p0.a.z, sim.z), 'starts where the sim had him');
  assert.ok(near(p1.a.x, still.a.x) && near(p1.a.z, still.a.z), 'in his place once the warp is done');
  // the skid: full speed up to contact, then slowing to a stop no further than v * tau past it
  const ts = [0, 0.05, pc.contactAt, 0.3, 0.6, 1, 3], d = ts.map((t) => skidAt(pc, t));
  for (let k = 1; k < d.length; k++) assert.ok(d[k] >= d[k - 1], 'never backs up');
  assert.ok(near(d[2], 6 * pc.contactAt) && d[6] <= 6 * pc.contactAt + 6 * CONTACT.skid + 1e-9);
  const late = placeAt(pc, 2), moved = Math.hypot(late.b.x - pc.b.x, late.b.z - pc.b.z);
  assert.ok(near(moved, skidAt(pc, 2), 1e-9), 'the carrier skids along his heading');
  assert.equal(skidAt(still, 1), 0);
  // a broken tackle carries only the carrier on; the missed tackler stays
  const br = pairedContact('broken', sim, b, { speed: 6 }), pb = placeAt(br, 1);
  assert.ok(near(pb.a.x, br.a.x, 1e-9) && Math.hypot(pb.b.x - br.b.x, pb.b.z - br.b.z) > 1);
});

test('the lunge: a tackler short of his place covers the gap with his own steps at one speed, and the pair waits for him', () => {
  const b = { x: 4, z: -2, heading: 1.1 }, hx = Math.sin(b.heading), hz = Math.cos(b.heading);
  const vel = (pc, t0, t1, n = 8) => { const v = []; for (let k = 0; k < n; k++) { const ta = t0 + ((t1 - t0) * k) / n, tb = t0 + ((t1 - t0) * (k + 1)) / n, pa = placeAt(pc, ta).a, pb = placeAt(pc, tb).a; v.push([(pb.x - pa.x) / (tb - ta), (pb.z - pa.z) / (tb - ta)]); } return v; };
  for (const dive of [false, true]) for (const [deg, speed] of [[0, 6], [80, 6], [-80, 0], [180, 5]]) {
    const at0 = pairedContact('tackle', { x: 0, z: 0 }, b, { angle: deg * DEG, dive, speed });
    // gap 0: the sim had him in his place: today's pair exactly
    const sim0 = { x: at0.a.x, z: at0.a.z, heading: at0.a.heading }, z0 = pairedContact('tackle', sim0, b, { angle: deg * DEG, dive, speed });
    const off = pairedContact('tackle', sim0, b, { angle: deg * DEG, dive, speed, cfg: { ...CONTACT, lunge: null } });
    assert.equal(z0.lead.s, 0); assert.equal(z0.a.delay, 0);
    assert.equal(z0.contactAt, off.contactAt); assert.equal(z0.duration, off.duration); assert.equal(z0.b.delay, off.b.delay);
    for (const t of [0, 0.05, 0.3, 1, 2]) assert.deepEqual(placeAt(z0, t), placeAt(off, t));
    for (const gapYd of [1, 2.2]) {
      // the sim fires the hit with him gapYd short of his place, back along the hit line
      const g = gapYd * 0.9144, ux = at0.a.x - b.x, uz = at0.a.z - b.z, u = Math.hypot(ux, uz);
      const sim = { x: at0.a.x + (ux / u) * g, z: at0.a.z + (uz / u) * g, heading: at0.a.heading };
      const pc = pairedContact('tackle', sim, b, { angle: deg * DEG, dive, speed }), L = pc.lead, tag = `${dive ? 'dive' : deg} ${gapYd} yd, ${speed} m/s`;
      assert.ok(near(L.gap, g, 1e-9) && L.s > 0 && L.s <= CONTACT.lunge.maxS, tag);
      assert.equal(pc.a.delay, L.s); assert.ok(near(pc.b.delay, off.b.delay + L.s) && near(pc.contactAt, off.contactAt + L.s) && near(pc.duration, off.duration + L.s), tag);
      // starts where the sim had him, and is in his place (carried by the skid) when his clip starts
      const p0 = placeAt(pc, 0).a, pL = placeAt(pc, L.s).a, d = skidAt(pc, L.s);
      assert.ok(near(p0.x, sim.x) && near(p0.z, sim.z), tag);
      assert.ok(near(pL.x, pc.a.x + hx * d, 1e-9) && near(pL.z, pc.a.z + hz * d, 1e-9), tag);
      // the whole gap is his travel, at one velocity (the steps a gait at lead.mps plants), at the speed he's shown at
      const v = vel(pc, 0, L.s);
      for (const [x, z] of v) assert.ok(Math.hypot(x - v[0][0], z - v[0][1]) < 1e-6 && near(Math.hypot(x, z), L.mps, 1e-6), tag);
      // the gap covered by him, not by the warp: nothing slides him once his clip starts beyond today's pair
      const late = vel(pc, L.s + CONTACT.warp, L.s + CONTACT.warp + 0.1), base = vel(z0, CONTACT.warp, CONTACT.warp + 0.1);
      for (let k = 0; k < late.length; k++) assert.ok(Math.hypot(late[k][0] - base[k][0], late[k][1] - base[k][1]) < 1e-6, tag);
      // and the carrier holds his own run until the clip's (the skid at his speed: his feet as before)
      const b0 = placeAt(pc, 0).b, bL = placeAt(pc, L.s).b;
      assert.ok(near(Math.hypot(bL.x - b0.x, bL.z - b0.z), speed * L.s, 1e-9), tag);
    }
  }
  // his own speed into the hit sets the lead; head-on, the carrier running at him closes part of it
  const sim = { x: b.x + hx * 2, z: b.z + hz * 2 }, slow = pairedContact('tackle', sim, b, { angle: 0, lungeMps: 4 }), fast = pairedContact('tackle', sim, b, { angle: 0, lungeMps: 8 });
  assert.ok(slow.lead.s > fast.lead.s && near(slow.lead.mps, 4, 1e-9));
  const run = pairedContact('tackle', sim, b, { angle: 0, speed: 6 });
  assert.ok(run.lead.s < pairedContact('tackle', sim, b, { angle: 0, speed: 0 }).lead.s && near(run.lead.mps, CONTACT.lunge.mps, 1e-9));
  // other kinds have none
  for (const kind of ['truck', 'broken', 'block']) assert.equal(pairedContact(kind, sim, b, { speed: 6 }).lead.s, 0);
});

test('rest: after a pair, the root goes under his hips and he lies the way the clip left him', () => {
  const pc = pairedContact('tackle', { x: 0, z: 1, heading: Math.PI }, { x: 0, z: 0, heading: 0 }, { meta });
  const a = restAt(pc, 'a', meta), b = restAt(pc, 'b', meta);
  assert.equal(pc.pair, 'tackle_front'); assert.equal(a.action, 'down'); assert.equal(b.action, 'down_back');
  const end = meta.clips.tk_front.end.hips; // a faces -z: his body-space x and z flip
  assert.ok(near(a.x, pc.a.x - end[0], 1e-6) && near(a.z, pc.a.z - end[1], 1e-6));
  assert.equal(restAt(pairedContact('block', { x: 0, z: 0, heading: 0 }, { x: 0, z: 1, heading: Math.PI }, { winner: 'a' }), 'a', meta).action, null, 'a blocker stays on his feet');
});

test('every pair: its clips are baked, its actions play them once without turning, contact falls inside the clips', () => {
  for (const [name, p] of Object.entries(CONTACT_PAIRS)) {
    for (const clip of [p.a, p.b]) {
      assert.ok(meta.clips[clip], `${name}: clip ${clip}`);
      const act = FOOTBALL_ACTIONS[pairAction(clip)]; assert.ok(act, `${name}: action for ${clip}`);
      // the carrier who runs on (truck, broken tackle) may turn to his heading; everyone else holds the pair's facing
      assert.equal(act.clip, clip); if (clip === p.a || !['truck', 'broken'].includes(name)) assert.equal(act.turn, false, `${name}: ${clip} holds its facing`);
      assert.ok(p.loop || act.once, `${name}: ${clip} plays once`);
    }
    const dur = (c) => meta.clips[c].frames / meta.clips[c].fps;
    assert.ok(p.contact >= 0 && p.contact < Math.min(dur(p.a), dur(p.b)), `${name}: contact at ${p.contact}`);
    assert.ok(meta.clips[p.a].captured || meta.clips[p.a].pair || !p.contacts.length, `${name}: ${p.a} solved against ${p.b}`);
  }
  for (const k of ['front', 'left', 'right', 'behind', 'dive']) assert.ok(CONTACT_PAIRS[CONTACT.tackles[k]], k);
});

test('mirroring: twice is the identity, and the right-side tackle is the left one reflected', async () => {
  const ch = { hips: [0.1, 0.9, 0.2], pelvis: [10, 20, -5], armL: [30, 10, 5], 'handL.w': 0.4, handL: [0.2, 1, 0.3], soleR: [-10, 6, 1], kneeR: 40, gripL: 0.5 };
  assert.deepEqual(mirrorChannels(mirrorChannels(ch)), ch);
  assert.deepEqual(mirrorChannels(ch).handR, [-0.2, 1, 0.3]); assert.deepEqual(mirrorChannels(ch).pelvis, [10, -20, 5]); assert.equal(mirrorChannels(ch)['handR.w'], 0.4);
  assert.equal(mirrorKeyed({ name: 'x', keys: [{ t: 0.5, armL: [1, 2, 3] }] }, 'y').keys[0].armR[0], 1);
  const poser = await poserP, L = CONTACT_PAIRS.tackle_side_l, R = CONTACT_PAIRS.tackle_side_r;
  assert.ok(near(L.align.x, -R.align.x) && near(L.align.yaw, -R.align.yaw) && near(L.align.z, R.align.z));
  for (const t of [0.15, 0.4, 0.8]) {
    const l = pairAt(poser, { a: defs[L.a], b: defs[L.b] }, L.align, t), r = pairAt(poser, { a: defs[R.a], b: defs[R.b] }, R.align, t);
    for (const [n, p] of Object.entries(l.jointsA)) {
      const m = n.replace(/^(Left|Right|L|R)(?=[A-Z])/, (s) => ({ Left: 'Right', Right: 'Left', L: 'R', R: 'L' })[s]);
      const q = r.jointsA[m]; if (!q) continue;
      assert.ok(Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2]) < 0.02, `t ${t}: ${n} mirrors ${m}`);
    }
  }
});

test('grabs land: inside each contact window a solved hand is on the spot it grabs on the other body', async () => {
  const poser = await poserP, v = new THREE.Vector3();
  for (const [name, p] of Object.entries(CONTACT_PAIRS)) {
    for (const c of (p.contacts || []).filter((x) => x.hand !== 'hips')) {
      const t = Math.min((c.to ?? c.from) + 0.02, c.until ?? Infinity, defs[p.a].duration); if (windowWeight(t, c) < 0.99) continue;
      poser.pose(defs[p.b].sample(Math.min(Math.max(0, t - (p.delay ?? 0)), defs[p.b].duration)));
      const want = grabPoint(poser, c);
      const { jointsA } = pairAt(poser, { a: defs[p.a], b: defs[p.b] }, p.align, t, p.delay);
      const hand = jointsA[c.hand === 'L' ? 'LeftHand' : 'RightHand'], gap = want.distanceTo(new THREE.Vector3(...hand));
      assert.ok(gap < 0.05, `${name} @${t.toFixed(2)}: ${c.hand} hand ${gap.toFixed(3)} m from ${c.on}`);
    }
  }
});

// Measured bounds (m), over every pair: the deepest the two bodies (hands and forearms left out: they grab) pass into
// each other over the clip and once settled, and how far any body part dips under the turf. Measured after the bake's
// clearing (src/motion_contact_check.js clearedClip) and floor: worst 0.128 (a side tackle's far shoulder against the
// carrier's tucked arm), settled 0.045, turf 0.055. Keyed collisions are approximate; these hold the set where it is.
const BOUNDS = { overlap: 0.14, settled: 0.06, turf: 0.07 };
test('bodies: the pair never passes deep into each other, settles clean, and stays on top of the turf', async () => {
  const poser = await poserP, hands = /Hand|ForeArm|Thumb|Finger/;
  for (const [name, p] of Object.entries(CONTACT_PAIRS)) {
    const da = defs[p.a], db = defs[p.b], T = Math.max(da.duration, db.duration + (p.delay ?? 0));
    let worst = -1, settled = -1, low = 0;
    for (let t = 0; t <= T + 1e-9; t += 1 / 30) {
      const { A, B } = pairAt(poser, { a: da, b: db }, p.align, t, p.delay), o = overlap(A, B, (n) => hands.test(n)).depth;
      worst = Math.max(worst, o); if (t > T - 0.2) settled = Math.max(settled, o); low = Math.min(low, lowest(A), lowest(B));
    }
    assert.ok(worst < BOUNDS.overlap, `${name}: bodies overlap ${worst.toFixed(3)} m`);
    // a carrier who runs on (truck, broken tackle) has left by then: the skid carries him (CONTACT.carry)
    if (CONTACT.carry[name] !== 'b') assert.ok(settled < BOUNDS.settled, `${name}: settled overlap ${settled.toFixed(3)} m`);
    assert.ok(low > -BOUNDS.turf, `${name}: ${low.toFixed(3)} m under the turf`);
  }
});

test('trucked: driven back on his heels, he sits down and rolls onto his back; his feet never come up over his hips', async () => {
  const poser = await poserP, d = defs.knocked_back;
  assert.ok(!meta.clips.knocked_back.captured, 'keyed (the captured slip threw the legs over the head)');
  let back = 0, sat = false;
  for (let t = 0; t <= d.duration + 1e-9; t += 1 / 30) {
    poser.pose(d.sample(t)); const J = poser.joints();
    for (const f of ['LeftFoot', 'RightFoot']) assert.ok(J[f][1] <= J.Hips[1], `@${t.toFixed(2)}: ${f} ${J[f][1].toFixed(2)} m over the hips ${J.Hips[1].toFixed(2)}`);
    back = Math.min(back, J.Hips[2]); if (J.Hips[1] < 0.25) sat = true;
  }
  assert.ok(back < -0.8 && sat, `driven back ${back.toFixed(2)} m and down`);
  assert.equal(meta.clips.knocked_back.end.lying, 'back');
});

test('the shoestring dive stays low: never more than a few cm off the turf, the knees down soon after the take-off', async () => {
  const poser = await poserP, d = defs.tk_dive; let air = 0, off = null, knees = null;
  for (let t = 0; t <= d.duration + 1e-9; t += 1 / 30) {
    poser.pose(d.sample(t)); const J = poser.joints(), low = lowest(capsules(poser, J)); air = Math.max(air, low);
    if (off == null && t > 0.15 && low > 0.01) off = t;
    if (off != null && knees == null && J.LeftLeg[1] < 0.12 && J.RightLeg[1] < 0.12) knees = t;
  }
  assert.ok(air < 0.05, `off the turf ${air.toFixed(3)} m`);
  assert.ok(off != null && knees != null && knees - off <= 0.25, `knees down ${knees?.toFixed(2)} s, ${(knees - off).toFixed(2)} s after the take-off at ${off?.toFixed(2)}`);
});

test('the stumble keeps its travel: moved along it, its planted feet hold far better than played in place', async () => {
  const poser = await poserP, d = defs.stumble, m = meta.clips.stumble, tr = { fps: m.fps, path: m.travel };
  assert.ok(m.travel?.length === m.frames + 1 || m.travel?.length === m.frames, 'a travel point per frame');
  assert.deepEqual(m.travel[0], [0, 0]); const [ex, ez] = m.travel.at(-1); assert.ok(Math.hypot(ex, ez) > 1, 'it covers ground');
  // the slower foot's speed over the turf, frame to frame, with and without the root moving along the travel
  const slip = (moving) => {
    const v = []; let prev = null;
    for (let k = 0; k <= m.frames; k++) {
      const t = Math.min(k / m.fps, d.duration); poser.pose(d.sample(t)); const J = poser.joints(), [x, z] = moving ? travelAt(tr, t) : [0, 0];
      const f = ['LeftFoot', 'RightFoot'].map((n) => [J[n][0] + x, J[n][2] + z]);
      if (prev) v.push(Math.min(...f.map((p, i) => Math.hypot(p[0] - prev[i][0], p[1] - prev[i][1]) * m.fps)));
      prev = f;
    }
    return v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
  };
  const moving = slip(true), still = slip(false);
  assert.ok(moving < 0.65 && moving < still * 0.7, `median slip ${moving.toFixed(2)} m/s moving, ${still.toFixed(2)} in place`);
  // and the pair moves him along it (in his facing), not by the skid
  const pc = pairedContact('broken', { x: 1, z: 0, heading: -Math.PI / 2 }, { x: 0, z: 0, heading: 0.5 }, { speed: 7, meta });
  const at = placeAt(pc, 1).b, want = travelAt(tr, 1), c = Math.cos(0.5), s = Math.sin(0.5);
  assert.ok(near(at.x, c * want[0] + s * want[1], 1e-9) && near(at.z, -s * want[0] + c * want[1], 1e-9));
});

test('a grab closes on the body, not inside it: the solved spot sits on the bone\'s surface, a hand\'s thickness out', async () => {
  const poser = await poserP, v = new THREE.Vector3();
  poser.pose(defs.fall.sample(0.2));
  for (const c of CONTACT_PAIRS.tackle_front.contacts) {
    const b = poser.bones[c.on], k = b.children.find((x) => x.isBone), o = b.getWorldPosition(v.set(0, 0, 0)).clone(), kid = k.getWorldPosition(new THREE.Vector3());
    const p = grabPoint(poser, c), axis = new THREE.Line3(o, kid).closestPointToPoint(p, true, new THREE.Vector3()), s = o.distanceTo(axis) / o.distanceTo(kid);
    const r = AUTHOR.radius[c.on] + (AUTHOR.radius[k.name] - AUTHOR.radius[c.on]) * s; // the capsule tapers to the child's radius
    assert.ok(p.distanceTo(axis) >= r + AUTHOR.grip - 1e-6, `${c.on}: ${p.distanceTo(axis).toFixed(3)} m from the bone`);
  }
});

test('juke_r is the captured juke reflected: every joint mirrored through the midplane, left for right', async () => {
  const poser = await poserP, L = defs.juke, R = defs.juke_r;
  assert.ok(R && Math.abs(R.duration - L.duration) < 1e-9);
  const twin = (n) => n.replace(/^(Left|Right|L|R)(?=[A-Z])/, (s) => ({ Left: 'Right', Right: 'Left', L: 'R', R: 'L' })[s]);
  for (const t of [0, 0.2, 0.45, 0.8, L.duration]) {
    poser.pose(L.sample(t)); const a = poser.joints();
    poser.pose(R.sample(t)); const b = poser.joints();
    for (const [n, p] of Object.entries(a)) {
      const q = b[twin(n)];
      assert.ok(Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2]) < 0.01, `t ${t}: ${n} mirrors ${twin(n)}`);
    }
  }
  // the juke plants the right foot outside and breaks to his left (+x); juke_r plants the left and breaks right
  poser.pose(L.sample(0.2)); assert.ok(poser.joints().RightToeBase[0] < -0.3);
  poser.pose(R.sample(0.2)); assert.ok(poser.joints().LeftToeBase[0] > 0.3);
  assert.ok(FOOTBALL_ACTIONS.juke_r.once && FOOTBALL_ACTIONS.juke_r.clip === 'juke_r');
});

test('spin_l, stiff_arm_l, rush_rip_l and stumble_l are their moves reflected: every joint mirrored, left for right', async () => {
  const poser = await poserP;
  const twin = (n) => n.replace(/^(Left|Right|L|R)(?=[A-Z])/, (s) => ({ Left: 'Right', Right: 'Left', L: 'R', R: 'L' })[s]);
  for (const [r, l] of [['spin', 'spin_l'], ['stiff_arm', 'stiff_arm_l'], ['rush_rip', 'rush_rip_l'], ['stumble', 'stumble_l']]) {
    const A = defs[r], B = defs[l];
    assert.ok(B && Math.abs(B.duration - A.duration) < 1e-9, l);
    for (const k of [0, 0.15, 0.3, 0.5, 0.75, 1]) {
      const t = k * A.duration;
      poser.pose(A.sample(t)); const a = poser.joints();
      poser.pose(B.sample(t)); const b = poser.joints();
      for (const [n, p] of Object.entries(a)) {
        const q = b[twin(n)];
        assert.ok(Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2]) < 0.01, `${l} t ${t.toFixed(2)}: ${n} mirrors ${twin(n)}`);
      }
    }
    assert.ok(FOOTBALL_ACTIONS[l], `action ${l}`);
  }
  // the spin turns him to his right (his chest toward -x early on), spin_l to his left
  const chest = (d, t) => { poser.pose(d.sample(t)); return new THREE.Vector3(0, 0, 1).applyQuaternion(poser.frame('Spine1')).x; };
  assert.ok(chest(defs.spin, 0.22) < -0.5 && chest(defs.spin_l, 0.22) > 0.5);
  // the stiff-arm shoves the right arm straight out from the shoulder to his right (+x is his left), a little forward,
  // at shoulder height, the ball tucked in the left; stiff_arm_l the left arm to his left, the ball in the right
  poser.pose(defs.stiff_arm.sample(0.5)); let J = poser.joints();
  assert.ok(J.RightHand[0] - J.RightArm[0] < -0.4 && J.RightHand[2] > J.RightArm[2] && Math.abs(J.RightHand[1] - J.RightArm[1]) < 0.2 && J.LeftHand[2] < 0.3);
  poser.pose(defs.stiff_arm_l.sample(0.5)); J = poser.joints();
  assert.ok(J.LeftHand[0] - J.LeftArm[0] > 0.4 && J.LeftHand[2] > J.LeftArm[2] && Math.abs(J.LeftHand[1] - J.LeftArm[1]) < 0.2 && J.RightHand[2] < 0.3);
  // the rip uppercuts with the right arm, rush_rip_l with the left
  poser.pose(defs.rush_rip_l.sample(0.5)); J = poser.joints(); assert.ok(J.LeftHand[1] > 1.5 && J.RightHand[1] < 1.2);
  // the stumble staggers off to his right, stumble_l to his left: the recorded travel (and where the hips end) mirrored
  const end = (c) => meta.clips[c].travel.at(-1);
  assert.ok(end('stumble')[0] < -1 && near(end('stumble_l')[0], -end('stumble')[0]) && near(end('stumble_l')[1], end('stumble')[1]));
  assert.ok(near(meta.clips.stumble_l.end.hips[0], -meta.clips.stumble.end.hips[0]) && meta.clips.stumble_l.end.lying === meta.clips.stumble.end.lying);
  // the mirrored moves carry the ball in the right arm (the left arm works); a game reads which hand from FOOTBALL_BALL_HAND
  assert.equal(FOOTBALL_ACTIONS.stiff_arm_l.upper, 'stiff_arm_l_arms'); assert.equal(FOOTBALL_ACTIONS.stiff_arm_l_arms.clip, 'stiff_arm_l');
  for (const a of ['spin_l', 'stiff_arm_l', 'stumble_l']) assert.equal(FOOTBALL_BALL_HAND[a], 'right', a);
  for (const a of ['carry', 'juke', 'juke_r', 'spin', 'stiff_arm', 'truck', 'stumble']) assert.equal(FOOTBALL_BALL_HAND[a], 'left', a);
  assert.deepEqual(FOOTBALL_ACTIONS.spin_l.ik.at, [-FOOTBALL_ACTIONS.spin.ik.at[0], FOOTBALL_ACTIONS.spin.ik.at[1], FOOTBALL_ACTIONS.spin.ik.at[2]]);
});
