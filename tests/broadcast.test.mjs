// The broadcast rig: pure maths, no WebGL. Eased (no overshoot, no jitter), frames what it is told to, and follows
// J's football rule through the kit's playFraming.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBroadcast, smoothDamp, fovToFit, variantFor, cameraPlatform, placeShot, BROADCAST, planField, planStadium } from '../src/index.js';
import { playFraming, FOOTBALL_CAMERA } from '../kits/football/index.js';

const load = (n) => JSON.parse(readFileSync(new URL(`../kits/football/presets/${n}.json`, import.meta.url)));
const field = planField(load('pro_field')), stadium = planStadium(load('pro_bowl'), field);
const PORTRAIT = 390 / 844, LANDSCAPE = 844 / 390;
const run = (rig, input, frames, dt = 1 / 60) => { let s; for (let i = 0; i < frames; i++) s = rig.update(typeof input === 'function' ? input(i) : input, dt); return s; };
/** Is p inside the frustum of a shot (with the rig's aspect)? */
function inFrame(shot, p, aspect) {
  const f = { x: shot.look.x - shot.pos.x, y: shot.look.y - shot.pos.y, z: shot.look.z - shot.pos.z }, l = Math.hypot(f.x, f.y, f.z); f.x /= l; f.y /= l; f.z /= l;
  const r = { x: -f.z, y: 0, z: f.x }, rl = Math.hypot(r.x, r.z); r.x /= rl; r.z /= rl;
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const d = { x: p.x - shot.pos.x, y: (p.y ?? 1) - shot.pos.y, z: p.z - shot.pos.z }, z = d.x * f.x + d.y * f.y + d.z * f.z;
  const t = Math.tan((shot.fov * Math.PI) / 360);
  return z > 0 && Math.abs(d.x * u.x + d.y * u.y + d.z * u.z) / z <= t * 1.001 && Math.abs(d.x * r.x + d.z * r.z) / z <= t * aspect * 1.001;
}

test('smoothDamp is critically damped: no overshoot, frame-rate independent', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const s = { v: 0 }; let x = 0, prev = 0;
    for (let t = 0; t < 3; t += dt) { x = smoothDamp(x, 10, s, 0.4, dt); assert.ok(x <= 10 + 1e-9 && x >= prev - 1e-9, 'monotonic, never past the target'); prev = x; }
    assert.ok(Math.abs(x - 10) < 0.01, `settles (dt ${dt})`);
  }
  const at = (dt) => { const s = { v: 0 }; let x = 0; for (let t = 0; t < 0.5 - 1e-9; t += dt) x = smoothDamp(x, 10, s, 0.4, dt); return x; };
  assert.ok(Math.abs(at(1 / 30) - at(1 / 120)) < 0.15, 'about the same after half a second at 30 or 120 fps');
});

test('auto picks the behind-the-play view in portrait and the sideline in landscape', () => {
  assert.equal(variantFor('auto', PORTRAIT), 'behind'); assert.equal(variantFor('auto', LANDSCAPE), 'sideline');
  assert.equal(variantFor('endzone', PORTRAIT), 'endzone');
  assert.equal(run(createBroadcast(), { focus: { x: 0, z: 0 }, aspect: PORTRAIT }, 1).variant, 'behind');
});

test('variants stand where broadcasts stand', () => {
  const c = { x: 5, y: 0, z: -10 };
  const side = placeShot('sideline', c, 1, field), end = placeShot('endzone', c, 1, field), behind = placeShot('behind', c, 1, field);
  assert.ok(side.pos.x < field.turf.minX && side.pos.y > 10, 'high on side A, off the field');
  assert.ok(end.pos.z < field.play.minZ && end.pos.y > 10, 'behind the end line the play goes away from');
  assert.ok(placeShot('endzone', c, -1, field).pos.z > field.play.maxZ, 'the other end when the play goes -z');
  assert.ok(behind.pos.z < c.z && behind.look.z > c.z && behind.pos.y > 20, 'behind and above, looking downfield');
  const plat = cameraPlatform(stadium);
  assert.ok(plat.rail > field.turf.maxX + 3 && plat.rail < field.turf.maxX + 3 + stadium.tiers[0].back, 'on the lowest tier');
  const row = stadium.rows.filter((r) => r.tier === 0 && r.offset <= plat.rail - field.turf.maxX - 3).at(-1);
  assert.ok(plat.height > row.y + 2, 'above the rows in front');
  const rig = createBroadcast({ variant: 'sideline', field, stadium }), s = run(rig, { focus: { x: 0, z: 0 }, aspect: LANDSCAPE }, 5);
  assert.ok(Math.abs(s.pos.x + plat.rail) < 1e-6 && Math.abs(s.pos.y - plat.height) < 1e-6, 'the rig uses the platform');
});

