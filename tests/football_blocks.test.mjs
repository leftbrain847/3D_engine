// The paired blocks (kits/football/motion/contact_blocks.js): the drive block, the shed to either side and the
// pancake. pairedContact's 'block' options pick them and leave the old calls alone; the drive loop's planted feet hold
// while both roots travel; a shed blocker keeps his feet; a pancaked man ends on his back under the blocker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPoser } from '../src/motion_author.js';
import { pairAt } from '../src/motion_contact_check.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballClipDefs } from '../tools/football/motions.mjs';
import { footballKit, CONTACT_PAIRS, pairedContact, pileContact, placeAt, restAt } from '../kits/football/index.js';
import { BLOCKS } from '../kits/football/motion/contact_blocks.js';

const meta = JSON.parse(await readFile(new URL('../kits/football/assets/players/motions.json', import.meta.url), 'utf8'));
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const poser = createPoser((await loadFigureAssets({ body: footballKit.figures.body, read, textures: false })).skeleton);
const defs = Object.fromEntries(footballClipDefs().map((d) => [d.name, d]));
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const A = { x: 2, z: 3, heading: 0.7 }, B = { x: 2 + 1.1 * Math.sin(0.7), z: 3 + 1.1 * Math.cos(0.7), heading: 0.7 - Math.PI };
const both = (name, t) => { const p = CONTACT_PAIRS[name]; return pairAt(poser, { a: defs[p.a], b: defs[p.b] }, p.align, t); };

test('block options pick the drive, the shed to each side and the pancake; the old calls are as before', () => {
  const pick = (o) => { const pc = pairedContact('block', A, B, { meta, ...o }); return [pc.pair, pc.a.action, pc.b.action]; };
  assert.deepEqual(pick({ drive: true }), ['block_drive', 'bk_drive', 'bk_driven']);
  assert.deepEqual(pick({ shed: 'l' }), ['block_shed_l', 'bk_shed_l', 'bk_shedder_l']);
  assert.deepEqual(pick({ shed: 'r' }), ['block_shed_r', 'bk_shed_r', 'bk_shedder_r']);
  assert.deepEqual(pick({ pancake: true }), ['block_pancake', 'bk_pancake', 'bk_pancaked']);
  assert.deepEqual(pick({}), ['block', 'block_lock', 'block_lock']);
  assert.deepEqual(pick({ winner: 'a' }), ['block_shove', 'block_shove', 'block_shoved']);
  for (const o of [{}, { winner: 'a' }, { winner: 'b' }]) assert.equal('drive' in pairedContact('block', A, B, o), false);
  // the winner still says who is a
  const swapped = pairedContact('block', B, A, { pancake: true, winner: 'b' });
  assert.ok(swapped.swapped && near(swapped.b.x, B.x) && near(swapped.b.z, B.z));
});

test('the drive: both roots travel together along the blocker\'s facing at the clips\' speed', () => {
  const pc = pairedContact('block', A, B, { drive: true, meta }), p0 = placeAt(pc, 0.5), p1 = placeAt(pc, 2.5);
  assert.equal(meta.clips.bk_drive.speed, BLOCKS.drive.speed); assert.equal(meta.clips.bk_driven.speed, BLOCKS.drive.speed);
  for (const who of ['a', 'b']) {
    assert.ok(near(p1[who].x - p0[who].x, Math.sin(pc.a.heading) * 2 * BLOCKS.drive.speed, 1e-9), who);
    assert.ok(near(p1[who].z - p0[who].z, Math.cos(pc.a.heading) * 2 * BLOCKS.drive.speed, 1e-9), who);
  }
  const big = pairedContact('block', A, B, { drive: true, scale: { a: 1.1, b: 1.1 } });
  assert.ok(near(big.drive.mps, 1.1 * BLOCKS.drive.speed));
});

