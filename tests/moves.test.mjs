// Street moves from existing clips (src/moves.js, J's UAT #16): every action resolves to clips and actions that exist,
// hits pick the fall away from where they came from, and on a 1924 figure the vault clears MOVES.vaultMax, the crouch-walk
// carries the head lower than a walk, the drag-back keeps the drag's arms over backpedalling legs, and a slide into cover
// ends in a crouch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { readMotionLibrary, createMotion } from '../src/motion.js';
import { MOVES, MOVE_CLIPS, moveActions, withMoves, hitReaction, wallMove, wallClimb, climbName } from '../src/moves.js';
import { tailoredOutfit } from '../src/tailored.js';
import { uniforms } from '../kits/1924/uniforms.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const lib = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const dt = 1 / 60;
const fig = () => makeFigure(assets, { spec: { kind: 'character', values: {} }, outfit: tailoredOutfit(uniforms.fatigues.fatigues, { colors: uniforms.palettes.fatigues }), team: teamCache(), level: 0 });
const L = withMoves(lib, fig().skeleton);
const wp = (f, n) => f.skeleton.bones.find((b) => b.name === n).getWorldPosition(new THREE.Vector3());

test('withMoves: every move, its next and its upper action exist, over clips the library has; locomotion and takedowns come along', () => {
  const A = L.table.actions;
  for (const [name, a] of Object.entries(moveActions())) {
    assert.ok(A[name], name);
    for (const c of [a.clip, ...(a.blend || [])].filter(Boolean)) assert.ok(L.clips[c] && L.table.clips[c], `${name}: clip ${c}`);
    if (a.next) assert.ok(A[a.next], `${name} -> ${a.next}`);
    if (a.upper) assert.ok(A[a.upper], `${name} upper ${a.upper}`);
  }
  assert.ok(A.move && A.stand && A.drag, 'locomotion and takedowns added');
  assert.equal(withMoves(L, null).table.actions.vault.clip, 'hurdle', 'a library that has both sets is not baked again (no skeleton needed)');
  assert.throws(() => withMoves({ ...lib, clips: {} }, null), new RegExp(`no "${MOVE_CLIPS[0]}" clip`));
});

test('hitReaction: a light hit stumbles away; a hard one falls back from the front, forward from behind, away from the side', () => {
  const on = { x: 0, z: 0, heading: 0 }; // facing +z; +x is his left
  assert.equal(hitReaction({ x: 0, z: 2 }, on, { hard: true }), 'hit_fall_back');
  assert.equal(hitReaction({ x: 0, z: -2 }, on, { hard: true }), 'hit_fall_forward');
  assert.equal(hitReaction({ x: 2, z: 0 }, on, { hard: true }), 'hit_fall_right');
  assert.equal(hitReaction({ x: -2, z: 0 }, on, { hard: true }), 'hit_fall_left');
  assert.equal(hitReaction({ x: 2, z: 0.5 }, on), 'hit_stumble');
  assert.equal(hitReaction({ x: -2, z: 0.5 }, on), 'hit_stumble_l');
  assert.equal(hitReaction({ x: 2, z: 0 }, { x: 0, z: 0, heading: Math.PI / 2 }, { hard: true }), 'hit_fall_back', 'turned to face +x: the hit is ahead');
});

/** Play action at speed (m/s, always positive: the clip's own direction), the body moving forward, or back with dir -1. */
function run(action, speed, frames, each, dir = 1) {
  const f = fig(), m = createMotion(f, L, { facing: false }); let z = 0;
  for (let k = 0; k < frames; k++) { m.setAction(action, { speed, heading: 0 }); z += dir * speed * dt; f.root.position.set(0, f.ground, z); m.update(dt); f.root.updateMatrixWorld(true); each?.(f, m, k); }
  return { f, m };
}

test('vault: both feet come up past MOVES.vaultMax (the wall top it clears), then it runs on', () => {
  let clear = 0;
  const { m } = run('vault', 0, 70, (f) => { clear = Math.max(clear, Math.min(wp(f, 'LeftFoot').y, wp(f, 'RightFoot').y) - f.ground - 0.078); }); // soles: the ankle joint is 7.8 cm over the sole
  assert.ok(clear >= MOVES.vaultMax, `feet clear ${clear.toFixed(2)} m`);
  assert.equal(m.state.entries.at(-1).name, 'move');
});

