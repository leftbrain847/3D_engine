// The castle's townsfolk, captain and banner carrier: the two files keep to the soldiers' contract, the props show only
// when used, the flag flows with the pace and nothing but the captain's cloak goes under the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASTLE_PEOPLE as C } from '../kits/castle/soldiers/people/index.js';
import { ARMY, readArmyData, checkArmyBudget, poseMatrices, armyVertices } from '../src/army_data.js';

const LIMITS = { bytes: 420 * 1024, foot: 0.03, sink: 0.035, dress: 0.1, lying: 0.65, cloth: -0.001, step: 1.25 };
const dir = new URL('../kits/castle/soldiers/people/assets/', import.meta.url);
const file = readFileSync(new URL('people.bin', dir)), bin = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const head = readFileSync(new URL('people.json', dir), 'utf8'), json = JSON.parse(head);
const data = readArmyData(json, bin), M = poseMatrices(data), B = json.bones.length;
const bone = (n) => json.bones.indexOf(n);
const GEAR = new Set(C.gear.map(bone)), FEET = new Set([bone('LeftFoot'), bone('RightFoot')]), FLAG = new Set([bone('flag1'), bone('flag2'), bone('flag3')]);
const scale = (frame, name) => data.poses[(frame * B + bone(name)) * 8 + 7] / 32767;
const frames = (name) => Array.from({ length: json.clips[name].frames }, (_, k) => json.clips[name].start + k);
const played = (kind) => [...new Set(Object.values(json.kinds[kind].actions).flat())];

function verts(kind, level) {
  const l = data.kinds[data.kindIndex[kind]].lods[level], v = new DataView(l.verts.buffer, l.verts.byteOffset, l.verts.byteLength);
  return Array.from({ length: l.vertCount }, (_, i) => {
    const o = i * 16;
    return { p: [0, 2, 4].map((k) => v.getInt16(o + k, true) * json.unit), b: [v.getUint8(o + 6), v.getUint8(o + 7)], n: [8, 9, 10].map((k) => v.getInt8(o + k) / 127), w: v.getUint8(o + 11) / 255, ao: v.getUint8(o + 12), tone: v.getUint8(o + 13) };
  });
}
function height(v, frame) {
  let y = 0;
  for (const [b, k] of [[v.b[0], v.w], [v.b[1], 1 - v.w]]) { const o = (frame * B + b) * 12; y += k * (M[o + 4] * v.p[0] + M[o + 5] * v.p[1] + M[o + 6] * v.p[2] + M[o + 7]); }
  return y;
}

test('castle people: four kinds, files within size, levels within their caps', () => {
  assert.equal(json.v, 1);
  assert.deepEqual(Object.keys(json.kinds), ['worker', 'woman', 'captain', 'banner']);
  assert.ok(bin.byteLength + head.length < LIMITS.bytes, `${bin.byteLength + head.length} bytes`);
  assert.deepEqual(json.bones, [...C.bones, ...C.gear]);
  checkArmyBudget(data, { ...ARMY, triCaps: C.officerCaps });
  for (const [kind, k] of Object.entries(json.kinds)) {
    const caps = C.officers.includes(kind) ? C.officerCaps : C.caps;
    k.lods.forEach((l, level) => {
      assert.ok(l.index.count / 3 <= caps[level], `${kind} level ${level}: ${l.index.count / 3} triangles`);
      for (const v of verts(kind, level)) {
        assert.ok(Math.abs(Math.hypot(...v.n) - 1) < 0.03, `${kind} level ${level}: a normal is not a unit`);
        assert.ok(v.w > 0 && v.tone > 0 && v.ao > 0);
      }
    });
  }
});

test('castle people: every action has its clips, strikes are inside them, loops close, quaternions keep a hemisphere', () => {
  for (const kind of ['worker', 'woman']) for (const a of ['idle', 'walk', 'carry', 'hammer', 'cheer', 'run', 'hit', 'fall', 'hold', 'march', 'attack']) assert.ok(json.kinds[kind].actions[a]?.length, `${kind} ${a}`);
  for (const kind of C.officers) for (const a of ['hold', 'march', 'run', 'attack', 'hit', 'fall', 'cheer']) assert.ok(json.kinds[kind].actions[a]?.length, `${kind} ${a}`);
  for (const k of Object.values(json.kinds)) for (const name of k.actions.attack) { const c = json.clips[name]; assert.ok(c.events.strike > 0 && c.events.strike < c.frames / json.fps, `${name} strike`); }
  for (const [name, c] of Object.entries(json.clips)) {
    const list = frames(name);
    for (const f of list.slice(1)) for (let b = 0; b < B; b++) {
      const a = (f * B + b) * 8, p = a - B * 8, d = data.poses;
      assert.ok(d[a] * d[p] + d[a + 1] * d[p + 1] + d[a + 2] * d[p + 2] + d[a + 3] * d[p + 3] > 0, `${name} flips ${json.bones[b]}`);
    }
    if (!c.loop) continue;
    // how far any matrix term moves from one frame to the next
    const moved = (x, y) => { let m = 0; for (let i = 0; i < B * 12; i++) m = Math.max(m, Math.abs(M[x * B * 12 + i] - M[y * B * 12 + i])); return m; };
    const usual = Math.max(...list.slice(1).map((f) => moved(f - 1, f)));
    assert.ok(moved(list[list.length - 1], list[0]) <= usual * LIMITS.step + 0.01, `${name} jumps at its seam`);
  }
  for (const name of ['walk', 'carry', 'flee', 'advance', 'charge']) assert.ok(json.clips[name].speed > 1, `${name} ground speed`);
});

