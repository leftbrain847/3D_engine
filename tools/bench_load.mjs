// The close-up figure's CPU build in Node, per load_marks.js span, for the looks in BENCH.looks: the face bake's steps,
// the expressions, the face parts and the hair and beard groom (the lab's `figure` and `groom` spans; no GPU work).
// node tools/bench_load.mjs [look ...]
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { buildPendingStrands } from '../src/hair_strands.js';
import { LOAD_MARKS, loadBreakdown, clearLoadMarks, timed } from '../src/load_marks.js';
import { footballKit } from '../kits/football/index.js';

const BENCH = { looks: ['f_bun_47', 'm_office_34'], device: 'desktop' };
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
LOAD_MARKS.on = true;
const assets = await timed('assets', () => loadFigureAssets({ ...footballKit.figures, morphs: { extra: [footballKit.morphSets.full] }, read, textures: false }));
console.log('assets', loadBreakdown().assets, 'ms');
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : BENCH.looks) {
  const { spec } = JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url)));
  clearLoadMarks();
  const F = timed('figure', () => makeFigure(assets, { spec, face: spec, device: BENCH.device, faceDetail: true, hairStrands: true, level: 0 }));
  buildPendingStrands(F.root);
  console.log(id, JSON.stringify(loadBreakdown()));
  F.dispose?.();
}
