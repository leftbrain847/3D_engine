// The castle's baked toy lancer: the two files keep to the army contract, the hooves stay on the ground, the man stays
// in his saddle, and the dead lie flat and still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASTLE_CAVALRY as C } from '../kits/castle/soldiers/cavalry/index.js';
import { readArmyData, checkArmyBudget, armyVertices, ARMY } from '../src/army_data.js';

const LIMITS = { bytes: 450 * 1024, frames: 450, bones: 64, hoof: 0.04, seat: 0.03, sink: 0.04, dead: 0.95, still: 0.03, step: 1.25 };
const dir = new URL('../kits/castle/soldiers/cavalry/assets/', import.meta.url);
const file = readFileSync(new URL('cavalry.bin', dir)), bin = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const json = JSON.parse(readFileSync(new URL('cavalry.json', dir), 'utf8'));
const data = readArmyData(json, bin), B = json.bones.length, U = json.unit, kind = json.kinds.cavalry;
const bone = (n) => json.bones.indexOf(n);
const pose = (frame, b) => data.poses.subarray((frame * B + b) * 8, (frame * B + b) * 8 + 8);
const frames = (name) => Array.from({ length: json.clips[name].frames }, (_, k) => json.clips[name].start + k);
const RIDER = new Set(C.riderBones.map(bone)), GEAR = new Set(C.gear.map(bone)), HORSE = new Set(C.horseBones.map(bone));
const HOOVES = ['fhoof_L', 'fhoof_R', 'hhoof_L', 'hhoof_R'].map(bone);

function verts(level) {
  const l = data.kinds[0].lods[level], v = new DataView(l.verts.buffer, l.verts.byteOffset, l.verts.byteLength);
  return Array.from({ length: l.vertCount }, (_, i) => {
    const o = i * 16;
    return { p: [0, 2, 4].map((k) => v.getInt16(o + k, true) * U), b: [v.getUint8(o + 6), v.getUint8(o + 7)], n: [8, 9, 10].map((k) => v.getInt8(o + k) / 127), w: v.getUint8(o + 11) / 255, ao: v.getUint8(o + 12), tone: v.getUint8(o + 13) };
  });
}
/** A rest-pose point carried by one bone's transform in a frame. */
function carry(p, frame, b) {
  const a = pose(frame, b), s = a[7] / 32767, x = p[0] * s, y = p[1] * s, z = p[2] * s, qx = a[0] / 32767, qy = a[1] / 32767, qz = a[2] / 32767, qw = a[3] / 32767;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + qy * tz - qz * ty + a[4] * U, y + qw * ty + qz * tx - qx * tz + a[5] * U, z + qw * tz + qx * ty - qy * tx + a[6] * U];
}
const height = (v, f) => { const a = carry(v.p, f, v.b[0])[1]; return v.w < 1 ? a * v.w + carry(v.p, f, v.b[1])[1] * (1 - v.w) : a; };
const near = verts(0);
const lowest = (list, f) => list.reduce((low, v) => Math.min(low, height(v, f)), Infinity);
const highest = (list, f) => list.reduce((top, v) => Math.max(top, height(v, f)), -Infinity);

test('castle cavalry: offsets, ranges, caps, bones and size', () => {
  assert.equal(json.v, 1);
  checkArmyBudget(data, { ...ARMY, triCaps: C.triCaps });
  assert.ok(bin.byteLength < LIMITS.bytes, `${bin.byteLength} bytes`);
  assert.ok(json.frames < LIMITS.frames && B < LIMITS.bones, `${json.frames} frames, ${B} bones`);
  assert.deepEqual(json.bones.slice(-C.gear.length), C.gear);
  assert.deepEqual(json.bones.slice(-2), ['prop_r', 'prop_l']);
  assert.equal(json.poses.offset % 4, 0);
  assert.ok(kind.height > 2 && kind.radius > 0.4);
  kind.lods.forEach((l, level) => {
    assert.equal(l.verts.offset % 4, 0); assert.equal(l.index.offset % 4, 0);
    const list = verts(level);
    for (const v of list) {
      assert.ok(v.b[0] < B && v.b[1] < B && v.w > 0);
      assert.ok(Math.abs(Math.hypot(...v.n) - 1) < 0.03, `level ${level}: a normal is not a unit`);
      assert.ok(v.ao >= Math.floor(C.ao.floor * 255) && v.tone > 0);
    }
  });
});

