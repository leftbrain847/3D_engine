// The docs that make games use the engine (lane E0, 2026-12-21): docs/CATALOG.md and docs/START_A_GAME.md exist, the
// README and CLAUDE.md point at them, every module the engine exports is in the catalog, and every function a
// catalog or start-guide snippet calls is a real export (so the snippets can't drift into invented APIs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const DOCS = ['docs/CATALOG.md', 'docs/START_A_GAME.md'];

// Every exported name in src/ and the kits (plain regex: export function/const/class/async function).
function exportedNames() {
  const names = new Set();
  const files = readdirSync(new URL('src/', root)).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
  for (const k of readdirSync(new URL('kits/', root))) {
    const dir = new URL(`kits/${k}/`, root);
    for (const f of readdirSync(dir)) if (f.endsWith('.js')) files.push(`kits/${k}/${f}`);
  }
  files.push('scripts/check_vendor.mjs');   // copied into every game beside the engine
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
    for (const m of src.matchAll(/^export \{([^}]*)\}/gm)) for (const part of m[1].split(',')) {
      const n = part.trim().split(/\s+as\s+/).pop(); if (n) names.add(n);
    }
  }
  return names;
}

// Calls in fenced js code: a bare name followed by "(", not a method (no "." before it).
function snippetCalls(md) {
  const calls = new Set();
  for (const block of md.matchAll(/```js\n([\s\S]*?)```/g)) {
    const code = block[1].replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'/g, "''");
    const local = new Set([...code.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));   // the snippet's own
    for (const m of code.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) if (!local.has(m[2])) calls.add(m[2]);
  }
  return calls;
}
// Builtins, keywords and the game's own placeholders that snippets call by name.
const NOT_ENGINE = new Set(['if', 'for', 'while', 'switch', 'return', 'fetch', 'await', 'import', 'test', 'assert', 'new',
  'URL', 'Math', 'Object', 'Array', 'JSON', 'String', 'Number', 'requestAnimationFrame', 'read', 'teamFor', 'save', 'done',
  'change', 'applyLive', 'tap', 'long', 'make', 'function']);

test('the catalog and start guide exist', () => {
  for (const d of DOCS) assert.ok(existsSync(new URL(d, root)), `${d} missing`);
});

test('README opens with links to both docs, and CLAUDE.md tells agents to read the catalog first', () => {
  const top = read('README.md').split('\n').slice(0, 12).join('\n');
  assert.match(top, /docs\/CATALOG\.md/);
  assert.match(top, /docs\/START_A_GAME\.md/);
  assert.match(read('CLAUDE.md'), /Before writing any 3D code in another repo, read docs\/CATALOG\.md/);
});

test('every module the engine exports from index.js has a catalog entry', () => {
  const cat = read('docs/CATALOG.md');
  const mods = [...read('src/index.js').matchAll(/from '\.\/([\w]+)\.js'/g)].map((m) => m[1])
    .filter((m) => m !== 'core');   // core.js is the old name of index.js
  const missing = mods.filter((m) => !cat.includes(`src/${m}.js`));
  assert.deepEqual(missing, [], `add these to docs/CATALOG.md: ${missing.join(', ')}`);
});

test('every function a doc snippet calls is a real engine export', () => {
  const names = exportedNames();
  for (const d of DOCS) {
    const unknown = [...snippetCalls(read(d))].filter((n) => !names.has(n) && !NOT_ENGINE.has(n));
    assert.deepEqual(unknown, [], `${d} calls names the engine doesn't export: ${unknown.join(', ')}`);
  }
});

test('every src/ or kits/ path a doc names exists', () => {
  for (const d of DOCS) {
    const paths = [...read(d).matchAll(/`((?:src|kits|tools|scripts)\/[\w./-]+\.(?:js|mjs|html|md|py))`/g)].map((m) => m[1]);
    const gone = paths.filter((p) => !existsSync(new URL(p, root)));
    assert.deepEqual(gone, [], `${d} names files that don't exist: ${gone.join(', ')}`);
  }
});
