// The football work set (kits/football/motion/work.js): every clip bakes, passes the motion checker, stays in joint
// limits, and every action names clips and follow-ups that exist. The baked motions.gltf set is untouched by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFigureAssets } from '../src/figures.js';
import { readMotionLibrary } from '../src/motion.js';
import { bakeInto } from '../src/motion_bake.js';
import { keyedClip, mirrorKeyed, limitsOf, isAngleChannel, keyTracks } from '../src/motion_author.js';
import { createMotionChecker } from '../src/motion_check.js';
import { footballKit, footballMotionTable } from '../kits/football/index.js';
import { withFootballWork, FOOTBALL_WORK, WORK_CLIP_NAMES } from '../kits/football/motion/work.js';
import { BASE_POSE } from '../kits/football/motion/keys.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const table = footballMotionTable(JSON.parse(await readFile(new URL(footballKit.motions.meta), 'utf8')));
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const base = await readMotionLibrary(footballKit.motions.gltf, table, { read });
const lib = withFootballWork(base, assets.skeleton, { bakeInto, keyedClip, mirrorKeyed });

test('adds its clips and actions, and leaves the library it was given alone', () => {
  for (const n of WORK_CLIP_NAMES) { assert.ok(lib.clips[n], n); assert.equal(base.clips[n], undefined, `${n} would replace a baked clip`); }
  assert.equal(new Set(WORK_CLIP_NAMES).size, WORK_CLIP_NAMES.length);
  for (const [n, a] of Object.entries(FOOTBALL_WORK.actions)) {
    assert.equal(base.table.actions[n], undefined, `${n} would replace a football action`);
    for (const c of [a.clip, ...(a.blend || [])].filter(Boolean)) assert.ok(lib.clips[c], `${n}: clip ${c}`);
    for (const x of [a.next, a.upper].filter(Boolean)) assert.ok(lib.table.actions[x], `${n}: ${x}`);
  }
});

test('every authored angle is inside its joint limits', () => {
  for (const k of FOOTBALL_WORK.keyed) for (const [ch, tr] of Object.entries(keyTracks(k.keys, { ...BASE_POSE, ...k.base }))) {
    const lim = isAngleChannel(ch) && limitsOf(ch); if (!lim) continue;
    for (const v of tr.v) v.forEach((x, i) => { if (lim[i]) assert.ok(x >= lim[i][0] && x <= lim[i][1], `${k.name} ${ch}[${i}] = ${x}`); });
  }
});

test('every clip passes the motion checker', () => {
  const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry });
  for (const n of WORK_CLIP_NAMES) assert.deepEqual(ck.check(lib.clips[n], lib.table.clips[n]).fails, [], n);
});