test('the drive loop\'s feet plant at that speed: with the roots moving, a planted toe holds its spot on the turf', () => {
  const { period, speed, duty, lands } = BLOCKS.drive, dt = 1 / 120;
  for (const [name, dir] of [['bk_drive', 1], ['bk_driven', -1]]) {
    for (const [i, toe] of ['LeftToeBase', 'RightToeBase'].entries()) {
      // through one stance: the toe over the ground, the root carried along (dir: he goes forward, or back)
      const spot = [];
      for (let t = lands[name][i] * period; t <= (lands[name][i] + duty) * period + 1e-9; t += dt) {
        poser.pose(defs[name].sample(t % period)); const p = poser.joints()[toe];
        assert.ok(p[1] < 0.06, `${name} ${toe} @${t.toFixed(2)}: ${p[1].toFixed(3)} m up in its stance`);
        spot.push([p[0], p[2] + dir * speed * t]);
      }
      const drift = Math.max(...spot.map((q) => Math.hypot(q[0] - spot[0][0], q[1] - spot[0][1])));
      assert.ok(drift < 0.06, `${name} ${toe}: slides ${drift.toFixed(3)} m over a stance of ${(speed * duty * period).toFixed(2)} m`);
    }
  }
});

test('hands inside: through the drive the blocker\'s hands stay on the man\'s chest', () => {
  for (let t = 0; t < BLOCKS.drive.period; t += 1 / 30) {
    const { jointsA: a, jointsB: b } = both('block_drive', t);
    for (const h of ['LeftHand', 'RightHand']) assert.ok(Math.hypot(...a[h].map((v, i) => v - b.Spine1[i])) < 0.3, `${h} @${t.toFixed(2)}`);
  }
});

test('the shed: thrown to the named side, the blocker stays on his feet; the defender runs on past him', () => {
  for (const [side, sign] of [['l', 1], ['r', -1]]) {
    const name = `block_shed_${side}`, p = CONTACT_PAIRS[name], T = defs[p.a].duration;
    assert.ok(T >= 0.7 && T <= 0.9);
    for (let t = 0; t <= T; t += 1 / 30) assert.ok(both(name, t).jointsA.Hips[1] > 0.6, `${name}: up @${t.toFixed(2)}`);
    const { jointsA: a, jointsB: b } = both(name, T);
    assert.ok(sign * a.Hips[0] > 0.7, `${name}: a ends on the defender's ${side} (${a.Hips[0].toFixed(2)})`);
    assert.ok(b.Hips[2] > a.Hips[2] + 0.3 && b.Head[1] > 1.45, `${name}: b past him, upright`);
    const pc = pairedContact('block', A, B, { shed: side, meta });
    assert.equal(restAt(pc, 'a', meta).action, null); assert.equal(restAt(pc, 'b', meta).action, null);
  }
});

test('the pancake: the man ends on his back, the blocker on top of him', () => {
  const T = defs.bk_pancake.duration, { jointsA: a, jointsB: b } = both('block_pancake', T);
  assert.ok(T > 1 && T < 1.4);
  assert.equal(meta.clips.bk_pancaked.end.lying, 'back');
  assert.ok(b.Hips[1] < 0.3 && b.Head[1] < 0.45, 'flat');
  assert.ok(a.Hips[1] > b.Hips[1] + 0.2 && a.Spine1[1] > b.Spine1[1] + 0.2, 'above him');
  assert.ok(Math.hypot(a.Hips[0] - b.Hips[0], a.Hips[2] - b.Hips[2]) < 0.35, 'hips over his hips');
  const pc = pairedContact('block', A, B, { pancake: true, meta });
  assert.equal(restAt(pc, 'b', meta).action, 'down_back');
  const r = restAt(pc, 'a', meta); assert.ok(Number.isFinite(r.x) && Number.isFinite(r.z) && r.action === 'down');
});

test('nobody lands on a pancake: the blocker is still on top of him', () => {
  assert.equal(pileContact(pairedContact('block', A, B, { pancake: true, meta }), { x: 5, z: 3, heading: 0 }, { meta }), null);
});
