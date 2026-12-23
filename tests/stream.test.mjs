import test from 'node:test';
import assert from 'node:assert/strict';
import { STREAM, viewShare, wantLevel, createStreamer } from '../src/stream.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
/** A streamer on a fake clock, and an item whose loads, jobs, shows and frees are written down. */
function rig(cfg = {}) {
  let t = 0; const log = [], S = createStreamer({ now: () => t, config: { everyS: 0, linger: 1, ...cfg } });
  const level = (id, k, o = {}) => ({ ...o, load: o.load ?? (async () => { log.push(`load ${id}${k}`); return k; }), jobs: o.jobs ?? (() => [() => { t += 2; }, () => { t += 2; return `${id}${k}`; }]), show: (r) => log.push(`show ${r}`), hide: (r) => log.push(`hide ${r}`), free: o.keep ? undefined : (r) => log.push(`free ${r}`) });
  const run = async (view, n = 1, dt = 0.1, ms) => { for (let i = 0; i < n; i++) { S.update(view, dt, ms); await tick(); } };
  return { S, log, level, run };
}
const at = (x, o = {}) => ({ x, z: 0, y: 0, dirX: 1, dirZ: 0, fov: 55, ...o });

test('stream: a finer level by size on screen, so near or zoomed in both bring it', () => {
  const it = { size: 2, levels: [{ share: 0.02 }, { share: 0.2 }] };
  assert.equal(wantLevel(it, 200, 55), -1); assert.equal(wantLevel(it, 30, 55), 0); assert.equal(wantLevel(it, 5, 55), 1);
  assert.equal(wantLevel(it, 30, 12), 1, 'a long lens at 30 m'); assert.ok(viewShare(2, 5, 55) > viewShare(2, 10, 55));
  const edge = 2 / (2 * Math.tan((55 * Math.PI) / 360) * 0.19); assert.equal(wantLevel(it, edge, 55), 0); assert.equal(wantLevel(it, edge, 55, 1), 1, 'one already shown holds at the edge');
});

test('stream: coarse first, then fine in its place, never a hole; freed only when out of view and unwanted a while', async () => {
  const { S, log, level, run } = rig(); S.add({ id: 'a', x: 5, z: 0, size: 2, levels: [level('a', 0, { share: 0.02 }), level('a', 1, { share: 0.2 })] });
  await run(at(0), 6); assert.equal(S.level('a'), 1);
  assert.ok(log.indexOf('show a0') < log.indexOf('show a1') && log.indexOf('show a1') < log.indexOf('hide a0'), log.join());
  await run(at(-60, { dirX: 1 }), 30); assert.equal(S.level('a'), 0, 'far and still in view: the coarse one'); 
  await run(at(400, { dirX: 1 }), 30); assert.equal(S.level('a'), -1, 'behind and far: gone'); assert.ok(log.includes('free a1') && log.includes('free a0'));
});

test('stream: it loads for where you will be, and what is in front comes first', async () => {
  const { S, log, level, run } = rig({ loads: 1 });
  S.add({ id: 'back', x: -14, z: 0, near: 20, levels: [level('back', 0)] }); S.add({ id: 'front', x: 14, z: 0, near: 20, levels: [level('front', 0)] });
  await run(at(0), 5); assert.equal(log.find((l) => l.startsWith('load')), 'load front0');
  S.add({ id: 'ahead', x: 27, z: 0, near: 20, levels: [level('ahead', 0)] }); await run(at(0), 5); assert.equal(S.level('ahead'), -1);
  await run(at(0, { vx: 5, vz: 0 }), 5); assert.equal(S.level('ahead'), 0, 'running at it');
});

test('stream: building is sliced: one small job a frame when the frame is full', async () => {
  const { S, level, run } = rig(); S.add({ id: 'r', x: 1, z: 0, near: 9, levels: [level('r', 0)] });
  await run(at(0), 1, 0.1, 1); await run(at(0), 1, 0.1, 1); assert.equal(S.level('r'), -1, 'half built'); await run(at(0), 1, 0.1, 1); assert.equal(S.level('r'), 0); assert.ok(S.settled(['r'])); assert.ok(S.stats.worstJobMs <= 2);
});

test('stream: a failed load is tried again later and then left alone; a removed item never appears; a pinned one stays', async () => {
  const { S, log, level, run } = rig({ retry: [0.5] }); let n = 0;
  S.add({ id: 'f', x: 0, z: 0, near: 9, levels: [level('f', 0, { load: async () => { n++; throw new Error('offline'); } })] });
  await run(at(0), 30); assert.equal(n, 2); assert.ok(S.settled(), 'a failure does not hold a loading screen for ever');
  let done; S.add({ id: 'g', x: 0, z: 0, near: 9, levels: [level('g', 0, { load: () => new Promise((r) => { done = r; }) })] }); await run(at(0), 2); S.remove('g'); done(1); await run(at(0), 3); assert.ok(!log.includes('show g0'));
  S.add({ id: 'p', x: 0, z: 0, near: 9, levels: [level('p', 0)] }); await run(at(0), 4); S.pin('p', 0); await run(at(500), 40); assert.equal(S.level('p'), 0);
  S.pin('p', null); await run(at(500), 40); assert.equal(S.level('p'), -1); assert.equal(STREAM.loads, 4);
});

test('stream: a job may wait on a promise (shaders) while other items go on; if it fails the item is left alone', async () => {
  const { S, log, level, run } = rig(); let go;
  S.add({ id: 'w', x: 0, z: 0, near: 9, priority: 5, levels: [level('w', 0, { jobs: () => [() => new Promise((r) => { go = r; }), (v) => `w${v}`] })] }); S.add({ id: 'o', x: 0, z: 0, near: 9, levels: [level('o', 0)] });
  await run(at(0), 6); assert.equal(S.level('w'), -1); assert.equal(S.level('o'), 0); assert.equal(S.busy(), 1); go(7); await run(at(0), 3); assert.ok(log.includes('show w7'));
  S.add({ id: 'x', x: 0, z: 0, near: 9, levels: [level('x', 0, { jobs: () => [() => Promise.reject(new Error('no'))] })] }); await run(at(0), 5); assert.equal(S.level('x'), -1); assert.equal(S.stats.failed, 1); assert.equal(S.busy(), 0);
});
