// Everything the places and things lane made: the horse and carriages first, then every baked piece.
import { items as horses } from './horse.js';
import { items as pieces } from './base_pieces.js';
const vehicles = new Set(horses.map((i) => i.id)), body = new Set(['victoria', 'farm_cart']); // a vehicle is shown with its horse
export const items = [...horses, ...pieces.filter((i) => !vehicles.has(i.id) && !body.has(i.id))];
