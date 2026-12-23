// Fits src/hands.js grips to the things they hold: bends each finger until its pad lies on the surface of a rod (a cup, a
// pen, a rail) and the thumb closes on the other side, without any finger passing through it. Prints the joint numbers to
// paste into GRIPS.   node tools/fit_grips.mjs [grip ...]
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { addHands, GRIPS, FINGERS } from '../src/hands.js';
import { footballKit } from '../kits/football/index.js';

/** What touches: pad (the last bone's soft side), mid (the middle bone). free: that finger keeps its numbers. PAD: skin over the bone (m). */
const PAD = 0.0085, all = { index: ['pad', 'mid'], middle: ['pad', 'mid'], ring: ['pad', 'mid'], pinky: ['pad', 'mid'], thumb: ['pad'] }, three = { index: ['pad'], middle: ['side'], thumb: ['pad'] };
export const FITS = { cup: all, glass: all, handle: all, rail: all, fore: { ...all, thumb: ['pad'] }, knife: all, rifle: { ...all, index: [] }, pen: three, spoon: three, pinch: { index: ['pad'], thumb: ['pad'] }, cards: { index: ['pad'], middle: ['pad'], ring: ['pad'], thumb: ['pad'] }, page: { index: ['pad'], middle: ['pad'], thumb: ['pad'] } };

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false }), fig = makeFigure(assets, { spec: { values: {} }, team: teamCache() }), hands = addHands(fig), s = hands.sides.right, F = s.J.frame, hand = hands.bone('right');
const local = (p) => { const v = hand.worldToLocal(p).applyQuaternion(s.hq); return new THREE.Vector3(v.dot(F.x), v.dot(F.y), v.dot(F.z)); };
const tipOff = Object.fromEntries(FINGERS.map((f) => [f, s.J[f][3].clone().sub(s.J[f][2]).applyQuaternion(s.hqi)]));
function points(g) { hands.grip('right', null, { fade: 0 }).grip('right', g, { fade: 0 }); hands.update(1); fig.root.updateMatrixWorld(true); const o = {}; for (const f of FINGERS) { const b = s.bones[f], p = b.map((x) => local(x.getWorldPosition(new THREE.Vector3()))); p.push(local(b[2].localToWorld(tipOff[f].clone()))); o[f] = p; } return o; }
const toRod = (p, at, u) => { const d = p.clone().sub(at); return d.addScaledVector(u, -d.dot(u)).length(); };
const only = process.argv.slice(2);
for (const [name, touch] of Object.entries(FITS)) {
  if (only.length && !only.includes(name)) continue; const G = GRIPS[name], r = G.hold.radius, u = new THREE.Vector3(...G.hold.along).normalize(), start = structuredClone(G), u0 = u.toArray(), x0 = [...FINGERS.flatMap((f) => G[f]), ...G.hold.at, ...u0], tilt = !!(touch.pinky || name === 'rifle');
  const build = (x) => ({ ...Object.fromEntries(FINGERS.map((f, i) => [f, x.slice(i * 4, i * 4 + 4)])) }), lim = (i) => (i >= 23 ? [u0[i - 23] - 0.5, u0[i - 23] + 0.5] : i >= 20 ? [x0[i] - 0.035, x0[i] + 0.035] : i >= 16 ? [[20, 125], [14, 66], [-5, 60], [-5, 75]][i - 16] : [[-5, 92], [2, 108], [0, 68], [0, 8]][i % 4]);
  const cost = (x) => {
    const P = points(build(x)), at = new THREE.Vector3(...x.slice(20, 23)); u.set(...x.slice(23)).normalize(); let c = 0;
    // neighbours bend alike, a little more toward the little finger
    if (tilt) for (let f = touch.index.length ? 0 : 1; f < 3; f++) for (let k = 0; k < 3; k++) c += ((x[f * 4 + k] - x[f * 4 + 4 + k] + 3) / 5) ** 2;
    for (const f of FINGERS) {
      const p = P[f], pad = p[2].clone().lerp(p[3], 0.62), mid = p[1].clone().lerp(p[2], 0.5), base = p[0].clone().lerp(p[1], 0.6), want = r + PAD, T = touch[f];
      for (const [k, q] of [['pad', pad], ['side', p[2]], ['mid', mid]]) if (T?.includes(k)) c += ((toRod(q, at, u) - want) * 1000) ** 2; for (const q of [pad, mid, base, p[3], p[2]]) c += (Math.max(0, want * 0.93 - toRod(q, at, u)) * 1000) ** 2 * 2;
      if (T) { const a = Math.abs(x[FINGERS.indexOf(f) * 4 + 2] - (f === 'thumb' ? x[19] : 0.5 * x[FINGERS.indexOf(f) * 4 + 1])); if (f !== 'thumb') c += (a / 9) ** 2; }
    }
    // the thumb on the far side of the rod from the fingers
    if (touch.thumb && touch.index) { const side = (p) => p.clone().sub(at).addScaledVector(u, -p.clone().sub(at).dot(u)).normalize(), t = side(P.thumb[2].clone().lerp(P.thumb[3], 0.62)), i = side(P[touch.index.length ? 'index' : 'middle'][2].clone().lerp(P[touch.index.length ? 'index' : 'middle'][3], 0.62)); c += Math.max(0, t.dot(i) + 0.75) ** 2 * 60; }
    for (let i = 0; i < 20; i++) c += ((x[i] - x0[i]) / 30) ** 2; for (let i = 20; i < 23; i++) c += ((x[i] - x0[i]) / 0.03) ** 2; for (let i = 23; i < 26; i++) c += ((x[i] - x0[i]) / 0.3) ** 2; return c;
  };
  let x = [...x0], best = cost(x), first = best, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0, step = 1; n < 40000; n++) { if (n % 10000 === 9999) step *= 0.45; const y = [...x], k = 1 + Math.floor(rnd() * 3); for (let j = 0; j < k; j++) { const i = Math.floor(rnd() * (tilt ? 26 : 23)), [a, b] = lim(i); if (i < 20 && touch[FINGERS[i >> 2]] === undefined) continue; y[i] = Math.min(b, Math.max(a, y[i] + (rnd() - 0.5) * (i >= 23 ? 0.25 : i >= 20 ? 0.01 : 26) * step)); } const c = cost(y); if (c < best) { best = c; x = y; } }
  u.set(...x.slice(23)).normalize(); const P = points(build(x)), at = new THREE.Vector3(...x.slice(20, 23)), gap = Object.entries(touch).filter(([, t]) => t.includes('pad')).map(([f]) => `${f} ${((toRod(P[f][2].clone().lerp(P[f][3], 0.62), at, u) - r - PAD) * 1000).toFixed(1)}`); void start;
  console.log(`${name}: ${JSON.stringify({ ...Object.fromEntries(FINGERS.map((f, i) => [f, x.slice(i * 4, i * 4 + 4).map(Math.round)])), at: x.slice(20, 23).map((v) => +v.toFixed(3)), along: u.toArray().map((v) => +v.toFixed(2)) })}   // cost ${first.toFixed(0)} -> ${best.toFixed(1)}; pad gaps mm: ${gap.join(', ')}`);
}
