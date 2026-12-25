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
import * as THREE from 'three';
import { loadFigureAssets } from '../../src/figures.js';
import { clearedClip } from '../../src/motion_contact_check.js';
import { FINE_ENOUGH, thinClip, withFeet } from './clips.mjs';
import { createPoser, bakeClips, motionGltf, keyedClip, frameClips, pairedClip, mirrorKeyed, mirrorClip, alignLoops, footContacts } from '../../src/motion_author.js';
import { footballKit } from '../../kits/football/index.js';
import { GAIT_CLIPS, KEYED_CLIPS, CAPTURED, MIRRORED_CLIPS, BASE_POSE, OVERLAP, CONTACT_PAIRS, ALIGN, NO_CONTACT, SOLO_CONTACT } from '../../kits/football/motion/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const STAGE = new URL('./capture/', import.meta.url);
const captureMeta = JSON.parse(await readFile(new URL('clips.json', STAGE), 'utf8'));
const captured = frameClips(captureMeta, await read(new URL('clips.bin', STAGE)));
for (const n of CAPTURED) if (!captured.some((d) => d.name === n)) throw new Error(`capture: no staged clip "${n}" (run tools/football/players.py motions)`);

// a pair's grabbing hands are solved against the other body (src/motion_author.js pairedClip), on a poser of their own
const rig = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const contactPoser = createPoser(rig.skeleton);

/** a's root seen from c's, both given in b's body space ({ x, z, yaw }). */
export function relativeAlign(a, c) {
  const dx = a.x - c.x, dz = a.z - c.z, k = Math.cos(c.yaw), s = Math.sin(c.yaw);
  return { x: k * dx - s * dz, z: s * dx + k * dz, yaw: a.yaw - c.yaw };
}

/** Every clip definition of the set, ready to bake: a pair's initiator (CONTACT_PAIRS a) solved against its partner (b). */
export function footballClipDefs() {
  const written = KEYED_CLIPS.map((k) => (k.feet ? withFeet(k) : k));
  const keyed = written.map((k) => (k.mirrorOf ? mirrorKeyed(written.find((m) => m.name === k.mirrorOf), k.name) : k));
  const base = [...GAIT_CLIPS, ...keyed.map((k) => keyedClip(k, { base: BASE_POSE, lag: OVERLAP })), ...captured.filter((d) => CAPTURED.includes(d.name))];
  const plain = [...base, ...Object.entries(MIRRORED_CLIPS).map(([name, src]) => mirrorClip(base.find((d) => d.name === src), name, contactPoser))];
  const by = Object.fromEntries(plain.map((d) => [d.name, d]));
  const solved = {};
  for (const [name, p] of Object.entries(CONTACT_PAIRS)) {
    if (!by[p.a] || !by[p.b]) throw new Error(`contact pair ${name}: no clip ${by[p.a] ? p.b : p.a}`);
    // a mirrored pair is its other side solved once and reflected, so the two stay true mirrors
    if (p.mirror) { solved[p.a] = mirrorClip(solved[CONTACT_PAIRS[p.mirror].a], p.a); continue; }
    let d = by[p.a];
    if (p.contacts?.length) d = pairedClip(d, { partner: by[p.b], align: p.align, contacts: p.contacts, delay: p.delay }, contactPoser);
    if (!p.loop && p.clear !== false) d = clearedClip(d, { partner: by[p.b], align: p.align, delay: p.delay, contacts: p.contacts }, contactPoser);
    // a man joining a tackle is also moved clear of the man already making it (`on`: that tackle's pair, solved above)
    if (p.on) { const q = CONTACT_PAIRS[p.on]; d = clearedClip(d, { partner: solved[q.a] ?? by[q.a], align: relativeAlign(p.align, q.align), contacts: p.contacts }, contactPoser); }
    if (d !== by[p.a]) solved[p.a] = d;
  }
  return plain.map((d) => solved[d.name] || d);
}

/** The football motion set baked: { json, bin, meta } (what the three files hold). */
export async function bakeFootballMotions(o = {}) {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const poser = createPoser(assets.skeleton);
  const all = alignLoops(footballClipDefs(), poser, ALIGN), defs = o.only ? all.filter((d) => o.only.includes(d.name)) : all;
  const { clips, meta } = bakeClips(defs, poser);
  // when each foot is down (fractions of the clip): src/motion.js plants feet by these windows
  for (const d of defs) if (!NO_CONTACT.includes(d.name)) meta.clips[d.name].contact = footContacts(d, poser);
  // the newer contact clips and the get-ups keep fewer keys (clips.mjs), so the file fits its phone budget
  for (const n of Object.keys(clips)) if (FINE_ENOUGH.clips.test(n)) clips[n] = thinClip(clips[n]);
  const { json, bin } = motionGltf(clips, poser);
  // where each contact clip leaves the body: the hips over the turf (body space) and which way up he lies, so a game can
  // move the root under him before he gets up (src/motion_contact.js restAt)
  const contactClips = new Set(Object.values(CONTACT_PAIRS).flatMap((p) => [p.a, p.b]).concat(SOLO_CONTACT));
  for (const [name, src] of Object.entries(MIRRORED_CLIPS)) if (contactClips.has(src)) contactClips.add(name);   // stumble_l, as the stumble
  for (const d of defs) {
    if (!contactClips.has(d.name) || d.loop) continue;
    poser.pose(d.sample(d.duration)); const J = poser.joints(), front = new THREE.Vector3(0, 0, 1).applyQuaternion(poser.frame('Spine1'));
    const r = (v) => Math.round(v * 1000) / 1000;
    meta.clips[d.name].end = { hips: [r(J.Hips[0]), r(J.Hips[2])], chest: [r(J.Spine1[0]), r(J.Spine1[2])], lying: J.Hips[1] > 0.6 ? null : front.y > 0.4 ? 'back' : front.y < -0.4 ? 'front' : 'side' };
  }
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
