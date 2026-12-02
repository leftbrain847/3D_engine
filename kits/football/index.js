// The football kit: players for a realistic football game. Plain data plus small builder functions that get THREE
// and the engine's gear helpers passed in (src/figures.js); it imports nothing from src/.
//
//   import { footballKit, footballOutfit, bodySpec } from './vendor/3d_engine/kits/football/index.js';
//   const assets = await loadFigureAssets(footballKit.figures);                         // src/figures.js
//   const fig = makeFigure(assets, { spec: bodySpec('lineman'), skin: 'dark', outfit: footballOutfit(uniform, { number: 72, name: 'Okafor' }), team, names });
export * from './uniform.js';
export * from './bodies.js';
export * from './outfit.js';
export * from './helmet.js';

const here = new URL('./assets/players/', import.meta.url).href;
export const footballKit = {
  name: 'football',
  figures: {
    body: `${here}body.gltf`,
    skins: { light: `${here}skin_light.webp`, medium: `${here}skin_medium.webp`, dark: `${here}skin_dark.webp` },
    normal: `${here}skin_normal.webp`,
  },
};
export default footballKit;
