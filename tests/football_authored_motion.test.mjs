// The football motion set: CMU motion capture retargeted to the rig (tools/football/capture.py, staged in
// tools/football/capture/) where a take does it best, the rest authored in this repo (kits/football/motion/: keyed poses
// and speed-driven gaits), all baked by tools/football/motions.mjs. These check: every action has its clip, angles stay in
// joint limits, knees and elbows never bend backwards, loops close, feet stay planted at sim speeds, the throw
// releases with the hand whipping forward over the shoulder, lying poses rest on the turf, the committed assets are
// exactly a fresh bake, and they fit the phone budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AUTHOR, limitsOf, isAngleChannel, keyTracks, sampleTracks, shiftLoop, stanceMiddle } from '../src/motion_author.js';
import { loadMotionLibrary, readMotionLibrary, createMotion, hipHeight } from '../src/motion.js';
import { loadFigureAssets, makeFigure, teamCache, glb } from '../src/figures.js';
import { bakeFootballMotions, footballClipDefs } from '../tools/football/motions.mjs';
import { KEYED, BASE_POSE, GAIT_CLIPS, FOOTBALL_CLIP_NAMES, THROW_RELEASE_AT, CAPTURED, ALIGN, NO_CONTACT, gaitParams, footAt } from '../kits/football/motion/index.js';
import { footballKit, footballOutfit, bodySpec, footballMotionTable, FOOTBALL_ACTIONS, DEFAULT_UNIFORM } from '../kits/football/index.js';

const bakeP = bakeFootballMotions();
const defs = footballClipDefs();
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const frames = (d, n = 24) => Array.from({ length: n + 1 }, (_, k) => (d.loop ? (k / n) * d.duration * (1 - 1e-9) : (k / n) * d.duration));

test('every football action has its authored clip: gaits, stances, the throw, handoffs, catches, carrier moves, blocks, rush moves, tackles, falls', async () => {
  const { meta } = await bakeP;
  assert.deepEqual(Object.keys(meta.clips).sort(), [...FOOTBALL_CLIP_NAMES].sort());
  for (const [n, a] of Object.entries(FOOTBALL_ACTIONS)) for (const c of [a.clip, ...(a.blend || [])].filter(Boolean)) assert.ok(meta.clips[c], `${n}: clip ${c}`);
  // the game's carrier moves (football_game engine/src/config/moves.ts) and the rest of the football set
  for (const want of ['juke', 'spin', 'stiff_arm', 'hurdle', 'truck', 'burst', 'protect', 'slide', 'stance2', 'stance3', 'stance_qb_center', 'stance_qb_gun',
    'qb_drop', 'throw', 'handoff', 'handoff_take', 'catch', 'catch_high', 'catch_low', 'catch_over', 'carry', 'cut', 'block_engage', 'block_drive', 'pass_set',
    'pass_rush', 'rush_swim', 'rush_rip', 'bull_rush', 'tackle_wrap', 'tackle_dive', 'fall', 'get_up', 'get_up_back', 'celebrate', 'backpedal', 'shuffle_left', 'shuffle_right'])
    assert.ok(FOOTBALL_ACTIONS[want], want);
  assert.equal(meta.source.includes('authored'), true);
  assert.equal(meta.source.includes('CMU'), true);
});

test('captured clips: each staged from its CMU take, credited with its trial and time range, loops measured and phased', async () => {
  const { meta, poser } = await bakeP; const credits = await readFile(new URL('../kits/motions/football/CREDITS.md', import.meta.url), 'utf8');
  assert.ok(credits.includes('The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.'), 'CMU credit line');
  for (const n of CAPTURED) {
    const c = meta.clips[n]; assert.ok(c?.captured && /^\d+_\d+$/.test(c.src), `${n}: captured from a CMU trial`);
    assert.ok(credits.includes(`\`${n}\``) && credits.includes(c.src), `${n} (${c.src}) is in CREDITS.md`);
    if (!c.loop) continue;
    // the speed in motions.json is the ground the planted foot covers: the lowest toe moves back at it
    const d = defs.find((x) => x.name === n), N = c.frames, axis = Math.abs(c.turn) === 90 ? 0 : 2;
    const toes = Array.from({ length: N }, (_, k) => { poser.pose(d.sample((k / N) * d.duration)); const J = poser.joints(); return [J.LeftToeBase, J.RightToeBase]; });
    const v = [];
    for (let k = 0; k < N; k++) for (const s of [0, 1]) {
      const a = toes[k][s], b = toes[(k + 1) % N][s], lo = Math.min(...toes.map((t) => t[s][1]));
      if (a[1] < lo + 0.015 && b[1] < lo + 0.015) v.push(Math.abs(b[axis] - a[axis]) * N / d.duration);
    }
    v.sort((x, y) => x - y); const med = v[Math.floor(v.length / 2)];
    assert.ok(v.length >= 2 && Math.abs(med - c.speed) < 0.15 * c.speed, `${n}: planted toe at ${med?.toFixed(2)} m/s, clip speed ${c.speed}`);
  }
});

