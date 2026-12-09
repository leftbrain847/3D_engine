// Read kits/catalog.json: which items a tag, an item id or an old kit name means. Used by scripts/kit_tags.mjs,
// scripts/vendor.mjs and the tests (node only: it reads the file).
import { readFileSync } from 'node:fs';

export const loadCatalog = (url = new URL('./catalog.json', import.meta.url)) => JSON.parse(readFileSync(url, 'utf8'));

/** Every tag: the words in items' tags and each item's type, sorted. */
export function tagsOf(cat) {
  const t = new Set();
  for (const [id, it] of Object.entries(cat.items)) { t.add(id.split('/')[0]); for (const w of it.tags || []) t.add(w); }
  return [...t].sort();
}

/** The item ids a tag holds, in catalog order. */
export const itemsTagged = (cat, tag) => Object.keys(cat.items).filter((id) => id.split('/')[0] === tag || (cat.items[id].tags || []).includes(tag));

/** Items for a list of names (tags, item ids, old kit names, 'all'), with what they need, sorted.
 * Returns { items, unknown: [names that mean nothing] }. */
export function resolveNames(cat, names) {
  const ids = Object.keys(cat.items), tags = tagsOf(cat), got = new Set(), unknown = [];
  for (const n of names) {
    if (n === 'all') ids.forEach((i) => got.add(i));
    else if (cat.items[n]) got.add(n);
    else if (tags.includes(n)) itemsTagged(cat, n).forEach((i) => got.add(i));
    else if (cat.legacy?.[n]) itemsTagged(cat, cat.legacy[n].tag).forEach((i) => got.add(i));
    else unknown.push(n);
  }
  for (const todo = [...got]; todo.length;) for (const need of cat.items[todo.pop()]?.needs || []) if (!got.has(need)) { got.add(need); todo.push(need); }
  return { items: [...got].sort(), unknown };
}