test('the shot keeps every point it is told to keep, and zoom narrows the lens', () => {
  for (const variant of ['sideline', 'endzone', 'behind']) for (const aspect of [PORTRAIT, LANDSCAPE]) {
    const keep = [{ x: -20, z: -5 }, { x: 18, z: 25 }, { x: 0, z: -12 }];
    const s = run(createBroadcast({ variant, field }), { focus: { x: 0, z: -12 }, keep, zoom: 0, aspect }, 240);
    for (const p of keep) assert.ok(inFrame(s, p, aspect) || s.fov >= BROADCAST.fov.max - 1e-6, `${variant} ${aspect.toFixed(2)} keeps (${p.x}, ${p.z})`);
  }
  const wide = run(createBroadcast({ variant: 'sideline', field }), { focus: { x: 0, z: 0 }, zoom: 0, aspect: LANDSCAPE }, 240);
  const tight = run(createBroadcast({ variant: 'sideline', field }), { focus: { x: 0, z: 0 }, zoom: 1, aspect: LANDSCAPE }, 240);
  assert.ok(tight.fov < wide.fov * 0.6, `tight ${tight.fov.toFixed(1)} vs wide ${wide.fov.toFixed(1)}`);
  assert.ok(fovToFit({ x: 0, y: 10, z: -30 }, { x: 0, y: 0, z: 0 }, [{ x: 100, y: 0, z: 0 }], 1) === BROADCAST.fov.max, 'clamped');
});

test('never jittery: a wobbling focus inside the dead zone leaves the shot still; a run is followed smoothly', () => {
  const rig = createBroadcast({ variant: 'sideline', field });
  run(rig, { focus: { x: 0, z: 0 }, zoom: 0.8, aspect: LANDSCAPE }, 120);
  const a = rig.update({ focus: { x: 0, z: 0 }, zoom: 0.8, aspect: LANDSCAPE }, 1 / 60);
  const b = run(rig, (i) => ({ focus: { x: Math.sin(i * 2.1) * 0.8, z: Math.cos(i * 1.7) * 0.8 }, zoom: 0.8, aspect: LANDSCAPE }), 120);
  assert.ok(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 1e-6 && Math.abs(a.fov - b.fov) < 1e-6, 'the dead zone swallows the wobble');
  // a carrier at 8 m/s with noisy positions: the camera's steps stay smooth (no frame jumps more than twice the last)
  let last = null, lastStep = null, worst = 0;
  run(rig, (i) => ({ focus: { x: ((i * 7919) % 13) / 13 - 0.5, z: i * (8 / 60) + ((i * 104729) % 11) / 22 }, zoom: 0.85, aspect: LANDSCAPE }), 1);
  for (let i = 0; i < 240; i++) {
    const s = rig.update({ focus: { x: ((i * 7919) % 13) / 13 - 0.5, z: i * (8 / 60) + ((i * 104729) % 11) / 22 }, zoom: 0.85, aspect: LANDSCAPE }, 1 / 60);
    if (last) { const step = Math.abs(s.pos.z - last.pos.z); if (lastStep > 0.02) worst = Math.max(worst, step / lastStep); lastStep = step; }
    last = s;
  }
  assert.ok(worst < 1.5, `camera speed changes gently (worst frame-to-frame ratio ${worst.toFixed(2)})`);
  assert.ok(last.pos.z > 15, 'it followed the run');
  rig.snap(); const j = rig.update({ focus: { x: 0, z: 40 }, zoom: 0.8, aspect: LANDSCAPE }, 1 / 60); assert.ok(Math.abs(j.look.z - 40) < 3, 'snap jumps');
});

test('J\'s football rule: runs tight on the carrier, passes wide on the route tree until the throw, then the ball', () => {
  const qb = { x: 0, z: -5 }, receivers = [{ x: -20, z: 10 }, { x: -8, z: 14 }, { x: 18, z: 12 }], ball = { x: 0, z: -5 };
  const run1 = playFraming({ phase: 'live', kind: 'run', ball, carrier: { x: 2, z: 3 } });
  assert.deepEqual(run1, { focus: { x: 2, z: 3 }, keep: [{ x: 2, z: 3 }], zoom: FOOTBALL_CAMERA.run });
  const pass = playFraming({ phase: 'live', kind: 'pass', thrown: false, ball, qb, receivers, route_ends: [{ x: -8, z: 30 }] });
  assert.equal(pass.zoom, 0); assert.equal(pass.keep.length, 5);
  const air = playFraming({ phase: 'live', kind: 'pass', thrown: true, ball: { x: 0, z: 0, vx: 0, vz: 20 }, target: receivers[1] });
  assert.deepEqual(air.focus, { x: 0, z: 20 * FOOTBALL_CAMERA.lead }); assert.ok(air.zoom > pass.zoom && air.zoom < run1.zoom);
  assert.equal(playFraming({ phase: 'live', kind: 'pass', thrown: true, caught: true, ball, carrier: receivers[1] }).zoom, FOOTBALL_CAMERA.after_catch);
  // through the rig: the whole route tree is in a portrait frame before the throw
  const s = run(createBroadcast({ field }), { ...pass, dir: 1, aspect: PORTRAIT }, 240);
  for (const p of pass.keep) assert.ok(inFrame(s, p, PORTRAIT), `route tree point (${p.x}, ${p.z}) in frame`);
  assert.ok(run(createBroadcast({ field }), { ...run1, dir: 1, aspect: PORTRAIT }, 240).fov < s.fov, 'a run is tighter');
});
