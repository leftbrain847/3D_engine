// The siege kit's ram, ladder and ballista (kits/siege): their budgets, what stays tied to what, and that no act jumps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beastShape, poseWriter } from '../src/beast_rig.js';
import { SIEGE_KINDS, RAM, ram, LADDER, ladder, BALLISTA, ballista, ballistaNock } from '../kits/siege/index.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not within ${e} of ${b}`);
const close = (p, q, e, m) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= e, `${m}: ${p.map((v) => v.toFixed(3))} is not at ${q.map((v) => v.toFixed(3))}`);
const rig = (kind) => { const J = poseWriter(kind); kind.prepare?.(); return J; };
const posed = (kind, J, act, t, o = {}) => { const a = kind.acts[act]; J.reset(); kind.pose(J, { act, t, k: a.loop ? (t / a.seconds) % 1 : Math.min(1, t / a.seconds), speed: 0, dist: 0, age: t, seed: 1, vary: null, ...o }); J.solve(); return J; };
const point = (J, joint, x, y, z) => J.point(J.id[joint], x, y, z, [0, 0, 0]);
const anchor = (kind, J, name) => { const a = kind.anchors[name]; return point(J, a.joint, ...a.at); };
/**
 * The most any shown part moves in 1/60 s: four points a metre apart on each joint, through the act and on round the
 * loop. Wheels are left out unless they fall off (they follow the ground, not the clock), and so is a part that appears or disappears.
 */
function worstStep(kind, act, o = () => ({})) {
  const J = rig(kind), a = kind.acts[act], n = Math.round(a.seconds * 60) + (a.loop ? 2 : 0), probe = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]];
  let was = null, worst = 0, where = '';
  for (let i = 0; i <= n; i++) {
    posed(kind, J, act, i / 60, o(i / 60));
    const now = kind.joints.map((j, q) => ((/^wheel/.test(j.name) && act !== 'wreck') || J.p[q * 8 + 7] === 0 ? null : probe.map(([x, y, z]) => J.point(q, j.at[0] + x, j.at[1] + y, j.at[2] + z, [0, 0, 0]))));
    if (was) now.forEach((P, q) => P?.forEach((p, k) => { if (!was[q]) return; const d = Math.hypot(p[0] - was[q][k][0], p[1] - was[q][k][1], p[2] - was[q][k][2]); if (d > worst) { worst = d; where = `${kind.joints[q].name} at ${(i / 60).toFixed(2)} s`; } }));
    was = now;
  }
  return [worst, where];
}
/** limits: act -> metres a frame, each no more than the fastest thing that act is meant to do. */
function smooth(kind, limits, o) {
  assert.deepEqual(Object.keys(limits).sort(), Object.keys(kind.acts).sort(), `${kind.name}: a limit for every act`);
  for (const [act, max] of Object.entries(limits)) { const [d, where] = worstStep(kind, act, o?.[act]); assert.ok(d <= max, `${kind.name} ${act}: ${where} moved ${d.toFixed(3)} m in a frame (limit ${max})`); }
}

const MINE = [ram, ladder, ballista];
test('budgets: at most 7500 triangles near, 2600 in the middle, 500 far, each level under half the last', () => {
  for (const k of MINE) {
    assert.ok(SIEGE_KINDS.includes(k), `${k.name} is in the kit`);
    const n = [0, 1, 2].map((l) => beastShape(k, l).index.length / 3);
    assert.ok(n[0] <= 7500 && n[1] <= 2600 && n[2] <= 500 && n[1] < n[0] / 2 && n[2] < n[1] / 3, `${k.name}: ${n}`);
  }
});

test('ram: both ropes stay on the ridge beam and on the log in every act', () => {
  const J = rig(ram), L = RAM.hang, G = RAM.log;
  for (const [act, a] of Object.entries(ram.acts)) for (let t = 0; t <= a.seconds; t += 1 / 60) {
    posed(ram, J, act, t, { dist: t * 3 });
    for (const [rope, z] of [['rope_front', L.z], ['rope_back', -L.z]]) {
      close(point(J, rope, 0, 1, 0), point(J, 'ridge', 0, L.top, z), 0.02, `${act} ${t.toFixed(2)} ${rope} top`);
      close(point(J, rope, 0, 0, 0), point(J, 'log', 0, G.y + G.r, z), 0.02, `${act} ${t.toFixed(2)} ${rope} foot`);
    }
  }
});