test('joint limits: every authored key and every generated gait frame keeps each angle inside AUTHOR.limits', () => {
  const check = (where, ch) => {
    for (const [n, v] of Object.entries(ch)) {
      if (!isAngleChannel(n) || v == null) continue; const lim = limitsOf(n); assert.ok(lim, `${n} has limits`);
      [v].flat().forEach((x, c) => assert.ok(x >= lim[c][0] - 1e-9 && x <= lim[c][1] + 1e-9, `${where}: ${n}[${c}] = ${x.toFixed(1)} outside ${lim[c]}`));
    }
  };
  check('base pose', BASE_POSE);
  for (const k of KEYED) for (const key of k.keys) check(`${k.name} @${key.t}`, key);
  for (const g of GAIT_CLIPS) for (const t of frames(g)) check(`${g.name} @${t.toFixed(2)}`, g.sample(t));
});

test('knees and elbows bend only the way they can, in every baked frame (IK included)', async () => {
  const { poser } = await bakeP; const v = (a, b) => new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  for (const d of defs) for (const t of frames(d, 16)) {
    poser.pose(d.sample(t)); const J = poser.joints();
    for (const S of ['Left', 'Right']) {
      // the knee bends the shin back about its hinge (the thigh's anatomical +x), never forward past straight
      const thigh = v(J[`${S}UpLeg`], J[`${S}Leg`]), shin = v(J[`${S}Leg`], J[`${S}Foot`]);
      const bend = thigh.angleTo(shin) * 180 / Math.PI; assert.ok(bend < 160, `${d.name} @${t.toFixed(2)} ${S} knee ${bend.toFixed(0)}`);
      const hinge = new THREE.Vector3(1, 0, 0).applyQuaternion(poser.frame(`${S}UpLeg`));
      if (bend > 10) assert.ok(thigh.clone().cross(shin).normalize().dot(hinge) > 0.5, `${d.name} @${t.toFixed(2)} ${S} knee bends the wrong way`);
      // the elbow folds the forearm forward about the upper arm's hinge (FK arms; an IK arm's elbow follows its pole)
      const upper = v(J[`${S}Arm`], J[`${S}ForeArm`]), fore = v(J[`${S}ForeArm`], J[`${S}Hand`]);
      const eb = upper.angleTo(fore) * 180 / Math.PI, eh = new THREE.Vector3(1, 0, 0).applyQuaternion(poser.frame(`${S}Arm`));
      if (eb > 20 && !(d.sample(t)[`hand${S[0]}.w`] > 0) && !d.sample(t)[`hand${S[0]}`]) assert.ok(upper.clone().cross(fore).normalize().dot(eh) < -0.3, `${d.name} @${t.toFixed(2)} ${S} elbow bends the wrong way`);
      assert.ok(upper.angleTo(fore) * 180 / Math.PI < 158, `${d.name} @${t.toFixed(2)} ${S} elbow`);
    }
  }
});

