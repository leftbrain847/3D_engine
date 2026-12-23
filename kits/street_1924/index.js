// The street kit (1924 streets): Poly Haven CC0 props, PBR surfaces and a sky, the 1924 vehicles' meshes and horses
// (a cart horse in harness, an officer's horse under saddle), moved from world_builder. Kept apart from the 1924 kit
// because it carries ~16 MB of models and textures: vendor it only where a game draws real streets
// (node scripts/vendor.mjs ../game --kits=1924,street_1924). Imports nothing from src/; credits in CREDITS.md.
import { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp } from './props.js';
import { STREET_TEXTURES, DRAWN_SURFACES, streetTexturePaths, streetMaterial } from './textures.js';
import { CARS, makeCar, makeTruck, makeCart, makeVehicleMesh, disposeVehicleMesh, seatPose, seatLocal } from './vehicles3d.js';
import { GAIT, HORSE, gaitFor, gaitRate, shiftClip, prepareHorse, makeHorse, disposeHorseModel } from './horse.js';

import { basePieces } from './base/index.js';
import { FINE_HORSE, fineGait, fineRate, loadFineHorse, makeFineHorse, makeReins } from './fine_horse.js';
import { FINE_CARRIAGES, makeFineCarriage } from './fine_carriage.js';

/** The props as town object kinds: footprint, height and solid (buildTown doesn't draw them: they load async; loadStreetProp). */
export const streetObjectKinds = () => Object.fromEntries(Object.entries(STREET_PROPS.props).map(([n, p]) => [n, { footprint: [p.size[0], p.size[2]], height: p.size[1], solid: p.solid }]));

export const street1924Kit = {
  name: 'street_1924',
  objects: streetObjectKinds(),
  street: {
    props: STREET_PROPS, propUrl: streetPropUrl, pickProp: pickStreetProp, loadProp: loadStreetProp,
    textures: STREET_TEXTURES, texturePaths: streetTexturePaths, material: streetMaterial,
  },
  vehicleMeshes: { CARS, make: makeVehicleMesh, dispose: disposeVehicleMesh, seatPose },
  base: basePieces, // detailed furniture, tools, weapons and clutter in sets (base/index.js, src/prop_sets.js)
  fineHorse: { FINE_HORSE, load: loadFineHorse, make: makeFineHorse, reins: makeReins, gait: fineGait, rate: fineRate, CARRIAGES: FINE_CARRIAGES, carriage: makeFineCarriage }, // the detailed horse and what it pulls
  horses: { HORSE, GAIT, prepare: prepareHorse, make: makeHorse, disposeModel: disposeHorseModel, gaitFor, gaitRate },
};
// indoor surfaces and finishes for src/room_shell.js (rooms/index.js)
export { ROOM_SURFACES, ROOM_FINISHES, finishesFor, surfacesFor, roomMaterial, surfaceTexture } from './rooms/index.js';
export { furnishRoom, furnishSteps, FURNITURE_SLOTS, PIECES as FURNITURE_PIECES, hangPictures, ART } from './rooms/furniture.js';
export { STREET_PROPS, streetPropUrl, pickStreetProp, loadStreetProp, STREET_TEXTURES, DRAWN_SURFACES, streetTexturePaths, streetMaterial };
export { CARS, makeCar, makeTruck, makeCart, makeVehicleMesh, disposeVehicleMesh, seatPose, seatLocal };
export { HELD, heldThing } from './held.js';
export { FACADE, dressFacade } from './facades.js';
export { MARKET, marketStalls } from './market.js';
export { GAIT, HORSE, gaitFor, gaitRate, shiftClip, prepareHorse, makeHorse, disposeHorseModel };
export { basePieces };
export { FINE_HORSE, fineGait, fineRate, loadFineHorse, makeFineHorse, makeReins, FINE_CARRIAGES, makeFineCarriage };
export default street1924Kit;
