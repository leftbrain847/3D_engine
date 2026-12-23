// The shared gallery (tools/gallery): the example list is well formed, its items build and free, and every place the page
// template leaves open is filled by build.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { items } from '../tools/gallery/lists/engine_1924.js';

const read = (p) => readFileSync(new URL(`../tools/gallery/${p}`, import.meta.url), 'utf8');

test('a list has unique ids, names and build functions, and a variant names a real item', () => {
  assert.equal(new Set(items.map((i) => i.id)).size, items.length); const names = new Set(items.map((i) => i.name));
  for (const i of items) { assert.match(i.id, /^[a-z0-9_]+$/); assert.ok(i.name && i.group); assert.equal(typeof i.build, 'function'); if (i.variantOf) assert.ok(names.has(i.variantOf), i.id); }
});

test('an item builds an object to show and frees it', async () => {
  const made = await items.find((i) => i.id === 'prop_soup_pot').build({ phone: true }); assert.ok(made.object.isGroup); let freed = 0; made.object.children[0].geometry.addEventListener('dispose', () => freed++); made.dispose(); assert.equal(freed, 1);
});

test('build.mjs fills every blank in the page, and the page loads nothing from outside', () => {
  const page = read('page.html'), build = read('build.mjs'); for (const [, k] of page.matchAll(/\{\{(\w+)\}\}/g)) assert.ok(build.includes(`'{{${k}}}'`), k);
  assert.doesNotMatch(page + read('viewer.css'), /https?:\/\//);
});
