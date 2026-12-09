// Old name, kept so games keep working: the modern kit as one object (furniture, verbs, colours, lot finishes). Its
// content now lives by type (kits/furniture/modern, kits/verbs/modern, kits/colors/modern, kits/finishes/modern);
// kits/tags/modern.js merges every item tagged modern, today's street cars (kits/vehicles/street) included.
// Register with useKit(modernKit), alone or on top of other kits. Imports nothing from src/.
import { recipes, textures } from '../furniture/modern/index.js';
import { furnitureVerbs } from '../verbs/modern/index.js';
import { colors } from '../colors/modern/index.js';
import { FINISHES, LOT_SETTINGS } from '../finishes/modern/index.js';

export { SHAPES, GROUPS } from '../furniture/modern/index.js';
export { FINISHES, WALL_FINISHES, FLOOR_FINISHES, LOT_SETTINGS } from '../finishes/modern/index.js';

export const modernKit = {
  name: 'modern',
  furniture: { recipes, textures },
  furnitureVerbs,
  colors,
  // wall and floor finishes for lots: not registered by useKit; pass them on (configureLot(lot.settings),
  // createLotMaterials({ finishes: lot.finishes }))
  lot: { finishes: FINISHES, settings: LOT_SETTINGS },
};
export default modernKit;
