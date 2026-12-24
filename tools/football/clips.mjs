// Two steps of the football bake (motions.mjs): a clip whose feet are footwork written out as dense keys, and the newer
// contact clips and the two get-ups (the heaviest) thinned to the keys an eye needs, so motions.bin stays inside its phone budget.
import { keyTracks, reduceKeys, sampleTracks } from '../../src/motion_author.js';

/** Which clips are thinned, and how far (degrees) a dropped key may be from the straight turn between its neighbours: a
 *  finger may be further off than the body (its joints move millimetres). The hips' position keeps every key's 2 mm. */
export const FINE_ENOUGH = { clips: /^(getup|getup_back|blown_|tk_hit|tk_drag|drag_carry|jn_|pile_on|bk_)/, body: 0.6, fingers: 8, finger: /Finger|Thumb/ };

/** The clip with only the keys it needs (FINE_ENOUGH). Its length is exact, and so are its ends, but for a finger that
 *  never moves further than the tolerance: that one keeps a single key. */
export function thinClip(clip, cfg = FINE_ENOUGH) {
  for (const t of clip.tracks) {
    if (!t.name.endsWith('.quaternion')) continue;
    const keep = reduceKeys(t.times, t.values, 4, cfg.finger.test(t.name) ? cfg.fingers : cfg.body), v = t.values, times = t.times;
    t.times = new Float32Array(keep.map((k) => times[k])); t.values = new Float32Array(keep.length * 4);
    keep.forEach((k, i) => { for (let c = 0; c < 4; c++) t.values[i * 4 + c] = v[k * 4 + c]; });
  }
  return clip;
}

/**
 * A keyed clip whose feet are functions of time ({ keys, feet: [L, R], rate }; each foot t -> { foot, sole }) written out
 * as dense keys, `rate` a second: the body from its sparse keys, the feet from their footwork.
 */
export function withFeet({ feet, rate, ...k }) {
  const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
  const n = Math.round(k.duration * rate), tracks = keyTracks(k.keys), keys = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * k.duration, at = k.loop && i === n ? 0 : t, ch = sampleTracks(tracks, at, { loop: !!k.loop, period: k.duration }), [L, R] = feet.map((f) => f(at));
    keys.push({ t: Math.round(t * 1e5) / 1e5, ...Object.fromEntries(Object.entries({ legs: 1, ankleL: [0, 0], ankleR: [0, 0], ...ch, footL: L.foot, footR: R.foot, soleL: L.sole, soleR: R.sole }).map(([c, v]) => [c, round(v)])) });
  }
  return { ...k, keys };
}
