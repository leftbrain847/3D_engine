// Light through thin tissue (src/skin_thickness.js, FACE_RENDER.translucency) and the key light as an area light in the
// skin's specular (FACE_RENDER.keySoft, the lab's portrait rig): the thickness a ray inward finds, the regions where the
// mesh isn't the tissue, the real head's ears thin and its cheeks and lips not, and the shader's terms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { SKIN_THICK, tissueThickness, thinAttribute } from '../src/skin_thickness.js';
import { bakeFace, faceSkinMaterial, FACE_RENDER } from '../src/face_render.js';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets, skinMaterial } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { LAB } from '../tools/lab_state.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const slab = (t, at = [0.3, 1.7, 0]) => { // a closed box t thick (x), at head height, with frest
  const g = new THREE.BoxGeometry(t, 0.03, 0.03, 1, 4, 4); g.translate(...at); g.setAttribute('frest', g.attributes.position.clone()); return g;
};

test('a ray inward finds the tissue\'s far side: a thin slab is its thickness, a thick block is none', () => {
  const S = { ...SKIN_THICK, regions: [], smooth: 0 };
  const th = tissueThickness(slab(0.004), S), N = slab(0.004).attributes.normal;
  let k = 0; for (let i = 0; i < th.length; i++) if (Math.abs(N.getX(i)) > 0.9) { assert.ok(Math.abs(th[i] - 0.004) < 1e-5, `x faces: ${th[i]}`); k++; }
  assert.ok(k > 10);
  const thick = tissueThickness(slab(0.03), S); for (let i = 0; i < thick.length; i++) assert.equal(thick[i], Infinity, 'past maxT: no light through');
  const low = tissueThickness(slab(0.004, [0.3, 1.0, 0]), S); assert.ok(low.every((x) => x === Infinity), 'below the head: not measured');
  // fthin: 1 - t / maxT, a mesh without it reads 0 in the shader (no light through)
  const g = slab(0.004); const A = thinAttribute(g, S); assert.equal(g.attributes.fthin, A);
  const v = Array.from({ length: A.count }, (_, i) => A.getX(i)).filter((x, i) => Math.abs(N.getX(i)) > 0.9);
  assert.ok(v.every((x) => Math.abs(x - (1 - 0.004 / S.maxT)) < 1e-4), 'thin faces');
  // a region's scale: a block region (the lips' teeth) stops the light, the ears' halves the mesh's thickness
  const half = tissueThickness(slab(0.004), { ...S, regions: [{ box: [[0.2, 0.4], [1.6, 1.8], [-1]], scale: 0.5 }] });
  assert.ok(half.some((x) => Math.abs(x - 0.002) < 1e-5));
});

test('the real head: the ears let light through, the cheeks, forehead, lips and lower lids do not', async () => {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const c0 = process.cpuUsage(), t0 = performance.now(); const { body } = bakeFace(assets, { values: {} }, { ...faceSpec(11), age: 70 }); const u0 = process.cpuUsage(c0), ms = Math.min((u0.user + u0.system) / 1000, performance.now() - t0); // CPU time
  assert.ok(ms < 5000, `bake ${ms.toFixed(0)} ms`);
  const R = body.attributes.frest, A = body.attributes.fthin; assert.ok(A, 'bakeFace sets fthin');
  const q = (fn) => { const v = []; for (let i = 0; i < R.count; i++) if (fn(Math.abs(R.getX(i)), R.getY(i), R.getZ(i))) v.push(A.getX(i)); v.sort((a, b) => a - b); return { n: v.length, p90: v[Math.floor(v.length * 0.9)], p99: v[Math.floor(v.length * 0.99)], max: v[v.length - 1] }; };
  const ear = q((x, y) => x > 0.075 && y > 1.69 && y < 1.8), cheek = q((x, y, z) => Math.hypot(x - 0.042, y - 1.712) < 0.01 && z > 0.1);
  const fore = q((x, y, z) => x < 0.03 && y > 1.78 && y < 1.82 && z > 0.1), lips = q((x, y, z) => x < 0.022 && Math.abs(y - 1.6715) < 0.008 && z > 0.12);
  assert.ok(ear.n > 100 && ear.p90 > 0.5, `ears ${JSON.stringify(ear)}`);
  assert.ok(cheek.max < 0.02, `cheeks ${cheek.max}`); assert.ok(fore.max < 0.02, `forehead ${fore.max}`); // under 2% (ears: over 50%)
  assert.ok(lips.p90 < 0.01 && lips.max < 0.08, `lips ${JSON.stringify(lips)}`); // one vertex at the slit reads about 6%
  // the lower lids and bags sit on the eyeball and the orbital rim: no light through (at scale 4, p90 was 54%: a pink band)
  const under = q((x, y, z) => x > 0.016 && x < 0.05 && y > 1.722 && y < 1.738 && z > 0.12);
  assert.ok(under.n > 20 && under.p90 < 0.02 && under.p99 < 0.06, `under the eyes ${JSON.stringify(under)}`);
  for (let i = 0; i < A.count; i++) assert.ok(A.getX(i) >= 0 && A.getX(i) <= 1);
});

