// Ways of walking by role and mood, on src/gaits.js: a soldier's march, an officer's stroll with his hands behind him, a
// waiter with a tray, a tired cook, a clerk in a hurry, an old man, a drunk, a hurt man's limp and a sneak. Each is a
// set of changes to the ordinary gait's numbers, plus what the arms do.
//
//   const lib2 = withGaitStyles(withGaits(lib, skeleton), skeleton)
//   setAction(m, 'limp', { speed: 0.8 })                  // GAIT_STYLE_NAMES; any speed, best near the style's own
//   setAction(m, 'march', { speed: 1.5, phase: 0 })       // soldiers in step: the same phase
//   setAction(m, walkFor('waiter'), { speed, phase: personPhase(id) })     // a crowd out of step
import { gaitClip, rigMetrics } from './gaits.js';
import { bakeInto, poserFor } from './motion_bake.js';

const TAU = 2 * Math.PI, wave = (p, at = 0) => Math.cos(TAU * (p - at));
/** Both hands (or one) held at a place that rides with the hips: [x, y over the hips, z]. */
const hold = (ch, S, p, pole, grip) => { ch[`hand${S}`] = [ch.hips[0] + p[0], ch.hips[1] + p[1], p[2]]; ch[`pole${S}`] = pole; if (grip != null) ch[`grip${S}`] = grip; };

export const GAIT_STYLES = {
  march: { speeds: [1.5], style: {
    cadence: 2.0, duty: 0.6, lean: -1.5, kneeSwing: 50, kneeLoad: 11, thighLift: 33, landPitch: 23, offPitch: -46, toeOut: 6, pelvisYaw: 3.5, chestYaw: 3, pelvisDrop: 2, sway: 0.01, width: 0.055,
    armFwd: 42, armBack: -26, armOut: 5, armIn: 4, elbowBack: 5, elbowFwd: 9, grip: 0.85, clavSwing: 3, head: [0, 0],
    over: (ch) => { ch.chest = [ch.chest[0] - 5, ch.chest[1], ch.chest[2]]; ch.neck = [ch.neck[0] + 5, ch.neck[1], 0]; ch.wristL = ch.wristR = [0, 0]; } } },
  stroll: { speeds: [0.95], style: {
    cadence: 1.55, toeOut: 14, lean: -1, sway: 0.026, chestYaw: 3, pelvisYaw: 5, width: 0.07,
    over: (ch, p) => { ch.chest = [ch.chest[0] - 5, ch.chest[1], ch.chest[2]]; ch.neck = [ch.neck[0] + 4, ch.neck[1], 0]; hold(ch, 'L', [0.045, -0.04, -0.175], [0.9, -0.1, -0.5], 0.55); hold(ch, 'R', [-0.045, -0.015, -0.19], [-0.9, -0.1, -0.5], 0.5); ch.clavL = ch.clavR = [0, -8]; } } },
  tray_walk: { speeds: [1.25], style: {
    bob: 0.55, sway: 0.01, chestYaw: 2, pelvisYaw: 4, pelvisDrop: 2.5, lean: 0, armFwd: 6, armBack: -10, elbowFwd: 18, thighLift: 25,
    over: (ch) => { ch.chest = [ch.chest[0] - 3, ch.chest[1], ch.chest[2]]; ch.neck = [ch.neck[0] + 3, ch.neck[1], 0]; hold(ch, 'L', [0.3, 0.42, 0.17], [0.35, -1, 0.05], 0.05); ch.palmL = [0.4, -0.25, 1, 0, 1, 0.2]; ch.girdle = 1; ch.clavL = [2, 2]; } } },
  tired: { speeds: [0.8], style: {
    cadence: 1.45, duty: 0.67, lean: 9, kneeSwing: 50, thighLift: 21, kneeLoad: 20, landPitch: 7, offPitch: -40, clear: 0.006, toeOut: 13, sway: 0.028, width: 0.08, chestYaw: 2, armFwd: 9, armBack: -5, armIn: 14, elbowBack: 12, elbowFwd: 18, head: [17, 0], crouch: -0.012,
    over: (ch, p) => { ch.clavL = [-4, 12]; ch.clavR = [-4, 12]; ch.head = [ch.head[0] + 2 * wave(2 * p), ch.head[1], 2 * wave(p)]; } } },
  hurry: { speeds: [1.9], style: {
    cadence: 2.45, duty: 0.57, lean: 8, thighLift: 28, armFwd: 20, armBack: -24, elbowBack: 52, elbowFwd: 68, armOut: 8, armIn: 16, sway: 0.01, chestYaw: 7, head: [3, 0] } },
  old: { speeds: [0.6], style: {
    cadence: 1.65, duty: 0.7, lean: 16, kneeSwing: 42, thighLift: 22, kneeLoad: 24, landPitch: 4, offPitch: -28, clear: 0.008, toeOut: 15, width: 0.09, sway: 0.03, crouch: -0.03, armFwd: 12, armBack: -2, elbowBack: 30, elbowFwd: 36, armOut: 9, head: [-2, 0],
    over: (ch) => { ch.clavL = [2, 10]; ch.clavR = [2, 10]; } } },
  drunk: { speeds: [0.75], style: {
    cadence: 1.4, duty: 0.66, lean: 3, width: 0.12, sway: 0.075, toeOut: 16, kneeSwing: 58, armOut: 20, armFwd: 16, armBack: -8, elbowBack: 26, elbowFwd: 40, chestYaw: 7, pelvisDrop: 5,
    over: (ch, p) => { ch.back = [ch.back[0] + 3 * wave(p, 0.35), ch.back[1], ch.back[2] - 6 * wave(p, 0.15)]; ch.neck = [6 + 4 * wave(p, 0.6), ch.neck[1], 5 * wave(p, 0.3)]; ch.head = [7, ch.head[1], 5 * wave(p, 0.3)]; } } },
  limp: { speeds: [0.7], style: {
    limp: 0.085, cadence: 1.35, duty: 0.66, lean: 7, kneeSwing: 40, thighLift: 21, kneeLoad: 14, landPitch: 8, offPitch: -34, sway: 0.03, width: 0.08, chestYaw: 3, armOut: 11, armFwd: 14, armBack: -8, elbowBack: 24, elbowFwd: 34, head: [6, 0],
    // the body tips over the sore right leg while it is down, one hand pressed to that thigh
    over: (ch, p) => { const k = Math.max(0, wave(p, 0.76)) ** 1.5; ch.pelvis = [ch.pelvis[0] + 3 * k, ch.pelvis[1], ch.pelvis[2] - 2 * k]; ch.back = [ch.back[0] + 5 * k, ch.back[1], ch.back[2] + 9 * k]; ch.neck = [ch.neck[0] - 3 * k, ch.neck[1], -6 * k]; hold(ch, 'R', [-0.19, -0.13, 0.1], [-0.8, 0.1, -0.7], 0.25); } } },
  sneak: { speeds: [0.75], style: {
    cadence: 1.3, duty: 0.64, crouch: -0.13, lean: 26, thighLift: 58, thighAt: 0.6, kneeSwing: 84, kneeAt: 0.42, kneeLoad: 30, kneeOff: 48, landPitch: -7, level: 0, offPitch: -44, clear: 0.05, width: 0.075, toeOut: 7, sway: 0.03, bob: 0.4, chestYaw: 5, pelvisYaw: 6,
    armFwd: 30, armBack: 4, armOut: 15, armIn: 18, elbowBack: 62, elbowFwd: 74, grip: 0.2, head: [2, 0], over: (ch) => { ch.clavL = [3, 9]; ch.clavR = [3, 9]; } } },
};
export const GAIT_STYLE_NAMES = Object.keys(GAIT_STYLES);

