// The football helmet's shape (kits/football/helmet.js): a shell that covers the jaw and the nape and leaves the face
// open, a mask from the brow to the chin that stands ahead of the face and sits on the jaw flaps, and trim that costs no draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HELMET, buildHelmet, helmetRadii, helmetEdgeAt, helmetOpeningAt, helmetPolAt } from '../kits/football/helmet.js';

// a head as headFit measures the shipped body: centre, size, chin (metres)
const fit = { center: [0, 1.803, 0.064], size: [0.184, 0.25, 0.235], chin: [0, 1.68, 0.121] };
const local = { eyeY: 0.006, noseZ: 0.181 - fit.center[2] - HELMET.back, chinY: fit.chin[1] - fit.center[1] - HELMET.lift };
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
// the vertices a face uses (a grid keeps a few it never draws, where a band has no height)
const drawn = (g) => { const all = verts(g), I = g.index.array, seen = new Set(I); return all.filter((_, i) => seen.has(i)); };
const verts = (g) => { const P = g.attributes.position, out = []; for (let i = 0; i < P.count; i++) out.push([P.getX(i), P.getY(i), P.getZ(i)]); return out; };

test('the shell covers the jaw and the nape, leaves the face open, and stays near the head', () => {
  const { shell } = buildHelmet(THREE, {}, fit), b = box(shell), R = helmetRadii(fit);
  // down the sides to the jaw line, not curling in under the ears
  assert.ok(b.min.y < local.chinY + 0.035, `the flaps stop ${b.min.y.toFixed(3)} against a chin at ${local.chinY.toFixed(3)}`);
  assert.ok(helmetEdgeAt(Math.PI) < -0.06, 'the back comes down to the nape');
  assert.ok(helmetOpeningAt(0)[1] > local.eyeY + 0.02, 'the brow sits over the eyes');
  // the face opening: no shell in front of the face between the brow and the chin
  const inFace = drawn(shell).filter(([x, y, z]) => Math.abs(x) < 0.03 && z > 0.08 && y < helmetOpeningAt(0)[1] - 0.012 && y > local.chinY);
  assert.equal(inFace.length, 0);
  // the wall below the middle keeps most of its width (a ball would be down to 70% at this depth)
  const low = verts(shell).filter(([, y]) => y < -0.08).reduce((m, [x]) => Math.max(m, Math.abs(x)), 0);
  assert.ok(low > R[0] * 0.88, `the flaps are ${low.toFixed(3)} wide of ${R[0].toFixed(3)}`);
  // not a bobblehead: within 5 cm of the head on every side
  for (const k of [0, 1, 2]) assert.ok(R[k] - fit.size[k] / 2 < 0.05);
  assert.ok(Math.abs(helmetPolAt(R, 0) - Math.PI / 2) < 1e-9);
});

