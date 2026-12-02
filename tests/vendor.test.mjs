// vendor.mjs pins a manifest of hashes and refuses off-main or dirty trees; check_vendor.mjs catches drift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, writeFileSync, appendFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { checkVendor } from '../scripts/check_vendor.mjs';

const root = new URL('..', import.meta.url).pathname;
const GIT_ENV = { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };

/** A throwaway engine repo on main (src, scripts, package.json, one commit) and an empty game repo. */
function setup() {
  const base = mkdtempSync(join(tmpdir(), 'vendor-')), engine = join(base, 'engine'), game = join(base, 'game');
  mkdirSync(engine); mkdirSync(game);
  for (const p of ['src', 'scripts', 'package.json']) cpSync(join(root, p), join(engine, p), { recursive: true });
  writeFileSync(join(game, 'package.json'), '{}\n');
  const git = (...a) => execFileSync('git', a, { cwd: engine, env: GIT_ENV, stdio: 'pipe' }).toString();
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'init');
  const vendor = (...a) => spawnSync(process.execPath, [join(engine, 'scripts/vendor.mjs'), game, ...a], { encoding: 'utf8' });
  return { base, engine, game, git, vendor, out: join(game, 'vendor/3d_engine') };
}

test('vendor writes a sha256 manifest and the copy checks clean', () => {
  const s = setup();
  try {
    const r = s.vendor(); assert.equal(r.status, 0, r.stderr);
    const v = JSON.parse(readFileSync(join(s.out, 'VERSION.json'), 'utf8'));
    assert.equal(v.version, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version);
    assert.equal(v.branch, 'main'); assert.equal(v.dirty, false); assert.match(v.commit, /^[0-9a-f]{40}$/);
    assert.ok(v.files['index.js'] && v.files['nav.js'] && v.files['check_vendor.mjs'] && v.files['README.md']);
    assert.ok(Object.values(v.files).every((h) => /^[0-9a-f]{64}$/.test(h)));
    assert.deepEqual(checkVendor(s.out).problems, []);
    // the copied checker works from the game alone
    const c = spawnSync(process.execPath, [join(s.out, 'check_vendor.mjs'), s.game], { encoding: 'utf8' });
    assert.equal(c.status, 0, c.stderr);
  } finally { rmSync(s.base, { recursive: true, force: true }); }
});

test('check_vendor reports edited, missing and extra files, and exits 1', () => {
  const s = setup();
  try {
    assert.equal(s.vendor().status, 0);
    appendFileSync(join(s.out, 'nav.js'), '\n// hand edit\n');
    rmSync(join(s.out, 'look.js'));
    writeFileSync(join(s.out, 'extra.js'), 'export {};\n');
    const r = checkVendor(s.out);
    assert.equal(r.ok, false);
    assert.deepEqual(r.problems.sort(), ['changed: nav.js', 'missing: look.js', 'not in the manifest: extra.js']);
    const c = spawnSync(process.execPath, [join(s.engine, 'scripts/check_vendor.mjs'), s.game], { encoding: 'utf8' });
    assert.equal(c.status, 1); assert.match(c.stderr, /changed: nav\.js/);
    rmSync(join(s.out, 'VERSION.json')); assert.match(checkVendor(s.out).problems[0], /no VERSION\.json/);
  } finally { rmSync(s.base, { recursive: true, force: true }); }
});

test('vendor refuses a dirty tree or a branch other than main unless told', () => {
  const s = setup();
  try {
    appendFileSync(join(s.engine, 'src/nav.js'), '\n// wip\n');
    let r = s.vendor(); assert.equal(r.status, 1); assert.match(r.stderr, /uncommitted/); assert.ok(!existsSync(s.out), 'nothing written');
    r = s.vendor('--allow-dirty'); assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(readFileSync(join(s.out, 'VERSION.json'), 'utf8')).dirty, true);
    s.git('commit', '-qam', 'wip'); s.git('checkout', '-q', '-b', 'feature');
    r = s.vendor(); assert.equal(r.status, 1); assert.match(r.stderr, /branch 'feature'/);
    r = s.vendor('--allow-branch'); assert.equal(r.status, 0, r.stderr);
    const v = JSON.parse(readFileSync(join(s.out, 'VERSION.json'), 'utf8'));
    assert.equal(v.branch, 'feature'); assert.equal(v.dirty, false);
    assert.equal(s.vendor('--allow-everything').status, 1, 'unknown flags are refused');
  } finally { rmSync(s.base, { recursive: true, force: true }); }
});

test('vendor copies kits/ beside the src files, the copy loads the default kit, and check_vendor covers kits', async () => {
  const s = setup();
  try {
    cpSync(join(root, 'kits'), join(s.engine, 'kits'), { recursive: true }); s.git('add', '-A'); s.git('commit', '-q', '-m', 'kits');
    const r = s.vendor(); assert.equal(r.status, 0, r.stderr);
    const v = JSON.parse(readFileSync(join(s.out, 'VERSION.json'), 'utf8'));
    assert.ok(v.files['kits/1924/index.js'] && v.files['kits/1924/presets/index.json'] && v.files['defaults.js'], 'kits are in the manifest');
    assert.match(readFileSync(join(s.out, 'defaults.js'), 'utf8'), /'\.\/kits\/1924\/index\.js'/, 'defaults.js points at the copied kits');
    // the vendored engine loads on its own (three from this repo's node_modules) with the default kit applied
    const nm = join(s.game, 'node_modules'); mkdirSync(nm); cpSync(join(root, 'node_modules/three'), join(nm, 'three'), { recursive: true, dereference: true });
    const m = await import(new URL(`file://${join(s.out, 'index.js')}`).href);
    assert.deepEqual(Object.keys(m.VEHICLES.kinds), ['car', 'truck', 'cart']);
    assert.ok(m.buildInterior('church', { w: 8, d: 12, h: 4 }, {}, 1).spots.length > 0);
    assert.deepEqual(checkVendor(s.out).problems, []);
    appendFileSync(join(s.out, 'kits/1924/vehicles.js'), '\n// hand edit\n');
    assert.deepEqual(checkVendor(s.out).problems, ['changed: kits/1924/vehicles.js']);
  } finally { rmSync(s.base, { recursive: true, force: true }); }
});
