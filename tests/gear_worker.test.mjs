import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFigureAssets, gearLevel, FIGURES } from '../src/figures.js';
import { packGear, unpackGear, serveGear, createGearWorker } from '../src/gear_worker.js';
import { tailoredOutfit } from '../src/tailored.js';
import { footballKit } from '../kits/football/index.js';
import { uniforms as U } from '../kits/1924/uniforms.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const load = () => readFigureAssets({ body: footballKit.figures.body, read, textures: false });
const outfit = () => tailoredOutfit(U.cuts.field, { colors: U.palettes.feldgrau, rank: U.ranks.colonel }), spec = { values: {} }, level = FIGURES.levels.phone[2];

/** Two ports joined through structuredClone with its transfer list: what a real Worker does to a message. */
function pair() {
  const a = {}, b = {}; a.postMessage = (m, t) => { const c = structuredClone(m, { transfer: t ?? [] }); setTimeout(() => b.onmessage({ data: c }), 0); };
  b.postMessage = (m, t) => { const c = structuredClone(m, { transfer: t ?? [] }); setTimeout(() => a.onmessage({ data: c }), 0); }; return [a, b];
}

test('gear worker: what comes back is the geometry the page would have built, and the page finds it in its cache', async () => {
  const page = await load(), there = await load(), [port, inside] = pair(), o = outfit(); serveGear(inside, async () => ({ assets: there, outfitOf: (id) => (id === 'colonel' ? outfit() : null) }));
  const gear = createGearWorker(port, page); assert.equal(gear.has(o, 2, spec), false);
  const [a, b] = await Promise.all([gear.want(o, 'colonel', 2, spec), gear.want(o, 'colonel', 2, spec)]); assert.ok(a && b); assert.equal(gear.stats.built, 1, 'asked once'); assert.ok(gear.has(o, 2, spec));
  const mine = gearLevel(await load(), spec, o, level), got = gearLevel(page, spec, o, level);
  for (const [n, at] of Object.entries(mine.gear.attributes)) assert.deepEqual(got.gear.attributes[n].array, at.array, n);
  assert.deepEqual(got.gear.index.array, mine.gear.index.array); assert.deepEqual(got.bodyIndex.array, mine.bodyIndex.array); assert.deepEqual(got.gear.userData.garmentRanges, mine.gear.userData.garmentRanges);
});

test('gear worker: a wrong outfit, or no worker, says no and leaves the page to build it', async () => {
  const page = await load(), [port, inside] = pair(), o = outfit(); serveGear(inside, async () => ({ assets: page, outfitOf: () => ({ key: 'other' }) }));
  const gear = createGearWorker(port, page); assert.equal(await gear.want(o, 'colonel', 2, spec), false); assert.match(gear.stats.error, /differs/);
  const none = createGearWorker(null, page); assert.equal(none.alive, false); assert.equal(await none.want(o, 'colonel', 2, spec), false);
  assert.equal(unpackGear(packGear(null).data), null);
});
