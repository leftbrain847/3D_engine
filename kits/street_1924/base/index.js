// The base pieces: a 1920s Latin American army base, its general's house and its town. Furniture, tools, weapons and
// clutter as baked prop sets: plain data (sets/*.js) and files (assets/<set>/), made by tools/base_1920s and drawn by the
// engine's src/prop_sets.js. Part of the street kit (the era's opt-in kit with textures); each set loads only when asked for.
//
//   const props = createPropSets(basePieces.sets, { base: basePieces.assets, gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });
import { SETS } from './sets/index.js';

export const basePieces = { name: 'base_1920s', sets: SETS, assets: new URL('./assets/', import.meta.url).href };
export default basePieces;
