// Compress a baked set and write it into the kit: node tools/base_1920s/pack.mjs <set> --work <dir> --node <folder with gltfpack and sharp installed>
// Author-time only: gltfpack (MIT) and sharp (Apache-2.0) live in the scratch folder, not in package.json.
//   <work>/<set>.glb  -> kits/street_1924/base/assets/<set>/<set>.glb       (quantized, meshopt; names kept)
//   <work>/<set>_*.png -> <set>_{color,normal,orm}.webp and .s.webp   (full and phone sizes)
//   <work>/<set>.json -> kits/street_1924/base/sets/<set>.js and sets/index.js
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROP_SETS } from '../../src/prop_sets.js';

// -kv: the material has no textures until the game gives it the sheet, so gltfpack must be told to keep the UVs, and as floats (-vtf): packed UVs need the material's texture transform
const PACK = { quality: { color: 82, normal: 86, orm: 78 }, phone: 0.5, position: 14, coarsest: 12, step: 2, shrink: 12, smaller: 0.9, most: 14 };
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const set = process.argv[2], work = resolve(arg('work')), node = resolve(arg('node')), kit = resolve(dirname(fileURLToPath(import.meta.url)), '../../kits/street_1924/base');
const sharp = createRequire(join(node, 'x.js'))('sharp'), out = join(kit, 'assets', set); mkdirSync(out, { recursive: true });
for (let bits = PACK.position; ; bits--) { // a mesh a little over the budget keeps its triangles and gets coarser positions (13 bits: under 0.3 mm on a 2 m piece)
  execFileSync('node', [join(node, 'node_modules/gltfpack/cli.js'), '-i', join(work, `${set}.glb`), '-o', join(out, `${set}.glb`), '-cc', '-kn', '-kv', '-vp', String(bits), '-vtf'], { stdio: 'inherit' });
  if (statSync(join(out, `${set}.glb`)).size <= PROP_SETS.budget.meshBytes || bits <= PACK.coarsest) break;
}
const bytes = { mesh: statSync(join(out, `${set}.glb`)).size, sheet: 0, phone: 0 };
// a busy sheet (wood grain, cloth) is packed a step lower at a time, then a tenth smaller, until it fits the loader's budget
for (const [tail, share, slot, budget] of [['', 1, 'sheet', PROP_SETS.budget.sheetBytes], ['.s', PACK.phone, 'phone', PROP_SETS.budget.phoneSheetBytes]]) for (let less = 0; ; less += PACK.step) {
  bytes[slot] = 0;
  for (const [k, quality] of Object.entries(PACK.quality)) {
    const im = sharp(join(work, `${set}_${k}.png`)), { width } = await im.metadata(), f = join(out, `${set}_${k}${tail}.webp`);
    if (k === 'orm') im.median(3); // the baked shade is a little noisy, and noise is what costs bytes
    await im.resize(Math.round(width * share * (less > PACK.shrink ? PACK.smaller : 1))).webp({ quality: quality - Math.min(less, PACK.shrink), effort: 5, smartSubsample: true }).toFile(f); bytes[slot] += statSync(f).size;
  }
  if (bytes[slot] <= budget) break; if (less >= PACK.most) throw new Error(`${set}: the ${slot} textures are ${bytes[slot]} bytes, over ${budget} even ${less} steps down: make the recipe calmer`);
}
const items = JSON.parse(readFileSync(join(work, `${set}.json`), 'utf8'));
// the triangle counts are the packed file's own (packing drops slivers)
const glb = readFileSync(join(out, `${set}.glb`)), J = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()), count = new Map();
const meshOf = (n) => (n.mesh !== undefined ? n.mesh : (n.children ?? []).map((c) => meshOf(J.nodes[c])).find((m) => m !== undefined));
for (const n of J.nodes) if (n.name) { const m = meshOf(n); if (m !== undefined) count.set(n.name, J.meshes[m].primitives.reduce((a, q) => a + J.accessors[q.indices].count / 3, 0)); }
for (const [n, d] of Object.entries(items)) d.tris = [0, 1, 2].map((k) => count.get(`${n}_lod${k}`));
const line = (d) => JSON.stringify(d).replace(/,(?=")/g, ', '); // JSON is JavaScript: labels stay exactly as written
writeFileSync(join(kit, 'sets', `${set}.js`), `// Written by tools/base_1920s/pack.mjs from items/${set}.py: change the recipe there and run it again.\nexport default {\n  name: '${set}',\n  bytes: ${line(bytes)},\n  items: {\n${Object.entries(items).map(([n, d]) => `    ${n}: ${line(d)},`).join('\n')}\n  },\n};\n`);
const all = readdirSync(join(kit, 'sets')).filter((f) => f.endsWith('.js') && f !== 'index.js').map((f) => f.slice(0, -3)).sort();
writeFileSync(join(kit, 'sets', 'index.js'), `// Every set in the base kit (written by tools/base_1920s/pack.mjs).\n${all.map((s) => `import ${s} from './${s}.js';`).join('\n')}\n\nexport const SETS = { ${all.join(', ')} };\n`);
console.log(set, bytes, Object.keys(items).length, 'items');
