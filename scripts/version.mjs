// Engine versions come from git tags (v0.47.0, ...) that CI makes on every merge to main
// (.github/workflows/release.yml), so PRs never edit package.json's version or CHANGELOG.md.
//   node scripts/version.mjs next      -> the next version to tag (prints e.g. 0.47.0)
//   node scripts/version.mjs current   -> this commit's version (0.47.0 if tagged, else 0.47.0+abc1234)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERSION = { tagPrefix: 'v', bump: 'minor' }; // every merge is a minor release, as before

export function parse(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
  return m ? m.slice(1).map(Number) : null;
}

export function latest(tags, base) {
  const all = [...tags.map(parse).filter(Boolean), ...(base ? [parse(base)].filter(Boolean) : [])];
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return all.length ? all[all.length - 1] : [0, 0, 0];
}

export function next(tags, base, bump = VERSION.bump) {
  const [ma, mi, pa] = latest(tags, base);
  return bump === 'major' ? `${ma + 1}.0.0` : bump === 'patch' ? `${ma}.${mi}.${pa + 1}` : `${ma}.${mi + 1}.0`;
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => { try { return execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const pkgVersion = () => JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;

// This commit's version: its own tag, else the last tag plus the short commit, else package.json's.
export function current() {
  const exact = git('describe', '--tags', '--exact-match', '--match', `${VERSION.tagPrefix}*`, 'HEAD');
  if (exact) return exact.slice(VERSION.tagPrefix.length);
  const last = git('describe', '--tags', '--abbrev=0', '--match', `${VERSION.tagPrefix}*`, 'HEAD');
  const sha = git('rev-parse', '--short', 'HEAD');
  return last ? `${last.slice(VERSION.tagPrefix.length)}+${sha}` : `${pkgVersion()}+${sha || 'untagged'}`; // no tags here (a clone without them): say so
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cmd = process.argv[2];
  if (cmd === 'next') console.log(next(git('tag', '--list', `${VERSION.tagPrefix}*`).split('\n').filter(Boolean), pkgVersion()));
  else if (cmd === 'current') console.log(current());
  else { console.error('usage: node scripts/version.mjs next|current'); process.exit(1); }
}
