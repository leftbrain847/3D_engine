// Copy the engine into a game repo, pinned: node scripts/vendor.mjs <game repo path> [folder=vendor/3d_engine]
// The game imports from that folder and never reaches across repos at build time (same model as app_builder's sync).
// The copy is generated: change the engine here and re-run, never edit the copy.
import { cpSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [target, folder = 'vendor/3d_engine'] = process.argv.slice(2);
if (!target || !existsSync(join(target, 'package.json'))) { console.error('usage: node scripts/vendor.mjs <game repo path> [folder]'); process.exit(1); }
const out = join(resolve(target), folder);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(join(here, 'src'), out, { recursive: true });
let commit = 'unknown', dirty = false;
try { commit = execSync('git rev-parse HEAD', { cwd: here }).toString().trim(); dirty = !!execSync('git status --porcelain src', { cwd: here }).toString().trim(); } catch {}
const pkg = JSON.parse(execSync('cat package.json', { cwd: here }).toString());
writeFileSync(join(out, 'VERSION.json'), JSON.stringify({ engine: '3d_engine', version: pkg.version, commit, dirty }, null, 2) + '\n');
writeFileSync(join(out, 'README.md'), `# 3d_engine (vendored)\n\nGenerated copy of github.com/leftbrain847/3D_engine at ${commit.slice(0, 7)}${dirty ? ' (with local changes)' : ''}. Do not edit here: change the engine and re-run \`node scripts/vendor.mjs\` from it.\n`);
console.log(`vendored 3d_engine ${pkg.version} @ ${commit.slice(0, 7)}${dirty ? ' (dirty)' : ''} -> ${out}`);
