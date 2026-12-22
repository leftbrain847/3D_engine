// The tackle that fails (takedown_broken): both end on their feet, and the attacker is thrown back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAKEDOWNS, TAKEDOWN_KEYED, TAKEDOWN_ACTIONS, FREE_STAND, takedown, brokenReel } from '../src/takedowns.js';

test('it is only played when asked for, face to face', () => {
  const v = { x: 1, z: 2, heading: 0.4 }, a = { x: v.x + Math.sin(0.4), z: v.z + Math.cos(0.4) };
  assert.equal(takedown(a, v).kind, 'takedown_front');
  const t = takedown(a, v, { kind: 'takedown_broken' });
  assert.deepEqual([t.a.action, t.b.action], ['td_broken', 'td_break_free']);
  assert.ok(Math.abs(Math.cos(t.a.heading - t.b.heading) + 1) < 1e-9, 'facing each other');
});

test('nobody goes down: both clips run together and end standing, then idle', () => {
  const [a, b] = ['td_broken', 'td_break_free'].map((n) => TAKEDOWN_KEYED.find((k) => k.name === n));
  assert.equal(a.duration, b.duration);
  for (const k of [a, b]) { const end = k.keys.at(-1); assert.deepEqual(end.hips, FREE_STAND.hips); assert.ok(k.keys.every((q) => !q.hips || q.hips[1] > 0.8), `${k.name} stays on his feet`); assert.equal(TAKEDOWN_ACTIONS[k.name].next, 'idle'); }
});

test('the reel starts at the shove, only grows, and ends at its full length', () => {
  let last = 0; for (let k = 0; k <= 1.0001; k += 0.02) { const d = brokenReel(k); assert.ok(d >= last - 1e-12); last = d; }
  assert.equal(brokenReel(0.3), 0); assert.equal(brokenReel(1), TAKEDOWNS.broken.reel); assert.equal(brokenReel(5), TAKEDOWNS.broken.reel);
});