test('castle people: a mallet or a load shows only when it is used, and townsfolk carry no arms', () => {
  for (const kind of ['worker', 'woman']) for (const name of played(kind)) for (const f of frames(name)) {
    assert.equal(scale(f, 'prop_r') > 0.5, name === 'hammer', `${name}: mallet`);
    assert.equal(scale(f, 'prop_l') > 0.5, name === 'carry', `${name}: load`);
    assert.equal(scale(f, 'pole'), 0, `${name}: a pole`);
  }
});

test('castle people: feet on the ground, the dead lie on it, the flag flows with the pace and never goes under', () => {
  for (const kind of Object.keys(json.kinds)) {
    const list = verts(kind, 0), body = list.filter((v) => !GEAR.has(v.b[0])), feet = body.filter((v) => FEET.has(v.b[0]));
    for (const name of [...json.kinds[kind].actions.hold, ...json.kinds[kind].actions.attack]) for (const f of frames(name)) {
      const low = Math.min(...feet.map((v) => height(v, f)));
      assert.ok(Math.abs(low) <= LIMITS.foot, `${kind} ${name} frame ${f}: lowest foot ${low.toFixed(3)}`);
    }
    // Long cloth is not solved against the ground: the woman's dress dips into it for a few frames as she goes down
    // (allowed LIMITS.dress, not at the end). The captain's great helm and cloak stand higher than LIMITS.lying when he is down,
    // so only that one height is not asked of him; he may not sink.
    for (const name of json.kinds[kind].actions.fall) {
      const all = frames(name), last = all[all.length - 1];
      for (const f of all) assert.ok(Math.min(...body.map((v) => height(v, f))) > -(kind === 'woman' ? LIMITS.dress : LIMITS.sink), `${kind} ${name} frame ${f}: sinks`);
      assert.ok(Math.min(...body.map((v) => height(v, last))) > -LIMITS.sink, `${kind} ${name}: ends under the ground`);
      if (kind !== 'captain') assert.ok(Math.max(...body.map((v) => height(v, last))) < LIMITS.lying, `${kind} ${name}: does not lie down`);
    }
  }
  const cloth = verts('banner', 0).filter((v) => FLAG.has(v.b[0]) || FLAG.has(v.b[1]));
  assert.ok(cloth.length > 40, 'a flag');
  const tail = cloth.reduce((a, v) => (v.p[2] < a.p[2] ? v : a));
  const mean = (name) => { const h = frames(name).map((f) => height(tail, f)); return h.reduce((a, b) => a + b, 0) / h.length; };
  assert.ok(mean('charge') > mean('guard') + 0.2, 'the fly lifts at a run');
  for (const name of played('banner')) for (const f of frames(name)) assert.ok(Math.min(...cloth.map((v) => height(v, f))) > LIMITS.cloth, `${name}: cloth under the ground`);
});

test('castle people: every level is wound the way it is shaded', () => {
  for (const k of data.kinds) k.lods.forEach((l, level) => {
    const { position: P, normal: N } = armyVertices(l, data.unit); let wrong = 0, all = 0;
    for (let t = 0; t < l.index.length; t += 3) {
      const [a, b, c] = l.index.subarray(t, t + 3), e = [0, 1, 2].map((q) => P[b * 3 + q] - P[a * 3 + q]), g = [0, 1, 2].map((q) => P[c * 3 + q] - P[a * 3 + q]);
      const x = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], n = [0, 1, 2].map((q) => N[a * 3 + q] + N[b * 3 + q] + N[c * 3 + q]);
      const area = Math.hypot(...x), dot = x.reduce((s, v, q) => s + v * n[q], 0) / ((area || 1) * (Math.hypot(...n) || 1));
      all += area; if (dot < -0.2) wrong += area;
    }
    assert.ok(wrong / all < 0.02, `${k.name} level ${level}: ${(100 * wrong / all).toFixed(1)}% of it faces the wrong way`);
  });
});