test('ram: RAM.hit is when the head is furthest forward, well out past the shed, after a slow draw back', () => {
  const J = rig(ram), head = (t) => anchor(ram, posed(ram, J, 'swing', t), 'head')[2], D = ram.acts.swing.seconds;
  let best = -9, at = 0, low = 9, lowAt = 0;
  for (let t = 0; t < D; t += 1 / 600) { const z = head(t); if (z > best) { best = z; at = t; } if (z < low) { low = z; lowAt = t; } }
  near(at, RAM.hit, 1 / 60, 'furthest forward'); assert.ok(best > RAM.length / 2 + 1, `head reaches ${best}`);
  assert.ok(RAM.hit - lowAt < 0.7 && lowAt > 1, `slow back (${lowAt.toFixed(2)} s), fast forward`);
  for (let t = 0; t < 1; t += 0.1) near(anchor(ram, posed(ram, J, 'ready', t * 3), 'head')[2], head(0), 0.04, 'barely swaying');
});

test('ram: the crew stand on the ground inside the shed, and the wreck ends still', () => {
  const J = rig(ram); posed(ram, J, 'ready', 0);
  for (let i = 1; i <= 6; i++) { const p = anchor(ram, J, `crew_${i}`); assert.ok(p[1] === 0 && Math.abs(p[0]) < RAM.sill.x && Math.abs(p[0]) > RAM.log.r + 0.25 && Math.abs(p[2]) < RAM.length / 2); }
  const a = Float32Array.from(posed(ram, J, 'wreck', 2.2).p); posed(ram, J, 'wreck', 6); for (let i = 0; i < a.length; i++) near(J.p[i], a[i], 1e-4);
  assert.ok(point(J, 'roof_left', RAM.eave.x, RAM.eave.y, 0)[1] < 0.9 && point(J, 'roof_right', -RAM.eave.x, RAM.eave.y, 0)[1] > 1.2, 'one side of the roof down, the other still up');
  assert.ok(point(J, 'ridge', 0, RAM.ridge, 0)[1] < RAM.ridge - 0.9, 'the ridge has dropped');
  near(point(J, 'wheel_off', RAM.wheel.x, RAM.wheel.r, RAM.wheel.z)[1], 0.1, 0.02, 'the wheel lies flat on the ground');
});

test('ram: no act jumps', () => {
  // swing: the log covers 1.7 m in a third of a second and arrives fastest (about 10 m/s); wreck: beams and roof fall 2 m in a second
  smooth(ram, { ready: 0.01, swing: 0.2, roll: 0.02, wreck: 0.2 }, { roll: (t) => ({ dist: 3 * t }) });
});

/** The lowest point of a kind's near shape in a pose (a kind whose parts each ride one joint). */
function lowest(kind, J) {
  const S = beastShape(kind, 0); let low = 9;
  for (let i = 0; i < S.tone.length; i++) { const j = S.bone[i * 4]; if (J.p[j * 8 + 7] !== 0) low = Math.min(low, J.point(j, S.position[i * 3], S.position[i * 3 + 1], S.position[i * 3 + 2], [0, 0, 0])[1]); }
  return low;
}

test('ladder: stood up, its top is as high and as far forward as the config says, with the foot at the origin', () => {
  const J = rig(ladder);
  near(LADDER.height, LADDER.length * Math.sin(LADDER.lean * Math.PI / 180), 1e-9);
  for (const [act, t] of [['up', 0], ['raise', ladder.acts.raise.seconds], ['fall', 0]]) {
    posed(ladder, J, act, t);
    close(anchor(ladder, J, 'top'), [0, LADDER.height, LADDER.reach], 0.02, `${act} top`); close(anchor(ladder, J, 'foot'), [0, 0, 0], 0.02, `${act} foot`);
  }
});

