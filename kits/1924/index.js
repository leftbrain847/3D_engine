// The 1924 kit: Boomtown 1924's content for the engine, as plain data plus small builder functions.
// It imports nothing from src/: layouts get the engine's toolkit as an argument. Register it with useKit(kit1924)
// (the engine does that by default, in src/defaults.js).
import { vehicles } from './vehicles.js';
import { interiors } from './interiors.js';
import { furnitureVerbs } from './verbs.js';

export const kit1924 = {
  name: '1924',
  vehicles,
  interiors,
  furnitureVerbs,
};
export default kit1924;
