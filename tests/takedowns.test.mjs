// Takedowns (src/takedowns.js): the pair follows where the attacker comes from, partners are placed by the pair's
// align, every keyed channel stays inside the joint limits, and the set bakes on the real rig and adds to a library
// without touching what it already has (football's table keeps its own clips and actions).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createPoser, limitsOf, AUTHOR } from '../src/motion_author.js';
import { loadFigureAssets } from '../src/figures.js';
import { footballKit, FOOTBALL_ACTIONS } from '../kits/football/index.js';
import { TAKEDOWNS, TAKEDOWN_KEYED, TAKEDOWN_ACTIONS, TAKEDOWN_PAIRS, takedown, pairPlace, placeOn, approachAngle, takedownClipDefs, withTakedowns, FREE_STAND } from '../src/takedowns.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test('a takedown picks front or behind by where the attacker comes from, whichever way the victim faces', () => {
  for (const h of [0, 1.2, -2.7]) {
    const v = { x: 2, z: -1, heading: h }, at = (deg) => ({ x: v.x + Math.sin(h + (deg * Math.PI) / 180) * 3, z: v.z + Math.cos(h + (deg * Math.PI) / 180) * 3 });
    assert.equal(takedown(at(10), v).kind, 'takedown_front');
    assert.equal(takedown(at(170), v).kind, 'takedown_behind');
    assert.equal(takedown(at(-150), v).kind, 'takedown_behind');
    const td = takedown(at(180), v);
    assert.equal(td.a.action, 'td_behind'); assert.equal(td.b.action, 'td_fall_forward');
    assert.ok(near(td.b.x, v.x) && near(td.b.z, v.z), 'the victim stays put');
    // the attacker is placed 0.6 m behind him, facing the same way
    assert.ok(near(Math.hypot(td.a.x - v.x, td.a.z - v.z), 0.6, 1e-9));
    assert.ok(Math.abs(Math.abs(approachAngle(td.a, v)) - Math.PI) < 1e-6);
  }
  assert.equal(takedown({ x: 0, z: 5 }, { x: 0, z: 0 }, { kind: 'takedown_behind' }).kind, 'takedown_behind');
});

test('held pairs: the dragger at the victim\'s head, the carried on the carrier', () => {
  const v = { x: 0, z: 0, heading: 0 }, d = pairPlace('drag', v);
  assert.equal(d.a.action, 'drag'); assert.equal(d.b.action, 'dragged'); assert.ok(d.a.z < -1.5 && near(d.b.z, 0));
  const c = pairPlace('carry', { x: 1, z: 1, heading: 0.5 });
  assert.equal(c.a.action, 'carry'); assert.ok(near(c.a.x, 1) && near(c.a.heading, 0.5));
  assert.deepEqual(c.b, { action: 'carried', ...placeOn(TAKEDOWN_PAIRS.carry.align, { x: 1, z: 1, heading: 0.5 }) });
});

test('every keyed channel stays inside the joint limits; victims start from the free-armed stand', () => {
  for (const k of TAKEDOWN_KEYED) for (const key of k.keys) for (const [n, v] of Object.entries(key)) {
    const lim = limitsOf(n); if (!lim || v == null) continue;
    [].concat(v).forEach((x, i) => { if (lim[i]) assert.ok(x >= lim[i][0] && x <= lim[i][1], `${k.name} t=${key.t} ${n}[${i}] = ${x}`); });
  }
  for (const n of ['td_fall_forward', 'td_fall_back']) {
    const k0 = TAKEDOWN_KEYED.find((k) => k.name === n).keys[0];
    assert.equal(k0.handL, null); assert.equal(k0.handR, null); assert.deepEqual(k0.armL, FREE_STAND.armL); // no ball carry
  }
  for (const p of Object.values(TAKEDOWN_PAIRS)) for (const c of [p.a, p.b]) assert.ok(TAKEDOWN_ACTIONS[c], c);
  for (const n of ['change_outfit', 'hide_body', 'untie']) { assert.ok(TAKEDOWN_ACTIONS[n].once); assert.equal(TAKEDOWN_ACTIONS[n].next, 'idle'); }
});

test('bakes on the real rig; the grab lands on the victim; a library keeps its own clips and actions', async () => {
  const a = await assetsP, poser = createPoser(a.skeleton);
  const defs = Object.fromEntries(takedownClipDefs(poser).map((d) => [d.name, d]));
  // at the grab, the attacker's left hand closes round the front of the victim's chest (0.6 m ahead of the attacker, plus
  // the victim's own lean forward as he starts to fall)
  const ch = defs.td_behind.sample(0.3);
  assert.ok(ch.handL && ch.handL[2] > 0.6 && ch.handL[2] < 1.3 && ch.handL[1] > 0.9, `${ch.handL}`);
  const keep = new THREE.AnimationClip('idle', 1, []);
  const lib = { clips: { idle: keep }, table: { clips: { idle: { duration: 1, speed: 0, loop: true } }, actions: { idle: FOOTBALL_ACTIONS.idle, carry: FOOTBALL_ACTIONS.carry } } };
  const out = withTakedowns(lib, a.skeleton);
  assert.equal(out.clips.idle, keep);
  assert.equal(out.table.actions.carry, FOOTBALL_ACTIONS.carry, 'football\'s carry (the ball) wins over the takedown carry');
  for (const k of TAKEDOWN_KEYED) {
    if (k.name === 'idle') continue;
    assert.ok(out.clips[k.name] instanceof THREE.AnimationClip, k.name);
    assert.ok(near(out.table.clips[k.name].duration, k.duration, 0.05), k.name);
  }
  assert.ok(out.table.actions.td_behind && out.table.actions.untie);
  assert.equal(lib.table.actions.td_behind, undefined, 'the library passed in is not changed');
});
