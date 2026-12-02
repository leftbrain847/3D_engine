// Copy the engine (src/ and kits/) into a game repo, pinned:
//   node scripts/vendor.mjs <game repo path> [folder=vendor/3d_engine] [--kits=a,b] [--allow-branch] [--allow-dirty]
// Kits: --kits=1924,soccer (or "3d_engine": { "kits": [...] } in the game's package.json; the flag wins) copies only
// those kits; with neither, every kit is copied (the behaviour before the filter, so existing games re-vendor unchanged).
// The default kit (the one src/defaults.js loads) is always copied. A kit left out gets stub modules with the same
// exports that throw a plain error naming the kit, so an import of it fails clearly instead of as a missing file.
// The game imports from that folder and never reaches across repos at build time (same model as app_builder's sync).
// The copy is generated: change the engine here and re-run, never edit the copy. VERSION.json records the version,
// commit and a sha256 for every vendored file; check_vendor.mjs (copied alongside) verifies the copy against it.
// Refuses to vendor from a branch other than main (--allow-branch) or from a tree with uncommitted changes
// (--allow-dirty), so a game never pins code that isn't on main.
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { VENDOR, sha256, listFiles } from './check_vendor.mjs';

const VENDOR_FROM = {
  branch: 'main', src: 'src', checker: 'scripts/check_vendor.mjs',
  kits: 'kits', // copied to <folder>/kits/, beside the src files
  // src/defaults.js reaches the kits as ../kits/ from src/; in the copy they sit in ./kits/. The one rewrite vendoring does.
  rewrite: { file: 'defaults.js', from: "'../kits/", to: "'./kits/" },
  kitsFlag: '--kits=', // --kits=1924,soccer | --kits=all
  kitsKey: '3d_engine', // the game's package.json: { "3d_engine": { "kits": ["1924", "soccer"] } }
  stubbed: /\.m?js$/, // files of a left-out kit that get a throwing stub (everything else is left out)
};

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--') && !a.startsWith(VENDOR_FROM.kitsFlag))), [target, folder = VENDOR.folder] = args.filter((a) => !a.startsWith('--'));
const kitsArg = args.filter((a) => a.startsWith(VENDOR_FROM.kitsFlag)).pop();
const unknown = [...flags].filter((f) => f !== '--allow-branch' && f !== '--allow-dirty');
if (!target || unknown.length || !existsSync(join(target, 'package.json'))) { console.error('usage: node scripts/vendor.mjs <game repo path> [folder] [--kits=a,b] [--allow-branch] [--allow-dirty]'); process.exit(1); }

