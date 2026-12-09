// Football motions: the motion set baked on the player rig (assets/motions.gltf + .json: CMU motion capture retargeted,
// authored poses and speed-driven gaits; credits in CREDITS.md), the action table (motions.js) and the sources it is
// built from (motion/: gait.js, keys.js, contact.js). Rebuild with node tools/football/motions.mjs.
export * from './motions.js';

const here = new URL('./assets/', import.meta.url).href;
export const motions = { gltf: `${here}motions.gltf`, meta: `${here}motions.json` };

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = { motions };
