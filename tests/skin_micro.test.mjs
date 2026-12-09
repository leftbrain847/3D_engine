// The face skin's microrelief (src/skin_micro.js, FACE_RENDER.micro) against the published numbers in
// data/skin_microrelief.json: the drawn pores' density and size per face site, the crease network turning directional
// with age, and every face drawing its own values from the measured spread.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FACE_RENDER } from '../src/face_config.js';
import { microFor, poreAt, netAt, MICRO_SITES, atAge, poreShade } from '../src/skin_micro.js';
import { skinMaterial } from '../src/figures.js';
import { faceSkinMaterial } from '../src/face_render.js';

const DATA = JSON.parse(readFileSync(new URL('../data/skin_microrelief.json', import.meta.url), 'utf8'));
const M = FACE_RENDER.micro, P = M.pores;
const face = (o = {}) => ({ seed: 11, age: 30, ancestry: { european: 1 }, values: { gender: 0 }, ...o });
const AGES = ['18-29', '30-39', '40-49', '50-59', '60-69', '70+'];

test('the config copies the published numbers (data/skin_microrelief.json)', () => {
  const V = DATA.pores.visible_cheek;
  for (const [g, G] of Object.entries(P.groups)) AGES.forEach((a, i) => {
    const d = V.density[g][a], ar = V.mean_area[g][a];
    assert.deepEqual(G.d[i], d ? [d.mean, d.sd] : null, `${g} ${a} density`);
    assert.deepEqual(G.a[i], ar ? [ar.mean, ar.sd] : null, `${g} ${a} area`);
  });
  assert.deepEqual(P.population.density, V.population.density_range);
  assert.deepEqual(P.population.area, V.population.mean_area_range);
  assert.equal(P.typical, V.typical_vs_subgroup.area_ratio_guess);
  const F = DATA.pores.follicles;
  assert.equal(P.follicles.nose, F.nose_wing.density);
  assert.equal(P.follicles.forehead, (F.forehead_lateral.density[0] + F.forehead_lateral.density[1]) / 2);
  assert.equal(P.follicles.cheek, F.cheek.density_guess); assert.equal(P.follicles.chin, F.chin.density_guess);
  assert.deepEqual(P.ostium, F.ostium_diameter.range);
  assert.deepEqual(P.site, { area: DATA.pores.site_factors_guess.area, share: DATA.pores.site_factors_guess.share });
  const mf = DATA.pores.by_sex.find((x) => x.male_factor).male_factor;
  assert.equal(P.male.nose, mf.nose); assert.equal(P.male.cheek, mf.cheek);
  const C = DATA.creases, MC = M.creases;
  assert.deepEqual(MC.polygons.map((k) => k[1]), [C.polygon_density.children, C.polygon_density.young_adults, C.polygon_density.older_adults, C.elderly_forearm.polygon_density.mean]);
  const ang = (k) => +(C.orientation[k][1] - C.orientation[k][0]).toFixed(1);
  assert.deepEqual(MC.angle.map((k) => k[1]), [ang('30-40'), ang('50-60'), ang('70-80')]);
  assert.deepEqual(MC.ra, [[25, C.roughness.ra_20_29.mean, C.roughness.ra_20_29.sd], [67, C.roughness.ra_60_74.mean, C.roughness.ra_60_74.sd]]);
  const W = DATA.wrinkles.crows_feet_depth;
  assert.equal(M.crow.depth[0][1], W.young); assert.equal(M.crow.depth.at(-1)[1], W.sixties);
  for (const k of Object.keys(DATA.sources)) assert.ok(JSON.stringify(DATA).split(`"${k}"`).length > 2, `source ${k} is used`);
});

