// The townsfolk's, captain's and banner carrier's motions, written for the engine's poser and baked by bake.mjs. Beside
// the body's channels each pose says what the gear does:
//   wpn [x, y, z]   the right fist turns to hold its piece this way (absent: the hand hangs as posed)
//   shd, shdUp      the left fist's shield faces and stands this way (absent: the hand hangs as posed)
//   pole [x, y, z]  the way the banner pole stands (else shdUp)
//   tool / load     > 0.5: the mallet / the load on the shoulder shows
//   wind, phase, wave   the flag: flowing back 0..1, the ripple's clock (rad) and its size
//   drop, lie       as the soldiers
import { keyedClip } from '../../src/motion_author.js';
import { gait } from '../../src/gaits.js';
import { clips as soldierClips } from '../castle_soldiers/poses.js';

export const PEOPLE_POSES = {
  seconds: { idle: 1.5, hammer: 1.2, cheer: 1.07, rally: 1.1, jab: 0.93, wave: 1.1, guard: 1.8, stroke: 0.93 },
  walk: 1.3,
  flee: 3.6,
  // short steps with little knee lift or backswing: a long skirt has to go round them
  skirted: { thighLift: 24, kneeSwing: 40, ahead: 0.55 },
};
const foot = (x, z, lift = 0) => [x, 0.078 + lift, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const TAU = 2 * Math.PI;

/** Standing easy: weight a little on one leg, arms loose. */
const STAND = {
  hips: [0.055, 0.962, 0], pelvis: [0, 0, -5], back: [2, 0, 3], spine: [1, 0, 1], chest: [0, 0, 0], neck: [0, 0, 0], head: [2, 0, 0],
  clavL: [0, 0], clavR: [0, 0], footL: foot(0.13, 0.04), footR: foot(-0.14, -0.03), soleL: [0, 10, 1], soleR: [0, -14, 1], kneeL: 6, kneeR: 6, legs: 1,
  handL: [0.29, 0.91, 0.07], poleL: [0.6, -0.2, -0.8], handR: [-0.29, 0.91, 0.07], poleR: [-0.6, -0.2, -0.8], gripL: 0.5, gripR: 0.5,
  tool: 0, load: 0, drop: 0, lie: 0,
};

/** A keyed clip from a base pose and [[t, changes], ...]; loop: it comes back to the base. */
function keyed(name, base, duration, list, o = {}) {
  const keys = [[0, {}], ...list, [duration, {}]].map(([t, c]) => ({ t, ...base, ...c }));
  return { ...keyedClip({ name, duration, keys, loop: !!o.loop }), ...o };
}

function idles() {
  const D = PEOPLE_POSES.seconds.idle;
  // looking about: weight goes over, the head dwells at each side
  const look = { name: 'idle_look', loop: true, duration: D, speed: 0, sample: (t) => {
    const a = (TAU * t) / D, s = Math.sin(a), up = 0.5 - 0.5 * Math.cos(2 * a), l = Math.tanh(2.8 * Math.sin(a + 0.6)) / Math.tanh(2.8);
    return { ...STAND, hips: add(STAND.hips, [0.06 * s, -0.012 * up - 0.008 * Math.abs(s), 0.01 * Math.cos(a)]), pelvis: [0, 5 * s, -4 * s], chest: [-2.5 * up, 9 * Math.sin(a + 0.9), 3 * s], neck: [0, 18 * l, 0], head: [2 + 2 * up, 26 * l, 4 * l],
      handL: add(STAND.handL, [0.02 * s, 0.02 * up, 0.04 * Math.sin(a + 2)]), handR: add(STAND.handR, [0.02 * s, 0.02 * up, 0.04 * Math.sin(a + 1)]) };
  } };
  // scratches his head, the other hand on the hip
  const hip = { handL: [0.24, 1.07, 0.02], poleL: [1, 0, -0.5] };
  const up = { handR: [-0.15, 1.83, 0.02], poleR: [-1, 0.1, 0.1], head: [14, -12, -16], neck: [6, 0, -6], chest: [0, -4, -3], hips: [0.06, 0.955, 0], pelvis: [0, 0, -5], ...hip };
  const scratch = (d) => ({ ...up, handR: add(up.handR, [d, -Math.abs(d) * 0.4, d * 0.7]), head: [14 + d * 90, -12 + d * 110, -16 - d * 60] });
  return [look, keyed('idle_scratch', STAND, D, [[0.24, { handR: [-0.38, 1.34, 0.2], poleR: [-1, -0.2, -0.2], ...hip }], [0.5, up], [0.64, scratch(0.09)], [0.8, scratch(-0.07)], [0.96, scratch(0.09)], [1.08, up], [1.32, { handR: [-0.36, 1.2, 0.22], head: [0, 14, 4], ...hip, hips: [0.04, 0.962, 0] }]], { loop: true, speed: 0 })];
}

/** Walking or running: the engine's gait, the arms left to it or taken up (arms(c, c2) -> channels, hands off the hips). */
function travel(name, M, v, style, arms) {
  const G = gait(M, v, style), D = G.T;
  return { name, loop: true, duration: D, speed: v, sample: (t) => {
    const u = (((t / D) % 1) + 1) % 1, { _stance, ...ch } = G.pose(u); void _stance;
    const p = TAU * u, h = ch.hips, a = arms ? arms(Math.cos(p), Math.cos(2 * p)) : {};
    for (const n of ['handL', 'handR']) if (a[n]) a[n] = add(a[n], [h[0], h[1] - 1, h[2]]);
    return { ...ch, legs: 1, gripL: 0.5, gripR: 0.5, tool: 0, load: 0, drop: 0, lie: 0, ...a };
  } };
}

function work(M) {
  const S = PEOPLE_POSES.seconds, P = PEOPLE_POSES;
  // the load rides the left shoulder, that hand up to steady it, the other arm swinging wide against the weight
  const carry = travel('carry', M, P.walk * 0.92, { lean: 6, crouch: -0.02, ...P.skirted }, (c, c2) => ({ load: 1, handL: [0.27, 1.55 + 0.012 * c2, 0.2], poleL: [0.7, -1, 0.1], handR: [-0.33, 0.95 + 0.01 * c2, 0.06 - 0.2 * c], poleR: [-0.7, -0.2, -0.7] }));
  // hammering waist-high work: the hips turn away as the mallet goes up, then drive round and down before the arm arrives
  const base = { ...STAND, tool: 1, hips: [0, 0.92, 0], pelvis: [6, -10, 0], back: [9, 0, 0], spine: [6, 0, 0], head: [14, 6, 0], neck: [6, 4, 0], footL: foot(0.17, 0.2), footR: foot(-0.19, -0.14), soleR: [0, -34, 1], kneeL: 16,
    handL: [0.14, 1.0, 0.42], poleL: [1, -0.3, -0.3], gripL: 1, gripR: 1, handR: [-0.24, 1.08, 0.34], poleR: [-0.8, -0.4, -0.5], wpn: [0.2, 0.5, 0.85] };
  const hammer = keyed('hammer', base, S.hammer, [
    [0.26, { hips: [-0.04, 0.955, -0.05], pelvis: [0, -26, 0], back: [-4, -8, 0], spine: [-4, -6, 0], chest: [-8, -12, 0], head: [6, 24, 0], neck: [0, 12, 0], handR: [-0.42, 1.55, 0.06], poleR: [-1, -0.2, -0.3], wpn: [-0.1, 0.95, -0.2] }],
    [0.44, { hips: [-0.05, 0.965, -0.06], pelvis: [-2, -30, 0], back: [-8, -10, 0], spine: [-6, -8, 0], chest: [-10, -14, 0], head: [4, 26, 0], handR: [-0.38, 1.76, -0.04], poleR: [-1, 0.1, -0.2], wpn: [-0.1, 0.45, -0.9] }],
    // the hips go first, then the mallet comes down fast to knee height, strikes, and bounces
    [0.53, { hips: [0.01, 0.9, 0.04], pelvis: [8, 2, 0], back: [8, -4, 0], chest: [-2, -6, 0], handR: [-0.34, 1.6, 0.24], wpn: [0, 0.9, 0.5] }],
    [0.64, { hips: [0.03, 0.74, 0.04], pelvis: [24, 12, 0], back: [28, 8, 0], spine: [18, 6, 0], chest: [12, 10, 0], head: [-8, -8, 0], handL: [0.2, 0.86, 0.34], handR: [-0.1, 0.7, 0.6], poleR: [-1, -0.2, -0.3], wpn: [0.15, -0.65, 0.75] }],
    [0.73, { hips: [0.03, 0.77, 0.04], pelvis: [20, 11, 0], back: [24, 7, 0], spine: [15, 5, 0], chest: [10, 9, 0], head: [-4, -8, 0], handL: [0.19, 0.9, 0.36], handR: [-0.11, 0.86, 0.57], wpn: [0.15, -0.25, 1] }],
    [0.84, { hips: [0.02, 0.76, 0.04], pelvis: [22, 11, 0], back: [26, 7, 0], spine: [16, 5, 0], chest: [11, 9, 0], head: [-4, -6, 0], handL: [0.19, 0.89, 0.36], handR: [-0.11, 0.76, 0.6], wpn: [0.15, -0.55, 0.85] }],
  ], { loop: true, speed: 0, strike: 0.64 });
  // cheering: both arms up, two small hops
  const V = { ...STAND, gripL: 1, gripR: 1, handL: [0.36, 1.92, 0.12], handR: [-0.36, 1.92, 0.12], poleL: [1, -0.3, 0], poleR: [-1, -0.3, 0], head: [-14, 0, 0], neck: [-8, 0, 0], chest: [-8, 0, 0], back: [-3, 0, 0], clavL: [14, 0], clavR: [14, 0] };
  const crouch = { hips: [0, 0.88, 0], handL: [0.4, 1.66, 0.16], handR: [-0.4, 1.66, 0.16] };
  const hop = { hips: [0, 1.07, 0], footL: foot(0.14, 0.03, 0.13), footR: foot(-0.15, -0.03, 0.11), handL: [0.27, 2.16, 0.08], handR: [-0.27, 2.16, 0.08] };
  const h = S.cheer / 2;
  const cheer = keyed('cheer', { ...V, ...crouch }, S.cheer, [[h * 0.4, hop], [h * 0.8, {}], [h, {}], [h * 1.4, { ...hop, chest: [-8, 10, 0], head: [-14, 10, 0] }], [h * 1.8, {}]], { loop: true, speed: 0 });
  // fleeing: leaning into it, arms flung high and wide as they pump, a look back over the shoulder
  const run = travel('flee', M, P.flee, { lean: 13, thighLift: 30, kneeSwing: 46, ahead: 0.56 }, (c, c2) => ({ gripL: 0.2, gripR: 0.2, handL: [0.33, 1.17 + 0.14 * c + 0.02 * c2, 0.16 - 0.27 * c], handR: [-0.33, 1.17 - 0.14 * c + 0.02 * c2, 0.16 + 0.27 * c], poleL: [0.8, -0.6, -0.2], poleR: [-0.8, -0.6, -0.2] }));
  return [carry, hammer, cheer, run];
}

/** The banner's and captain's own strokes. SHARED: the soldiers' sword guard (their READY with the sword). */
function officers(M) {
  const S = PEOPLE_POSES.seconds, sc = soldierClips(M);
  const guard = sc.hold_sword.sample(0);
  const wind = (c, w, waves, D, size = 1) => ({ ...c, sample: (t) => ({ ...c.sample(t), wind: w, phase: (TAU * waves * t) / D, wave: size }) });
  const lean = (c, pole) => ({ ...c, sample: (t) => ({ pole, ...c.sample(t) }) });
  // a man this much larger must lie flatter: the raised knee put down, the face turned less up
  const flat = { down_back: { pelvis: [-94, -5, 0], footL: foot(0.26, 0.24), footR: foot(-0.2, 0.2), kneeL: 6, kneeR: 8, legL: [-3, 10, 10], legR: [-4, 12, 18], head: [-14, 60, 0], neck: [-8, 26, 0], armL: [-6, 56, 0], armR: [-6, 52, 0], elbowL: [8, 0], elbowR: [10, 0] }, down_front: { head: [6, 36, 0], neck: [-6, 26, 0], legL: [2, 10, 20], kneeL: 8 } };
  const settle = (c, name) => ({ ...c, name, sample: (t) => {
    const ch = { ...c.sample(t) }, x = Math.min(1, Math.max(0, (t - 0.4) / 0.45)), k = x * x * (3 - 2 * x);
    for (const [n, to] of Object.entries(flat[name])) if (ch[n] != null) ch[n] = Array.isArray(to) ? to.map((v, i) => ch[n][i] + (v - ch[n][i]) * k) : ch[n] + (to - ch[n]) * k;
    return ch;
  } });
  const shared = [
    wind({ ...sc.hold_sword, name: 'guard', duration: S.guard, sample: (t) => sc.hold_sword.sample((t * sc.hold_sword.duration) / S.guard) }, 0.06, 1, S.guard, 0.45),
    wind({ ...sc.march, name: 'advance' }, 0.45, 2, sc.march.duration),
    wind(lean({ ...sc.run, name: 'charge' }, [0, 1, -0.16]), 0.95, 2, sc.run.duration, 0.85),
    wind({ ...sc.hit, name: 'struck' }, 0.3, 1, sc.hit.duration),
    ...['fall_back', 'fall_front'].map((n) => wind(settle(sc[n], n.replace('fall', 'down')), 0.1, 1, sc[n].duration, 0.3)),
  ];
  // the captain's rally: the sword thrust twice to the sky, the shield flung out, head up and shouting
  const up = { hips: [0, 0.975, 0.02], pelvis: [0, -8, 0], back: [-4, 0, 0], chest: [-9, 4, 0], neck: [-8, 6, 0], head: [-14, 10, 0], handR: [-0.3, 2.06, 0.12], poleR: [-1, 0, -0.2], wpn: [-0.06, 1, 0.12], handL: [0.44, 1.18, 0.24], shd: [0.5, 0, 0.86] };
  const low = { ...up, hips: [0, 0.915, 0], chest: [0, -8, 0], head: [-4, 14, 0], handR: [-0.4, 1.62, 0.1], wpn: [-0.1, 1, -0.1] };
  const rally = keyed('rally', guard, S.rally, [[0.22, low], [0.44, up], [0.62, { ...low, chest: [0, 12, 0], head: [-6, -18, 0] }], [0.76, { ...up, chest: [-9, 14, 0], head: [-14, -14, 0] }], [0.9, up]], { loop: true, speed: 0 });
  // the banner's jab: the pole swung down two handed and driven point first
  const hold = { ...guard, handR: [-0.1, 0.98, 0.26], wpn: [0, 1, 0], pole: [0, 1, 0] };
  const jab = keyed('jab', hold, S.jab, [
    [0.27, { hips: [-0.03, 0.92, -0.09], pelvis: [2, -30, 0], chest: [-4, -16, 0], neck: [0, 22, 0], head: [2, 26, 0], handL: [0.06, 1.3, 0.12], handR: [-0.28, 1.2, -0.26], pole: [0.04, 0.75, 0.7] }],
    [0.45, { footL: foot(0.23, 0.62), footR: foot(-0.27, -0.27), soleR: [-18, -48, 1], hips: [0, 0.87, 0.17], pelvis: [8, 4, 0], back: [9, 4, 0], chest: [8, 16, 0], neck: [-6, -6, 0], handL: [0.02, 1.24, 0.66], handR: [-0.2, 1.18, 0.24], pole: [0.02, 0.42, 0.9] }],
    [0.59, { footL: foot(0.23, 0.62), footR: foot(-0.27, -0.27), soleR: [-18, -48, 1], hips: [0, 0.87, 0.18], pelvis: [8, 5, 0], back: [9, 4, 0], chest: [9, 17, 0], handL: [0.02, 1.21, 0.67], handR: [-0.2, 1.15, 0.25], pole: [0.02, 0.38, 0.92] }],
  ], { strike: 0.45 });
  // the banner waved: both hands on the pole, swung high from side to side, the hips carrying it
  const D = S.wave;
  const waving = { name: 'wave', loop: true, duration: D, speed: 0, sample: (t) => {
    const a = (TAU * t) / D, s = Math.sin(a), hand = [0.02 + 0.2 * s, 1.5 + 0.05 * Math.cos(2 * a), 0.3], dir = V(0.55 * s, 1, 0.05);
    return { ...guard, hips: [0.07 * s, 0.955 - 0.02 * Math.abs(s), 0], pelvis: [0, 8 * s, -4 * s], chest: [-7, 14 * s, 8 * s], neck: [-6, 0, 0], head: [-14, -8 * s, 0], handL: hand, handR: add(hand, dir.map((x) => -0.36 * x)), poleL: [0.9, -0.6, -0.1], poleR: [-0.9, -0.5, -0.2], shdUp: dir, pole: dir, wpn: dir, wind: 0.75 - 0.25 * Math.abs(s), phase: 2 * a, wave: 1.25 };
  } };
  const strokes = ['sword_chop', 'sword_slash', 'sword_stab'].map((n) => {
    const c = sc[n], k = c.duration / S.stroke;
    return wind({ ...c, duration: S.stroke, strike: +(c.strike / k).toFixed(3), sample: (t) => c.sample(t * k) }, 0.25, 1, S.stroke, 0.5);
  });
  // the officers hold their heads up, so helm and crest show
  const proud = (c) => (c.name.startsWith('down') ? c : { ...c, sample: (t) => { const ch = c.sample(t); return { ...ch, head: ch.head.map((x) => x * 0.25), neck: ch.neck.map((x) => x * 0.4) }; } });
  return [...shared, ...strokes, wind(rally, 0.2, 1, S.rally), wind(jab, 0.5, 1, S.jab), waving].map(proud);
}
const V = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };

export function clips(M) {
  const sc = soldierClips(M);
  const walk = travel('walk', M, PEOPLE_POSES.walk, PEOPLE_POSES.skirted);
  // townsfolk are knocked and fall as the soldiers do, with nothing in their hands, from their own easy stand rather than
  // the soldiers' guard (`ends`: and back to it)
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const straight = { drop_back: { footL: foot(0.26, 0.24), footR: foot(-0.2, 0.2), kneeL: 6, kneeR: 8, legL: [8, 10, 10], legR: [4, 12, 18] }, drop_side: { footL: foot(0.55, -0.05), footR: foot(0.55, 0.1), kneeL: 10, kneeR: 6, legL: [10, -4, 12], legR: [6,  2, 14] } };
  const bare = (c, name, ends) => ({ ...c, name, sample: (t) => {
    const { wpn, shd, shdUp, ...ch } = c.sample(t); void wpn; void shd; void shdUp;
    const own = Math.max(1 - ease(t / 0.16), ends ? 1 - ease((c.duration - t) / 0.16) : 0);
    for (const n of Object.keys(ch)) if (Array.isArray(ch[n]) && Array.isArray(STAND[n])) ch[n] = ch[n].map((x, i) => x + ((STAND[n][i] ?? 0) - x) * own);
    const end = straight[name], k = ease((t - 0.2) / 0.5);
    if (end) for (const [n, to] of Object.entries(end)) if (ch[n] != null) ch[n] = Array.isArray(to) ? to.map((x, i) => ch[n][i] + (x - ch[n][i]) * k) : ch[n] + (to - ch[n]) * k;
    return { ...ch, gripL: 0.3, gripR: 0.3, tool: 0, load: 0 };
  } });
  const list = [...idles(), walk, ...work(M), bare(sc.hit, 'flinch', true), bare(sc.fall_back, 'drop_back'), bare(sc.fall_side, 'drop_side'), ...officers(M)];
  return Object.fromEntries(list.map((c) => [c.name, c]));
}

const town = { hold: ['idle_look', 'idle_look', 'idle_look', 'idle_scratch'], idle: ['idle_look', 'idle_look', 'idle_look', 'idle_scratch'], march: ['walk'], walk: ['walk'], carry: ['carry'], hammer: ['hammer'], attack: ['hammer'], cheer: ['cheer'], run: ['flee'], hit: ['flinch'], fall: ['drop_back', 'drop_side'] };
const officer = { hold: ['guard'], idle: ['guard'], march: ['advance'], walk: ['advance'], run: ['charge'], hit: ['struck'], fall: ['down_back', 'down_front'] };
/** Which clips each kind plays for each action. */
export const ACTIONS = {
  worker: town,
  woman: town,
  captain: { ...officer, attack: ['sword_chop', 'sword_slash', 'sword_stab'], cheer: ['rally'] },
  banner: { ...officer, attack: ['jab'], cheer: ['wave'] },
};