test('crouch-walk: the head rides at least 10 cm lower than a walk at the same speed', () => {
  const head = (action) => { const ys = []; run(action, 0.8, 150, (f, m, k) => { if (k > 60) ys.push(wp(f, 'Head').y - f.ground); }); return ys.reduce((a, b) => a + b) / ys.length; };
  const walk = head('walk'), crouch = head('crouch_walk');
  assert.ok(walk - crouch >= 0.1, `walk ${walk.toFixed(2)} m, crouch-walk ${crouch.toFixed(2)} m`);
});

test('drag-back: the hands stay where the drag holds them; each foot lifts to step and is planted while the body goes back over it', () => {
  const r = { y: [], toe: [] };
  run('drag_back', 0.67, 200, (f, m, k) => { if (k > 60) { r.y.push(wp(f, 'LeftHand').y - f.ground); const t = wp(f, 'LeftToeBase'); r.toe.push([t.y - f.ground, t.z]); } }, -1);
  const drag = []; run('drag', 0, 120, (f, m, k) => { if (k > 60) drag.push(wp(f, 'LeftHand').y - f.ground); });
  const mean = (a) => a.reduce((x, y) => x + y) / a.length;
  assert.ok(Math.abs(mean(drag) - mean(r.y)) < 0.03, `hands at ${mean(r.y).toFixed(2)} m, the drag's ${mean(drag).toFixed(2)}`);
  const low = Math.min(...r.toe.map((t) => t[0])), lift = Math.max(...r.toe.map((t) => t[0])) - low;
  assert.ok(lift > 0.05, `the foot lifts ${lift.toFixed(3)} m to step`);
  // the stance (the toe in the lowest third of its heights): it barely moves in the world while the body goes back at 0.67 m/s
  const hs = r.toe.map((t) => t[0]).sort((a, b) => a - b), cut = hs[Math.floor(hs.length / 3)], drift = [];
  for (let k = 1; k < r.toe.length; k++) if (r.toe[k][0] <= cut && r.toe[k - 1][0] <= cut) drift.push(Math.abs(r.toe[k][1] - r.toe[k - 1][1]) / dt);
  const md = drift.reduce((a, b) => a + b, 0) / drift.length;
  assert.ok(drift.length > 10 && md < 0.25, `a stance foot drifts ${md.toFixed(2)} m/s over ${drift.length} frames (the body moves 0.67)`);
});

test('slide into cover: down feet first, then up into a crouch', () => {
  // asked once, as a game does when the action changes: the slide hands over to the rise, the rise to the crouch
  const f = fig(), m = createMotion(f, L, { facing: false }); let low = Infinity;
  f.root.position.set(0, f.ground, 0); m.setAction('slide_cover');
  for (let k = 0; k < 360; k++) { m.update(dt); f.root.updateMatrixWorld(true); low = Math.min(low, wp(f, 'Hips').y - f.ground); }
  assert.ok(low < 0.4, `hips down to ${low.toFixed(2)} m`);
  assert.equal(m.state.entries.at(-1).name, 'crouch');
});

test('wallMove / wallClimb: low walls vault, a wall near a baked height climbs it, higher than any is null', () => {
  assert.equal(wallMove(MOVES.vaultMax).kind, 'vault');
  assert.equal(wallMove(1.85).action, 'climb_180');
  assert.equal(wallMove(MOVES.climb.heights.at(-1) + MOVES.climb.snap + 0.01), null);
  const c = wallClimb(2.2);
  assert.deepEqual(c, { action: 'climb_220', duration: MOVES.climb.duration, forward: MOVES.climb.face + MOVES.climb.onTop, up: 2.2, then: 'stand' });
  assert.equal(wallClimb(0.4), null, 'a vault is not a climb');
  for (const h of MOVES.climb.heights) assert.ok(L.table.actions[climbName(h)] && L.clips[climbName(h)], `climb ${h} baked`);
});

