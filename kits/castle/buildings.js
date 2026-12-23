// The town's buildings, each told apart from far off by its outline: the yurt's low dome, tents, the striped pavilion, gabled houses, the well's little roof, stalls,
// the thatched granary on stones, the long barracks, targets, stables and the workshop's crane. One geometry each, centred on its footprint, door towards +z.
//
//   const geo = castleBuilding(THREE, { shapePen }, { kind: 'house', level: 1, damage: 0, seed: 7 });
//   geo.userData.marks -> { door: [x, y, z], smoke: [x, y, z] | undefined, flag: [x, y, z] | undefined };  builtTo(geo, 0.5) shows it half built
import { castlePen } from './pen.js';
import { CASTLE } from './config.js';
import { BUILDINGS } from './buildings_parts.js';
import { yurt, tent, pavilion } from './buildings_camp.js';
import { house, well, market, granary, barracks, range, stables, workshop } from './buildings_town.js';
import { elephant_yard } from './buildings_yard.js';

export { BUILDINGS };
const DRAW = { yurt, tent, pavilion, house, well, granary, market, barracks, range, stables, workshop, elephant_yard };

/** Cloth in another slot's tone: every vertex of those slots looks at one spot in the middle of a shingle, so no pattern shows. */
function flatten(geo, slots) {
  const ids = slots.map((s) => Object.keys(CASTLE.slots).indexOf(s)), paint = geo.attributes.paint.array, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) if (ids.includes(paint[i * 4 + 3])) uv.setXY(i, 0.05, 0.06);
}

export function castleBuilding(THREE, { shapePen }, { kind = 'house', level = 0, damage = 0, seed = 1 } = {}) {
  if (!DRAW[kind]) throw new Error(`castle kit: no building '${kind}'`);
  const pen = castlePen(shapePen, { seed, level }), { smooth, ...marks } = DRAW[kind](pen, { damage, seed }), geo = pen.geometry(THREE);
  if (smooth) flatten(geo, smooth);
  geo.userData.marks = marks; return geo;
}
