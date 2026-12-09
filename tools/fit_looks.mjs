// Fit the stock looks' proportions to their published norms (tools/head_fit.mjs) and write designs/looks/<id>.json.
//   node tools/fit_looks.mjs [id ...]      (all looks when none is named; each takes a few minutes)
//   node tools/fit_looks.mjs --only=nose_depth[,..] [id ...]   (start from the committed fit and move only these, so a
//   new measure is met without redrawing the face; a full refit drifts every proportion slider)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fitHead } from './head_fit.mjs';
import { LOOKS, lookSpec } from '../src/looks.js';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','), ids = process.argv.slice(2).filter((a) => !a.startsWith('--')), dir = new URL('../designs/looks/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const L of LOOKS.filter((l) => !ids.length || ids.includes(l.id))) {
  const from = only && JSON.parse(await readFile(new URL(`${L.id}.json`, dir), 'utf8')).spec;
  const r = await fitHead({ norm: L.norm, seed: L.seed, profile: L.profile, age: L.age, body: L.body, sex: L.sex, choices: L.choices || {}, ...(only ? { from, only } : {}) });
  // the look's own pins (hair colour, wave, hairline) over the fitted face: none of them is a fitted proportion
  r.spec = { ...r.spec, id: `look-${L.id}`, values: { ...r.spec.values, ...(L.values || {}) }, colors: { ...r.spec.colors, skin: lookSpec(L).colors.skin, ...(L.colors || {}) } };
  r.made = only ? `node tools/fit_looks.mjs ${L.id}, then --only=${only} ${L.id}` : `node tools/fit_looks.mjs ${L.id}`;
  await writeFile(new URL(`${L.id}.json`, dir), JSON.stringify(r, null, 2) + '\n');
  console.log(L.id, 'rms', r.score.rms);
}
