// The 1924 kit: Boomtown 1924's content for the engine, as plain data plus small builder functions.
// It imports nothing from src/: layouts get the engine's toolkit as an argument. Register it with useKit(kit1924)
// (the engine starts empty: a game that wants this content registers it).
import { vehicles } from './vehicles.js';
import { interiors as rooms } from './interiors.js';
import { regimeKinds, regimeRules } from './regime_rooms.js';
import { furnitureVerbs } from './verbs.js';
import { colors } from './colors.js';
import { schema } from './schema.js';
import { presets } from './presets.js';
import { uniforms } from './uniforms.js';
import { staff } from './staff.js';
import { outfits } from './outfits.js';
import { props, propObjectKinds } from './props.js';
import { FIREPLACE, buildFireplace } from './fireplace.js';
import { periodFurniture } from './period_furniture.js';
import { firearms } from './firearms.js';

/** Every 1924 interior kind: the town's own and the occupied town's (regime_rooms.js), with the words that pick them. */
export const interiors = { ...rooms, kinds: { ...rooms.kinds, ...regimeKinds }, rules: [...rooms.rules, ...regimeRules] };

export const kit1924 = {
  name: '1924',
  vehicles,
  interiors,
  furnitureVerbs,
  colors,
  schema,
  presets,
  uniforms,
  staff,
  outfits, // sewn clothes by outfit, for readClothes (outfits.js, clothes/)
  props, // props.build(THREE, name): small low-poly pieces (props.js)
  objects: propObjectKinds(), // the props as town spec objects (solid or not, drawn by buildTown)
  fireplace: { FIREPLACE, build: buildFireplace }, // fireplace.build(THREE, flames, opts) (fireplace.js)
  firearms, // firearms.build(THREE, 'rifle' | 'pistol'): service arms to hold (firearms.js)
  periodFurniture, // the modern kit's recipes recoloured to 1924 (period_furniture.js)
};
export default kit1924;
