// The close-up lab's settings and URL state (pure: no three.js, no DOM), so a view can be shared as a link, compared
// later and checked in node tests. closeup_lab.js reads LAB and turns a state into a scene.
//
// A state is a flat object of short keys; every key has a default, so an empty query is a valid view and a link made
// before a key existed still opens. Lenses are real focal lengths on a full-frame camera (85 mm is a portrait lens),
// because "looks like a photo" is judged against photos taken with real lenses.

import { uniforms } from '../kits/1924/uniforms.js';
import { staff } from '../kits/1924/staff.js';

export const LAB = {
  // camera framings: aim at a point on the figure (by bone), at a distance chosen so the subject fills the frame
  // the inspector's whole-body views first (yaw: degrees round from the front, toward their left), then close framings
  cameras: {
    front: { label: 'Front', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, group: 'view' },
    back: { label: 'Back', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, yaw: 180, group: 'view' },
    left: { label: 'Left', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, yaw: 90, group: 'view' },
    right: { label: 'Right', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, yaw: -90, group: 'view' },
    top: { label: 'Top', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, tilt: 89, group: 'view' },
    three: { label: '¾', bone: 'hips', up: 0.0, fill: 2.1, mm: 50, yaw: 45, tilt: 15, group: 'view' },
    body: { label: 'Full body', bone: 'hips', up: 0.0, fill: 2.1, mm: 50 },
    bust: { label: 'Head & shoulders', bone: 'head', up: -0.12, fill: 0.62, mm: 85 },
    face: { label: 'Face', bone: 'head', up: 0.04, fill: 0.3, mm: 85 },
    mouth: { label: 'Mouth and cheeks', bone: 'head', up: -0.002, fill: 0.15, mm: 100 },
    eye: { label: 'Eye macro', bone: 'head', up: 0.07, side: 0.032, fill: 0.075, mm: 100 },
    skin: { label: 'Cheek macro', bone: 'head', up: -0.004, side: 0.012, fill: 0.06, mm: 100 },
    nose: { label: 'Nose macro', bone: 'head', up: -0.006, side: -0.022, fill: 0.06, mm: 100 },
    brow: { label: 'Forehead macro', bone: 'head', up: 0.07, side: -0.012, fill: 0.06, mm: 100 },
    profile: { label: 'Profile', bone: 'head', up: 0.04, fill: 0.32, mm: 85, yaw: 90 },
    chest: { label: 'Fabric (chest)', bone: 'spine2', up: 0.0, fill: 0.32, mm: 85 },
    hand: { label: 'Hand', bone: 'hand', up: -0.05, fill: 0.24, mm: 100, yaw: -60 },
    elbow: { label: 'Elbow', bone: 'forearm', up: 0.0, fill: 0.4, mm: 100, yaw: 160 },
    knee: { label: 'Knee', bone: 'leg', up: 0.0, fill: 0.45, mm: 85, yaw: -20 },
  },
  // light rigs: directional lights as [intensity, colour, x, y, z from the subject: x right, y up, z toward camera]
  // keySoft: the key (first) light's size in the skin's specular, as GGX alpha added (face_render.js FACE_RENDER.keySoft; a softbox)
  // the camera, metered on the colour card (tools/colour_check.mjs: the grey row, white excluded): `exp` × the exposure
  // slider puts a Lambertian grey held at the face, facing the camera, on its published value; `wb` (linear gains on the
  // rig's lights, luminance kept) is a custom white balance on the strobes, so the studio rigs' key and fill keep their
  // warm/cool contrast but the card's greys read grey. Daylight rigs (window, overcast, sun, night) keep their colour.
  // Night is left unmetered: a dark stadium is meant to read dark.
  // the rig's white balance (wb) applies to the environment map too, not only to the lights (closeup_lab.js envFor): a
  // camera's white balance scales everything it sees (studio and portrait wb re-metered with it: tools/colour_check.mjs)
  balanceEnv: true,
  lights: {
    // colour check: white lights only (the key at about 45° to the card, a soft fill), so the card reads the pipeline, not the rig's tint
    neutral: { label: 'Neutral (colour check)', exp: 1.04, env: 0.35, hemi: 0.2, dirs: [[2.6, '#ffffff', 1.2, 1.4, 1.6], [0.7, '#ffffff', -1.6, 0.6, 1.2]] },
    studio: { label: 'Studio 3-point', exp: 1.1, wb: [0.944, 1.009, 1.08], env: 0.35, hemi: 0.2, dirs: [[2.6, '#fff4e8', 1.2, 1.4, 1.6], [0.7, '#e8f0ff', -1.6, 0.6, 1.2], [1.8, '#ffffff', -0.8, 1.4, -1.8]] },
    portrait: { label: 'Portrait (high key, soft fill)', exp: 1.04, wb: [0.96, 1.007, 1.046], env: 0.55, hemi: 0.3, keySoft: 0.25, dirs: [[3.0, '#fff4ea', 1.0, 2.4, 1.5], [0.8, '#dde6ff', -1.6, 0.2, 1.2], [1.0, '#ffffff', -0.6, 1.6, -1.8]] },
    window: { label: 'Window (soft side)', exp: 1.32, env: 0.25, hemi: 0.15, dirs: [[3.0, '#f4f7ff', 2.0, 0.6, 0.6]], soft: true },
    overcast: { label: 'Overcast', exp: 1.2, env: 1.0, hemi: 0.6, dirs: [[0.6, '#eef2f8', 0, 3, 1]] },
    sun: { label: 'Hard sun', exp: 1.13, env: 0.45, hemi: 0.25, dirs: [[4.0, '#fff1dc', 1.5, 2.5, 1.0]] },
    night: { label: 'Stadium night', env: 0.15, hemi: 0.05, dirs: [[3.2, '#f2f6ff', 1.0, 3.0, 0.4], [3.2, '#f2f6ff', -1.0, 3.0, 0.4]] },
  },
  // techniques to compare: each is a switch the lab applies; experiments add entries here (skin, hair, cloth tracks)
  techniques: {
    tone: { label: 'Tone mapping', choices: ['neutral', 'aces', 'agx', 'reinhard', 'linear'], def: 'neutral' },
    post: { label: 'Post (AO, bloom, grade, SMAA)', choices: ['off', 'on'], def: 'off' },
    // auto: 2× on a 1× screen, 1× (the screen's own pixels, up to 2× dpr) on a high-dpr phone; 2× there is 16× the pixels for little visible gain
    ss: { label: 'Supersampling', choices: ['auto', '1', '2', '3'], def: 'auto' },
    shadows: { label: 'Shadows', choices: ['off', 'on'], def: 'on' },
    hair: { label: 'Hair and beard', choices: ['off', 'on'], def: 'on' },
    // GPU hair strands (src/hair_strands.js) over the shells; off: the shells and cards alone
    strands: { label: 'Hair strands', choices: ['on', 'off'], def: 'on' },
    detail: { label: 'Figure detail', choices: ['desktop', 'phone'], def: 'desktop' },
    // the skin's oily second lobe and peach fuzz (FACE_RENDER.lobes); auto: as the detail's device has them
    lobes: { label: 'Skin lobes (oily coat, fuzz)', choices: ['auto', 'on', 'off'], def: 'auto' },
    // a camera's own marks (src/look.js LOOK.photo): grain, vignette, colour fringe at the corners, a film tone curve; lab only
    photo: { label: 'Photo camera (grain, vignette, fringe)', choices: ['off', 'on'], def: 'off' },
    // still-frame accumulation (src/scene_pass.js): this many sub-pixel-jittered frames averaged while paused; restarts on any change
    still: { label: 'Still-frame accumulation (paused)', choices: ['off', '8', '16', '32'], def: '16' },
    // a colour card beside the face (src/colour_card.js): 24 ColorChecker patches and three measured skin patches, Lambertian
    card: { label: 'Colour card', choices: ['0', '1'], def: '0' },
  },
  /** Expression demos (src/expressions.js expressionWeights; AU mixes in src/face_muscles.js): the near-level face's morphs; talking moves the jaw and lips. */
  expressions: ['none', 'smile', 'grin', 'angry', 'surprised', 'talking', 'sad', 'disgust', 'pucker', 'funnel'],
  bodies: ['skill', 'back', 'qb', 'big', 'lineman', 'kicker', 'official'],
  /** Seeded faces as a man or a woman (src/faces.js faceSpec's sex; FACES.sexes). */
  sexes: { m: 'male', f: 'female' },
  /** Choosing a woman swaps these outfits for everyday clothes (the lab is public: a woman is never shown undressed or in pads by default). */
  dressed: { none: 'casual', jersey: 'casual', helmet: 'casual' },
  /** Heads fitted to published face norms by tools/head_fit.mjs (designs/heads/<id>.json), offered under Looks. */
  // loading a head always lands on the face framing (from a drag or another framing alike)
  /** The early measured heads (designs/heads): no longer offered in the lab's Looks sheet (the ten looks replace them), kept as
   * fixtures for the fitter and measurement tests. `view` is the close-up framing the looks open in. */
  heads: { dir: '../designs/heads/', view: { cam: 'face', mm: 0, orbit: 20, tilt: 0, zoom: 1 }, list: [
    { id: 'naw_m_7', label: 'North American White man', body: 'skill' },
    { id: 'aa_m_23', label: 'African American man', body: 'big' },
    { id: 'ke_m_41', label: 'Kenyan man', body: 'back' },
    { id: 'naw_f_3', label: 'North American White woman, 27', body: 'kicker', outfit: 'casual' },
    { id: 'aa_f_19', label: 'African American woman, 46', body: 'kicker', outfit: 'casual' },
    { id: 'hk_f_52', label: 'East Asian woman, 66 (eyes fitted)', body: 'kicker', outfit: 'casual' },
  ] },
  outfits: ['none', 'jersey', 'helmet', 'casual', ...Object.keys(uniforms.cuts), ...Object.keys(staff.cuts)],
  /** The 1924 uniforms and staff dress (kits/1924/uniforms.js, staff.js): an outfit named for a cut takes a palette and
   * a rank ('cut': the cut's own; staff wear no rank). */
  uniforms: { cuts: [...Object.keys(uniforms.cuts), ...Object.keys(staff.cuts)], palettes: ['cut', ...Object.keys(uniforms.palettes), ...Object.keys(staff.palettes)], ranks: ['cut', ...Object.keys(uniforms.ranks)] },
  bg: { def: '#3a3d42' },
  // bias: × every rig's metered exposure (−0.15 EV): a portrait is exposed a little under the grey card so a key-lit
  // cheek (about 8% more direct light than the camera-facing card, plus the key's specular) stays near its measured
  // lightness instead of past it; the card's greys then read about 1.5 L* dark (a choice, tools/colour_check.mjs)
  exposure: { min: 0.2, max: 3, def: 1, bias: 0.9 },
  ages: { min: 18, max: 70 },
  facets: { maxPx: 3 }, // an outline segment longer than this many screen pixels shows as a polygon edge
  maxSs: 3, // the supersampling factor is capped by the device pixel ratio budget below
  autoSs: { hiDpr: 1.5 }, // supersampling 'auto': at or above this device pixel ratio, render at the screen's own pixels
  maxPixels: 3840 * 2160 * 2, // render target pixels at most (supersampling backs off past this)
  // first frame sooner: warm the programs before it (src/scene_pass.js warmPrograms: the lights set up first, so the
  // shadow programs aren't built twice; parallel compile where the GPU has it), and build a new figure's hair strands
  // right after its first frame is sent to the GPU, while the GPU draws it (not after the next frame)
  load: { warm: true, strandsAfterDraw: true, marks: true }, // marks: the load-time breakdown (src/load_marks.js) in __lab.phone() and ?perf=1
};

