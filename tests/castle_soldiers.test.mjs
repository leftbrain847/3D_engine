// The castle's baked toy soldiers: the two files a game loads keep to their contract, and the motions stay on the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASTLE_SOLDIERS } from '../kits/castle/soldiers/index.js';
import { readArmyData, checkArmyBudget } from '../src/army_data.js';

const LIMITS = { bytes: 420 * 1024, foot: 0.03, sink: 0.03, lying: 0.65, limb: 0.35, step: 1.25, turned: 0.02 };
const dir = new URL('../kits/castle/soldiers/assets/', import.meta.url);
const file = readFileSync(new URL('army.bin', dir)), bin = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const json = JSON.parse(readFileSync(new URL('army.json', dir), 'utf8'));
const data = readArmyData(json, bin), B = json.bones.length, U = json.unit;
const army = {
  lod(kind, level) { const l = data.kinds[data.kindIndex[kind]].lods[level]; return { verts: new DataView(l.verts.buffer, l.verts.byteOffset, l.verts.byteLength), count: l.vertCount, index: l.index }; },
  pose: (frame, b) => data.poses.subarray((frame * B + b) * 8, (frame * B + b) * 8 + 8),
};
const bone = (n) => json.bones.indexOf(n);
const GEAR = new Set(CASTLE_SOLDIERS.gear.map(bone)), FEET = new Set([bone('LeftFoot'), bone('RightFoot')]);

/** A mesh's vertices unpacked. */
function verts(kind, level) {
  const { verts: v, count, index } = army.lod(kind, level);
  const list = Array.from({ length: count }, (_, i) => {
    const o = i * 16;
    return { p: [0, 2, 4].map((k) => v.getInt16(o + k, true) * U), b: [v.getUint8(o + 6), v.getUint8(o + 7)], n: [8, 9, 10].map((k) => v.getInt8(o + k) / 127), w: v.getUint8(o + 11) / 255, ao: v.getUint8(o + 12), tone: v.getUint8(o + 13) };
  });
  return { list, index };
}
/** Height of a vertex in a frame. */
function height(v, frame) {
  let y = 0;
  for (const [b, k] of [[v.b[0], v.w], [v.b[1], 1 - v.w]]) {
    if (!k) continue;
    const a = army.pose(frame, b), s = a[7] / 32767, x = v.p[0] * s, yy = v.p[1] * s, z = v.p[2] * s, qx = a[0] / 32767, qy = a[1] / 32767, qz = a[2] / 32767, qw = a[3] / 32767;
    const tx = 2 * (qy * z - qz * yy), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * yy - qy * x);
    y += k * (yy + qw * ty + qz * tx - qx * tz + a[5] * U);
  }
  return y;
}
const frames = (name) => Array.from({ length: json.clips[name].frames }, (_, k) => json.clips[name].start + k);

test('castle soldiers: offsets, ranges and triangle caps', () => {
  assert.equal(json.v, 1); checkArmyBudget(data);
  assert.ok(bin.byteLength < LIMITS.bytes, `${bin.byteLength} bytes`);
  assert.deepEqual(json.bones.slice(-4), ['prop_r', 'prop_l', 'string', 'arrow']);
  assert.equal(json.poses.offset % 4, 0);
  assert.ok(json.poses.offset + json.frames * B * 16 <= bin.byteLength);
  for (const [kind, k] of Object.entries(json.kinds)) {
    assert.ok(k.height > 1.5 && k.radius > 0.2);
    k.lods.forEach((l, level) => {
      assert.equal(l.verts.offset % 4, 0); assert.equal(l.index.offset % 4, 0);
      assert.ok(l.index.count / 3 <= CASTLE_SOLDIERS.caps[level], `${kind} level ${level}: ${l.index.count / 3} triangles`);
      const { list, index } = verts(kind, level);
      assert.ok(index.every((i) => i < list.length));
      for (const v of list) {
        assert.ok(v.b[0] < B && v.b[1] < B && v.w > 0);
        assert.ok(Math.abs(Math.hypot(...v.n) - 1) < 0.03, `${kind} level ${level}: a normal is not a unit`);
        assert.ok(v.ao >= Math.floor(CASTLE_SOLDIERS.ao.floor * 255) && v.tone > 0);
      }
    });
  }
});

test('castle soldiers: quaternions are units and neighbours share a hemisphere', () => {
  for (const [name, c] of Object.entries(json.clips)) {
    assert.ok(c.start >= 0 && c.start + c.frames <= json.frames, name);
    const list = frames(name);
    list.forEach((f, k) => {
      for (let b = 0; b < B; b++) {
        const a = army.pose(f, b);
        assert.ok(Math.abs(Math.hypot(a[0], a[1], a[2], a[3]) / 32767 - 1) < 0.001, `${name} frame ${k} bone ${b}`);
        if (k) { const p = army.pose(f - 1, b); assert.ok(a[0] * p[0] + a[1] * p[1] + a[2] * p[2] + a[3] * p[3] > 0, `${name} frame ${k} flips ${json.bones[b]}`); }
      }
    });
  }
});

