// Reuse (queue 0.0.06, "reuse first"): the modern kit's furniture recipes, recoloured to 1924 wood, brass and cloth,
// for rooms that need more than the 1924 layouts' own pieces. Plain data: the game registers the modern kit and builds
// a piece with the engine's furniture builder:
//   useKit(modernKit);
//   const P = periodFurniture.wardrobe;          // { recipe, color, solid, hide?, note }
//   const g = buildFurniture(P.recipe, { color: P.color, device: 'phone' });
// `hide: true` marks pieces that double as hiding spots (a wardrobe you step into, a tall dresser to crouch behind).
import { colors } from './colors.js';

const C = colors.tokens;
export const periodFurniture = {
  desk: { recipe: 'desk_executive', color: C.brown, solid: true, note: 'an officer\'s or a warden\'s desk' },
  writing_desk: { recipe: 'desk', color: C.brown, solid: true, note: 'a clerk\'s desk' },
  wardrobe: { recipe: 'dresser', color: C.brown, solid: true, hide: true, note: 'a tall dresser standing in for a wardrobe' },
  bookcase: { recipe: 'bookshelf', color: C.brown, solid: true, note: 'law books in the tribunal, ledgers in the office' },
  chest_of_drawers: { recipe: 'nightstand_deluxe', color: C.brown, solid: true, note: 'bedside or office drawers' },
  armchair: { recipe: 'chair_lounge', color: C.oxblood, solid: true, note: 'the general\'s chair' },
  settee: { recipe: 'loveseat', color: C.oxblood, solid: true, note: 'a parlour settee' },
  dining_chair: { recipe: 'chair_dining', color: C.brown, solid: true, note: 'extra chairs at the dinner' },
  piano: { recipe: 'piano', color: C.black, solid: true, note: 'the residence piano' },
  chess_table: { recipe: 'chess_table', color: C.brown, solid: true, note: 'the officers\' card or chess table' },
  grandfather_clock: { recipe: 'clock_wall', color: C.brown, solid: false, note: 'a clock on the wall (the plan\'s clock made visible)' },
  chandelier: { recipe: 'chandelier', color: C.gold, solid: false, note: 'the dining room\'s light' },
  floor_lamp: { recipe: 'lamp_floor', color: C.gold, solid: true, note: 'a standing lamp' },
  potted_palm: { recipe: 'plant_tall', color: C.forest, solid: true, note: 'palms on the balcony and in the hall' },
  rug: { recipe: 'rug_rect', color: C.oxblood, solid: false, note: 'a Persian-style rug (walked over)' },
  curtains: { recipe: 'curtains', color: C.oxblood, solid: false, note: 'heavy curtains' },
  painting: { recipe: 'painting_large', color: C.gold, solid: false, note: 'the general\'s portrait' },
};