// "render" a flat patch (side × side m) of one site with the shader's JS mirror: the pores whose bowl covers a sample
function measure(mi, site, side, step, which = 'visible', n = [0, 0, 1], origin = [0.031, 1.712, 0.1]) {
  const i = MICRO_SITES.indexOf(site), Pm = mi.pores;
  const [a, keep, area, cv, s] = which === 'visible' ? [Pm.aV, Pm.keepV[i], Pm.areaV[i], P.cv, 61] : [Pm.aO, Pm.keepO[i], Pm.oArea, 0.35, 83];
  const t1 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = norm(sub(t1, mul(n, dot(t1, n)))), e2 = cross(n, e1);
  const px = new Map(), N = Math.round(side / step);
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const p = [0, 1, 2].map((k) => origin[k] + e1[k] * x * step + e2[k] * y * step);
    const r = poreAt(p, n, a, keep, area, cv, s); if (r.id) px.set(r.id, (px.get(r.id) || 0) + 1);
  }
  const ids = [...px.values()].filter((c) => c >= 2), cm2 = (side * 100) ** 2; // a pore cut by the patch's edge still counts once
  return { density: ids.length / cm2, area: ids.reduce((A, c) => A + c, 0) * step * step * 1e6 / Math.max(1, ids.length) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, k) => a.map((x) => x * k);
const norm = (a) => mul(a, 1 / Math.hypot(...a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('drawn pores: the cheek\'s visible pores inside the measured range, sites ordered as measured, follicles as counted', () => {
  const faces = [face(), face({ seed: 5, age: 45, values: { gender: 1 } }), face({ seed: 8, age: 70, ancestry: { east_asian: 1 } }), face({ seed: 21, age: 28, ancestry: { west_african: 1 } })];
  for (const f of faces) {
    const mi = microFor(f), tag = `seed ${f.seed} age ${f.age}`;
    const ch = measure(mi, 'cheek', 0.015, 25e-6), oblique = measure(mi, 'cheek', 0.015, 25e-6, 'visible', norm([0.6, 0.2, 0.77]));
    for (const [k, r] of [['cheek', ch], ['cheek, oblique', oblique]]) {
      const [lo, hi] = P.population.density, A = 1.5 ** 2, tol = (x) => 3 * Math.sqrt(x * A) / A; // a 1.5 cm patch: Poisson noise, 3 SD
      assert.ok(r.density >= lo - tol(lo) && r.density <= hi + tol(hi), `${tag} ${k}: ${r.density.toFixed(1)}/cm² in the cohort's 10-80`);
      assert.ok(r.area >= P.population.area[0] && r.area <= P.population.area[1], `${tag} ${k}: mean area ${r.area.toFixed(3)} mm² in 0.03-0.22`);
    }
    const want = mi.pores.sites.cheek; // the drawn pattern matches the face's own draw (Poisson noise on ~100 pores)
    assert.ok(Math.abs(ch.density / (want.visible / 1e4) - 1) < 0.3, `${tag}: drawn ${ch.density.toFixed(1)} vs ${(want.visible / 1e4).toFixed(1)}/cm²`);
    const nose = measure(mi, 'nose', 0.01, 25e-6), fore = measure(mi, 'forehead', 0.015, 25e-6);
    assert.ok(nose.density > ch.density && ch.density > fore.density, `${tag}: nose ${nose.density.toFixed(0)} > cheek ${ch.density.toFixed(0)} > forehead ${fore.density.toFixed(0)} per cm²`);
    assert.ok(nose.area > fore.area, `${tag}: nose pores larger (${nose.area.toFixed(3)} vs ${fore.area.toFixed(3)} mm²)`);
  }
  // all follicle openings (visible + ostia): nose wing 1220/cm² (Pagnoni), lateral forehead 292-455/cm² (Otberg, Pagnoni);
  // each face draws its own within ±2.5 SD of the site spread (siteJitter), and the shader's pattern holds the draw
  const J = 2.5 * P.siteJitter + 0.02;
  for (const seed of [1, 2, 3]) {
    const mi = microFor(face({ seed })), S = mi.pores.sites, own = (s) => (S[s].visible + S[s].ostia) / 1e4;
    const drawn = (site, side) => measure(mi, site, side, 8e-6).density + measure(mi, site, side, 8e-6, 'ostia').density;
    assert.ok(Math.abs(own('nose') / 1220 - 1) <= J, `seed ${seed}: nose follicles ${own('nose').toFixed(0)}/cm² ≈ 1220`);
    assert.ok(own('forehead') >= 292 * (1 - J) && own('forehead') <= 455 * (1 + J), `seed ${seed}: forehead follicles ${own('forehead').toFixed(0)}/cm² in 292-455`);
    for (const [site, side] of [['nose', 0.005], ['forehead', 0.007]]) {
      const d = drawn(site, side), A = (side * 100) ** 2, tol = 3 * Math.sqrt(own(site) * A) / A + 0.03 * own(site);
      assert.ok(Math.abs(d - own(site)) < tol, `seed ${seed} ${site}: drawn ${d.toFixed(0)} vs the face's ${own(site).toFixed(0)}/cm²`);
    }
  }
});

test('pores by age and sex: larger from 18-29 to the 40s (Flament), larger in men, most on the nose (Zhou)', () => {
  const area = (f, s) => microFor(f).pores.sites[s].area;
  for (const seed of [1, 2, 3]) {
    assert.ok(area(face({ seed, age: 45 }), 'cheek') > area(face({ seed, age: 24 }), 'cheek'), `seed ${seed}: older, larger`);
    const m = (s) => area(face({ seed }), s) / area(face({ seed, values: { gender: 1 } }), s);
    assert.ok(m('nose') > m('cheek') && m('cheek') > 1, `seed ${seed}: men ×${m('nose').toFixed(2)} nose, ×${m('cheek').toFixed(2)} cheek`);
  }
});

// anisotropy of the crease network over a patch: (λ1 - λ2) / (λ1 + λ2) of its gradient's structure tensor
function anisotropy(N) {
  const h = 4e-6, n = 220, side = 4e-3; let xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = (i / n) * side + 0.01, v = (j / n) * side + 1.7, c = netAt(u, v, N);
    const gx = (netAt(u + h, v, N) - c) / h, gy = (netAt(u, v + h, N) - c) / h; xx += gx * gx; yy += gy * gy; xy += gx * gy;
  }
  const tr = xx + yy, d = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy); return d / tr;
}

