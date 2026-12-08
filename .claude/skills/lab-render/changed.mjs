// Which files of the close-up lab changed since the last publish of its artifact.
// node .claude/skills/lab-render/changed.mjs <manifest.json> [--save]
//   Follows tools/closeup_lab.js's relative imports, plus designs/heads/*.json and designs/looks/*.json, and prints each served path whose
//   sha256 differs from the manifest ({ path: sha256 }; keep it in the scratchpad, it is not committed). --save
//   writes the current hashes, after a publish succeeds.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const [manifestPath] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!manifestPath) { console.error('usage: changed.mjs <manifest.json> [--save]'); process.exit(2); }
const seen = new Set(), todo = ['tools/closeup_lab.js'];
while (todo.length) {
  const f = todo.pop(); if (seen.has(f) || !existsSync(join(ROOT, f))) continue; seen.add(f);
  const src = readFileSync(join(ROOT, f), 'utf8');
  for (const m of src.matchAll(/(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+\.(?:js|mjs))'/g)) todo.push(relative(ROOT, resolve(ROOT, dirname(f), m[1])));
}
for (const d of ['designs/heads', 'designs/looks']) if (existsSync(join(ROOT, d))) for (const n of readdirSync(join(ROOT, d))) if (n.endsWith('.json')) seen.add(`${d}/${n}`);
const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}, now = {};
for (const f of [...seen].sort()) now[f] = createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex');
const changed = Object.keys(now).filter((f) => old[f] !== now[f]);
console.log(changed.join('\n') || '(nothing changed)');
if (process.argv.includes('--save')) writeFileSync(manifestPath, JSON.stringify(now, null, 1));