test('the shell narrows to the jaw, its bottom edge slopes down to forward flaps, the opening is widest at the eyes', () => {
  const O = HELMET.open, { shell } = buildHelmet(THREE, {}, fit), R = helmetRadii(fit), V = drawn(shell);
  assert.ok(O.wide > O.jaw + 0.3, 'wider at the eyes than at the jaw');
  // halfway between: open at eye height, shell (the flap) lower down
  const mid = helmetOpeningAt((O.wide + O.jaw) / 2);
  assert.ok(mid[1] > local.eyeY && mid[0] < local.eyeY - 0.03 && mid[0] > helmetEdgeAt(0.6) + 0.01, `open from ${mid[0].toFixed(3)} to ${mid[1].toFixed(3)}`);
  assert.equal(helmetOpeningAt(O.wide + 0.05), null);
  assert.equal(helmetOpeningAt(Math.PI), null);
  assert.deepEqual(helmetOpeningAt(-0.6), helmetOpeningAt(0.6));
  // the bottom edge: lowest on the flaps (near the chin), higher under the ears, highest at the nape (J, 2026-12-25:
  // "the bottom shape is all wrong": it was one flat cut)
  const flap = helmetEdgeAt(0.75), ear = helmetEdgeAt(1.55), nape = helmetEdgeAt(Math.PI);
  assert.ok(flap < ear - 0.015 && ear < nape - 0.01, `flap ${flap}, ear ${ear}, nape ${nape}`);
  assert.ok(Math.abs(flap - local.chinY) < 0.012, 'the flaps reach the chin line');
  // the flaps tuck against the jaw (J: "they don't tuck against the jaw at all"): at their bottom the shell is no
  // wider than the head plus a pad, well inside its width at the temples, and still clear of the jaw itself
  const low = V.filter(([, y, z]) => y < flap + 0.012 && z > 0), wide = Math.max(...low.map(([x]) => Math.abs(x)));
  assert.ok(low.length > 0 && wide < fit.size[0] / 2 + 0.012 && wide < R[0] * 0.82, `flap half width ${wide.toFixed(3)} (head ${fit.size[0] / 2}, shell ${R[0].toFixed(3)})`);
  assert.ok(wide > fit.size[0] / 2 - 0.02, 'not into the jaw');
  // their tips are forward of the ears, beside the mouth
  assert.ok(Math.max(...low.map(([, , z]) => z)) > 0.07, 'a flap reaches forward beside the mouth');
  // the nape narrows less than the jaw
  const back = V.filter(([, y, z]) => y < nape + 0.01 && z < -0.05);
  assert.ok(Math.max(...back.map(([, , z]) => -z)) > R[2] * 0.86, 'the back stays full');
  // nothing of the shell at eye height across the front
  assert.equal(V.filter(([x, y, z]) => z > 0.1 && Math.abs(y - local.eyeY) < 0.01 && Math.abs(x) < 0.07).length, 0);
  // one surface: every normal is unit length and the outer face's point away from the head
  const N = shell.attributes.normal, H = shell.attributes.hel, all = verts(shell);
  for (let i = 0; i < N.count; i++) {
    const n = [N.getX(i), N.getY(i), N.getZ(i)]; assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-3);
    if (H.getW(i) === 0 && all[i][1] > -0.1) assert.ok(n[0] * all[i][0] + n[1] * Math.max(0, all[i][1]) + n[2] * all[i][2] > 0);
  }
});

test('every mask runs from the brow to the chin, ahead of the face, on the flaps', () => {
  const R = helmetRadii(fit);
  for (const style of ['2bar', '3bar', 'cage']) {
    const { mask } = buildHelmet(THREE, { mask: style, facemask: '#d9d9d9' }, fit);
    const bars = verts(mask).filter(([, , z]) => z > 0.06), ys = bars.map((v) => v[1]), zs = bars.map((v) => v[2]), xs = bars.map((v) => Math.abs(v[0]));
    assert.ok(Math.max(...ys) > local.eyeY + 0.015, `${style}: a bar on the brow`);
    assert.ok(Math.min(...ys) < local.chinY + 0.04, `${style}: a bar at the chin (${Math.min(...ys).toFixed(3)})`);
    assert.ok(Math.max(...zs) > local.noseZ + 0.03, `${style}: clear of the nose`);
    assert.ok(Math.max(...zs) < local.noseZ + 0.08, `${style}: not a shelf`);
    assert.ok(Math.max(...xs) < R[0], `${style}: no wider than the shell`);
    // each bar's ends come in to the shell: the lowest bar's reach a flap, inside the mask's own width
    const lowBar = HELMET.mask[style][HELMET.mask[style].length - 1][0], ends = bars.filter(([, y, z]) => Math.abs(y - lowBar) < 0.006 && z < 0.1);
    assert.ok(ends.length > 0 && Math.max(...ends.map(([x]) => Math.abs(x))) < HELMET.mask.wide + 0.006, `${style}: seated on the flaps`);
    // the eyes look out between the brow bar and the first bar under them
    const gap = HELMET.mask.brow[0] - HELMET.mask[style][0][0];
    assert.ok(gap > 0.05 && HELMET.mask[style][0][0] < local.eyeY - 0.02, `${style}: an eye slot of ${gap.toFixed(3)}`);
  }
  // an unknown style falls back to three bars
  assert.equal(buildHelmet(THREE, { mask: 'brow' }, fit).mask.attributes.position.count, buildHelmet(THREE, { mask: '3bar' }, fit).mask.attributes.position.count);
});