test('loops close: every looping clip ends exactly where it starts (channels and the baked pose)', async () => {
  const { poser } = await bakeP;
  for (const d of defs.filter((x) => x.loop)) {
    const a = d.sample(0), b = d.sample(d.duration);
    for (const n of Object.keys(a)) if (!n.startsWith('_')) [a[n]].flat().forEach((x, c) => assert.ok(Math.abs(x - [b[n]].flat()[c]) < 1e-6, `${d.name}: ${n}[${c}] ${x} vs ${[b[n]].flat()[c]}`));
    // and no jump across the seam: the last frame is as close to the first as neighbouring frames are to each other
    const n = Math.round(d.duration * AUTHOR.fps), P = (t) => { poser.pose(d.sample(t)); return poser.joints(); };
    const step = (p, q) => Math.max(...Object.keys(p).map((k) => Math.hypot(p[k][0] - q[k][0], p[k][1] - q[k][1], p[k][2] - q[k][2])));
    let inner = 0, prev = P(0); for (let k = 1; k < n; k++) { const q = P((k / n) * d.duration); inner = Math.max(inner, step(prev, q)); prev = q; }
    const seam = step(prev, P(0));
    assert.ok(seam < inner * 1.25 + 0.005, `${d.name}: seam ${seam.toFixed(3)} m vs the largest frame step ${inner.toFixed(3)} m`);
  }
});

test('a gait plants its stance foot: in the generator, the stance ankle moves back at exactly the ground speed', () => {
  for (const g of GAIT_CLIPS.filter((x) => x.info.style !== 'shuffle')) {
    const P = gaitParams(g.info.style, g.speed);
    for (const p of [0.02, 0.06, 0.1]) {
      const a = footAt(P, 1, p), b = footAt(P, 1, p + 0.01);
      if (a.stance < 0 || b.stance < 0 || a.sole[0] !== b.sole[0]) continue;
      const v = (b.foot[2] - a.foot[2]) / (0.01 * P.T); assert.ok(Math.abs(v + P.dir * g.speed) < 1e-6, `${g.name}: stance foot at ${v} m/s`);
    }
  }
});

// the baked library on a dressed player
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const libP = (async () => {
  const meta = JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'));
  const json = JSON.parse(new TextDecoder().decode(await read(footballKit.motions.gltf)));
  const bin = await read(new URL(json.buffers[0].uri, footballKit.motions.gltf).href); delete json.buffers[0].uri;
  return loadMotionLibrary(await new GLTFLoader().parseAsync(glb(json, bin), ''), footballMotionTable(meta));
})();
async function player(type = 'skill') {
  const f = makeFigure(await assetsP, { spec: bodySpec(type), outfit: footballOutfit(DEFAULT_UNIFORM, { number: 1 }), team: teamCache() });
  return { f, m: createMotion(f, await libP) };
}
const bone = (f, n) => f.skeleton.bones.find((b) => b.name === n);
const wpos = (f, n) => bone(f, n).getWorldPosition(new THREE.Vector3());

for (const [action, v, dir] of [['backpedal', 2.5, [0, -1]], ['qb_drop', 3, [0, -1]], ['shuffle_left', 2, [1, 0]], ['shuffle_right', 2, [-1, 0]], ['burst', 6.5, [0, 1]], ['carry', 5.5, [0, 1]], ['block_drive', 1.5, [0, 1]], ['pass_set', 1.2, [0, -1]]]) {
  test(`no foot sliding: ${action} at ${v} m/s`, async () => {
    const { f, m } = await player(); const dt = 1 / 60; setActionAndRun();
    function setActionAndRun() { m.setAction(action, { speed: v, heading: 0 }); }
    const move = () => { f.root.position.x += dir[0] * v * dt; f.root.position.z += dir[1] * v * dt; };
    for (let k = 0; k < 40; k++) { m.update(dt); move(); }
    const foot = { LeftToeBase: [], RightToeBase: [] };
    for (let k = 0; k < 120; k++) { m.update(dt); move(); f.root.updateMatrixWorld(true); for (const n in foot) foot[n].push(wpos(f, n)); }
    const slips = [];
    for (const n in foot) {
      const P = foot[n], lo = Math.min(...P.map((p) => p.y));
      for (let k = 1; k < P.length; k++) if (P[k].y < lo + 0.02 && P[k - 1].y < lo + 0.02) slips.push(Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z) / dt);
    }
    slips.sort((a, b) => a - b); const med = slips[Math.floor(slips.length / 2)];
    assert.ok(slips.length > 5 && med < 0.2 * v, `median planted-foot speed ${med?.toFixed(2)} m/s at ${v} m/s`);
  });
}

