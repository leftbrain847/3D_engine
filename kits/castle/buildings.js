// The town's buildings, each told apart from far off by its outline: the yurt's low dome, tents, the striped pavilion, gabled houses, the well's little roof, stalls,
// the thatched granary on stones, the long barracks, targets, stables and the workshop's crane. One geometry each, centred on its footprint, door towards +z.
//
//   const geo = castleBuilding(THREE, { shapePen }, { kind: 'house_small', level: 1, damage: 0, seed: 7 });
//   geo.userData.marks -> { door: [x, y, z], smoke: [x, y, z] | undefined, flag: [x, y, z] | undefined };  builtTo(geo, 0.5) shows it half built
import { castlePen } from './pen.js';
import { BUILDINGS } from './buildings_parts.js';
import { yurt, tent, pavilion } from './buildings_camp.js';
import { house_small, house_big, well, market, granary, barracks, archery_range, stables, workshop } from './buildings_town.js';

export { BUILDINGS };
const DRAW = { yurt, tent, pavilion, house_small, house_big, well, market, granary, barracks, archery_range, stables, workshop };

export function castleBuilding(THREE, { shapePen }, { kind = 'house_small', level = 0, damage = 0, seed = 1 } = {}) {
  if (!DRAW[kind]) throw new Error(`castle kit: no building '${kind}'`);
  const pen = castlePen(shapePen, { seed, level }), marks = DRAW[kind](pen, { damage, seed }), geo = pen.geometry(THREE);
  geo.userData.marks = marks; return geo;
}
