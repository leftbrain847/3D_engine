// The motion checker over every clip the gallery plays: one line per clip, what fails and by how much.
//   node scripts/motion_report.mjs [clip ...]      names: only those clips, with their numbers
import { readFile } from 'node:fs/promises';
import { readFigureAssets } from '../src/figures.js';
import { readMotionLibrary } from '../src/motion.js';
import { createMotionChecker } from '../src/motion_check.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { gallerySets } from '../tools/motion_sets.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const { lib } = gallerySets(await readMotionLibrary(footballKit.motions.gltf, table, { read }), assets.skeleton);
const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry });
const only = process.argv.slice(2), names = only.length ? only : Object.keys(lib.clips); let bad = 0;
for (const n of names) { const r = ck.check(lib.clips[n], lib.table.clips[n] || {}); bad += r.fails.length > 0; console.log(n.padEnd(22), r.fails.join('; ') || 'ok', only.length ? JSON.stringify(r.m) : ''); }
console.log(`${names.length} clips, ${bad} with faults`);
