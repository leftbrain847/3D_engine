// Portrait grid: faces for consecutive seeds on a few sample teams (see face_grid.html for the query).
import { loadFigureAssets } from '../src/figures.js';
import { faceSpec } from '../src/faces.js';
import { createPortraitStudio } from '../src/portrait.js';
import { footballKit, footballPortraitOutfit, bodySpec, POSITION_BODY, withUniformDefaults } from '../kits/football/index.js';

const Q = new URLSearchParams(location.search);
const n = Number(Q.get('n') ?? 48), start = Number(Q.get('start') ?? 0), size = Q.get('size') || 'thumb', scale = Number(Q.get('scale') ?? devicePixelRatio);
const grid = document.getElementById('grid'); grid.style.setProperty('--cols', Q.get('cols') || 8);
const TEAMS = [['#1b2a4a', '#c8a24a'], ['#b3262d', '#111111'], ['#0f5a3c', '#f2f2f2'], ['#4b2a7a', '#e8b10e'], ['#e35205', '#1d1d1d'], ['#0a7ea4', '#ffffff']];
const POS = ['QB', 'RB', 'WR', 'TE', 'T', 'G', 'C', 'DE', 'DT', 'LB', 'CB', 'S', 'K'];
const assets = await loadFigureAssets(footballKit.figures);
const studio = createPortraitStudio(assets, { outfit: footballPortraitOutfit, bodySpec, domOut: true, antialias: Q.get('aa') !== '0' });
if (Q.get('warm') !== '0') studio.render(faceSpec(0), { size: 'row', scale: 1 }), Object.assign(studio.stats, { renders: 0, ms: 0, build: 0, draw: 0, copy: 0 });
const t0 = performance.now();
for (let i = 0; i < n; i++) {
  const seed = start + i, pos = POS[seed % POS.length], [primary, secondary] = TEAMS[seed % TEAMS.length], body = POSITION_BODY[pos];
  const face = faceSpec(seed, { build: body });
  const uniform = withUniformDefaults({ helmet: { shell: primary }, jersey: { body: primary, sleeve: primary, yoke: primary, collar: secondary, number: { fill: secondary === '#111111' ? '#ffffff' : secondary } } });
  const helmet = Q.get('helmet') === 'mix' ? i % 4 === 3 : Q.get('helmet') === '1';
  const c = studio.render(face, { size, scale, helmet, team: { primary, secondary }, uniform, uniformKey: `t${seed % TEAMS.length}`, number: (seed * 7) % 99, body });
  const f = document.createElement('figure'); f.append(c); grid.append(f);
  if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0));
}
const S = studio.stats, per = (x) => (x / S.renders).toFixed(0);
document.title = `done ${((performance.now() - t0) / n).toFixed(0)} build ${per(S.build)} draw ${per(S.draw)} copy ${per(S.copy)}`;