test('castle cavalry: unit quaternions in one hemisphere, real clips, strikes inside, loops close', () => {
  for (const name of Object.keys(json.clips)) frames(name).forEach((f, k) => {
    for (let b = 0; b < B; b++) {
      const a = pose(f, b);
      assert.ok(Math.abs(Math.hypot(a[0], a[1], a[2], a[3]) / 32767 - 1) < 0.001, `${name} frame ${k} bone ${b}`);
      if (k) { const p = pose(f - 1, b); assert.ok(a[0] * p[0] + a[1] * p[1] + a[2] * p[2] + a[3] * p[3] > 0, `${name} frame ${k} flips ${json.bones[b]}`); }
    }
  });
  assert.equal(kind.actions.attack.length, 2); assert.equal(kind.actions.fall.length, 2);
  for (const name of kind.actions.attack) { const c = json.clips[name]; assert.ok(c.events.strike > 0 && c.events.strike < (c.frames - 1) / json.fps, `${name} strike`); }
  // how far a mid-body point of each bone moves between two frames
  const moved = (a, b) => Math.max(...json.bones.map((_, i) => { const p = carry([0, 1.3, 0], a, i), q = carry([0, 1.3, 0], b, i); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }));
  for (const [name, c] of Object.entries(json.clips)) {
    if (!c.loop) continue;
    const list = frames(name), usual = Math.max(...list.slice(1).map((f) => moved(f - 1, f)));
    assert.ok(moved(list[list.length - 1], list[0]) <= usual * LIMITS.step + 0.005, `${name} jumps at its seam`);
  }
  assert.ok(Math.abs(json.clips.march.speed - 1.6) < 0.1 && Math.abs(json.clips.run.speed - C.gallop.speed) < 0.3);
});

test('castle cavalry: hooves on the ground where planted, never through it', () => {
  const hooves = HOOVES.map((b) => near.filter((v) => v.b[0] === b && v.p[1] < 0.09));
  assert.ok(hooves.every((h) => h.length >= 2), 'every hoof keeps a sole');
  for (const level of [0, 1]) {
    const horse = verts(level).filter((v) => HORSE.has(v.b[0]));
    for (const name of ['hold', 'march', 'run', 'lance_thrust', 'lance_over', 'hit']) for (const f of frames(name)) assert.ok(lowest(horse, f) > -LIMITS.hoof, `level ${level} ${name} frame ${f}: sinks ${lowest(horse, f).toFixed(3)}`);
  }
  for (const name of ['hold', 'lance_thrust', 'lance_over']) for (const f of frames(name)) for (const h of hooves) assert.ok(Math.abs(lowest(h, f)) <= LIMITS.hoof, `${name} frame ${f}: hoof at ${lowest(h, f).toFixed(3)}`);
  for (const name of ['march', 'run']) frames(name).forEach((f, k) => hooves.forEach((h, i) => {
    if (json.planted[name][k][i]) assert.ok(Math.abs(lowest(h, f)) <= LIMITS.hoof, `${name} frame ${k} hoof ${i}: planted but at ${lowest(h, f).toFixed(3)}`);
  }));
  assert.ok(json.planted.march.every((p) => p.some(Boolean)));
  // a gallop has all four off the ground for a moment, and a hoof that stays down goes back at the clip's speed
  assert.ok(json.planted.run.some((p) => !p.some(Boolean)), 'no suspension');
  const run = frames('run');
  hooves.forEach((h, i) => run.forEach((f, k) => {
    if (!k || !json.planted.run[k][i] || !json.planted.run[k - 1][i]) return;
    const v = (carry(h[0].p, f - 1, h[0].b[0])[2] - carry(h[0].p, f, h[0].b[0])[2]) * json.fps;
    assert.ok(Math.abs(v - json.clips.run.speed) < 0.8, `run frame ${k} hoof ${i} slides: ${v.toFixed(2)} m/s`);
  }));
});