test('the skin shader: light through thin tissue, tinted red, and the key light\'s specular widened only when asked', () => {
  const T = FACE_RENDER.translucency;
  assert.ok(T.mfp[0] > T.mfp[1] && T.mfp[1] > T.mfp[2], 'red goes furthest');
  // physical bounds: skin's diffusion lengths (Jensen et al. 2001, skin1: 1/sqrt(3 σa σt')), their σa already the blood's
  // (no extra tint), and no term passes on more light than reaches the tissue (gains at most 1)
  const jensen = [[0.74, 0.032], [0.88, 0.17], [1.01, 0.48]].map(([s, a]) => 1e-3 / Math.sqrt(3 * a * (a + s)));
  T.mfp.forEach((x, i) => assert.ok(Math.abs(x / jensen[i] - 1) < 0.05, `mfp ${i}: ${x} vs ${jensen[i].toExponential(2)}`));
  assert.deepEqual(T.tint, [1, 1, 1]);
  for (const k of ['back', 'fwd', 'ambient']) assert.ok(T[k] > 0 && T[k] <= 1, `${k} ${T[k]}`);
  const thru = T.mfp.map((m) => Math.exp(-0.003 / m)); // 3 mm of ear: red through, blue nearly stopped
  assert.ok(thru[0] > 0.4 && thru[0] > 3 * thru[1] && thru[2] < 0.02, `${thru.map((x) => x.toFixed(3))}`);
  const m = faceSkinMaterial({ skins: {}, normal: null, materials: new Map() }, { seed: 3, age: 70, choices: {}, values: {}, colors: {} }, (map, n, S, o) => skinMaterial(new THREE.Texture(), null, undefined, o), { device: 'desktop' });
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh, null);
  const f = sh.fragmentShader;
  assert.ok(sh.vertexShader.includes('attribute float fthin;') && sh.vertexShader.includes('vThin = fthin;'));
  for (const s of ['if ( vThin > 0.001 )', 'saturate( - dot( geometryNormal, fL ) )', 'fDirI = UNROLLED_LOOP_INDEX;', 'PhysicalMaterial fKeyM = material;', 'BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, fKeyM )', 'geometryClearcoatNormal, fKeyM )'])
    assert.ok(f.includes(s), s);
  assert.ok(!f.includes('#include <lights_fragment_begin>'), 'the light loop marks which light it is on');
  // games keep a point key; the lab's portrait rig (a big softbox) widens it, the others don't
  assert.equal(FACE_RENDER.keySoft, 0); assert.equal(sh.uniforms.fKeySoft.value, 0); assert.equal(m.userData.faceUniforms.fKeySoft, sh.uniforms.fKeySoft);
  assert.ok(LAB.lights.portrait.keySoft > 0 && LAB.lights.portrait.keySoft <= 0.5);
  for (const [k, L] of Object.entries(LAB.lights)) if (k !== 'portrait') assert.ok(!L.keySoft, k);
});