test('ladder: carried level, planted and swung up from behind, and dropped flat where it came from', () => {
  const J = rig(ladder);
  posed(ladder, J, 'carry', 0);
  for (let i = 1; i <= 4; i++) { const p = anchor(ladder, J, `carry_${i}`); near(p[1], LADDER.carry.y, 0.1); // the poles sag between the hands
    assert.ok(p[2] < 0, 'behind the foot'); near(Math.abs(p[0]), LADDER.half, 1e-6); }
  near(anchor(ladder, J, 'top')[1], LADDER.carry.y, 0.02, 'level');
  const was = anchor(ladder, J, 'top'); close(anchor(ladder, posed(ladder, J, 'raise', 0), 'top'), was, 0.02, 'raise starts as carried');
  for (let t = 0.5; t <= 2.4; t += 0.05) { const p = anchor(ladder, posed(ladder, J, 'raise', t), 'foot'); assert.ok(p[0] === 0 && p[2] === 0 && p[1] >= 0 && p[1] <= LADDER.lying + 1e-6, `foot planted: ${p}`); } // its axis is half a rail up while it lies
  for (let t = 0; t <= 2.4; t += 1 / 60) assert.ok(anchor(ladder, posed(ladder, J, 'raise', t), 'top')[2] < LADDER.reach + 0.02, 'never through the wall');
  posed(ladder, J, 'fall', ladder.acts.fall.seconds); const top = anchor(ladder, J, 'top'); near(top[1], LADDER.lying, 0.02); near(top[2], -LADDER.length, 0.02);
  for (const [act, a] of Object.entries(ladder.acts)) for (let t = 0; t <= a.seconds; t += 0.05) assert.ok(lowest(ladder, posed(ladder, J, act, t, { dist: t * 2 })) > -0.1, `${act} ${t.toFixed(2)} goes into the ground`);
});

test('ladder: it bends under its weight, and one rail snaps when it lands', () => {
  const J = rig(ladder), mid = (act, t) => { posed(ladder, J, act, t); const m = point(J, 'flex_2', 0, LADDER.length / 2, 0), top = anchor(ladder, J, 'top'); return Math.hypot(m[1] - top[1] / 2, m[2] - top[2] / 2); };
  assert.ok(mid('up', 0) > 0.05 && mid('up', 0) < 0.2, `a little: ${mid('up', 0)}`);
  const gap = (t) => { posed(ladder, J, 'fall', t); const a = point(J, 'snap_low', -LADDER.half, LADDER.break.at, 0), b = point(J, 'snap_high', -LADDER.half, LADDER.break.at, 0), c = point(J, 'flex_2', -LADDER.half, LADDER.break.at, 0); return Math.min(Math.hypot(a[0] - c[0], a[2] - c[2]), Math.hypot(b[0] - c[0], b[2] - c[2])); };
  assert.ok(gap(LADDER.landed - 0.05) < 0.02, 'whole until it lands'); assert.ok(gap(ladder.acts.fall.seconds) > 0.2, 'broken after');
});

test('ladder: no act jumps', () => {
  // the head of a 7.5 m pole: walked up it sweeps at about 12 m/s, falling it lands at about 18 m/s
  smooth(ladder, { carry: 0.03, raise: 0.25, up: 0.001, fall: 0.32 }, { carry: (t) => ({ dist: 2 * t }) });
});

// where the string is tied: each arm's tip at rest, and the middle of the string on the slider as drawn
const AT = { y: BALLISTA.string.y, tip: BALLISTA.spring.x + BALLISTA.arm.length, z: BALLISTA.spring.z, nock: ballistaNock(BALLISTA.arm.drawn) };
const AIMS = [null, { pitch: 0.4, yaw: -0.45 }, { pitch: -0.2, yaw: 0.5 }];
const SIDES = [['string_left', 'arm_left', 1], ['string_right', 'arm_end', -1]];
const span = (J, part) => { const a = point(J, part, 0, 0, 0), b = point(J, part, 0, 1, 0); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };

test('ballista: the string runs arm tip to slider to arm tip in every act, however it is aimed, and keeps its length', () => {
  const J = rig(ballista), half = BALLISTA.spring.x + BALLISTA.arm.length * Math.cos(BALLISTA.arm.rest * Math.PI / 180);
  for (const vary of AIMS) for (const [act, a] of Object.entries(ballista.acts)) for (let t = 0; t <= a.seconds; t += 1 / 120) {
    posed(ballista, J, act, t, { vary, dist: t * 3 });
    for (const [string, arm, side] of SIDES) {
      close(point(J, string, 0, 0, 0), point(J, arm, side * AT.tip, AT.y, AT.z), 0.02, `${act} ${t.toFixed(2)} ${string} at the arm`);
      close(point(J, string, 0, 1, 0), point(J, 'slider', 0, AT.y, AT.nock), 0.02, `${act} ${t.toFixed(2)} ${string} at the slider`);
      if (act !== 'wreck') near(span(J, string), half, 0.02, `${act} ${t.toFixed(2)} ${string} length`);
    }
  }
});