test('the throw: release fires once at its authored moment, as the throwing hand whips through high over the shoulder, ahead of the head', async () => {
  assert.ok(Math.abs(FOOTBALL_ACTIONS.throw.events.release - THROW_RELEASE_AT) < 1e-12);
  const { f, m } = await player('qb'); m.setAction('throw', { heading: 0 });
  const dt = 1 / 120, hand = [], evs = []; let releaseAt = -1;
  for (let k = 0; k < 200; k++) {
    const { events } = m.update(dt); f.root.updateMatrixWorld(true);
    if (events.some((e) => e.event === 'release')) { assert.equal(releaseAt, -1, 'one release'); releaseAt = k; }
    evs.push(...events); hand.push([wpos(f, 'RightHand'), wpos(f, 'RightArm'), wpos(f, 'Head')]);
  }
  const fps = 1 / dt, clipT = KEYED.find((k) => k.name === 'throw').duration;
  assert.ok(Math.abs(releaseAt * dt - THROW_RELEASE_AT * clipT) <= 2 * dt, `released at ${(releaseAt * dt).toFixed(3)} s`);
  // the hand is at full speed around the release (its fastest moment within 0.08 s of it), still moving forward
  const sp = hand.map((h, k) => (k > 0.2 * fps ? h[0].distanceTo(hand[k - 1][0]) * fps : 0)), peak = sp.indexOf(Math.max(...sp));
  assert.ok(Math.abs(peak - releaseAt) * dt <= 0.08, `hand speed peaks at ${(peak * dt).toFixed(3)} s, release ${(releaseAt * dt).toFixed(3)} s`);
  assert.ok(sp[releaseAt] > 4 && hand[releaseAt][0].z > hand[releaseAt - 3][0].z, `hand at ${sp[releaseAt].toFixed(1)} m/s at release`);
  assert.ok(hand[releaseAt][0].z > hand[releaseAt][2].z, 'released ahead of the head');
  const [h, sh] = hand[releaseAt]; assert.ok(h.y > sh.y, `hand ${h.y.toFixed(2)} m over the shoulder ${sh.y.toFixed(2)} m at release`);
  // before the release the ball is cocked behind the head
  const cock = hand[Math.round(0.4 / dt)]; assert.ok(cock[0].z < cock[2].z && cock[0].y > cock[1].y, 'cocked behind the head, above the shoulder');
});

test('lying poses rest on the turf (down, the end of a dive and a fall), not in it or above it', async () => {
  const { poser } = await bakeP;
  for (const name of ['dive', 'fall', 'getup', 'getup_back']) {
    const d = defs.find((x) => x.name === name), t = name.startsWith('getup') ? 0 : d.duration;
    poser.pose(d.sample(t)); const J = poser.joints();
    const low = Math.min(...Object.entries(J).filter(([n]) => AUTHOR.radius[n] != null).map(([n, p]) => p[1] - AUTHOR.radius[n]));
    assert.ok(low > -0.03 && low < 0.03, `${name}: lowest body surface at ${low.toFixed(3)} m`);
    assert.ok(J.Head[1] < 0.45, `${name}: lying (head at ${J.Head[1].toFixed(2)} m)`);
  }
});

test('keys: a held value stays exactly held between keys (planted feet do not drift), and IK lets go smoothly', () => {
  const tr = keyTracks([{ t: 0, a: [0, 0, 0], b: [1, 1, 1] }, { t: 0.2, a: [0, 0, 1] }, { t: 0.5, a: [0, 0, 1], b: null }, { t: 1, a: [0, 0, 3] }]);
  for (const t of [0.25, 0.3, 0.45]) assert.equal(sampleTracks(tr, t).a[2], 1);
  const w = [0, 0.25, 0.5].map((t) => sampleTracks(tr, t)['b.w']); assert.deepEqual([w[0], w[2]], [1, 0]); assert.ok(w[1] > 0 && w[1] < 1);
});