test('climb, every baked height: the hands hold the top edge while he hangs and pulls, no foot goes into the wall, and he ends standing on top where wallClimb says', () => {
  const K = MOVES.climb;
  for (const H of K.heights) {
    const f = fig(), m = createMotion(f, L, { facing: false }); f.root.position.set(0, f.ground, 0); m.setAction(climbName(H));
    const grip = [], frames = Math.round(K.duration / dt) + 20; let into = 0, worst = '';
    for (let k = 0; k < frames; k++) {
      m.update(dt); f.root.updateMatrixWorld(true); const t = k * dt;
      if (t > 0.72 && t < 1.3) for (const s of ['Left', 'Right']) { const w = wp(f, `${s}Hand`); grip.push(Math.hypot(w.y - f.ground - H, w.z - K.face)); }
      for (const n of ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot']) { const p = wp(f, n); if (p.y - f.ground < H - 0.02 && p.z - K.face > into) { into = p.z - K.face; worst = `${n} at ${(k * dt).toFixed(2)} s`; } }
    }
    const g = grip.sort((a, b) => a - b)[Math.floor(grip.length * 0.9)];
    assert.ok(g < 0.12, `${H} m: a wrist strays ${g.toFixed(2)} m from the top edge while hanging`);
    assert.ok(into < 0.04, `${H} m: a foot ${into.toFixed(2)} m into the wall (${worst})`);
    const end = { soles: Math.min(wp(f, 'LeftFoot').y, wp(f, 'RightFoot').y) - f.ground - 0.078, hips: wp(f, 'Hips') }, c = wallClimb(H);
    assert.ok(Math.abs(end.soles - c.up) < 0.04, `${H} m: soles end ${end.soles.toFixed(2)} m up`);
    assert.ok(Math.abs(end.hips.z - c.forward) < 0.08, `${H} m: hips end ${end.hips.z.toFixed(2)} m in, wallClimb says ${c.forward}`);
  }
});

test('climb: his head stays out of the wall and the knees bend forward (ahead of the hip-to-ankle line, as the pelvis faces) at every height and moment', () => {
  const v = () => new THREE.Vector3();
  for (const H of MOVES.climb.heights) {
    const f = fig(), m = createMotion(f, L, { facing: false }); f.root.position.set(0, f.ground, 0); m.setAction(climbName(H));
    for (let k = 0; k < Math.round(MOVES.climb.duration / dt); k++) {
      m.update(dt); f.root.updateMatrixWorld(true);
      const hd = wp(f, 'Head'); assert.ok(hd.y - f.ground > H || hd.z < MOVES.climb.face - 0.08, `${H} m: his head is in the wall at ${(k * dt).toFixed(2)} s`);
      const up = wp(f, 'LeftUpLeg').sub(wp(f, 'RightUpLeg')), trunk = wp(f, 'Neck').sub(wp(f, 'Hips')), ahead = v().crossVectors(up, trunk).normalize();
      for (const s of ['Left', 'Right']) { const h = wp(f, `${s}UpLeg`), a = wp(f, `${s}Foot`), knee = wp(f, `${s}Leg`).sub(v().addVectors(h, a).multiplyScalar(0.5)); assert.ok(knee.dot(ahead) > -0.05, `${H} m, ${s} knee ${(knee.dot(ahead) * 100).toFixed(0)} cm behind at ${(k * dt).toFixed(2)} s`); }
    }
  }
});

test('climb: no knee goes through the wall at any height, and the 1.4 m wall is a press (his hips never drop once his hands are on top)', () => {
  const K = MOVES.climb;
  for (const H of K.heights) {
    const f = fig(), m = createMotion(f, L, { facing: false }); f.root.position.set(0, f.ground, 0); m.setAction(climbName(H)); let low = 0;
    for (let k = 0; k * dt < K.duration; k++) {
      m.update(dt); f.root.updateMatrixWorld(true); const t = k * dt, y = wp(f, 'Hips').y;
      for (const n of ['LeftLeg', 'RightLeg']) { const p = wp(f, n); assert.ok(p.y - f.ground > H - 0.02 || p.z < K.face + 0.02, `${H} m: ${n} is ${(p.z - K.face).toFixed(2)} m into the wall at ${t.toFixed(2)} s`); }
      if (H < 1.6 && t > 0.7 && t < 1.4) { assert.ok(y > low - 0.01, `${H} m: his hips drop at ${t.toFixed(2)} s`); low = Math.max(low, y); }
    }
  }
});
