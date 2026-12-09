// Football gear: the uniform spec (uniform.js), the outfit over the body: jersey over shoulder pads, numbers, nameplate,
// pants, socks, cleats, gloves (outfit.js), and the helmet and the officials' cap (helmet.js). src/figures.js builds them,
// passing THREE and the engine's gear helpers in. Imports nothing from src/.
export * from './uniform.js';
export * from './outfit.js';
export * from './helmet.js';

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = {};
