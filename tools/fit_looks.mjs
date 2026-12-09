// Fit the stock looks' proportions to their published norms (tools/head_fit.mjs) and write designs/looks/<id>.json.
//   node tools/fit_looks.mjs [id ...]      (all looks when none is named; each takes a few minutes)
import { writeFile, mkdir } from 'node:fs/promises';
import { fitHead } from './head_fit.mjs';
import { LOOKS, lookSpec } from '../src/looks.js';

const ids = process.argv.slice(2), dir = new URL('../designs/looks/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const L of LOOKS.filter((l) => !ids.length || ids.includes(l.id))) {
  const r = await fitHead({ norm: L.norm, seed: L.seed, profile: L.profile, age: L.age, body: L.body, sex: L.sex, choices: L.choices || {} });
  // the look's own pins (hair colour, wave, hairline) over the fitted face: none of them is a fitted proportion
  r.spec = { ...r.spec, id: `look-${L.id}`, values: { ...r.spec.values, ...(L.values || {}) }, colors: { ...r.spec.colors, skin: lookSpec(L).colors.skin, ...(L.colors || {}) } };
  r.made = `node tools/fit_looks.mjs ${L.id}`;
  await writeFile(new URL(`${L.id}.json`, dir), JSON.stringify(r, null, 2) + '\n');
  console.log(L.id, 'rms', r.score.rms);
}