test('crease network: an older face\'s lines are more directional; spacing and depth grow with age', () => {
  for (const seed of [4, 9]) {
    const y = microFor(face({ seed, age: 28, values: { gender: 1 } })).net, o = microFor(face({ seed, age: 70 })).net;
    const ay = anisotropy(y), ao = anisotropy(o);
    assert.ok(ao > ay + 0.15, `seed ${seed}: anisotropy ${ay.toFixed(2)} at 28 -> ${ao.toFixed(2)} at 70`);
    assert.ok(o.spacing > y.spacing * 0.95 && o.depth > y.depth, `seed ${seed}: wider (${(y.spacing * 1e3).toFixed(2)} -> ${(o.spacing * 1e3).toFixed(2)} mm), deeper`);
  }
  // the young network's spacing is the measured polygon density's (Vörös: 5.8/mm² in young adults), within its spread
  const sp = microFor(face({ age: 25 })).net.spacing * 1e3;
  assert.ok(Math.abs(sp - 1 / Math.sqrt(5.8)) < 0.4 * (1 / Math.sqrt(5.8)), `spacing ${sp.toFixed(3)} mm`);
  // soft continuous grooves, not dashes: along a groove the depth varies smoothly; a groove under a pixel dims to its share
  const N = microFor(face({ age: 28 })).net; let maxNear = 0, maxFar = 0;
  for (let i = 0; i < 4000; i++) { const u = 0.01 + i * 1e-6, v = 1.7 + (i % 97) * 3e-5; maxNear = Math.max(maxNear, netAt(u, v, N)); maxFar = Math.max(maxFar, netAt(u, v, N, 1, N.width * N.spacing * 4)); }
  assert.ok(maxNear > 0.5 && maxFar < 0.4, `full grooves up close (${maxNear.toFixed(2)}), dimmed under a pixel (${maxFar.toFixed(2)})`);
  assert.ok(atAge(M.crow.depth, 65) > 5 * atAge(M.crow.depth, 25), 'crow\'s feet deepen ~8× from youth to the sixties');
});

