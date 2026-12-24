// Mirrored football clips are stored once: the file leaves them out and the library builds them from the other side
// (src/motion_mirror.js). These check the built clips against the authored mirrors, the library's names, the loops and
// the file's size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { motionLibrary, readMotionLibrary } from '../src/motion.js';
import { motionGltf } from '../src/motion_author.js';
import { mirrorBoneName } from '../src/motion_mirror.js';
import { parseGltf } from '../src/gltf.js';
import { bakeFootballMotions, footballMirrors, clipDistance, MIRROR_CHECK } from '../tools/football/motions.mjs';
import { footballKit, footballMotionTable } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const meta = JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8'));
const table = footballMotionTable(meta);
const lib = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const left = Object.entries(meta.clips).filter(([, c]) => c.mirrorOf);

test('bone twins: Left/Right and L/R swap, the middle stays', () => {
  assert.deepEqual(['LeftArm', 'RightUpLeg', 'LThumb', 'RThumb', 'LowerBack', 'Hips'].map(mirrorBoneName), ['RightArm', 'LeftUpLeg', 'RThumb', 'LThumb', 'LowerBack', 'Hips']);
});

test('the library has every clip, those the file leaves out built as their source\'s mirror, loops closed', () => {
  assert.deepEqual(Object.keys(lib.clips).sort(), Object.keys(meta.clips).sort());
  assert.ok(left.length > 0);
  const mirrors = footballMirrors();
  for (const [n, c] of left) { assert.equal(c.mirrorOf, mirrors[n], n); assert.ok(!meta.clips[c.mirrorOf].mirrorOf, `${n}: its source is stored`); }
  for (const [n, c] of Object.entries(table.clips).filter(([, x]) => x.loop)) for (const t of lib.clips[n].tracks) {
    const k = t.getValueSize(), end = t.values.slice(-k);
    assert.ok(Math.abs(t.times[t.times.length - 1] - c.duration) < 1e-4, `${n} ${t.name} ends at the period`);
    assert.deepEqual(Array.from(end), Array.from(t.values.slice(0, k)), `${n} ${t.name} closes`);
  }
});

test('every built mirror matches the authored mirror (every joint in the world within 5 mm at 30 fps), and the file is under budget', async () => {
  const { clips, meta: baked, poser } = await bakeFootballMotions();
  // the authored set as a file that holds every clip would store it
  const full = structuredClone(baked); for (const c of Object.values(full.clips)) delete c.mirrorOf;
  const { json, bin } = motionGltf(clips, poser);
  const all = motionLibrary(await parseGltf(json, { read: async () => bin.slice().buffer }), footballMotionTable(full));
  let worst = 0;
  for (const [n] of left) { const d = clipDistance(all.clips[n], lib.clips[n], poser); worst = Math.max(worst, d); assert.ok(d < MIRROR_CHECK.tolerance, `${n}: ${(d * 1000).toFixed(1)} mm`); }
  const size = (await readFile(new URL('motions.bin', footballKit.motions.gltf))).byteLength;
  assert.ok(size < 320 * 1024, `motions.bin ${(size / 1024).toFixed(0)} KB`);
  if (process.env.SHOW_COST) console.log(`worst ${(worst * 1000).toFixed(3)} mm over ${left.length} mirrors, ${(size / 1024).toFixed(1)} KB`);
});