// key -> { def, parse(str) -> value or undefined }: what a state holds and how a query string becomes one
const pick = (list) => (s) => (list.includes(s) ? s : undefined);
const num = (min, max) => (s) => { const n = Number(s); return s !== '' && s != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; };
const int = (min, max) => (s) => { const n = num(min, max)(s); return n === undefined ? undefined : Math.round(n); };

export const STATE_KEYS = {
  seed: { def: 7, parse: int(0, 2 ** 31 - 1) },
  body: { def: 'skill', parse: pick(LAB.bodies) },
  sex: { def: 'm', parse: pick(Object.keys(LAB.sexes)) },
  age: { def: 0, parse: int(0, LAB.ages.max) }, // 0: the seed's own age
  outfit: { def: 'jersey', parse: pick(LAB.outfits) },
  cam: { def: 'face', parse: pick(Object.keys(LAB.cameras)) },
  orbit: { def: 20, parse: num(-180, 180) }, // degrees round the subject, 0 = straight on, positive = their left
  tilt: { def: 0, parse: num(-60, 60) },
  zoom: { def: 1, parse: num(0.2, 5) },
  mm: { def: 0, parse: num(0, 400) }, // lens override in mm (0: the framing's own)
  light: { def: 'studio', parse: pick(Object.keys(LAB.lights)) },
  turn: { def: 0, parse: num(-180, 180) }, // the light rig's turn round the subject, degrees
  exp: { def: LAB.exposure.def, parse: num(LAB.exposure.min, LAB.exposure.max) },
  bg: { def: LAB.bg.def, parse: (s) => (/^#[0-9a-f]{6}$/i.test(s || '') ? s.toLowerCase() : undefined) },
  pose: { def: 'rest', parse: pick(['rest', 'idle']) },
  ...Object.fromEntries(Object.entries(LAB.techniques).map(([k, t]) => [k, { def: t.def, parse: pick(t.choices) }])),
  expr: { def: 'none', parse: pick(LAB.expressions) },
  pal: { def: 'cut', parse: pick(LAB.uniforms.palettes) },
  rank: { def: 'cut', parse: pick(LAB.uniforms.ranks) },
};

/** The default state. */
export const defaultState = () => Object.fromEntries(Object.entries(STATE_KEYS).map(([k, v]) => [k, v.def]));

/** A state from a query string or URLSearchParams: unknown keys ignored, bad values fall back to the default. */
export function parseState(q) {
  const p = typeof q === 'string' ? new URLSearchParams(q) : q, s = defaultState();
  for (const [k, v] of Object.entries(STATE_KEYS)) if (p.has(k)) { const x = v.parse(p.get(k)); if (x !== undefined) s[k] = x; }
  return s;
}

/** The query string for a state: only keys that differ from the default, in a fixed order, so links stay short. */
export function stateQuery(s) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(STATE_KEYS)) if (s[k] !== undefined && s[k] !== v.def) p.set(k, String(s[k]));
  return p.toString();
}

