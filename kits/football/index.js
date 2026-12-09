// Old name, kept so games keep working: the football kit as one object, with every football export. Its content now
// lives by type: kits/fields/football (gridiron), kits/schema/football, kits/presets/football, kits/cameras/football
// (playFraming), kits/gear/football (uniforms, outfits, the helmet), kits/bodies/football (body types and the player
// files), kits/motions/football (the motion library) and kits/contact/football; kits/tags/football.js merges them.
// Register with useKit(footballKit). Imports nothing from src/.
//
//   const assets = await loadFigureAssets(footballKit.figures);                         // src/figures.js
//   const fig = makeFigure(assets, { spec: bodySpec('lineman'), skin: 'dark', outfit: footballOutfit(uniform, { number: 72, name: 'Okafor' }), team, names });
import { gridiron } from '../fields/football/index.js';
import { schema } from '../schema/football/index.js';
import { presets } from '../presets/football/index.js';
import { figures, morphSets } from '../bodies/football/index.js';
import { motions } from '../motions/football/index.js';
export { playFraming, FOOTBALL_CAMERA } from '../cameras/football/index.js';
export * from '../gear/football/uniform.js';
export * from '../gear/football/outfit.js';
export * from '../gear/football/helmet.js';
export * from '../bodies/football/bodies.js';
export * from '../motions/football/motions.js';
export { CONTACT, hitAngle, hitSide, fallAction, pairAction, alignedRoot, pairedContact, skidAt, placeAt, travelAt, restAt } from '../contact/football/index.js';

export const footballKit = {
  name: 'football',
  fields: { styles: { gridiron } },
  schema,
  presets,
  figures,
  motions,
  /** Optional morph sets packed against the same body. `full`: every other target the character controls name (age,
   * the torso, arms, hands, legs and feet shapes, the animal heads and ears), for designers such as the close-up lab:
   * loadFigureAssets({ ...footballKit.figures, morphs: { extra: [footballKit.morphSets.full] } }). Games leave it out
   * (it is about twice the size of the game's own set). */
  morphSets,
};
export default footballKit;
