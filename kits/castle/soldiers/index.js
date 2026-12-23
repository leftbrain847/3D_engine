// The castle's toy soldiers: the two baked files, read. Nothing else is needed at run time (see docs in config.js; the
// bake is bake/bake.mjs).
//
//   const army = readArmy(await (await fetch(ARMY_FILES.json)).json(), await (await fetch(ARMY_FILES.bin)).arrayBuffer())
//   army.lod('spear', 0)        -> { verts: DataView, count, index: Uint16Array }
//   army.pose(frame, bone)      -> Int16Array of 8: quat x, y, z, w, position x, y, z, scale
export { ARMY } from './config.js';
export const ARMY_FILES = { json: new URL('./assets/army.json', import.meta.url).href, bin: new URL('./assets/army.bin', import.meta.url).href };

export function readArmy(json, bin) {
  const B = json.bones.length, poses = new Int16Array(bin, json.poses.offset, json.frames * B * 8);
  return {
    json, poses,
    lod(kind, level) {
      const l = json.kinds[kind].lods[level];
      return { verts: new DataView(bin, l.verts.offset, l.verts.count * 16), count: l.verts.count, index: new Uint16Array(bin, l.index.offset, l.index.count) };
    },
    pose(frame, bone) { return poses.subarray((frame * B + bone) * 8, (frame * B + bone) * 8 + 8); },
  };
}