test('ballista: loaded, shot, wound back and laid again, each act starting where the last one ends', () => {
  const J = rig(ballista), shown = () => J.p[J.id.bolt * 8 + 7] !== 0, nock = () => point(J, 'slider', 0, AT.y, AT.nock)[2];
  // where each joint is, but for the ones not shown in either pose (the claw lets the winch cord go as it shoots)
  const pose = (act, t) => { posed(ballista, J, act, t); return ballista.joints.map((q, j) => (J.p[j * 8 + 7] === 0 ? null : [J.P[j * 3], J.P[j * 3 + 1], J.P[j * 3 + 2]])); };
  const same = (p, q, what) => p.forEach((a, j) => { if (a && q[j]) close(a, q[j], 0.02, `${what}: ${ballista.joints[j].name}`); });
  posed(ballista, J, 'ready', 0); assert.ok(shown()); near(nock(), ballistaNock(BALLISTA.arm.drawn), 1e-4);
  posed(ballista, J, 'shoot', BALLISTA.release - 1e-3); assert.ok(shown(), 'the bolt rides the string'); near(nock(), ballistaNock(BALLISTA.arm.rest), 0.08);
  for (let t = BALLISTA.release; t <= ballista.acts.shoot.seconds; t += 0.02) { posed(ballista, J, 'shoot', t); assert.ok(!shown(), 'gone'); }
  posed(ballista, J, 'load', 0); assert.ok(!shown()); near(nock(), ballistaNock(BALLISTA.arm.rest), 1e-4);
  same(pose('shoot', 0), pose('ready', 0), 'shoot starts loaded'); same(pose('shoot', ballista.acts.shoot.seconds), pose('empty', 0), 'shoot ends empty');
  same(pose('load', 0), pose('empty', 0), 'load starts empty'); same(pose('load', ballista.acts.load.seconds), pose('ready', 0), 'load ends loaded');
});

test('ballista: aim turns the bolt, the crew stand behind, and nothing sinks into the ground', () => {
  const J = rig(ballista), along = (vary) => { posed(ballista, J, 'ready', 0, { vary }); const a = point(J, 'bolt', 0, AT.y, 0), b = point(J, 'bolt', 0, AT.y, 1); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
  close(along(null), [0, 0, 1], 1e-6, 'level and straight'); const d = along({ pitch: 0.3, yaw: 0.2 }); near(Math.asin(d[1]), 0.3, 1e-4); near(Math.atan2(d[0], d[2]), 0.2, 1e-4);
  posed(ballista, J, 'ready', 0); for (const n of ['crew_left', 'crew_right']) { const p = anchor(ballista, J, n); assert.ok(p[1] === 0 && p[2] < -1); }
  for (const [act, a] of Object.entries(ballista.acts)) for (let t = 0; t <= a.seconds; t += 0.05) assert.ok(lowest(ballista, posed(ballista, J, act, t)) > -0.08, `${act} ${t.toFixed(2)} goes into the ground`);
});

test('ballista: the wreck bursts one spring, snaps the other arm and drops a wheel flat', () => {
  const J = rig(ballista), S = BALLISTA.arm.snap * BALLISTA.arm.length + BALLISTA.spring.x, gap = () => { const a = point(J, 'arm_right', -S, AT.y, AT.z), b = point(J, 'arm_end', -S - 0.4, AT.y, AT.z), c = point(J, 'arm_right', -S - 0.4, AT.y, AT.z); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0 ? Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]) : 0; };
  posed(ballista, J, 'ready', 0); assert.ok(gap() < 1e-4);
  posed(ballista, J, 'wreck', ballista.acts.wreck.seconds); assert.ok(gap() > 0.25, 'the arm is snapped');
  const a = point(J, 'burst', 0.49, 1.79, AT.z), b = point(J, 'bow', 0.49, 1.79, AT.z); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.3, 'the frame has come apart');
  near(point(J, 'wheel_left', BALLISTA.wheel.x, BALLISTA.wheel.r, BALLISTA.wheel.z)[1], 0.1, 0.03, 'the wheel lies flat');
});

test('ballista: no act jumps', () => {
  // shoot: the string goes 1.5 m in BALLISTA.release (a tenth of a second), fastest at the end (30 m/s), and the head is at rest within a frame: that is the shot.
  // load: the winch turns twice (measured a metre off its axle, three times as far out as its handspikes reach); wreck: a wheel tips over in under a second
  smooth(ballista, { ready: 0.001, shoot: 0.55, load: 0.16, empty: 0.001, roll: 0.02, wreck: 0.16 }, { roll: (t) => ({ dist: 3 * t }) });
});
