// Old name, kept so games keep working: the 1924 kit as one object. Its content now lives by type (kits/vehicles/1924,
// kits/interiors/1924 ...); kits/tags/1924.js is the same content merged from kits/catalog.json. Register it with
// useKit(kit1924). Imports nothing from src/.
import { vehicles } from '../vehicles/1924/index.js';
import { interiors } from '../interiors/1924/index.js';
import { furnitureVerbs } from '../verbs/1924/index.js';
import { colors } from '../colors/1924/index.js';
import { schema } from '../schema/1924/index.js';
import { presets } from '../presets/1924/index.js';

export const kit1924 = {
  name: '1924',
  vehicles,
  interiors,
  furnitureVerbs,
  colors,
  schema,
  presets,
};
export default kit1924;
