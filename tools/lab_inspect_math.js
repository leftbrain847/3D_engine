// The close-up lab's measuring part, ported from world_builder's character inspector (web/inspect/inspect_math.js):
// leg reads for a paused frame and flags over a clip. Pure (no three.js, no DOM), so node tests run it.
//
// Every measure is taken in the person's own frame: the root at the origin, facing +z, y up, metres. The centreline
// is the line of travel (x = 0 in that frame). `left` is +1 when the person's left hip is on +x, else -1.

/** Knobs for the lab's inspector. Change them here, not inline. */
export const INSPECT = {
  fps: 30, // one step of the frame buttons
  yawJump: 8, // degrees: a foot that turns more than this between two frames is flagged (the "click back out")
  latMin: 0.3, // a foot's side axis must lie at least this flat (its length on the floor) to read yaw from it
  crossMargin: 0, // m: a foot this far past the centreline (toward the other side) counts as crossing
  speeds: [1, 0.5, 0.25, 0.125],
  // the rig's leg joints (the engine's CMU-style rig)
  joints: { hips: 'Hips', lu: 'LeftUpLeg', ll: 'LeftLeg', lf: 'LeftFoot', lt: 'LeftToeBase', ru: 'RightUpLeg', rl: 'RightLeg', rf: 'RightFoot', rt: 'RightToeBase' },
  minorGrid: 0.1, majorGrid: 1, gridSize: 4, // m: the stage's floor grid (10 cm squares)
  colors: { left: 0x2ec5ff, right: 0xff4fa3, hips: 0xffe14d, knee: 0xff9b3d, foot: 0xff4d4d, xray: 0x33e0ff, minor: 0x8e9398, major: 0x5d6166, line: 0xf2b64e },
  xrayOpacity: 0.5,
  joint: 0.022, // m: radius of the joint markers on the skeleton overlay
  compareGap: 0.9, // m between the two figures in Masks: side by side
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const deg = (r) => (r * 180) / Math.PI;
const r1 = (v) => Math.round(v * 10) / 10 + 0; // + 0: no -0 in the readouts

/** Which side of x the person's left is: +1 or -1, from the hip joints (lu: left up-leg, ru: right). */
export const leftSide = (J) => (J.lu[0] >= J.ru[0] ? 1 : -1);

/**
 * One leg. hip, knee, ankle, toe: [x, y, z] (m, the person's frame). side: +1 for the leg on +x, -1 for the one on -x.
 * lat: the foot bone's sideways axis (its local x), optional. knee: how far it bends (deg, 0 = straight). yaw: the
 * foot's heading on the floor against the line of travel (deg, + = toes out), read from lat when given: at toe-off the
 * foot points almost straight down, and the ankle-to-toe line on the floor then swings wildly while the foot doesn't. off: the foot's middle from the centreline (cm, + = on its own side, - = past the middle).
 * kneeOut: the knee off the hip-ankle line, sideways (cm, + = out, - = in toward the other leg).
 */
export function legRead(hip, knee, ankle, toe, side, lat = null, C = INSPECT) {
  const th = sub(knee, hip), sh = sub(ankle, knee);
  const c = dot(th, sh) / ((len(th) * len(sh)) || 1);
  const bend = deg(Math.acos(Math.max(-1, Math.min(1, c))));
  let fx = toe[0] - ankle[0], fz = toe[2] - ankle[2];
  if (lat && Math.hypot(lat[0], lat[2]) > C.latMin) { fx = -lat[2]; fz = lat[0]; } // the floor direction 90 degrees round from the foot's side axis
  const yaw = deg(Math.atan2(fx * side, fz));
  const mid = [(ankle[0] + toe[0]) / 2, (ankle[1] + toe[1]) / 2, (ankle[2] + toe[2]) / 2];
  // the knee against the straight line from hip to ankle, at the knee's height along it
  const ha = sub(ankle, hip), k = dot(sub(knee, hip), ha) / (dot(ha, ha) || 1);
  const onLine = [hip[0] + ha[0] * k, hip[1] + ha[1] * k, hip[2] + ha[2] * k];
  return { knee: r1(bend), yaw: r1(yaw), off: r1(mid[0] * side * 100), kneeOut: r1((knee[0] - onLine[0]) * side * 100), x: mid[0] };
}

/**
 * Both legs and the hips for one frame. J: { hips, lu, ll, lf, lt, ru, rl, rf, rt } (joint positions), and optionally
 * lfx, rfx: each foot bone's sideways axis (a unit vector, same frame); lshoe, rshoe: each shoe's innermost point from
 * the centreline (m, + = on its own side). A foot can stay on its side while its shoe's inner edge is past the middle. Returns
 * { hip (cm above the floor), width (cm between the feet, sideways), L, R (legRead, with shoe: cm or null), cross (a
 * foot's middle past the centreline), shoeCross (a shoe's inner edge past it) }.
 */
export function readLegs(J, C = INSPECT) {
  const s = leftSide(J);
  const L = legRead(J.lu, J.ll, J.lf, J.lt ?? J.lf, s, J.lfx, C), R = legRead(J.ru, J.rl, J.rf, J.rt ?? J.rf, -s, J.rfx, C);
  const m = C.crossMargin * 100;
  L.shoe = J.lshoe == null ? null : r1(J.lshoe * 100); R.shoe = J.rshoe == null ? null : r1(J.rshoe * 100);
  return { hip: r1(J.hips[1] * 100), width: r1(Math.abs(L.x - R.x) * 100), L, R, cross: L.off < -m || R.off < -m, shoeCross: (L.shoe ?? 1) < -m || (R.shoe ?? 1) < -m };
}

/** The signed difference b - a between two angles in degrees, wrapped to (-180, 180]. */
export const angleDiff = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d <= -180) d += 360; return d; };

/**
 * Flags over a looping clip: reads[i] is readLegs of frame i. cross: frames with a foot past the centreline.
 * jump: frames whose foot yaw changed more than C.yawJump from the frame before (frame 0 against the last one, as the
 * loop wraps), with the leg and the change; shoe: frames where a shoe's inner edge is past the centreline.
 * Returns { cross: [i], jump: [{ f, leg, d }], shoe: [i] }.
 */
export function scanFlags(reads, C = INSPECT, loop = true) {
  const cross = [], jump = [], shoe = [];
  reads.forEach((r, i) => {
    if (r.cross) cross.push(i);
    if (r.shoeCross) shoe.push(i);
    const p = i ? reads[i - 1] : loop && reads.length > 1 ? reads[reads.length - 1] : null;
    if (!p) return;
    for (const leg of ['L', 'R']) { const d = angleDiff(p[leg].yaw, r[leg].yaw); if (Math.abs(d) > C.yawJump) jump.push({ f: i, leg, d: r1(d) }); }
  });
  return { cross, jump, shoe };
}

/** The flagged frame nearest after (dir +1) or before (dir -1) frame f, wrapping round; null when nothing is flagged. */
export function nextFlag(flags, f, n, dir) {
  const all = [...new Set([...flags.cross, ...flags.jump.map((j) => j.f)])].sort((a, b) => a - b);
  if (!all.length) return null;
  if (dir > 0) return all.find((x) => x > f) ?? all[0];
  return [...all].reverse().find((x) => x < f) ?? all[all.length - 1];
}