/** Who walks how: a role's usual way ('move' when it has none of its own). */
export const ROLE_WALKS = { soldier: 'march', guard: 'march', officer: 'stroll', general: 'stroll', waiter: 'tray_walk', cook: 'tired', clerk: 'hurry', old: 'old', drunk: 'drunk', injured: 'limp', sneak: 'sneak' };
export const walkFor = (role) => ROLE_WALKS[role] || 'move';
/** Where in the cycle this person starts (0..1, spread evenly by id), so a crowd never steps together. */
export const personPhase = (id) => (((Number(id) || [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7)) * 0.6180339887) % 1 + 1) % 1;

/** A motion library with the styles as actions of their own names (needs nothing but a rig: `names` picks some). */
export function withGaitStyles(lib, skeleton, names = GAIT_STYLE_NAMES) {
  names = names.filter((n) => !lib.table.actions[n]); if (!names.length) return lib;
  const M = rigMetrics(poserFor(skeleton)), defs = [], actions = {};
  for (const n of names) { const S = GAIT_STYLES[n], clips = S.speeds.map((v) => `style_${n}_${Math.round(v * 100)}`); S.speeds.forEach((v, k) => defs.push(gaitClip(clips[k], M, v, S.style))); actions[n] = { blend: clips, fade: 0.3, phase: 0.36 }; }
  return bakeInto(lib, skeleton, defs, actions, { group: 'Ways of walking' });
}
