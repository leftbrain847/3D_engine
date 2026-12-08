// The lower lashes (src/face_hair.js lowerLashCards, FACE_RENDER.lashes.lower): on every look they root on the lower
// lid's margin (within half a millimetre of its edge, measured again here by a finer look from the front than the
// bake's), point down and forward, ride the margin's skin, and follow the lid when it moves: the lids' resting opening
// (openLids, baked) and an expression that lifts the lower lid (AU7, the lid tightener, as a morph).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadFigureAssets } from '../src/figures.js';
import { bakeFace, hairMeshes, FACE_RENDER } from '../src/face_render.js';
import { lowerLashCards } from '../src/face_hair.js';
import { eyeFits, EYE_SOCKET } from '../src/eye_socket.js';
import { muscleFrame, auDisplacement } from '../src/face_muscles.js';
import { sagAmount } from '../src/skin_sag.js';
import { footballKit } from '../kits/football/index.js';

const LOOKS = ['f_afro_24', 'f_bun_47', 'f_bun_61', 'f_long_28', 'f_wavy_38', 'm_crew_55', 'm_fade_45', 'm_mustache_70', 'm_office_34', 'm_textured_29'];
const TOL = 0.0005; // m: a root's distance from the lid's edge
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const lookSpec = async (id) => JSON.parse(await readFile(new URL(`../designs/looks/${id}.json`, import.meta.url))).spec;
let assetsP = null;
const assets = () => (assetsP ||= loadFigureAssets({ body: footballKit.figures.body, read, textures: false }));
const FINE = { ...EYE_SOCKET, cols: 41, steps: 240 }; // a finer look at the opening than the bake's (15 columns, 48 steps)
const seeded = (s = 7) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

/** A lash root's distance (m) from the lower lid's edge in front view (its fitted parabola, over x round the eyeball). */
function offEdge(p, fits) {
  const F = fits.find((f) => Math.sign(f.c[0]) === Math.sign(p[0])), dx = p[0] - F.c[0];
  return Math.abs(p[1] - (F.c[1] + F.lo[0] + F.lo[1] * dx + F.lo[2] * dx * dx));
}

test('lower lashes root on the lower lid\'s margin on every look, point down and ride its skin', async () => {
  const A = await assets(), L = FACE_RENDER.lashes;
  for (const id of LOOKS) {
    const spec = await lookSpec(id), out = bakeFace(A, spec, spec), body = out.body;
    assert.ok(body.userData.lids?.length === 2, `${id}: the bake keeps both lids' edges`);
    const cards = lowerLashCards(body, L, sagAmount(spec), seeded()), fine = eyeFits(body, out.eyes, FINE), P = body.attributes.position;
    const per = [0, 0]; let worst = 0, ride = 0;
    for (const c of cards) {
      per[c.p[0] > 0 ? 0 : 1]++; worst = Math.max(worst, offEdge(c.p, fine));
      ride = Math.max(ride, Math.hypot(P.getX(c.ri) - c.p[0], P.getY(c.ri) - c.p[1], P.getZ(c.ri) - c.p[2]));
      assert.ok(c.d[1] < -0.2 && c.d[2] > 0.5, `${id}: a lower lash points down and forward`);
    }
    const want = Math.round(L.count * L.lower.count * (1 - L.lower.aged.count * sagAmount(spec)));
    assert.ok(per[0] >= 0.9 * want && per[1] >= 0.9 * want, `${id}: lashes along both lower lids (${per})`);
    assert.ok(worst < TOL, `${id}: every root within ${TOL * 1000} mm of the lower lid's edge (worst ${(worst * 1000).toFixed(2)} mm)`);
    assert.ok(ride < 0.0015, `${id}: each rides a margin vertex near it (${(ride * 1000).toFixed(2)} mm)`);
    // they are in the lashes' mesh, which follows the body by `follow`
    const lashes = hairMeshes(body, spec).find((m) => m.name === 'lashes'), fl = lashes.geometry.userData.follow;
    const lowSet = new Set(cards.map((c) => c.ri)); let low = 0; for (const i of fl) if (P.getY(i) < body.userData.lids[0].c[1] - 0.003) low++;
    assert.ok(low >= 10 * 0.9 * 2 * want && lowSet.size > 10, `${id}: the mesh's lower lashes follow the lower margin's vertices (${low / 10} lashes)`);
  }
});

test('lower lashes follow the lid: the baked resting opening (openLids) and an expression lifting the lower lid (AU7)', async () => {
  const A = await assets(), L = FACE_RENDER.lashes, spec = await lookSpec('f_bun_47');
  // openLids opens this look's lids at the bake (tests/eye_socket: 7.9 -> 9.1 mm); the lashes sit on each bake's own edge
  const shut = bakeFace(A, spec, spec, { lids: false }), open = bakeFace(A, spec, spec);
  const cs = lowerLashCards(shut.body, L, 0, seeded()), co = lowerLashCards(open.body, L, 0, seeded());
  const lo = (b) => b.userData.lids[0].lo[0];
  assert.ok(lo(shut.body) - lo(open.body) > 0.00005, `openLids lowers the lower lid (${((lo(shut.body) - lo(open.body)) * 1000).toFixed(2)} mm)`);
  for (const [b, cards] of [[shut, cs], [open, co]]) { const fine = eyeFits(b.body, b.eyes, FINE); for (const c of cards) assert.ok(offEdge(c.p, fine) < TOL, 'on its own bake\'s edge'); }
  // AU7 as the morph moves each lash with the vertex it follows (expressions.js followMorphs): moved so, the roots stay on the moved lid's edge
  const body = open.body, d = auDisplacement(muscleFrame(body), 'AU7'), moved = body.clone(); moved.setIndex(body.index);
  const MP = moved.attributes.position; for (let i = 0; i < MP.count; i++) MP.setXYZ(i, MP.getX(i) + d[3 * i], MP.getY(i) + d[3 * i + 1], MP.getZ(i) + d[3 * i + 2]);
  const fits0 = eyeFits(body, open.eyes, FINE), fits1 = eyeFits(moved, open.eyes, FINE);
  assert.ok(fits1[0].lo[0] - fits0[0].lo[0] > 0.0005, `AU7 lifts the lower lid (${((fits1[0].lo[0] - fits0[0].lo[0]) * 1000).toFixed(2)} mm)`);
  let worst = 0;
  for (const c of co) { const p = [c.p[0] + d[3 * c.ri], c.p[1] + d[3 * c.ri + 1], c.p[2] + d[3 * c.ri + 2]]; if (Math.abs(p[0] - Math.sign(p[0]) * Math.abs(fits1[0].c[0])) < 0.008) worst = Math.max(worst, offEdge(p, fits1)); }
  assert.ok(worst < 2 * TOL, `the lashes ride the lifted lid (worst ${(worst * 1000).toFixed(2)} mm off its edge)`);
});
