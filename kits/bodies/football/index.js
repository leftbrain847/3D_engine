// Football bodies: body types as character specs (bodies.js: bodySpec('lineman'), POSITION_BODY, bodyOf) and the player
// body itself (MakeHuman CC0, assets/: the rigged mesh, its morph sets and skin tones; credits in CREDITS.md).
//   const assets = await loadFigureAssets(kit.figures);   // src/figures.js
export * from './bodies.js';

const here = new URL('./assets/', import.meta.url).href;
export const figures = {
  body: `${here}body.gltf`,
  skins: { light: `${here}skin_light.webp`, medium: `${here}skin_medium.webp`, dark: `${here}skin_dark.webp` },
  normal: `${here}skin_normal.webp`,
};
/** Optional morph sets packed against the same body. `full`: every other target the character controls name (age,
 * the torso, arms, hands, legs and feet shapes, the animal heads and ears), for designers such as the close-up lab:
 * loadFigureAssets({ ...kit.figures, morphs: { extra: [kit.morphSets.full] } }). Games leave it out
 * (it is about twice the size of the game's own set). */
export const morphSets = { full: { json: `${here}body.morphs_full.json`, bin: `${here}body.morphs_full.bin` } };

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = { figures, morphSets };
