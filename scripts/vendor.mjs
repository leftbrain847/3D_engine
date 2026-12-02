// Copy the engine (src/ and kits/) into a game repo, pinned:
//   node scripts/vendor.mjs <game repo path> [folder=vendor/3d_engine] [--allow-branch] [--allow-dirty]
// The game imports from that folder and never reaches across repos at build time (same model as app_builder's sync).
// The copy is generated: change the engine here and re-run, never edit the copy. VERSION.json records the version,
// commit and a sha256 for every vendored file; check_vendor.mjs (copied alongside) verifies the copy against it.
// Refuses to vendor from a branch other than main (--allow-branch) or from a tree with uncommitted changes
// (--allow-dirty), so a game never pins code that isn't on main.
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { VENDOR, sha256, listFiles } from './check_vendor.mjs';

const VENDOR_FROM = {
  branch: 'main', src: 'src', checker: 'scripts/check_vendor.mjs',
  kits: 'kits', // copied to <folder>/kits/, beside the src files
  // src/defaults.js reaches the kits as ../kits/ from src/; in the copy they sit in ./kits/. The one rewrite vendoring does.
  rewrite: { file: 'defaults.js', from: "'../kits/", to: "'./kits/" },
};

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--'))), [target, folder = VENDOR.folder] = args.filter((a) => !a.startsWith('--'));
const unknown = [...flags].filter((f) => f !== '--allow-branch' && f !== '--allow-dirty');
if (!target || unknown.length || !existsSync(join(target, 'package.json'))) { console.error('usage: node scripts/vendor.mjs <game repo path> [folder] [--allow-branch] [--allow-dirty]'); process.exit(1); }

const git = (...a) => execFileSync('git', a, { cwd: here, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
let commit = 'unknown', branch = 'unknown', dirty = true;
try { commit = git('rev-parse', 'HEAD'); branch = git('rev-parse', '--abbrev-ref', 'HEAD'); dirty = !!git('status', '--porcelain'); } catch {}
if (branch !== VENDOR_FROM.branch && !flags.has('--allow-branch')) { console.error(`refusing to vendor from branch '${branch}' (not ${VENDOR_FROM.branch}); pass --allow-branch to do it anyway`); process.exit(1); }
if (dirty && !flags.has('--allow-dirty')) { console.error('refusing to vendor from a tree with uncommitted changes; commit them, or pass --allow-dirty'); process.exit(1); }

const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const out = join(resolve(target), folder);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(join(here, VENDOR_FROM.src), out, { recursive: true });
if (existsSync(join(here, VENDOR_FROM.kits))) cpSync(join(here, VENDOR_FROM.kits), join(out, 'kits'), { recursive: true });
const rw = join(out, VENDOR_FROM.rewrite.file);
if (existsSync(rw)) writeFileSync(rw, readFileSync(rw, 'utf8').replaceAll(VENDOR_FROM.rewrite.from, VENDOR_FROM.rewrite.to));
cpSync(join(here, VENDOR_FROM.checker), join(out, 'check_vendor.mjs'));
const note = dirty || branch !== VENDOR_FROM.branch ? ` (${[branch !== VENDOR_FROM.branch && `branch ${branch}`, dirty && 'with local changes'].filter(Boolean).join(', ')})` : '';
writeFileSync(join(out, 'README.md'), `# 3d_engine (vendored)\n\nGenerated copy of github.com/leftbrain847/3D_engine ${pkg.version} at ${commit.slice(0, 7)}${note}. Do not edit here: change the engine and re-run \`node scripts/vendor.mjs\` from it. \`node check_vendor.mjs .\` (or \`checkVendor()\` from it) verifies this folder against VERSION.json.\n`);
const files = {}; for (const f of listFiles(out)) files[f] = sha256(readFileSync(join(out, f)));
writeFileSync(join(out, VENDOR.manifest), JSON.stringify({ engine: '3d_engine', version: pkg.version, commit, branch, dirty, files }, null, 2) + '\n');
console.log(`vendored 3d_engine ${pkg.version} @ ${commit.slice(0, 7)}${note} -> ${out} (${Object.keys(files).length} files)`);