/** Vertical field of view (degrees) of a lens on a full-frame (24 mm tall) sensor. */
export const lensFov = (mm) => (2 * Math.atan(12 / mm) * 180) / Math.PI;

/** Camera distance so a subject `fill` metres tall fills the frame's height through a lens of `mm`, then zoomed. */
export const frameDistance = (fill, mm, zoom = 1) => fill / 2 / Math.tan((lensFov(mm) * Math.PI) / 360) / zoom;

/** The supersampling factor actually used: the asked one, backed off until the render target fits maxPixels. */
export function supersample(asked, w, h, dpr = 1, L = LAB) {
  if (asked === 'auto') asked = dpr >= L.autoSs.hiDpr ? 1 : 2;
  asked = Number(asked);
  let f = Math.min(L.maxSs, Math.max(1, asked)) * dpr;
  while (f > 1 && w * h * f * f > L.maxPixels) f -= 0.25;
  return Math.max(1, f);
}

/**
 * The non-morph controls (params, colours, choices) the engine's figure reads today: src/figures.js, the face
 * renderer and its horns and tail (src/creature_parts.js). Morphs are checked against the loaded morph set and bone shapes always apply. Anything else shows in the
 * lab as "not drawn on this subject yet": the to-do list for the realism tracks. tests/lab.test.mjs re-derives this
 * list from the engine's source, so it can't drift.
 */
