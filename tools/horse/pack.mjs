// Compress the built horse into the street kit: node tools/horse/pack.mjs --work <dir> --node <folder with gltfpack and sharp installed>
// Author-time only, like tools/base_1920s/pack.mjs. Writes assets/animals/fine_horse/ and fine_horse_data.js.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k) => process.argv[process.argv.indexOf(`--${k}`) + 1], work = resolve(arg('work')), node = resolve(arg('node')), kit = resolve(dirname(fileURLToPath(import.meta.url)), '../../kits/street_1924'), out = join(kit, 'assets/animals/fine_horse'), sharp = createRequire(join(node, 'x.js'))('sharp'); mkdirSync(out, { recursive: true });
execFileSync('node', [join(node, 'node_modules/gltfpack/cli.js'), '-i', join(work, 'horse.glb'), '-o', join(out, 'horse.glb'), '-cc', '-kn', '-kv', '-vp', '14', '-vtf', '-af', '30', '-ar', '12', '-at', '14'], { stdio: 'inherit' });
const files = { mesh: statSync(join(out, 'horse.glb')).size };
for (const [from, to, q, share] of [['horse_color', 'horse_color', 84, 0.5], ['horse_normal', 'horse_normal', 86, 0.5], ['horse_mask', 'horse_mask', 84, 0.5], ['horse_tack_color', 'tack_color', 82, 0.5], ['horse_tack_normal', 'tack_normal', 84, 0.5], ['horse_tack_orm', 'tack_orm', 78, 0.5]])
  for (const [tail, k] of [['', 1], ['.s', share]]) { const im = sharp(join(work, `${from}.png`)), { width } = await im.metadata(), f = join(out, `${to}${tail}.webp`); await im.resize(Math.round(width * k)).webp({ quality: q, effort: 5, smartSubsample: true }).toFile(f); files[to + tail] = statSync(f).size; }
await sharp(join(work, 'horse_hair.png')).webp({ quality: 84, alphaQuality: 90, effort: 5 }).toFile(join(out, 'hair.webp')); files.hair = statSync(join(out, 'hair.webp')).size;
const D = JSON.parse(readFileSync(join(work, 'horse.json'), 'utf8')), row = (o) => Object.entries(o).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join('\n');
writeFileSync(join(kit, 'fine_horse_data.js'), `// Written by tools/horse/pack.mjs from the built horse: change the recipe there and run it again.\n// clips: seconds, ground speed (m/s) and stride (m) at rate 1. pins: a bone and a point from its rest position, in the\n// horse's axes (x his left, y up, z forward). bones: where each joint rests. tris: every mesh in the file. bytes: every file.\nexport const FINE_HORSE_DATA = {\n  clips: {\n${row(D.clips)}\n  },\n  pins: {\n${row(D.pins)}\n  },\n  bones: {\n${row(D.bones)}\n  },\n  tris: ${JSON.stringify(D.tris)},\n  bytes: ${JSON.stringify(files)},\n};\n`);
console.log(files, 'total', Object.values(files).reduce((a, b) => a + b), 'phone', Object.entries(files).filter(([k]) => k.endsWith('.s') || k === 'mesh' || k === 'hair').reduce((a, [, b]) => a + b, 0));
