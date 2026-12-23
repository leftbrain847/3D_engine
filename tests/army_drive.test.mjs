// A battle sim's units played on armies: names to numbers, blows that land on time, loops on the army's own clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driveArmies } from '../src/army_drive.js';
import { ARMY_ACTIONS, createArmyClips, readArmyData, strikeTime } from '../src/army_data.js';
import { synthArmy } from './army_synth.mjs';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const fake = (names) => { const calls = []; return { data: { kinds: names.map((name) => ({ name })) }, calls, army: { begin: (dt) => calls.push(['begin', dt]), put: (...a) => calls.push(['put', ...a]), end: (...a) => calls.push(['end', ...a]) } }; };

test('strikeTime: the blow lands on the sim\'s beat, never runs backwards, and stays in the clip', () => {
  for (const [period, blowAt, strike, length] of [[1.4, 0.5, 0.4, 1.0], [1.1, 0.5, 0.7, 1.3], [2.5, 0.6, 1.5, 2.4], [2.5, 0.6, 0.6, 3.5]]) {
    near(strikeTime(blowAt * period, period, blowAt, strike, length), strike);
    let was = -1;
    for (let t = 0; t <= period; t += 0.02) { const c = strikeTime(t, period, blowAt, strike, length); assert.ok(c >= was - 1e-9 && c >= 0 && c <= length); was = c; }
  }
});

test('an attack given a period shows its strike frame when the blow lands, whichever variant plays', () => {
  const { json, buffer } = synthArmy(), data = readArmyData(json, buffer), attack = ARMY_ACTIONS.indexOf('attack'), c = createArmyClips(data, 40), period = 1.4, blowAt = 0.5;
  for (let t = 0; t < blowAt * period - 1e-9; t += 0.05) { c.begin(0.05); for (let s = 0; s < 40; s++) c.put(s, 0, attack, 0, t, period, blowAt); }
  c.begin(0.05); const seen = new Set();
  for (let s = 0; s < 40; s++) { c.put(s, 0, attack, 0, blowAt * period, period, blowAt); const clip = data.clips[c.clip[s]]; seen.add(clip.name); if (clip.strike) near(c.clock[s], clip.strike); }
  assert.ok(data.clips.some((k) => k.strike > 0), 'the test figure has a strike'); assert.ok(seen.size > 1, 'more than one variant was checked');
});

test('units go to the army that draws their kind; blows keep the sim\'s clock and loops do not', () => {
  const foot = fake(['spear', 'archer']), horse = fake(['cavalry']), d = driveArmies([foot, horse]), A = (n) => ARMY_ACTIONS.indexOf(n);
  assert.equal(d.kind('dragon'), -1); assert.equal(d.act('juggle'), -1);
  assert.equal(d.act('idle'), A('hold')); assert.equal(d.act('work'), A('hammer')); assert.equal(d.act('run'), A('run')); assert.equal(d.act('walk'), A('walk'));
  d.begin(0.1);
  assert.equal(d.put(7, d.kind('cavalry'), 1, 1, 2, 3, 0.5, d.act('attack'), 0, 0.4, 1.5, 0.5), true);
  assert.equal(d.put(8, d.kind('archer'), 0, 4, 5, 6, 0, d.act('run'), 3.6, 0.4), true);
  assert.equal(d.put(9, d.kind('dragon'), 0, 4, 5, 6, 0, d.act('run'), 3.6, 0.4), false);
  d.end('camera', 800);
  assert.deepEqual(horse.calls, [['begin', 0.1], ['put', 7, 0, 1, 1, 2, 3, 0.5, A('attack'), 0, 0.4, 1.5, 0.5], ['end', 'camera', 800]]);
  assert.deepEqual(foot.calls[1].slice(0, 11), ['put', 8, 1, 0, 4, 5, 6, 0, A('run'), 3.6, -1]);
});

test('a soldier with no walk of his own marches when told to walk; a kind with one keeps it', () => {
  const { json, buffer } = synthArmy(), A = (n) => ARMY_ACTIONS.indexOf(n);
  delete json.kinds.spear.actions.walk; delete json.kinds.spear.actions.run;
  const data = readArmyData(json, buffer), k = data.kinds[data.kindIndex.spear];
  assert.deepEqual(k.actions[A('walk')], k.actions[A('march')]); assert.deepEqual(k.actions[A('run')], k.actions[A('march')]);
  assert.deepEqual(k.actions[A('cheer')], k.actions[A('hold')], 'nothing near a cheer: he stands');
  const calls = [], d = driveArmies([{ data, army: { put: (...a) => calls.push(a[7]) } }]);
  d.put(0, d.kind('spear'), 0, 0, 0, 0, 0, d.act('walk'), 1.6, 0); d.put(1, d.kind('sword'), 0, 0, 0, 0, 0, d.act('walk'), 1.6, 0);
  assert.deepEqual(calls, [A('march'), A('walk')]);
});

test('a man standing about takes another clip each time round; one with a single way to stand just loops', () => {
  const { json, buffer } = synthArmy(), hold = ARMY_ACTIONS.indexOf('hold');
  json.kinds.spear.actions.hold = ['hold', 'march'];
  const data = readArmyData(json, buffer), c = createArmyClips(data, 4), seen = [new Set(), new Set()], fades = [0, 0];
  for (let f = 0; f < 600; f++) { c.begin(1 / 30); for (let s = 0; s < 2; s++) { c.put(s, s, hold, 0, -1); seen[s].add(c.clip[s]); if (f && c.blend[s] < 1) fades[s]++; } }
  assert.equal(seen[0].size, 2); assert.equal(seen[1].size, 1); assert.ok(fades[0] > 0, 'it blends over'); assert.equal(fades[1], 0, 'and never restarts');
});