const git = (...a) => execFileSync('git', a, { cwd: here, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
let commit = 'unknown', branch = 'unknown', dirty = true;
try { commit = git('rev-parse', 'HEAD'); branch = git('rev-parse', '--abbrev-ref', 'HEAD'); dirty = !!git('status', '--porcelain'); } catch {}
if (branch !== VENDOR_FROM.branch && !flags.has('--allow-branch')) { console.error(`refusing to vendor from branch '${branch}' (not ${VENDOR_FROM.branch}); pass --allow-branch to do it anyway`); process.exit(1); }
if (dirty && !flags.has('--allow-dirty')) { console.error('refusing to vendor from a tree with uncommitted changes; commit them, or pass --allow-dirty'); process.exit(1); }

// Which kits: the flag, else the game's package.json, else all. The default kit always goes in (src needs it).
const kitsDir = join(here, VENDOR_FROM.kits);
const allKits = existsSync(kitsDir) ? readdirSync(kitsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
const defaultKit = (readFileSync(join(here, VENDOR_FROM.src, VENDOR_FROM.rewrite.file), 'utf8').match(/'\.\.\/kits\/([^/']+)\//) || [])[1];
let asked = kitsArg !== undefined ? kitsArg.slice(VENDOR_FROM.kitsFlag.length).split(',') : null, from = 'the --kits flag';
if (!asked) { try { const k = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'))[VENDOR_FROM.kitsKey]?.kits; if (k !== undefined) { asked = k; from = `"${VENDOR_FROM.kitsKey}".kits in the game's package.json`; } } catch {} }
if (asked && (!Array.isArray(asked) || asked.some((k) => typeof k !== 'string'))) { console.error(`${from} must be a list of kit names`); process.exit(1); }
asked = asked?.map((k) => k.trim()).filter(Boolean);
if (!asked || asked.includes('all')) asked = allKits;
const unknownKits = asked.filter((k) => !allKits.includes(k));
if (unknownKits.length) { console.error(`unknown kit${unknownKits.length > 1 ? 's' : ''} in ${from}: ${unknownKits.join(', ')} (kits: ${allKits.join(', ')})`); process.exit(1); }
const kits = allKits.filter((k) => asked.includes(k) || k === defaultKit), leftOut = allKits.filter((k) => !kits.includes(k));

const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const out = join(resolve(target), folder);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(join(here, VENDOR_FROM.src), out, { recursive: true });
for (const k of kits) cpSync(join(kitsDir, k), join(out, 'kits', k), { recursive: true });
for (const k of leftOut) {
  const msg = `3d_engine: kit '${k}' was not vendored into this game (vendored kits: ${kits.join(', ')}). Add it to "${VENDOR_FROM.kitsKey}".kits in the game's package.json (or pass ${VENDOR_FROM.kitsFlag}${[...kits, k].join(',')}) and re-run node scripts/vendor.mjs from the engine.`;
  for (const f of listFiles(join(kitsDir, k)).filter((f) => VENDOR_FROM.stubbed.test(f))) {
    let names = []; try { names = Object.keys(await import(pathToFileURL(join(kitsDir, k, f)).href)); } catch {}
    const named = names.filter((n) => n !== 'default' && /^[A-Za-z_$][\w$]*$/.test(n));
    const dest = join(out, 'kits', k, f); mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, `// Stub: kit '${k}' was left out when vendoring. Every export is here so imports link, and loading it throws.\n`
      + `throw new Error(${JSON.stringify(msg)});\n` + (named.length ? `export let ${named.join(', ')};\n` : '') + (names.includes('default') ? 'export default undefined;\n' : ''));
  }
}
const rw = join(out, VENDOR_FROM.rewrite.file);
if (existsSync(rw)) writeFileSync(rw, readFileSync(rw, 'utf8').replaceAll(VENDOR_FROM.rewrite.from, VENDOR_FROM.rewrite.to));
cpSync(join(here, VENDOR_FROM.checker), join(out, 'check_vendor.mjs'));
const kitNote = leftOut.length ? ` Kits: ${kits.join(', ')} (left out, as stubs that throw: ${leftOut.join(', ')}).` : '';
const note = dirty || branch !== VENDOR_FROM.branch ? ` (${[branch !== VENDOR_FROM.branch && `branch ${branch}`, dirty && 'with local changes'].filter(Boolean).join(', ')})` : '';
writeFileSync(join(out, 'README.md'), `# 3d_engine (vendored)\n\nGenerated copy of github.com/leftbrain847/3D_engine ${pkg.version} at ${commit.slice(0, 7)}${note}. Do not edit here: change the engine and re-run \`node scripts/vendor.mjs\` from it. \`node check_vendor.mjs .\` (or \`checkVendor()\` from it) verifies this folder against VERSION.json.${kitNote}\n`);
const files = {}; for (const f of listFiles(out)) files[f] = sha256(readFileSync(join(out, f)));
writeFileSync(join(out, VENDOR.manifest), JSON.stringify({ engine: '3d_engine', version: pkg.version, commit, branch, dirty, kits, kitsLeftOut: leftOut, files }, null, 2) + '\n');
console.log(`vendored 3d_engine ${pkg.version} @ ${commit.slice(0, 7)}${note} -> ${out} (${Object.keys(files).length} files; kits: ${kits.join(', ') || 'none'}${leftOut.length ? `; left out: ${leftOut.join(', ')}` : ''})`);
