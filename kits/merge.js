// Join kit items into one kit for useKit. Each item (kits/<type>/<name>/index.js) exports `part`, the slice of a kit it
// adds ({ vehicles }, { colors }, { presets: [{ url }] } ...). mergeParts deep-merges them: plain objects key by key,
// lists end to end, and where two items set the same plain value (1924's and modern's `sand` colour token) the later
// one wins, as two useKit calls in that order would. Items join in catalog order. Imports nothing from src/.
//
//   import { kit } from './tags/1924.js';   // generated: mergeParts('1924', [every 1924 item's part])
//   useKit(kit);

const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

function join(a, b) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
  if (plain(a) && plain(b)) {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = join(a[k], v);
    return out;
  }
  return b;
}

/** One kit named `name` from item parts (in order). */
export function mergeParts(name, parts) {
  let kit = { name };
  for (const p of parts) kit = join(kit, { ...p, name });
  return kit;
}
