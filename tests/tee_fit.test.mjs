// The hero's tee fits like the casual t-shirt (J's UAT #17; the blue shirt and jeans are the fit standard): no flare at
// the shoulders or round the sleeves past the casual shirt's, and no ridge where the belt starts drawing it in (the
// knit tapers from the chest to the belt). Measured on the rest shell: tunic slot vs the skin under it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { tailoredOutfit, cinchFor, TAILORED } from '../src/tailored.js';
import { casualOutfit } from '../src/casual_outfit.js';
import { uniforms } from '../kits/1924/uniforms.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assets = await readFigureAssets({ body: footballKit.figures.body, read, textures: false });

function measure(outfit, values = {}) {
  const f = makeFigure(assets, { spec: { kind: 'character', values }, outfit, team: teamCache(), level: 0 });
  const ms = {}; f.root.traverse((o) => { if (o.isSkinnedMesh) ms[o.name] = o; });
  const g = ms.body_gear.geometry, sl = g.attributes.gslot, P = g.attributes.position, BP = ms.body.geometry.attributes.position;
  f.root.updateMatrixWorld(true);
  const J = (n) => f.skeleton.bones.find((x) => x.name === n).getWorldPosition(new THREE.Vector3()).sub(f.root.position);
  const hips = J('Hips').y, arm = J('LeftArm'), elbow = J('LeftForeArm'), chest = J('Spine1').y;
  // sleeve points: those the upper arm moves (skin weight over a half), on the tunic and on the skin
  const ai = f.skeleton.bones.findIndex((x) => x.name === 'LeftArm');
  const aw = (geo, i) => { const a = geo.attributes.skinIndex, w = geo.attributes.skinWeight, ia = [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)], wa = [w.getX(i), w.getY(i), w.getZ(i), w.getW(i)]; let t = 0; for (let c = 0; c < 4; c++) if (ia[c] === ai) t += wa[c]; return t; };
  const tun = [], bod = [];
  for (let i = 0; i < P.count; i++) if (Math.round(sl.getX(i)) === 0) tun.push([P.getX(i), P.getY(i), P.getZ(i), aw(g, i)]);
  for (let i = 0; i < BP.count; i++) bod.push([BP.getX(i), BP.getY(i), BP.getZ(i), aw(ms.body.geometry, i)]);
  const front = (pts, y) => { let z = -Infinity; for (const p of pts) if (Math.abs(p[0]) < 0.03 && Math.abs(p[1] - y) < 0.006 && p[2] > 0) z = Math.max(z, p[2]); return z; };
  const prof = []; for (let y = hips + 0.02; y < chest; y += 0.01) { const d = front(tun, y) - front(bod, y); if (Number.isFinite(d)) prof.push([y - hips, d]); }
  const wide = (pts) => Math.max(...pts.filter((p) => Math.abs(p[1] - arm.y) < 0.03).map((p) => Math.abs(p[0])));
  const ax = elbow.clone().sub(arm), L = ax.length(); ax.normalize();
  const rad = (pts) => { const r = []; for (const p of pts) { const v = new THREE.Vector3(p[0], p[1], p[2]).sub(arm), t = v.dot(ax); if (p[0] < 0 || p[3] < 0.5 || t < L * 0.25 || t > L * 0.45) continue; r.push(v.addScaledVector(ax, -t).length()); } r.sort((a, c) => a - c); return r[Math.floor(r.length * 0.9)]; };
  // the steepest rise of the front's standoff per metre of height, between the points sampled (the ridge over the belt)
  let ridge = 0; for (let k = 1; k < prof.length; k++) ridge = Math.max(ridge, (prof[k][1] - prof[k - 1][1]) / (prof[k][0] - prof[k - 1][0]));
  return { shoulder: wide(tun) - wide(bod), sleeve: rad(tun) - rad(bod), ridge };
}
const hero = () => tailoredOutfit(uniforms.fatigues.fatigues, { colors: uniforms.palettes.fatigues });

test('cinchFor: a tee tapers over its own fade; other tunics keep the shared cinch', () => {
  assert.equal(cinchFor('tee').fade, TAILORED.cinch.byTunic.tee.fade);
  assert.equal(cinchFor('shirt').fade, TAILORED.cinch.fade);
  assert.equal(cinchFor('jacket').ease, TAILORED.cinch.ease);
});

test('the tee fits like the casual t-shirt at the shoulders and sleeves, and tapers into the belt without a ridge, across bodies', () => {
  for (const values of [{}, { weight: 1.2 }, { height: -1, gender: 0 }]) {
    const tee = measure(hero(), values), cas = measure(casualOutfit(), values), tag = JSON.stringify(values);
    assert.ok(tee.shoulder - cas.shoulder < 0.004, `${tag}: tee ${(tee.shoulder * 100).toFixed(1)} cm past the shoulder, casual ${(cas.shoulder * 100).toFixed(1)}`);
    assert.ok(tee.sleeve - cas.sleeve < 0.004, `${tag}: sleeve stands off ${(tee.sleeve * 100).toFixed(1)} cm, casual ${(cas.sleeve * 100).toFixed(1)}`);
    assert.ok(tee.ridge < 0.9, `${tag}: the front's standoff climbs ${(tee.ridge * 100).toFixed(0)} cm per metre over the belt (a ridge)`);
  }
});
