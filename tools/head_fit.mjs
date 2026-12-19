// Fit a face's proportion sliders to a published norm (tools/head_measure.js HEAD_NORMS): start from a seeded face and
// move only the sliders that set each measurement, one at a time, keeping what brings the head nearer the norm.
// A small pull back toward the seed's own values keeps the face's character. Writes a character spec.
//   node tools/head_fit.mjs <norm> <seed> [--profile=...] [--age=..] [--body=skill] [--sex=female] [--hair=buzz] [--beard=clean] [--out=designs/heads/x.json]
// A female norm (HEAD_NORMS ids ending _f) draws the face as a woman (faces.js FACES.sexes.female) unless --sex says otherwise.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { faceSpec, FACES } from '../src/faces.js';
import { clampCharacter } from '../src/characters.js';
import { CHARACTER_CONTROLS } from '../src/character_controls.js';
import { footballKit, bodySpec } from '../kits/football/index.js';
import { measureHead, posedPositions, HEAD_NORMS, normScore } from './head_measure.js';

/** Which sliders set which measurement (the fitter moves only these). */
export const FIT = {
  controls: ['nose_length', 'nose_height', 'chin_length', 'jaw_drop', 'mouth_up', 'upper_lip_height', 'eye_spacing', 'eye_size', 'nose_width', 'nose_flare', 'mouth_width', 'head_width', 'jaw_width', 'nose_tip', 'nose_depth', 'chin_prominence', 'underbite', 'mouth_forward', 'mouth_height', 'upper_lip', 'lower_lip', 'ear_size', 'ear_height_scale', 'ear_depth'],
  steps: [1, 0.5, 0.25, 0.1, 0.04], limit: 1.2, pull: 0.04, rounds: 8,
  /** Every fitted slider stays within limit (past about 1.2 a face stops looking human), tighter here (a chin ledge, puckered lips). */
  limits: { chin_prominence: 0.9, underbite: 0.6, mouth_forward: 0.8, nose_tip: 0.8, upper_lip_height: 0.8, mouth_height: 0.8, upper_lip: 0.8, lower_lip: 0.8 },
  /** Skull, forehead, cheeks, brow ridge, lopsidedness, how far the ears stand out, and MakeHuman's whole-face blends, the nose's shape
   * (their proportions are measured here; the rest of them reads as creases and hollows up close): no norm here measures them, so a fitted head keeps only this share
   * of the seed's own values and stays near MakeHuman's average adult (a seed's extremes read as a cone skull, sunken cheeks or jug ears up
   * close). Controls the fitter also moves (head_width) start from the damped value. */
  unmeasured: ['head_width', 'head_height', 'head_depth', 'head_back', 'head_round', 'head_square', 'head_oval', 'head_triangle', 'head_inv_triangle', 'head_diamond', 'head_rect', 'forehead_height', 'forehead_slope', 'forehead_bulge', 'temples', 'ear_out', 'ear_angle', 'head_fat',
    'cheekbones', 'cheek_fullness', 'cheek_hollow', 'cheek_height', 'brow_ridge', 'eye_bags', 'asym_jaw', 'asym_cheek', 'asym_eyes', 'asym_nose', 'asym_mouth', 'asym_ears',
    'face_african', 'face_european', 'face_asian',
    'nose_bridge', 'nose_mid', 'nose_greek', 'nose_base', 'nose_tip_width', 'nose_volume', 'nose_forward', 'nose_hump', 'nose_curve'],
  keep: 0.3,
};

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

/**
 * from: a fitted spec to start from as is (no reseeding or damping), so a refit after a new measure keeps the face;
 * only: the controls to move (default FIT.controls).
 */
export async function fitHead({ norm, seed, profile, age, body = 'skill', sex, choices = {}, from, only = FIT.controls }, log = () => {}) {
  // the full morph set too: the masculine-to-feminine macro lives there
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });
  const N = HEAD_NORMS[norm]; if (!N) throw new Error(`no norm ${norm}`);
  sex ||= /_f$/.test(norm) ? 'female' : undefined;
  const f = faceSpec(seed, { build: body, sex, ...(profile ? { profile } : {}), ...(age ? { age } : {}) }), b = bodySpec(body);
  const values = { ...(b.values || {}), ...f.values };
  // the unmeasured sliders keep FIT.keep of the seed's own value; a sex profile's shift (FACES.sexes) is kept whole
  const shift = FACES.sexes?.[sex]?.face || {};
  for (const k of FIT.unmeasured) if (k in values) values[k] = +((shift[k] || 0) + (values[k] - (shift[k] || 0)) * FIT.keep).toFixed(3);
  for (const k of FIT.controls) if (k in values) { const lim = FIT.limits[k] ?? FIT.limit; values[k] = Math.max(-lim, Math.min(lim, values[k])); }
  let spec = from || clampCharacter({ ...f, values, colors: { ...(b.colors || {}), ...f.colors }, choices: { ...(b.choices || {}), ...f.choices, ...choices } }, CHARACTER_CONTROLS);
  const v0 = { ...spec.values };
  const measure = (s) => {
    const F = makeFigure(assets, { spec: s, face: s }); F.root.updateMatrixWorld(true);
    const m = measureHead(posedPositions(F.meshes.body, F.root), assets.morphs); F.dispose(); assets.cache.clear(); return m;
  };
  const cost = (s) => { const m = measure(s), sc = normScore(m, N); let c = Object.values(sc.z).reduce((t, z) => t + z * z, 0); for (const k of FIT.controls) c += FIT.pull * ((s.values[k] || 0) - (v0[k] || 0)) ** 2; return { c, m, sc }; };
  let cur = cost(spec); log(`start rms ${cur.sc.rms}`);
  for (let round = 0; round < FIT.rounds; round++) for (const st of FIT.steps) for (const k of only) for (const dir of [1, -1]) {
    const v = (spec.values[k] || 0) + dir * st; if (Math.abs(v) > (FIT.limits[k] ?? FIT.limit)) continue;
    const s2 = { ...spec, values: { ...spec.values, [k]: +v.toFixed(3) } }, c2 = cost(s2);
    if (c2.c < cur.c) { spec = s2; cur = c2; }
  }
  log(`end rms ${cur.sc.rms}`);
  const { at, ...m } = cur.m;
  return { spec: { ...spec, id: `head_${norm}_${seed}` }, measures: m, score: cur.sc, norm: N.label, normId: norm };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [norm, seed] = process.argv.slice(2), opt = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, '').split('=')));
  const choices = Object.fromEntries(['hair', 'beard', 'brows'].filter((k) => opt[k]).map((k) => [k, opt[k]]));
  const r = await fitHead({ norm, seed: +seed, profile: opt.profile, age: opt.age ? +opt.age : undefined, body: opt.body, sex: opt.sex, choices }, (x) => console.error(x));
  r.made = `node tools/head_fit.mjs ${process.argv.slice(2).filter((a) => !a.startsWith('--out=')).join(' ')}`;
  if (opt.out) { await mkdir(dirname(opt.out), { recursive: true }); await writeFile(opt.out, JSON.stringify(r, null, 2) + '\n'); }
  console.log(JSON.stringify({ measures: r.measures, score: r.score }));
}