test('castle soldiers: actions name real clips, strikes are inside them, loops close', () => {
  for (const [kind, k] of Object.entries(json.kinds)) for (const [action, list] of Object.entries(k.actions)) {
    for (const name of list) {
      const c = json.clips[name];
      assert.ok(c, `${kind} ${action}: no clip ${name}`);
      if (action === 'attack' || action === 'shoot') assert.ok(c.events.strike > 0 && c.events.strike < (c.frames - 1) / json.fps, `${name} strike`);
    }
    if (action === 'fall') assert.equal(list.length, 3);
  }
  // how far a bone's transform moves between two frames: metres, with a turn counted at arm's length
  const moved = (a, b) => Math.max(...json.bones.map((_, i) => { const p = army.pose(a, i), q = army.pose(b, i), dot = Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]) / 32767 ** 2; return Math.hypot(p[4] - q[4], p[5] - q[5], p[6] - q[6]) * U + Math.acos(Math.min(1, dot)); }));
  for (const [name, c] of Object.entries(json.clips)) {
    if (!c.loop) continue;
    const list = frames(name), usual = Math.max(...list.slice(1).map((f) => moved(f - 1, f)));
    assert.ok(moved(list[list.length - 1], list[0]) <= usual * LIMITS.step + 0.005, `${name} jumps at its seam`);
    if (name.startsWith('march') || name.startsWith('run')) assert.ok(c.speed > 1, `${name} ground speed`);
  }
});

test('castle soldiers: feet on the ground, the dead lie on it, a loosed arrow is gone', () => {
  for (const [kind, k] of Object.entries(json.kinds)) {
    const { list } = verts(kind, 0), body = list.filter((v) => !GEAR.has(v.b[0])), feet = body.filter((v) => FEET.has(v.b[0]));
    for (const action of ['hold', 'attack']) for (const name of k.actions[action]) for (const f of frames(name)) {
      const low = Math.min(...feet.map((v) => height(v, f)));
      assert.ok(Math.abs(low) <= LIMITS.foot, `${kind} ${name} frame ${f}: lowest foot ${low.toFixed(3)}`);
    }
    for (const name of k.actions.fall) {
      const all = frames(name), last = all[all.length - 1];
      for (const f of all) assert.ok(Math.min(...body.map((v) => height(v, f))) > -LIMITS.sink, `${kind} ${name} frame ${f}: sinks`);
      const top = Math.max(...body.map((v) => height(v, last)));
      assert.ok(top < LIMITS.lying, `${kind} ${name}: ends ${top.toFixed(2)} m high`);
      const limbs = body.filter((v) => /Hand|Foot/.test(json.bones[v.b[0]])), up = Math.max(...limbs.map((v) => height(v, last)));
      assert.ok(up < LIMITS.limb, `${kind} ${name}: a hand or foot ends ${up.toFixed(2)} m up`);
      const gear = list.filter((v) => GEAR.has(v.b[0]) && army.pose(last, v.b[0])[7] > 0);
      const lie = gear.map((v) => height(v, last));
      assert.ok(Math.min(...lie) > -LIMITS.sink * 2 && Math.max(...lie) < LIMITS.lying, `${kind} ${name}: gear ${Math.min(...lie).toFixed(2)} to ${Math.max(...lie).toFixed(2)}`);
    }
  }
  for (const name of json.kinds.archer.actions.shoot) {
    const c = json.clips[name], at = (s) => army.pose(c.start + Math.round(s * json.fps), bone('arrow'))[7];
    assert.ok(at(c.events.strike - 0.1) > 0, `${name}: no arrow before the loose`);
    assert.equal(at(c.events.strike + 0.07), 0, `${name}: the arrow stays after the loose`);
  }
});

test('castle soldiers: hands and faces are wound the way their normals look', () => {
  const skin = new Set(['Head', 'LeftHand', 'RightHand'].map(bone));
  for (const kind of Object.keys(json.kinds)) for (const level of [0, 1]) {
    const { list, index } = verts(kind, level);
    let all = 0, turned = 0;
    for (let i = 0; i < index.length; i += 3) {
      const t = [0, 1, 2].map((k) => list[index[i + k]]);
      if (!t.every((v) => skin.has(v.b[0]) && v.w === 1)) continue;
      const [a, b, c] = t.map((v) => v.p), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]);
      const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      all++;
      if (face.reduce((s, x, k) => s + x * (t[0].n[k] + t[1].n[k] + t[2].n[k]), 0) < 0) turned++;
    }
    assert.ok(all > 0 && turned / all <= LIMITS.turned, `${kind} level ${level}: ${turned} of ${all} triangles turned`);
  }
});
