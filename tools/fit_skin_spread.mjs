// Fit the skin's population spread: per measured profile, the melanin and undertone spreads (FACES.profiles) and the
// redness and yellowness draws (FACES.skin.vary) so 500 drawn faces (faceSpec, the profile forced) give the matching
// ISSA groups' cheek p25, p50 and p75 in L*, a*, b* (data/skin_measured.json; a profile with two groups: their
// n-weighted percentiles). The means of melanin and undertone stay (the ramp is set at them). Prints the values.
//   node tools/fit_skin_spread.mjs
import { readFileSync } from 'node:fs';
import { FACES, faceSpec } from '../src/faces.js';
import { skinSites } from '../src/face_skin.js';

export const SKIN_MATCH = { european: ['caucasian'], east_asian: ['chinese', 'japanese'], mediterranean: ['arabian', 'iraqi'], south_asian: ['south_asian'], west_african: ['african'] };
export const SEEDS = 500;
const G = JSON.parse(readFileSync(new URL('../data/skin_measured.json', import.meta.url), 'utf8')).groups;
/** The measured cheek percentile k (p25, p50, p75) for a profile: its groups' n-weighted. */
export const target = (p, k) => { const gs = SKIN_MATCH[p], n = gs.reduce((s, g) => s + G[g].cheek.n, 0); return [0, 1, 2].map((i) => gs.reduce((s, g) => s + G[g].cheek.n * G[g].cheek.lab[k][i], 0) / n); };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y), i = p * (s.length - 1), j = Math.floor(i); return s[j] + (s[Math.min(j + 1, s.length - 1)] - s[j]) * (i - j); };
/** The drawn faces' cheek p25, p50, p75 for a profile under config F. */
export function drawn(p, F = FACES, n = SEEDS) {
  const L = []; for (let i = 0; i < n; i++) L.push(skinSites(faceSpec(i, { profile: p, config: F })).lab.cheek);
  return [0.25, 0.5, 0.75].map((t) => [0, 1, 2].map((c) => q(L.map((x) => x[c]), t)));
}

const withParams = (p, x) => {
  const P = FACES.profiles[p], a = x.map((v, i) => (i === 2 || i === 4 ? v : Math.abs(v)));
  return { ...FACES, profiles: { ...FACES.profiles, [p]: { ...P, melanin: [P.melanin[0], a[0]], undertone: [P.undertone[0], a[1]] } },
    skin: { ...FACES.skin, vary: { ...FACES.skin.vary, [p]: { red: [a[2], a[3]], yellow: [a[4], a[5]] } } } };
};
const loss = (p, x) => {
  const d = drawn(p, withParams(p, x)); let e = 0;
  ['p25', 'p50', 'p75'].forEach((k, j) => target(p, k).forEach((t, c) => { e += (d[j][c] - t) ** 2; }));
  return e;
};
function nelderMead(f, x0, step, iters) {
  let S = [x0, ...x0.map((_, i) => x0.map((v, j) => (i === j ? v + step[i] : v)))].map((x) => [x, f(x)]);
  for (let it = 0; it < iters; it++) {
    S.sort((a, b) => a[1] - b[1]);
    const n = x0.length, c = x0.map((_, j) => S.slice(0, n).reduce((s, [x]) => s + x[j], 0) / n), w = S[n];
    const at = (t) => c.map((v, j) => v + t * (w[0][j] - v));
    const r = at(-1), fr = f(r);
    if (fr < S[0][1]) { const e = at(-2), fe = f(e); S[n] = fe < fr ? [e, fe] : [r, fr]; }
    else if (fr < S[n - 1][1]) S[n] = [r, fr];
    else { const k = at(0.5), fk = f(k); if (fk < w[1]) S[n] = [k, fk]; else S = S.map(([x], i) => (i ? (() => { const y = x.map((v, j) => S[0][0][j] + 0.5 * (v - S[0][0][j])); return [y, f(y)]; })() : S[0])); }
  }
  S.sort((a, b) => a[1] - b[1]); return S[0];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const p of Object.keys(SKIN_MATCH)) {
    const P = FACES.profiles[p], V = FACES.skin.vary[p] || FACES.skin.vary.default;
    const [x, e] = nelderMead((x) => loss(p, x), [P.melanin[1], P.undertone[1], V.red[0], V.red[1], V.yellow[0], V.yellow[1]], [0.04, 0.15, 0.3, 0.3, 0.3, 0.3], 160);
    const a = x.map((v, i) => +(i === 2 || i === 4 ? v : Math.abs(v)).toFixed(3)), d = drawn(p, withParams(p, x));
    console.log(`${p}: melanin [${P.melanin[0]}, ${a[0]}], undertone [${P.undertone[0]}, ${a[1]}], vary { red: [${a[2]}, ${a[3]}], yellow: [${a[4]}, ${a[5]}] }  rms ${Math.sqrt(e / 9).toFixed(2)}`);
    ['p25', 'p50', 'p75'].forEach((k, j) => console.log(`   ${k} got ${d[j].map((v) => v.toFixed(1)).join('/')} want ${target(p, k).map((v) => v.toFixed(1)).join('/')}`));
  }
}
