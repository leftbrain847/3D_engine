// Sculpts the creatures and writes them for the kit: node tools/beast/build.mjs [elephant | croc] (all of them by default; about half a minute each).
import { writeFileSync } from 'node:fs';
import { BEAST_TONES } from '../../src/beast_rig.js';
import { sculpt, pack } from './sculpt.mjs';

const ALL = ['elephant', 'croc'], want = process.argv.slice(2);
for (const n of want.length ? want : ALL) {
  const recipe = (await import(`./${n}.mjs`))[n], levels = sculpt(recipe, BEAST_TONES, console.log).map(pack), file = new URL(`../../kits/siege/${n}_data.js`, import.meta.url);
  writeFileSync(file, `// Written by tools/beast/build.mjs from tools/beast/${n}.mjs: change the recipe there and run it again. Read with src/beast_pack.js.\nexport const ${n.toUpperCase()}_DATA = { levels: [\n${levels.map((l) => `  ${JSON.stringify(l)},`).join('\n')}\n] };\n`);
  console.log(`${n}: ${levels.map((l) => `${l.m / 3} triangles`).join(', ')}, ${Math.round(levels.reduce((a, l) => a + l.data.length, 0) / 1024)} KB`);
}