test('castle cavalry: the rider keeps his seat', () => {
  const { seat, hips, hipLift } = json.anchors;
  for (const name of Object.keys(json.clips).filter((n) => !kind.actions.fall.includes(n))) {
    const rest = name === 'hit' || name.startsWith('lance') ? 0.08 : LIMITS.seat; // a blow or a lunge lifts him a little
    for (const f of frames(name)) {
      const s = carry(seat, f, bone('back')), h = carry(hips, f, bone('Hips'));
      const d = Math.hypot(h[0] - s[0], h[1] - s[1] - hipLift, h[2] - s[2]);
      assert.ok(d <= rest, `${name} frame ${f}: hips ${d.toFixed(3)} from the saddle`);
    }
  }
});

test('castle cavalry: the dead lie flat, still and on the ground', () => {
  const horse = near.filter((v) => HORSE.has(v.b[0])), rider = near.filter((v) => RIDER.has(v.b[0])), gear = near.filter((v) => GEAR.has(v.b[0]));
  for (const name of kind.actions.fall) {
    const all = frames(name), last = all[all.length - 1];
    for (const f of all) for (const [what, list] of [['horse', horse], ['rider', rider]]) assert.ok(lowest(list, f) > -LIMITS.sink, `${name} frame ${f}: ${what} sinks ${lowest(list, f).toFixed(3)}`);
    for (const [what, list, top] of [['horse', horse, LIMITS.dead], ['rider', rider, 0.7], ['gear', gear, 0.7]]) {
      assert.ok(highest(list, last) < top, `${name}: ${what} ends ${highest(list, last).toFixed(2)} m high`);
      assert.ok(lowest(list, last) > -LIMITS.sink * 2 && lowest(list, last) < 0.08, `${name}: ${what} rests at ${lowest(list, last).toFixed(2)}`);
    }
    for (const b of json.bones.keys()) { const p = carry([0, 1.3, 0], last, b), q = carry([0, 1.3, 0], last - 1, b); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < LIMITS.still, `${name}: ${json.bones[b]} still moving`); }
  }
});

test('castle cavalry: the lance never goes through the helm, the chest or the shield', () => {
  const lance = near.filter((v) => v.b[0] === bone('prop_r')), shield = near.filter((v) => v.b[0] === bone('prop_l'));
  const mean = (list) => [0, 1, 2].map((k) => list.reduce((a, v) => a + v.p[k], 0) / list.length);
  // the lance's axis from its own ends, and the middles of what it must miss, at rest
  const ends = [Math.min, Math.max].map((pick) => [0, pick(...lance.map((v) => v.p[1])), 0]);
  const head = near.filter((v) => v.b[0] === bone('Head')), chest = near.filter((v) => v.b[0] === bone('Spine1'));
  const miss = [['helm', mean(head), bone('Head'), 0.17], ['chest', mean(chest), bone('Spine1'), 0.17], ['shield', mean(shield), bone('prop_l'), 0.17]];
  for (const name of Object.keys(json.clips).filter((n) => !kind.actions.fall.includes(n))) for (const f of frames(name)) {
    const [a, b] = ends.map((p) => carry(p, f, bone('prop_r'))), d = [0, 1, 2].map((k) => b[k] - a[k]);
    for (const [what, p, on, clear] of miss) {
      const q = carry(p, f, on), u = Math.max(0, Math.min(1, [0, 1, 2].reduce((s, k) => s + (q[k] - a[k]) * d[k], 0) / [0, 1, 2].reduce((s, k) => s + d[k] * d[k], 0)));
      const gap = Math.hypot(...[0, 1, 2].map((k) => a[k] + d[k] * u - q[k]));
      assert.ok(gap > clear, `${name} frame ${f}: lance ${gap.toFixed(2)} m from the ${what}`);
    }
  }
});

