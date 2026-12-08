// The eyes in their sockets (eye_socket.js), the hooded upper lid (skin_sag.js hood) and aged eyes (eyeMaterial).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets } from '../src/figures.js';
import { faceSpec } from '../src/faces.js';
import { bakeFace, eyeMaterial, FACE_RENDER } from '../src/face_render.js';
import { eyeFits, eyeBalls, irisLift, openLids, EYE_SOCKET } from '../src/eye_socket.js';
import { SAG, hoodAt, sagAmount } from '../src/skin_sag.js';
import { footballKit } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let assetsP = null;
const realAssets = () => (assetsP ||= loadFigureAssets({ body: footballKit.figures.body, read, textures: false }));
const face = (age) => ({ ...faceSpec(11), age });

test('the lids\' opening is found over each eyeball, the iris is turned into it, and the shader gets the socket', async () => {
  const assets = await realAssets();
  for (const age of [25, 75]) {
    const { body, eyes } = bakeFace(assets, face(age), face(age)), fits = eyeFits(body, eyes);
    assert.equal(fits.length, 2, 'both eyes');
    for (const F of fits) {
      assert.ok(F.up && F.lo, 'an opening');
      const h = F.up[0] - F.lo[0]; assert.ok(h > 0.003 && h < 0.014, `a real opening height (${(h * 1000).toFixed(1)} mm)`);
      assert.ok(F.half[0] > 0.008 && F.half[1] > 0.008, 'a real opening width');
      // after the turn the iris's centre (the ball's front) sits inside the opening, its foot near the lower lid
      const lift = irisLift(F); assert.ok(Math.abs(lift) < 0.002, 'already turned: the front sits where the iris should');
      assert.ok(F.lo[0] < 0 && F.up[0] > -EYE_SOCKET.iris, 'the iris shows between the lids');
    }
    const C = eyes.attributes.eyeC, U = eyes.attributes.eyeUp;
    assert.ok(C && U && eyes.attributes.eyeLo, 'socket attributes');
    for (const B of eyeBalls(eyes)) assert.equal(C.getW(B.idx[0]), 2, 'socket on');
  }
});

test('an aged upper lid hoods: skin over the crease hangs down and forward, the crease stays back; a young face is untouched', () => {
  const H = SAG.hood, x = H.eye[0] + 0.006, crease = H.eye[1] + H.crease + H.bend * 0.006 * 0.006;
  const [dy, dz] = hoodAt(x, crease + 0.003, 0.152);
  assert.ok(dy < -0.005 && dz > 0.001, 'the hood hangs down and forward');
  assert.ok(hoodAt(x, crease, 0.152)[1] < 0, 'the crease itself tucks back');
  const lid = hoodAt(x, crease - 0.004, 0.152)[0]; assert.ok(lid < 0 && lid > dy / 3, 'the lid under it droops only a little');
  assert.ok(Math.abs(hoodAt(H.eye[0] - 0.008, crease + 0.003, 0.152)[0]) < Math.abs(dy) / 2, 'the nose side hoods less');
  assert.deepEqual(hoodAt(x, crease + 0.003, 0.12), [0, 0], 'the lid\'s inside is untouched');
  assert.equal(sagAmount({ age: 25 }), 0, 'no sag (so no hood) on a young face');
});

test('aged eyes: their own texture and a heavier socket shade; young eyes keep the light one', () => {
  const assets = { materials: new Map() };
  const young = eyeMaterial(assets, '#587795'), old = eyeMaterial(assets, '#587795', { age: 0.7 });
  assert.notEqual(young, old); assert.equal(eyeMaterial(assets, '#587795', { age: 0.71 }), old, 'ages share a texture per step');
  const Y = young.userData.eyeUniforms, O = old.userData.eyeUniforms;
  assert.ok(O.eSock2.value.x < Y.eSock2.value.x - 0.3, 'the aged socket is darker overall');
  assert.ok(O.eSock.value.x > Y.eSock.value.x && O.eSock.value.y > Y.eSock.value.y, 'a deeper, wider shade under the lid');
  assert.ok(FACE_RENDER.eye.iris > 0.3 && FACE_RENDER.eye.iris < 0.5, 'a real iris: about 5.8 mm on the ~14.5 mm ball');
});

test('the lids rest open to a normal fissure (8-11 mm): a man\'s narrow head opening is raised by the levator\'s tone, an open one left alone', async () => {
  const assets = await realAssets();
  for (const sex of [undefined, 'female']) {
    const f = { ...faceSpec(101, sex ? { sex } : {}), age: 34 }, { body, eyes } = bakeFace(assets, f, f);
    for (const F of eyeFits(body, eyes)) {
      const h = F.up[0] - F.lo[0], mrd1 = F.up[0] - irisLift(F);
      assert.ok(h > EYE_SOCKET.open.fissure - 0.0006 && h < 0.011, `${sex || 'male'}: fissure ${(h * 1000).toFixed(1)} mm`);
      assert.ok(mrd1 > 0.003 && mrd1 < 0.0055, `${sex || 'male'}: the upper lid ${(mrd1 * 1000).toFixed(1)} mm over the iris's centre`);
    }
    assert.ok(openLids(body, eyes) < 0.15, 'opened once: little left to open');
  }
});

test('openLids works on the eye region only (the same move as on the whole face), reuses a shape it has seen, and a far bake skips it', async () => {
  const assets = await realAssets(), f = { ...faceSpec(101), age: 34 };
  const whole = { ...EYE_SOCKET, open: { ...EYE_SOCKET.open, region: null, cache: 0 } };
  const a = bakeFace(assets, f, f, { lids: false }), b = bakeFace(assets, f, f, { lids: false }), c = bakeFace(assets, f, f, { lids: false });
  const kA = openLids(a.body, a.eyes, whole), kB = openLids(b.body, b.eyes), kC = openLids(c.body, c.eyes);
  assert.ok(kA > 0.5, `the head's lids open (AU5 ${kA.toFixed(2)})`);
  const most = (g, h, attr) => { const A = g.attributes[attr].array, B = h.attributes[attr].array; let m = 0; for (let i = 0; i < A.length; i++) m = Math.max(m, Math.abs(A[i] - B[i])); return m; };
  assert.equal(kB, kA); assert.ok(most(a.body, b.body, 'position') < 1e-7 && most(a.body, b.body, 'normal') < 1e-6, 'the eye region\'s move is the whole face\'s');
  assert.equal(kC, kB); assert.equal(most(b.body, c.body, 'position'), 0, 'the cached move is the same');
  // a far, low-detail bake keeps the head's own lids (EYE_SOCKET.open.far); asked, it opens them
  const far = bakeFace(assets, f, f, { detail: false }), shut = bakeFace(assets, f, f, { detail: false, lids: false });
  assert.equal(EYE_SOCKET.open.far, false); assert.equal(most(far.body, shut.body, 'position'), 0, 'far: not opened');
  const asked = bakeFace(assets, f, f, { detail: false, lids: true }); assert.ok(most(asked.body, shut.body, 'position') > 1e-4, 'asked: opened');
  // lids already at the target are left alone (never opened past it)
  const wide = { ...EYE_SOCKET, open: { ...EYE_SOCKET.open, fissure: 0.004, cache: 0 } }, d = bakeFace(assets, f, f, { lids: false });
  assert.equal(openLids(d.body, d.eyes, wide), 0);
});