test('ear ports and vents ride the mask\'s draw in their own colour; far detail is lighter', () => {
  const near = buildHelmet(THREE, { facemask: '#ff0000' }, fit), far = buildHelmet(THREE, { facemask: '#ff0000' }, fit, 'far');
  assert.deepEqual(Object.keys(near), ['shell', 'mask', 'strap']);
  const C = near.mask.attributes.color, P = near.mask.attributes.position; assert.equal(C.count, P.count);
  let red = 0, dark = 0, ears = 0;
  for (let i = 0; i < C.count; i++) { if (C.getX(i) > 0.9 && C.getY(i) < 0.1) red++; else if (C.getX(i) < 0.1) { dark++; if (Math.abs(P.getX(i)) > 0.1 && P.getY(i) < 0) ears++; } }
  assert.ok(red > 0 && dark > 0 && red + dark === C.count);
  assert.ok(ears > 0, 'a port over each ear');
  assert.ok(far.shell.attributes.position.count < near.shell.attributes.position.count / 3);
  assert.ok(far.mask.attributes.position.count < near.mask.attributes.position.count / 3);
  const visor = buildHelmet(THREE, { visor: true }, fit).visor, vb = box(visor);
  assert.ok(vb.max.y <= HELMET.mask.brow[0] + 1e-9 && vb.max.z < HELMET.mask.brow[1] + HELMET.mask['3bar'][0][1], 'the visor sits behind the bars, under the brow');
});

// --- the shoulder pads under the jersey (kits/football/outfit.js OUTFIT.jersey.pads) ---
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, bodyFor, gearFor } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodySpec, OUTFIT } from '../kits/football/index.js';

test('shoulder pads: a little past the shoulder, sloping down from the neck, no shelf across the chest', async () => {
  const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const a = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  for (const type of ['skill', 'big']) {
    const spec = bodySpec(type), ctx = bodyFor(a, spec).ctx, arm = ctx.j('LeftArm'), s1 = ctx.j('Spine1');
    const g = gearFor(a, spec, footballOutfit(DEFAULT_UNIFORM)).body.gear, P = g.attributes.position, S = g.attributes.gslot;
    const jersey = [], top = []; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; if (S.getX(i) === OUTFIT.slots.jersey) jersey.push(v); if (S.getX(i) <= OUTFIT.slots.sleeve) top.push(v); }
    // across the shoulders the jersey's body ends a little past the joint (it was 0.04: a doorway)
    const wide = Math.max(...jersey.filter(([, y]) => y > arm.y - 0.03).map(([x]) => Math.abs(x))) - arm.x;
    assert.ok(wide > 0.01 && wide < 0.035, `${type}: the pads reach ${wide.toFixed(3)} past the shoulder joint`);
    // the top slopes: lower over the shoulder's point than halfway in to the neck (the flat-topped pads dropped 0.04)
    const topAt = (x0) => Math.max(...top.filter(([x]) => Math.abs(Math.abs(x) - x0) < 0.02).map(([, y]) => y));
    const drop = topAt(arm.x * 0.55) - topAt(arm.x + 0.03);
    assert.ok(drop > 0.045, `${type}: the top drops ${drop.toFixed(3)} from the neck side to the point`);
    // no shelf under the chest plate: the cloth's front falls back by little between the plate and the belly (it was 0.05)
    const frontAt = (y) => Math.max(...jersey.filter(([x, yy]) => Math.abs(x) < 0.08 && Math.abs(yy - y) < 0.015).map(([, , z]) => z));
    const ledge = frontAt(s1.y + 0.02) - frontAt(s1.y - 0.12);
    assert.ok(ledge < 0.04, `${type}: a ledge of ${ledge.toFixed(3)} under the chest plate`);
  }
  assert.ok(OUTFIT.jersey.pads.slope > 0);
});