export const DRAWN = ['hair', 'hair_length', 'hair_curl', 'hair_part', 'hairline', 'hair_fade', 'hair_thin', 'beard', 'beard_length',
  'beard_density', 'stubble', 'brows', 'brow_thick', 'brow_arch', 'brow_length', 'skin', 'freckles', 'age_spots', 'blemishes',
  'scars', 'under_eye', 'skin_shine', 'hair_color', 'hair_grey', 'brow_color', 'iris', 'lips', 'lips_mix',
  'skin_hue', 'skin_sat', 'skin_light', 'skin_scatter', 'skin_red_reach', 'skin_melanin', 'skin_blood', 'skin_oxy',
  'skin_spec_tzone', 'skin_rough_tzone', 'skin_spec_cheek', 'skin_rough_cheek', 'skin_spec_rest', 'skin_rough_rest', 'skin_oil', 'blush', 'blush_color', 'makeup_eyes', 'makeup_color', 'nails', 'nails_mix', 'sclera',
  'iris_size', 'hair_tip', 'hair_tip_mix', 'hair_volume', 'hair_wave', 'hair_lift', 'hair_fringe', 'horns', 'horn_size',
  'horn_color', 'tail', 'tail_curl', 'tail_color'];

/** Whether the figure draws a control: bones always, morphs when the set has every target, the rest when in DRAWN. */
export function drawn(c, targets) {
  if (c.kind === 'bone') return true;
  if (c.kind === 'morph') return [...c.pos, ...c.neg].every((t) => targets.has(t));
  return DRAWN.includes(c.id);
}

