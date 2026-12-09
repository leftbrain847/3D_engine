// The close-up face bake's time per step (bakeFace o.timings), before the speed-up (the frozen copy in tests/ref/bake_v0)
// and now, for three looks: the median of BENCH.warm warm bakes (old and new taking turns in one process, so load on
// the machine falls on both alike) and one cold bake each (the first bake in a fresh process: the JIT cold and the
// per-session caches empty).
// node tools/bench_bake.mjs [--json out.json]
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadFigureAssets } from '../src/figures.js';
import { bakeFace } from '../src/face_render.js';
import { bakeFace as bakeFaceOld } from '../tests/ref/bake_v0/face_render.js';
import { footballKit } from '../kits/football/index.js';

const BENCH = { looks: ['f_bun_61', 'm_crew_55', 'f_afro_24'], warm: 5, steps: ['morphs', 'relax', 'split', 'outline', 'subdivide', 'thin', 'ageFace', 'swellLips', 'sealLips', 'ageLips', 'openLids', 'eyes', 'curv', 'total'] };
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const specs = await Promise.all(BENCH.looks.map(async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url))).spec));
const bakers = { old: bakeFaceOld, new: bakeFace };
const bake = (which, spec) => { const t = {}, t0 = performance.now(); bakers[which](assets, spec, spec, { timings: t }); t.total = performance.now() - t0; return t; };
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };

const cold = process.argv.indexOf('--cold');
if (cold > 0) { console.log(JSON.stringify(bake(process.argv[cold + 1], specs[0]))); process.exit(0); } // a child: one cold bake

const rows = {};
for (const which of ['old', 'new']) rows[`${which} cold`] = JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--cold', which], { encoding: 'utf8' }));
for (let l = 0; l < specs.length; l++) {
  const runs = { old: [], new: [] }; bake('old', specs[l]); bake('new', specs[l]); // one warm-up each
  for (let r = 0; r < BENCH.warm; r++) for (const which of ['old', 'new']) runs[which].push(bake(which, specs[l]));
  for (const which of ['old', 'new']) rows[`${which} ${BENCH.looks[l]}`] = Object.fromEntries(BENCH.steps.map((k) => [k, median(runs[which].map((x) => x[k] || 0))]));
}
console.log(`bakeFace ms: cold = ${BENCH.looks[0]}, first bake in a fresh process; looks = median of ${BENCH.warm} warm bakes`);
const cols = ['cold', ...BENCH.looks];
console.log('step'.padEnd(10) + cols.map((c) => c.padStart(20)).join(''));
console.log(''.padEnd(10) + cols.map(() => 'old    new  ×'.padStart(20)).join(''));
for (const k of BENCH.steps) console.log(k.padEnd(10) + cols.map((c) => { const a = rows[`old ${c}`][k] || 0, b = rows[`new ${c}`][k] || 0; return `${a.toFixed(0).padStart(6)} ${b.toFixed(0).padStart(6)} ${(b > 0.5 ? a / b : 0).toFixed(1).padStart(5)}`.padStart(20); }).join(''));
const j = process.argv.indexOf('--json'); if (j > 0) await writeFile(process.argv[j + 1], JSON.stringify(rows, null, 1));
