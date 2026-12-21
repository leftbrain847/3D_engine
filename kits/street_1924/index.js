// The street kit (1924 streets): Poly Haven CC0 props, PBR surfaces and a sky, the 1924 vehicles' meshes and horses
// (a cart horse in harness, an officer's horse under saddle), moved from world_builder. Kept apart from the 1924 kit
// because it carries ~16 MB of models and textures: vendor it only where a game draws real streets
// (node scripts/vendor.mjs ../game --kits=1924,street_1924). Imports nothing from src/; credits in CREDITS.md.
import { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp } from './props.js';
import { STREET_TEXTURES, streetTexturePaths, streetMaterial } from './textures.js';
import { CARS, makeCar, makeTruck, makeCart, makeVehicleMesh, disposeVehicleMesh, seatPose, seatLocal } from './vehicles3d.js';
import { GAIT, HORSE, gaitFor, gaitRate, shiftClip, prepareHorse, makeHorse, disposeHorseModel } from './horse.js';

export const street1924Kit = {
  name: 'street_1924',
  street: {
    props: STREET_PROPS, propUrl: streetPropUrl, pickProp: pickStreetProp, loadProp: loadStreetProp,
    textures: STREET_TEXTURES, texturePaths: streetTexturePaths, material: streetMaterial,
  },
  vehicleMeshes: { CARS, make: makeVehicleMesh, dispose: disposeVehicleMesh, seatPose },
  horses: { HORSE, GAIT, prepare: prepareHorse, make: makeHorse, disposeModel: disposeHorseModel, gaitFor, gaitRate },
};
export { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp, STREET_TEXTURES, streetTexturePaths, streetMaterial };
export { CARS, makeCar, makeTruck, makeCart, makeVehicleMesh, disposeVehicleMesh, seatPose, seatLocal };
export { GAIT, HORSE, gaitFor, gaitRate, shiftClip, prepareHorse, makeHorse, disposeHorseModel };
export default street1924Kit;
