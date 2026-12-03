// Bake the football motion set on the player rig (kits/football/assets/players/body.gltf) ->
// kits/football/assets/players/motions.gltf + .bin + .json: the captured clips staged in tools/football/capture/
// (CMU takes retargeted by tools/football/capture.py) and the clips written in kits/football/motion/ (poses and gaits,
// posed with IK by src/motion_author.js); the run blend's loops stepped in phase (ALIGN) and each clip's foot contact
// windows measured into motions.json (footContacts).
//
//   node tools/football/motions.mjs            # write the assets
//   node tools/football/motions.mjs --check    # exit 1 if the committed assets differ from a fresh bake
//
// Nothing is fetched here: the staged capture is committed, so a bake needs only this repo.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadFigureAssets } from '../../src/figures.js';
import { createPoser, bakeClips, motionGltf, keyedClip, frameClips, alignLoops, footContacts } from '../../src/motion_author.js';
import { footballKit } from '../../kits/football/index.js';
import { GAIT_CLIPS, KEYED_CLIPS, CAPTURED, BASE_POSE, OVERLAP, ALIGN, NO_CONTACT } from '../../kits/football/motion/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const STAGE = new URL('./capture/', import.meta.url);
const captureMeta = JSON.parse(await readFile(new URL('clips.json', STAGE), 'utf8'));
const captured = frameClips(captureMeta, await read(new URL('clips.bin', STAGE)));
for (const n of CAPTURED) if (!captured.some((d) => d.name === n)) throw new Error(`capture: no staged clip "${n}" (run tools/football/players.py motions)`);

/** Every clip definition of the set, ready to bake. */
export const footballClipDefs = () => [...GAIT_CLIPS, ...KEYED_CLIPS.map((k) => keyedClip(k, { base: BASE_POSE, lag: OVERLAP })), ...captured.filter((d) => CAPTURED.includes(d.name))];

/** The football motion set baked: { json, bin, meta } (what the three files hold). */
export async function bakeFootballMotions(o = {}) {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const poser = createPoser(assets.skeleton);
  const all = alignLoops(footballClipDefs(), poser, ALIGN), defs = o.only ? all.filter((d) => o.only.includes(d.name)) : all;
  const { clips, meta } = bakeClips(defs, poser);
  // when each foot is down (fractions of the clip): src/motion.js plants feet by these windows
  for (const d of defs) if (!NO_CONTACT.includes(d.name)) meta.clips[d.name].contact = footContacts(d, poser);
  const { json, bin } = motionGltf(clips, poser);
  meta.source = 'kits/football/motion (authored in this repo) and CMU motion capture (tools/football/capture; mocap.cs.cmu.edu); baked by tools/football/motions.mjs';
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
