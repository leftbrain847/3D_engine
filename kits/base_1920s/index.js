// The base kit: a 1920s Latin American army base, its general's house and its town. Furniture, tools, weapons and clutter
// as baked prop sets: plain data (sets/*.js) and files (assets/<set>/), written by tools/base_1920s and drawn by the
// engine's src/prop_sets.js. Opt-in (it carries textures): node scripts/vendor.mjs ../game --kits=1924,base_1920s
//
//   const props = createPropSets(base1920sKit.sets, { base: base1920sKit.assets, gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });
import { SETS } from './sets/index.js';

export const base1920sKit = { name: 'base_1920s', sets: SETS, assets: new URL('./assets/', import.meta.url).href };
export { SETS };
export default base1920sKit;
