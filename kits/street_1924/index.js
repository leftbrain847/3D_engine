// The street kit (1924 streets): Poly Haven CC0 props, PBR surfaces and a sky moved from world_builder. Kept apart from
// the 1924 kit because it carries ~16 MB of models and textures: vendor it only where a game draws real streets
// (node scripts/vendor.mjs ../game --kits=1924,street_1924). Imports nothing from src/; credits in CREDITS.md.
import { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp } from './props.js';
import { STREET_TEXTURES, streetTexturePaths, streetMaterial } from './textures.js';

export const street1924Kit = {
  name: 'street_1924',
  street: {
    props: STREET_PROPS, propUrl: streetPropUrl, pickProp: pickStreetProp, loadProp: loadStreetProp,
    textures: STREET_TEXTURES, texturePaths: streetTexturePaths, material: streetMaterial,
  },
};
export { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp, STREET_TEXTURES, streetTexturePaths, streetMaterial };
export default street1924Kit;