/** Which keys need the figure rebuilt (not just the camera, lights or renderer changed). */
export const REBUILD_KEYS = ['seed', 'body', 'sex', 'age', 'outfit', 'hair', 'strands', 'detail', 'lobes', 'pal', 'rank'];
export const needsRebuild = (a, b) => REBUILD_KEYS.some((k) => a[k] !== b[k]);

/**
 * Outline edges of a mesh seen from `eye`: edges between a triangle facing the eye and one facing away. pos is world
 * xyz per vertex; vertices at the same spot (UV seams) are welded first, so seams don't count as outline. Returns
 * [[a, b], ...] vertex indices. The lab projects them: segments longer than LAB.facets.maxPx on screen are where
 * polygons show ("no polygons" rule: every skin outline reads as a curve).
 */
export function outlineEdges(pos, index, eye) {
  const n = pos.length / 3, weld = new Int32Array(n), seen = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[3 * i] * 1e5)},${Math.round(pos[3 * i + 1] * 1e5)},${Math.round(pos[3 * i + 2] * 1e5)}`;
    if (!seen.has(k)) seen.set(k, i); weld[i] = seen.get(k);
  }
  const facing = (a, b, c) => {
    const ux = pos[3 * b] - pos[3 * a], uy = pos[3 * b + 1] - pos[3 * a + 1], uz = pos[3 * b + 2] - pos[3 * a + 2];
    const vx = pos[3 * c] - pos[3 * a], vy = pos[3 * c + 1] - pos[3 * a + 1], vz = pos[3 * c + 2] - pos[3 * a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    return nx * (eye[0] - pos[3 * a]) + ny * (eye[1] - pos[3 * a + 1]) + nz * (eye[2] - pos[3 * a + 2]) > 0;
  };
  const edges = new Map(), out = [];
  for (let t = 0; t < index.length; t += 3) {
    const f = facing(index[t], index[t + 1], index[t + 2]);
    for (let e = 0; e < 3; e++) {
      const a = weld[index[t + e]], b = weld[index[t + (e + 1) % 3]];
      if (a === b) continue;
      const k = a < b ? `${a}_${b}` : `${b}_${a}`, prev = edges.get(k);
      if (prev === undefined) edges.set(k, f); else if (prev !== f) out.push([a, b]);
    }
  }
  return out;
}