test('the rig in motions.gltf is its rest pose (not whichever clip baked last), so a library measures the rest hip height on it', async () => {
  const { json, poser } = await bakeP; poser.rest();
  for (const b of poser.order) {
    const n = json.nodes.find((x) => x.name === b.name);
    assert.ok(n.translation.every((v, i) => Math.abs(v - b.position.getComponent(i)) < 1e-5) && n.rotation.every((v, i) => Math.abs(v - b.quaternion.toArray()[i]) < 1e-5), `${b.name} in its rest pose`);
  }
  const lib = await readMotionLibrary(footballKit.motions.gltf, footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'))), { read });
  assert.ok(Math.abs(lib.restHipsY - hipHeight(poser.top)) < 1e-4, `restHipsY ${lib.restHipsY} = the rest rig's ${hipHeight(poser.top)}`);
});

test('foot contact windows: measured on the rig for every clip that stands; the run blend\'s loops step in phase with the sprint', async () => {
  const { meta } = await bakeP;
  for (const [n, c] of Object.entries(meta.clips)) {
    if (NO_CONTACT.includes(n)) { assert.equal(c.contact, undefined, `${n}: no windows`); continue; }
    for (const s of ['left', 'right']) {
      assert.ok(Array.isArray(c.contact?.[s]), `${n}: ${s} windows`);
      for (const w of c.contact[s]) assert.ok(w.length === 2 && w.every((x) => x >= 0 && x <= 1) && (c.loop || w[0] <= w[1]), `${n}: ${s} window ${w}`);
    }
  }
  for (const n of ['idle', 'stance2', 'stance3']) assert.deepEqual(meta.clips[n].contact, { left: [[0, 1]], right: [[0, 1]] }, `${n} stands on both feet`);
  const len = ([a, b]) => (b - a + 1) % 1 || 1;
  for (const n of ['walk', 'jog', 'run', 'sprint']) {
    const c = meta.clips[n].contact; assert.equal(c.left.length, 1, `${n}: one left stance`); assert.equal(c.right.length, 1, `${n}: one right stance`);
    for (const s of ['left', 'right']) assert.ok(len(c[s][0]) >= 0.1 && len(c[s][0]) <= 0.7, `${n}: ${s} stance ${len(c[s][0]).toFixed(2)} of the cycle`);
    const apart = (stanceMiddle(c.right) - stanceMiddle(c.left) + 1) % 1; assert.ok(Math.abs(apart - 0.5) < 0.1, `${n}: feet ${apart.toFixed(2)} of a cycle apart`);
  }
  assert.ok(meta.clips.walk.contact.left[0] && len(meta.clips.walk.contact.left[0]) > 0.45, 'a walk has both feet down for a while');
  const at = stanceMiddle(meta.clips[ALIGN.to].contact.left);
  for (const n of ALIGN.clips) {
    const c = meta.clips[n], off = Math.abs(((stanceMiddle(c.contact.left) - at + 1.5) % 1) - 0.5);
    assert.ok(off <= 1 / c.frames + 1e-3, `${n}: left mid-stance ${off.toFixed(3)} of a cycle from the sprint's`);
    assert.ok(Number.isInteger(c.shift), `${n}: shifted by whole frames (${c.shift})`);
  }
});

test('shiftLoop: the same cycle started k frames later, on the bake\'s frame grid', () => {
  const d = defs.find((x) => x.name === 'run'), n = d.frames, s = shiftLoop(d, 5);
  for (const k of [0, 3, n - 1]) assert.deepEqual(s.sample((k * d.duration) / n), d.sample((((k + 5) % n) * d.duration) / n));
  assert.equal(shiftLoop(d, 0), d); assert.equal(shiftLoop(d, n), d); assert.equal(s.info.shift, 5);
});

test('the committed motions.gltf, .bin and .json are exactly a fresh bake of the authored set, within the phone budget', async () => {
  const { json, bin, meta } = await bakeP;
  const dir = new URL('./', footballKit.motions.gltf);
  assert.equal(await readFile(new URL('motions.gltf', dir), 'utf8'), JSON.stringify(json), 'motions.gltf is stale: run node tools/football/motions.mjs');
  assert.deepEqual(new Uint8Array(await readFile(new URL('motions.bin', dir))), bin, 'motions.bin is stale');
  assert.equal(await readFile(new URL('motions.json', dir), 'utf8'), `${JSON.stringify(meta, null, 1)}\n`, 'motions.json is stale');
  assert.ok(bin.byteLength < 320 * 1024, `motions.bin ${(bin.byteLength / 1024).toFixed(0)} KB (phone budget 320 KB)`);
  // a bake is deterministic
  const again = await bakeFootballMotions(); assert.deepEqual(again.bin, bin);
});
