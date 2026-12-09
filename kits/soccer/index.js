// Old name, kept so games keep working: the soccer kit as one object (association markings and pitch presets). Its
// content now lives by type (kits/fields/soccer, kits/presets/soccer); kits/tags/soccer.js merges them.
// Register with useKit(soccerKit). Imports nothing from src/.
import { association } from '../fields/soccer/index.js';
import { presets } from '../presets/soccer/index.js';

export const soccerKit = {
  name: 'soccer',
  fields: { styles: { association } },
  presets,
};
export default soccerKit;
