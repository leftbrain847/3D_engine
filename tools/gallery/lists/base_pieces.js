// The gallery of the base pieces (kits/street_1924/base): every item in every set, grouped by set, with its moving parts
// and its three detail levels to switch between.
import { street1924Kit } from '../../../kits/street_1924/index.js';
import { createPropSets, propItems } from '../../../src/prop_sets.js';
import { gltfMeshopt, textureBitmap } from '../../../src/asset_urls.js';

const { sets, assets } = street1924Kit.base, all = propItems(sets), words = (s) => s.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
let props = null; const world = (phone) => (props ??= createPropSets(sets, { base: assets, gltf: gltfMeshopt, texture: textureBitmap, phone }));
const parts = (d, i) => d.tris[i] + Object.values(d.parts ?? {}).reduce((a, p) => a + all[p.item].tris[i], 0);

export const items = Object.entries(all).filter(([, d]) => !d.partOf).map(([id, d]) => ({
  id, name: d.label, group: words(d.set), tris: parts(d, 0), size: `${d.size.map((x) => x.toFixed(2)).join(' x ')} m`, variantOf: d.variantOf && all[d.variantOf].label,
  note: [...new Set((d.spots ?? []).map((s) => s.verb))].length ? `People can: ${[...new Set(d.spots.map((s) => s.verb))].join(', ')}` : undefined,
  async build({ phone }) {
    const P = world(false); await P.load(id); const object = P.make(id, { gone: false }), force = (k) => object.traverse((o) => { if (!o.isLOD) return; o.autoUpdate = k < 0; if (k >= 0) o.levels.forEach((l, i) => { l.object.visible = i === k; }); }); force(0); // the full-size sheet: this is the closest anyone looks
    const moving = Object.entries(object.userData.parts).filter(([k]) => d.parts[k].turn).map(([k, g]) => { const p = d.parts[k], rest = g.rotation.clone(); return { label: words(k), press: (on) => { g.rotation.copy(rest); if (on) g.rotation[p.turn.axis] += (p.turn.deg * Math.PI) / 180; } }; });
    return { object, tools: [{ label: 'Detail', options: [`Near, ${parts(d, 0)}`, `Middle, ${parts(d, 1)}`, `Far, ${parts(d, 2)}`], pick: force }, ...moving], info: phone ? undefined : `Set "${d.set}": mesh ${Math.round(sets[d.set].bytes.mesh / 1024)} KB, textures ${Math.round(sets[d.set].bytes.sheet / 1024)} KB` };
  },
}));
