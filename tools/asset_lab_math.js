// Pure parts of the asset lab (tools/asset_lab.html): which items exist, link parsing, and the frame-time summary.
// No DOM and no three here, so node tests can check them.

export const ASSET_LAB = {
  // item key -> { title, module (tools/asset_lab/<key>.js) }. Each module exports build(ctx) (see asset_lab.js).
  items: {
    lava: { title: 'Lava (liquid preset)' },
    water: { title: 'Water (liquid preset)' },
    gems: { title: 'Gems: five tomb kinds' },
    flame: { title: 'Flame: burst, torch, brazier' },
    boomerang: { title: 'Carved boomerang' },
    relic: { title: 'Ruby idol relic' },
    rope: { title: 'Whip anchor and rope' },
    motes: { title: 'Dust motes and embers' },
    stepping_stone: { title: 'Stepping stone (0.7 x 0.7)' },
    finished_rooms: { title: 'Undercover rooms as finished scenes (1924 kit)' },
    room_fit: { title: 'Room framed for the screen, with its walk grid' },
    reuse_1924: { title: 'Reuse for 1924: lantern, cigar ember, smoke, spills' },
    occupied_town: { title: 'Occupied town: sandbags, checkpoint, sentry box, flag, wire' },
    street_props: { title: 'Street props (street_1924 kit)' },
    street_vehicles: { title: '1924 vehicles and horses (street_1924 kit)' },
    skyline: { title: 'Skyline from a high window (skyline kit)' },
    office: { title: 'Front office, by the hour (office kit)' },
  },
  bench: { warmup: 60, frames: 240 }, // frames skipped, then frames measured
  budget: { target: 1000 / 60, floor: 1000 / 30, tol: 1.05 }, // ms per frame: J's 60 fps target and 30 fps floor (iPhone 14 Plus)
  stillSize: 512, // px, one still in the headless sheet
  bg: '#14100c', // a dark tomb backdrop
  // Renderer and light rig per target game. 'tomb' copies tomb_run's renderer under three 0.160: no tone mapping,
  // linear output, colour management off and legacy light units (r128's behaviour), antialias, dpr up to 2, its fog,
  // its ambient and torch values (tomb_run src/index.html LIGHT, renderer setup). 'engine' is this repo's look
  // (ACES, sRGB, physical lights, the device budget's dpr). Assets for tomb are tuned under 'tomb'.
  looks: {
    tomb: { toneMapping: 'none', output: 'linear', colorManagement: false, legacyLights: true, antialias: 'always', dprMax: 2,
      fog: { color: 0x120e0b, near: 18, far: 40 }, ambient: [0x4a3a2a, 0.9], key: [0xff9a3c, 1.0, 9, 1.6], fill: null },
    engine: { toneMapping: 'aces', output: 'srgb', colorManagement: true, legacyLights: false, antialias: 'desktop', dprMax: null,
      fog: null, ambient: [0x5a4634, 0.9], key: [0xffb070, 30, 14, 2], fill: [0x6a88aa, 0.35] },
  },
  keyPos: [2.5, 3.5, 2.5], fillPos: [-3, 2, -2], // light positions (m)
  stillStep: 1 / 60, // stills step update() from 0 to t at this dt, so stateful items (particles) show the right moment
};

export const itemKeys = () => Object.keys(ASSET_LAB.items);

/** Parse ?item=lava&view=0&t=2.5&bench=1&device=phone&look=tomb|engine into a state; unknown or bad values fall back to defaults. */
export function parseLabQuery(q) {
  const p = new URLSearchParams(q || '');
  const item = itemKeys().includes(p.get('item')) ? p.get('item') : itemKeys()[0];
  const num = (k, d, lo, hi) => { const v = Number(p.get(k)); return p.has(k) && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return {
    item,
    view: Math.round(num('view', 0, 0, 31)),
    t: p.has('t') ? num('t', 0, 0, 1e4) : null, // a fixed time: render that moment and stop (stills)
    bench: p.get('bench') === '1',
    look: p.get('look') === 'engine' ? 'engine' : 'tomb',
    device: p.get('device') === 'desktop' ? 'desktop' : p.get('device') === 'phone' ? 'phone' : 'auto',
  };
}

/** Summary of frame times in ms: median, 95th percentile, worst, fps at the median, and a verdict against the budget. */
export function frameStats(ms, budget = ASSET_LAB.budget) {
  const s = [...ms].filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return { n: 0, p50: NaN, p95: NaN, max: NaN, fps: NaN, verdict: 'no data' };
  const q = (k) => s[Math.min(s.length - 1, Math.floor(k * (s.length - 1)))];
  const p50 = q(0.5), p95 = q(0.95);
  // 5% tolerance on both lines: vsync jitter puts a steady 60 (or 30) fps p95 a little above 16.7 (33.3) ms
  const verdict = p95 <= budget.target * budget.tol ? 'meets 60 fps' : p95 <= budget.floor * budget.tol ? 'above the 30 fps floor' : 'below the 30 fps floor';
  return { n: s.length, p50, p95, max: s[s.length - 1], fps: 1000 / p50, verdict };
}

/** Fixed-time steps for a still at time t: [t_i, dt] pairs from 0 up to t, so update() runs as it would live. */
export function stillSteps(t, step = ASSET_LAB.stillStep) {
  const n = Math.max(0, Math.ceil(t / step)), out = [];
  for (let i = 1; i <= n; i++) out.push([Math.min(t, i * step), Math.min(step, t - (i - 1) * step)]);
  if (!out.length) out.push([0, 0]);
  return out;
}
