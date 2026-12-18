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
  },
  bench: { warmup: 60, frames: 240 }, // frames skipped, then frames measured
  budget: { target: 1000 / 60, floor: 1000 / 30 }, // ms per frame: J's 60 fps target and 30 fps floor (iPhone 14 Plus)
  stillSize: 512, // px, one still in the headless sheet
  bg: '#14100c', // a dark tomb backdrop
};

export const itemKeys = () => Object.keys(ASSET_LAB.items);

/** Parse ?item=lava&view=0&t=2.5&bench=1&device=phone into a state; unknown or bad values fall back to defaults. */
export function parseLabQuery(q) {
  const p = new URLSearchParams(q || '');
  const item = itemKeys().includes(p.get('item')) ? p.get('item') : itemKeys()[0];
  const num = (k, d, lo, hi) => { const v = Number(p.get(k)); return p.has(k) && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return {
    item,
    view: Math.round(num('view', 0, 0, 31)),
    t: p.has('t') ? num('t', 0, 0, 1e4) : null, // a fixed time: render that moment and stop (stills)
    bench: p.get('bench') === '1',
    device: p.get('device') === 'desktop' ? 'desktop' : p.get('device') === 'phone' ? 'phone' : 'auto',
  };
}

/** Summary of frame times in ms: median, 95th percentile, worst, fps at the median, and a verdict against the budget. */
export function frameStats(ms, budget = ASSET_LAB.budget) {
  const s = [...ms].filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return { n: 0, p50: NaN, p95: NaN, max: NaN, fps: NaN, verdict: 'no data' };
  const q = (k) => s[Math.min(s.length - 1, Math.floor(k * (s.length - 1)))];
  const p50 = q(0.5), p95 = q(0.95);
  const verdict = p95 <= budget.target * 1.05 ? 'meets 60 fps' : p95 <= budget.floor ? 'above the 30 fps floor' : 'below the 30 fps floor';
  return { n: s.length, p50, p95, max: s[s.length - 1], fps: 1000 / p50, verdict };
}