test('per-face variation: the same age, sex and ancestry differ by seed; a seed always gives the same skin', () => {
  const ms = [1, 2, 3, 4, 5, 6].map((seed) => microFor(face({ seed })));
  const spread = (f) => { const v = ms.map(f); return (Math.max(...v) - Math.min(...v)) / (v.reduce((a, b) => a + b, 0) / v.length); };
  assert.ok(spread((m) => m.pores.sites.cheek.visible) > 0.1, 'pore density varies');
  assert.ok(spread((m) => m.pores.sites.cheek.area) > 0.1, 'pore size varies');
  assert.ok(spread((m) => m.net.spacing) > 0.05 && spread((m) => m.net.angle) > 0.03, 'crease network varies');
  assert.deepEqual(microFor(face({ seed: 3 })), microFor(face({ seed: 3 })));
});

test('the face shader draws the measured microrelief, faded by screen size (face-43)', () => {
  const f = face({ seed: 3, age: 70, choices: {}, colors: {} });
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, f, () => skinMaterial(new THREE.Texture(), null));
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  m.onBeforeCompile(sh, null);
  assert.match(sh.fragmentShader, /vec2 fPoreL\(/); assert.match(sh.fragmentShader, /float fNet\(/);
  assert.match(sh.vertexShader, /vRestN = objectNormal;/);
  const mi = microFor(f), U = sh.uniforms;
  assert.deepEqual(U.fMicKV.value.toArray(), mi.pores.keepV); assert.equal(U.fMicA.value.x, mi.pores.aV);
  assert.ok(mi.pores.keepV.every((k) => k > 0 && k <= 1 + 1e-9), 'keep odds are odds');
  for (const k of ['fdV', 'fdO', 'fdN']) assert.ok(sh.fragmentShader.includes(`if (${k} > 0.0)`), `${k}: the layer is skipped once faded`);
  assert.match(m.customProgramCacheKey(), /face-43/);
});

// Pores up close are fine texture, not dark dots; at the face framing they are barely there. A pixel on the skin: the
// lab's framings (tools/lab_state.js: face fills 0.3 m, mouth 0.15 m of the frame's height) on a 640 px frame rendered
// at 2× (its supersampling), as J reviews them.
test('pores: barely visible at the face framing, fine texture (not dark dots) at the mouth framing; the median face\'s size', () => {
  const pixFace = 0.3 / 1280, pixMouth = 0.15 / 1280; // 'barely': a p90 pore under 3% darker than its pixel's surround (a guess near the eye's contrast threshold for a tiny spot)
  // the median face's cheek pore (the 40-49 pooled SP+ mean × typical) lies inside the measured cohort's range and near the 3D study's mean
  const pooled = Object.values(P.groups).map((G) => G.a[2][0]), med = (pooled.reduce((a, b) => a + b, 0) / pooled.length) * P.typical;
  const [lo, hi] = P.population.area; assert.ok(Math.abs(med - (lo + hi) / 2) < 0.02, `the median face's pore ${med.toFixed(3)} mm² sits mid-range (${lo}-${hi})`);
  assert.ok(Math.abs(med - DATA.pores.cheek_3d.mean_area_all) < 0.05, 'and near the 3D-imaged cheeks\' mean');
  for (const [what, f] of [['median', face({ age: 45 })], ['large (Brazilian, 38)', face({ age: 38, ancestry: { latino: 1 }, values: { gender: 1 } })]]) {
    const a = microFor(f).pores.sites.cheek.area, big = a * Math.exp(Math.sqrt(Math.log(1 + P.cv * P.cv)) * 1.28), d = 2 * Math.sqrt(big / Math.PI); // its p90 pore
    const sf = poreShade(d, pixFace), sm = poreShade(d, pixMouth);
    assert.ok(sf < 0.03, `${what}: at the face framing a p90 pore (${(d * 1e3).toFixed(2)} mm) darkens its pixel ${(sf * 100).toFixed(1)}% (barely)`);
    assert.ok(sm > 0.01 && sm < 0.12, `${what}: at the mouth framing ${(sm * 100).toFixed(1)}% (there, but a fine texture)`);
  }
  // a pit's wall is a gentle slope, not a well: the bowl (1 - t²)² of depth `depth` × the diameter is steepest at 3.08 × depth
  assert.ok(Math.atan(3.08 * P.depth) * 180 / Math.PI < 20, 'the pores\' walls under 20°');
});
