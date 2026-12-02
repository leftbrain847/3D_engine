// Bake the football motion set: kits/football/motion/ (poses and gaits written in this repo) on the player rig
// (kits/football/assets/players/body.gltf) -> kits/football/assets/players/motions.gltf + .bin + .json.
//
//   node tools/football/motions.mjs            # write the assets
//   node tools/football/motions.mjs --check    # exit 1 if the committed assets differ from a fresh bake
//
// Nothing is fetched: the clips are this repo's own data and code (src/motion_author.js does the posing and IK).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadFigureAssets } from '../../src/figures.js';
import { createPoser, bakeClips, motionGltf, keyedClip } from '../../src/motion_author.js';
import { footballKit } from '../../kits/football/index.js';
import { GAIT_CLIPS, KEYED, BASE_POSE, OVERLAP } from '../../kits/football/motion/index.js';

/** Every clip definition of the set, ready to bake. */
export const footballClipDefs = () => [...GAIT_CLIPS, ...KEYED.map((k) => keyedClip(k, { base: BASE_POSE, lag: OVERLAP }))];

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

/** The football motion set baked: { json, bin, meta } (what the three files hold). */
export async function bakeFootballMotions(o = {}) {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const poser = createPoser(assets.skeleton);
  const all = footballClipDefs(), defs = o.only ? all.filter((d) => o.only.includes(d.name)) : all;
  const { clips, meta } = bakeClips(defs, poser);
  const { json, bin } = motionGltf(clips, poser);
  meta.source = 'kits/football/motion (authored in this repo; baked by tools/football/motions.mjs)';
  return { json, bin, meta, poser, clips };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { json, bin, meta } = await bakeFootballMotions();
  const out = (f) => new URL(f, footballKit.motions.gltf);
  const files = { 'motions.gltf': JSON.stringify(json), 'motions.bin': bin, 'motions.json': `${JSON.stringify(meta, null, 1)}\n` };
  if (process.argv.includes('--check')) {
    let same = true;
    for (const [f, data] of Object.entries(files)) {
      const have = new Uint8Array(await readFile(out(f))), want = typeof data === 'string' ? new TextEncoder().encode(data) : data;
      if (have.length !== want.length || have.some((x, k) => x !== want[k])) { console.log('differs:', f); same = false; }
    }
    process.exit(same ? 0 : 1);
  }
  for (const [f, data] of Object.entries(files)) await writeFile(out(f), data);
  console.log(`motions: ${Object.keys(meta.clips).length} clips, ${(bin.byteLength / 1024).toFixed(0)} KB`);
}