test('castle cavalry: the lance keeps 5 cm off the head and helm in every clip', () => {
  const head = near.filter((v) => v.b[0] === bone('Head') && v.b[1] === bone('Head')), lance = near.filter((v) => v.b[0] === bone('prop_r'));
  // the head and helm as a stack of discs about its own upright axis: solid, so a shaft through the middle is caught too
  const lo = Math.min(...head.map((v) => v.p[1])), hi = Math.max(...head.map((v) => v.p[1])), step = 0.04;
  const cx = head.reduce((a, v) => a + v.p[0], 0) / head.length, cz = head.reduce((a, v) => a + v.p[2], 0) / head.length;
  const discs = [];
  for (let y = lo; y < hi; y += step) {
    const at = head.filter((v) => v.p[1] >= y - step / 2 && v.p[1] <= y + step * 1.5);
    if (at.length) discs.push([y, Math.min(hi, y + step), Math.max(...at.map((v) => Math.hypot(v.p[0] - cx, v.p[2] - cz)))]);
  }
  // the shaft's thickness (not the pennon's reach) and its length, from its own rest shape
  const butt = Math.min(...lance.map((v) => v.p[1])), tip = Math.max(...lance.map((v) => v.p[1]));
  const girth = Math.max(...lance.filter((v) => Math.abs(v.p[2]) < 0.1).map((v) => Math.hypot(v.p[0], v.p[2])));
  const worst = {};
  for (const name of Object.keys(json.clips)) frames(name).forEach((f, k) => {
    const a = carry([0, butt, 0], f, bone('prop_r')), b = carry([0, tip, 0], f, bone('prop_r')), H = pose(f, bone('Head'));
    const [qx, qy, qz, qw] = [-H[0], -H[1], -H[2], H[3]].map((x) => x / 32767), s = H[7] / 32767;
    for (let i = 0; i <= 200; i++) {
      // the point of the shaft, taken back into the head's rest space
      const x = a[0] + (b[0] - a[0]) * i / 200 - H[4] * U, y = a[1] + (b[1] - a[1]) * i / 200 - H[5] * U, z = a[2] + (b[2] - a[2]) * i / 200 - H[6] * U;
      const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      const p = [(x + qw * tx + qy * tz - qz * ty) / s, (y + qw * ty + qz * tx - qx * tz) / s, (z + qw * tz + qx * ty - qy * tx) / s];
      const r = Math.hypot(p[0] - cx, p[2] - cz);
      const gap = Math.min(...discs.map(([y0, y1, R]) => Math.hypot(Math.max(0, r - R), Math.max(0, y0 - p[1], p[1] - y1)))) - girth;
      if (!(name in worst) || gap < worst[name].gap) worst[name] = { gap, k };
    }
  });
  const bad = Object.entries(worst).filter(([, w]) => w.gap < 0.05).map(([n, w]) => `${n} frame ${w.k}: ${w.gap.toFixed(3)} m`);
  assert.deepEqual(bad, []);
});

test('every level is wound the way it is shaded: a face lit from behind renders black', () => {
  for (const [dirName, file] of [['../kits/castle/soldiers/cavalry/assets/', 'cavalry'], ['../kits/castle/soldiers/assets/', 'army']]) {
    const at = (ext) => new URL(`${dirName}${file}.${ext}`, import.meta.url), f = readFileSync(at('bin'));
    const d = readArmyData(JSON.parse(readFileSync(at('json'), 'utf8')), f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
    for (const k of d.kinds) k.lods.forEach((l, level) => {
      const { position: P, normal: N } = armyVertices(l, d.unit); let wrong = 0, all = 0;
      for (let t = 0; t < l.index.length; t += 3) {
        const [a, b, c] = l.index.subarray(t, t + 3), e = [0, 1, 2].map((q) => P[b * 3 + q] - P[a * 3 + q]), g = [0, 1, 2].map((q) => P[c * 3 + q] - P[a * 3 + q]);
        const x = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], n = [0, 1, 2].map((q) => N[a * 3 + q] + N[b * 3 + q] + N[c * 3 + q]);
        const area = Math.hypot(...x), dot = x.reduce((s, v, q) => s + v * n[q], 0) / ((area || 1) * (Math.hypot(...n) || 1));
        all += area; if (dot < -0.2) wrong += area;
      }
      assert.ok(wrong / all < 0.02, `${k.name} level ${level}: ${(100 * wrong / all).toFixed(1)}% of it faces the wrong way`);
    });
  }
});
