// Test setup for the lot engine: the modern kit's finishes, fixture costs and prices, room rules and the fixture
// catalog. node --test runs each file in its own process, so configuring the shared LOT here touches no other test.
import * as lot from '../src/lot.js';
import { FINISHES, LOT_SETTINGS } from '../kits/modern/index.js';
import { TEST_CATALOG } from './lot_catalog.mjs';

lot.configureLot(LOT_SETTINGS);
lot.configureLot({
  costs: { wallPerMetre: 70, paintPerMetre: 6, landPerTile: 20, refundRate: 0.6 },
  prices: {
    wall: Object.fromEntries(Object.keys(FINISHES.wall).map((id, i) => [id, 2 + i])),
    floor: Object.fromEntries(Object.keys(FINISHES.floor).map((id, i) => [id, 4 + i])),
    openings: { door_basic: 280, door_glass: 520, door_double: 760, window_basic: 180, window_tall: 260, window_wide: 340 },
    stairs: { stairs_straight: 900 },
  },
  roomRules: [
    { kind: 'bathroom', any: ['toilet', 'shower', 'bathtub'] },
    { kind: 'bedroom', any: ['bed'] },
    { kind: 'kitchen', any: ['stove', 'fridge', 'counter'] },
  ],
});
lot.useCatalog(null, TEST_CATALOG);

export const L = { ...lot, useGameCatalog: (c) => lot.useCatalog(c, TEST_CATALOG) };
export { FINISHES, TEST_CATALOG };
