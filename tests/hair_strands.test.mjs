// GPU hair strands (src/hair_strands.js): the groom is deterministic from the face and seed, the density map keeps
// hair above the hairline and recedes with it, an LOD prefix keeps the summed coverage, and a head stays within its
// device's strand and vertex budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { faceSpec } from '../src/faces.js';
import { loadFigureAssets, makeFigure } from '../src/figures.js';
import { bakeFace, hairEdgeY, hairMeshes } from '../src/face_render.js';
import { HAIR_STRANDS, strandEdgeY, buildGroom, groomHash, scalpDensity, strandLod, prefixCoverage, strandVertices, strandKind, babyDensity } from '../src/hair_strands.js';
import { footballKit, bodySpec } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const styled = (seed, hair, values = {}, age = 30) => { const f = faceSpec(seed); return { ...f, age, choices: { ...f.choices, hair }, values: { ...f.values, ...values } }; };
// the test styles: short slick grey thinning, a young short cut, wavy medium, long straight, coily
const STYLES = [
  styled(7, 'slick', { hair_grey: 0.95, hairline: 0.35, hair_thin: 0, hair_volume: 0.012, hair_wave: 0.15 }, 67),
  styled(11, 'textured', { hair_grey: 0, hairline: 0, hair_thin: 0, hair_fade: 0.5 }, 24),
  styled(12, 'side_part', { hair_grey: 0, hairline: 0, hair_length: 2.4, hair_wave: 0.85, hair_curl: 0.35 }, 30),
  styled(13, 'long', { hair_grey: 0, hairline: 0, hair_length: 1.6 }, 28),
  styled(14, 'afro', { hair_grey: 0, hairline: 0, hair_curl: 1 }, 26),
];

let assets = null; const bodies = new Map();
const bodyOf = async (face) => {
  assets ||= await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  if (!bodies.has(face)) bodies.set(face, bakeFace(assets, bodySpec('skill'), face, { detail: false }).body);
  return bodies.get(face);
};

test('the same face and seed give the same guide texture; another seed another', async () => {
  const f = STYLES[0], body = await bodyOf(f);
  const a = buildGroom(body, f), b = buildGroom(body, f);
  assert.equal(groomHash(a), groomHash(b)); assert.equal(a.strands.count, b.strands.count);
  assert.deepEqual(a.strands.aB, b.strands.aB);
  assert.notEqual(groomHash(buildGroom(body, { ...f, seed: f.seed + 1 })), groomHash(a));
  assert.ok(a.guides >= HAIR_STRANDS.guides.min && a.guides <= HAIR_STRANDS.guides.max, `${a.guides} guides`);
  assert.ok(a.P >= 4 && a.P <= 16 && a.tex.length === (a.P + 1) * a.guides * 4);
});

test('guides sit on the scalp, above the hairline (less the margin that lets their triangles cover it)', async () => {
  for (const f of STYLES) {
    const g = buildGroom(await bodyOf(f), f), recede = f.values.hairline || 0;
    for (const r of g.roots) {
      assert.ok(r.q[1] > strandEdgeY(r.q[0], r.q[2], recede) - HAIR_STRANDS.guides.below - 1e-9, `${f.choices.hair}: a guide below the hairline`);
      const p0 = [0, 1, 2].map((c) => g.tex[g.roots.indexOf(r) * (g.P + 1) * 4 + 4 + c]); // its first point: on the skin
      assert.ok(Math.hypot(p0[0] - r.p[0], p0[1] - r.p[1], p0[2] - r.p[2]) < 0.001);
    }
  }
});

test('density is zero below the hairline and never rises as the hairline recedes', () => {
  const base = styled(21, 'crew', { hair_thin: 0.3 }, 50);
  for (let i = 0; i < 400; i++) {
    const a = (i / 400) * Math.PI * 2.4 - Math.PI * 1.2, el = 0.2 + (i % 17) / 17 * 1.4;
    const x = Math.sin(a) * Math.sin(el) * 0.09, z = 0.035 + Math.cos(a) * Math.sin(el) * 0.1, y = 1.75 + Math.cos(el) * 0.11;
    let last = Infinity;
    for (const recede of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const f = { ...base, values: { ...base.values, hairline: recede } }, d = scalpDensity(x, y, z, f);
      if (y <= strandEdgeY(x, z, recede)) assert.equal(d, 0, `below the hairline at ${[x, y, z]}`);
      assert.ok(d >= 0 && d <= 1 && d <= last + 1e-12, `density rose with the hairline at ${[x, y, z]}: ${d} > ${last}`);
      last = d;
    }
    // the strands' hairline is the skin's (hairEdgeY), only lower round the ear
    const e0 = hairEdgeY(x, z, 0), e1 = strandEdgeY(x, z, 0); assert.ok(e1 <= e0 && e0 - e1 <= HAIR_STRANDS.density.ear[0] + 1e-12);
  }
  // and the kept strands' roots are all on hair
  const f = STYLES[0];
  return bodyOf(f).then((body) => {
    const g = buildGroom(body, f), { aG, aB } = g.strands;
    for (let i = 0; i < Math.min(2000, g.strands.count); i++) {
      const w = [aB[i * 4], aB[i * 4 + 1], 1 - aB[i * 4] - aB[i * 4 + 1]], q = [0, 1, 2].map((c) => w.reduce((s, wk, k) => s + wk * g.roots[aG[i * 3 + k]].q[c], 0));
      assert.ok(scalpDensity(q[0], q[1], q[2], f) + babyDensity(q[0], q[1], q[2], f) > 0, 'a strand rooted where the density is zero (hair or baby hairs)');
    }
  });
});

test('an LOD prefix keeps the summed coverage within 1%', async () => {
  for (const f of [STYLES[0], STYLES[3]]) for (const device of ['desktop', 'phone']) {
    const g = buildGroom(await bodyOf(f), f, { device }), all = prefixCoverage(g, g.strands.count);
    for (const px of [HAIR_STRANDS.lod.farPx + 1, 300, 450, 600, 2000]) {
      const l = strandLod(g, px); assert.ok(!l.far && l.count > 0);
      const k = prefixCoverage(g, l.count, l.widen) / all;
      assert.ok(Math.abs(k - 1) <= 0.01, `${f.choices.hair} at ${px}px: ${l.count} strands cover ${k.toFixed(3)}`);
    }
    assert.ok(strandLod(g, HAIR_STRANDS.lod.farPx - 1).far, 'far heads fall back to the shells');
    assert.ok(strandLod(g, 300).count < strandLod(g, 600).count, 'fewer strands on a smaller head');
  }
});

test('every test style stays within its device budget (strands and vertices)', async () => {
  for (const f of STYLES) {
    const body = await bodyOf(f); assert.ok(strandKind(f), f.choices.hair);
    for (const device of ['desktop', 'phone']) {
      const g = buildGroom(body, f, { device }), B = HAIR_STRANDS.budget[device];
      assert.ok(g.strands.count > 0 && g.strands.count <= B.strands[1], `${f.choices.hair} ${device}: ${g.strands.count} strands`);
      assert.ok(strandVertices(g) <= B.vertices, `${f.choices.hair} ${device}: ${strandVertices(g)} vertices`);
    }
  }
});

test('hairMeshes adds one strand draw when asked, retiring the cards, and none by default or under a helmet', async () => {
  const f = STYLES[1], body = await bodyOf(f);
  assert.ok(!hairMeshes(body, f).some((m) => m.name === 'hair_strands'));
  assert.ok(!hairMeshes(body, f, { strands: 'desktop', helmet: true }).some((m) => m.name === 'hair_strands'));
  const hm = hairMeshes(body, f, { strands: 'phone' }), s = hm.find((m) => m.name === 'hair_strands');
  assert.ok(s && s.geometry.isInstancedBufferGeometry && s.geometry.instanceCount > 0 && s.customDepthMaterial);
  assert.equal(hm.find((m) => m.name === 'hair_cards').geometry.drawRange.count, 0);
  const shell = hm.find((m) => m.name === 'hair'); assert.ok(shell.geometry.drawRange.count < shell.geometry.index.count, 'the shell is an undercoat');
  assert.equal(strandKind(styled(3, 'buzz')), null); assert.equal(strandKind(styled(3, 'locs')), null);
});

test('makeFigure: strands only close up (faceDetail) and only while hairStrands is on', async () => {
  const f = STYLES[1]; await bodyOf(f);
  const has = (o) => { const F = makeFigure(assets, { spec: bodySpec('skill'), face: f, device: 'phone', level: 0, ...o }); const r = F.hair.some((m) => m.name === 'hair_strands'); F.dispose(); return r; };
  assert.equal(has({ faceDetail: false }), false, 'game figures have no strands');
  assert.equal(has({ faceDetail: true, hairStrands: false }), false, 'strands off');
  assert.equal(has({ faceDetail: true }), HAIR_STRANDS.on, 'close up: strands by default');
});

test('strand light: the fibre light shared with the shells (melanin colour, white-strand grey share), lite on phones', async () => {
  const THREE = await import('three');
  const { hairStrandMeshes, HAIR_STRAND_SHADING } = await import('../src/hair_strands.js');
  const compile = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return sh.fragmentShader; };
  const dark = { ...STYLES[1], colors: { ...STYLES[1].colors, hair_color: '#0f0d0c' } }, geo = await bodyOf(STYLES[1]);
  const desk = hairStrandMeshes(geo, dark, [], { device: 'desktop', lazy: false }), phone = hairStrandMeshes(geo, dark, [], { device: 'phone', lazy: false });
  const fd = compile(desk.material), fp = compile(phone.material);
  assert.ok(fd.includes('#define RE_Direct RE_Direct_Hair') && fd.includes('exp(17.0 * cPhi - 16.78)') && fd.includes('fHT = normalize( vT )'), 'Karis lobes along the strand');
  assert.ok(!fp.includes('exp(17.0 * cPhi - 16.78)'), 'phones: no TRT');
  assert.notEqual(desk.material.customProgramCacheKey(), phone.material.customProgramCacheKey());
  assert.equal(HAIR_STRAND_SHADING.key, 'fibre-1');
  const U = desk.material.userData.strandUniforms;
  assert.ok(U.uPig.value.r < 0.05 && U.uWhiteC.value.r > 5 * U.uPig.value.r && U.uGreyC.value.r > U.uPig.value.r, 'dark pigment from melanin; white and greying strands lighter (a lone white strand among dark ones: hairMixColors)');
  assert.equal(U.uColK.value.x, 0, 'no grey set: no white strands');
  const grey = hairStrandMeshes(await bodyOf(STYLES[0]), STYLES[0], [], { device: 'desktop', lazy: false });
  assert.ok(grey.material.userData.strandUniforms.uColK.value.x > 0.9, 'grey is the share of white strands');
  { const W = grey.material.userData.strandUniforms.uWhiteC.value.r; assert.ok(W > 0.35, `mostly grey hair: its white strands near a white mass's colour (${W.toFixed(2)})`); }
});

test('coily short cuts: a short cut on hair_curl ≥ coilFrom grows coils (the curly kind, a tight helix), however short; straight hair keeps its kind', async () => {
  const coily = styled(21, 'fade', { hair_curl: 1, hair_grey: 0, hair_length: 0.91 }, 45), straight = styled(21, 'fade', { hair_curl: 0, hair_grey: 0 }, 45);
  assert.equal(strandKind(coily), 'curly'); assert.equal(strandKind(straight), 'short');
  assert.equal(strandKind(styled(21, 'slick', { hair_curl: 1 })), 'slick', 'a slick cut stays combed');
  const geo = await bodyOf(coily), g = buildGroom(geo, coily, { device: 'desktop' });
  const C = HAIR_STRANDS.curl, r = C.radius[C.radius.length - 1], per = C.period[C.period.length - 1];
  assert.ok(g.style.curl >= C.coilFrom, `curl on at ${g.style.curl}`);
  assert.ok(r > 0.0005 && r < 0.003 && per < 0.01, 'type 4 coils: a few mm across (curl diameter under 1 cm: Mkentane et al. 2017)');
  assert.ok(g.maxLen / per >= 2, `a short coily strand still makes ${(g.maxLen / per).toFixed(1)} turns`);
});

test('grey in company (hairMixColors): the shares average to the mixed mass, a white strand among dark ones dims, one kind alone keeps its colour', async () => {
  const { hairMixColors } = await import('../src/face_render.js');
  const dark = [0.012, 0.007, 0.004], white = [0.8, 0.76, 0.68];
  const alone = hairMixColors([[1, white]]), none = hairMixColors([[1, dark], [0, white]]);
  assert.ok(alone.colors[0].every((x, i) => Math.abs(x - white[i]) < 1e-6) && none.mean.every((x, i) => Math.abs(x - dark[i]) < 1e-6), 'one kind alone: its own mass colour');
  const m = hairMixColors([[0.62, dark], [0.38, white]]), lin = white.map((w, i) => 0.62 * dark[i] + 0.38 * w);
  m.mean.forEach((x, i) => assert.ok(Math.abs(0.62 * m.colors[0][i] + 0.38 * m.colors[1][i] - x) < 1e-6, 'the shares average to the mixed mass'));
  const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  assert.ok(srgb(m.mean[1]) < 0.45 && srgb(lin[1]) > 0.55, `38% white on black reads mid-dark (${srgb(m.mean[1]).toFixed(2)}), not the linear blend's light grey (${srgb(lin[1]).toFixed(2)})`);
  assert.ok(m.colors[1][1] > 10 * m.colors[0][1], 'the white strands still stand out from the dark ones');
  const g = [0.1, 0.38, 0.6, 0.9].map((s) => hairMixColors([[1 - s, dark], [s, white]]).mean[1]);
  assert.ok(g.every((x, i) => !i || x > g[i - 1]), 'more white strands: a lighter mass');
});

test('lazy grooms: buildPendingStrands builds them at once (after a frame is sent) and strandsPending counts each once, whoever builds it', async () => {
  const THREE = await import('three');
  const { hairStrandMeshes, buildPendingStrands, strandsPending } = await import('../src/hair_strands.js');
  const queued = [], had = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => queued.push(cb);
  try {
    const f = STYLES[1], geo = await bodyOf(f), p0 = strandsPending();
    const a = hairStrandMeshes(geo, f, [], { device: 'phone', lazy: true }), b = hairStrandMeshes(geo, f, [], { device: 'phone', lazy: true });
    assert.equal(strandsPending(), p0 + 2); assert.ok(!a.userData.groom && !b.userData.groom, 'nothing built yet');
    const g = new THREE.Group(); g.add(a);
    assert.equal(buildPendingStrands(g), 1); assert.ok(a.userData.groom && a.geometry.instanceCount > 0);
    assert.equal(strandsPending(), p0 + 1, 'the built one no longer counts');
    assert.equal(buildPendingStrands(g), 0, 'built once');
    for (const cb of queued.splice(0)) cb(0); // the lazy timers: a's finds it built, b's builds b
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(strandsPending(), p0); assert.ok(b.userData.groom);
  } finally { if (had) globalThis.requestAnimationFrame = had; else delete globalThis.requestAnimationFrame; }
});

// ---- long hair over the body (HAIR_STRANDS.drape) ----------------------------------------------------------------------
const LONG = styled(13, 'long', { hair_grey: 0, hairline: 0, hair_length: 1.4, hair_curl: 0, hair_wave: 0.08 }, 28), WAVY = styled(15, 'long', { hair_grey: 0, hairline: 0, hair_length: 1.2, hair_wave: 0.7, hair_curl: 0.35 }, 38);
const guidePt = (g, gi, k) => { const o = (gi * (g.P + 1) + k + 1) * 4; return [g.tex[o], g.tex[o + 1], g.tex[o + 2]]; };

test('bodyHull: the shoulders, chest and back are inside (with clearance), the head and the air around it outside; a push leads out', async () => {
  const { bodyHull } = await import('../src/hair_strands.js');
  const geo = await bodyOf(LONG), hull = bodyHull(geo), P = geo.attributes.position, R = geo.attributes.frest, cut = HAIR_STRANDS.drape.hull.cut;
  let inside = 0, n = 0;
  for (let i = 0; i < P.count; i += 7) {
    const y = P.getY(i); if (y < 1.2 || R.getY(i) >= cut - 0.02) continue; n++;
    const h = hull.at([P.getX(i), y, P.getZ(i)]); if (!h) continue; inside++;
    const q = [P.getX(i) + h.push[0], y + h.push[1], P.getZ(i) + h.push[2]], again = hull.at(q);
    assert.ok(!again || Math.hypot(...again.push) < 0.011, 'pushed out to the clearance');
  }
  assert.ok(inside / n > 0.97, `${inside} / ${n} skin points under the jaw inside`);
  assert.ok(hull.top > 1.5 && hull.top < 1.65, `the hull's top at the jaw (${hull.top.toFixed(3)})`);
  assert.equal(hull.at([0, 1.8, 0.03]), null, 'the head is not the body'); assert.equal(hull.at([0.32, 1.62, 0]), null, 'air over the shoulder');
});

test('long hair drapes: no guide inside the body, some locks in front of the shoulders and most behind, guides gather into locks', async () => {
  for (const f of [LONG, WAVY]) {
    const geo = await bodyOf(f), g = buildGroom(geo, f), D = g.drape;
    assert.equal(g.kind, 'long'); assert.ok(D, 'long hair drapes');
    let pts = 0, inside = 0, lowest = Infinity;
    for (let gi = 0; gi < g.guides; gi++) for (let k = 1; k < g.P; k++) { const p = guidePt(g, gi, k); pts++; if (D.hull.at(p)) inside++; lowest = Math.min(lowest, p[1]); }
    assert.ok(inside / pts < 0.002, `${f.seed}: ${inside} / ${pts} guide points inside the body`);
    assert.ok(lowest < D.hull.top - 0.15, `long hair reaches past the shoulders (${lowest.toFixed(3)} under ${D.hull.top.toFixed(3)})`);
    const share = D.front / g.guides; assert.ok(share > 0.12 && share < 0.55, `${(share * 100).toFixed(0)}% of guides in front`);
    // tips below the shoulders end on their own side of the body's middle
    let ok = 0; for (let gi = 0; gi < g.guides; gi++) { const t = guidePt(g, gi, g.P - 1); if (t[1] > D.hull.top - 0.1 || (D.side[gi] > 0) === (t[2] > 0.03)) ok++; }
    assert.ok(ok / g.guides > 0.95, `${ok} / ${g.guides} tips on their own side`);
    assert.ok(D.locks > 40 && D.locks < g.guides / 4, `${D.locks} locks over ${g.guides} guides`);
    // at the tip, a guide lies nearer its own lock's guide than the nearest other lock's (by root) does
    const parents = [...new Set(D.lockOf)]; let own = 0, other = 0, m = 0;
    for (let gi = 0; gi < g.guides; gi += 3) {
      const pi = D.lockOf[gi]; if (pi === gi) continue; const t = guidePt(g, gi, g.P - 1), r = g.roots[gi].p; let best = -1, bd = Infinity;
      for (const j of parents) { if (j === pi) continue; const d = Math.hypot(...g.roots[j].p.map((x, i) => x - r[i])); if (d < bd) { bd = d; best = j; } }
      m++; own += Math.hypot(...t.map((x, i) => x - guidePt(g, pi, g.P - 1)[i])); other += Math.hypot(...t.map((x, i) => x - guidePt(g, best, g.P - 1)[i]));
    }
    assert.ok(own < 0.7 * other, `locks gather at the tip (${(own / m * 1000).toFixed(1)} mm to its own lock, ${(other / m * 1000).toFixed(1)} to the next)`);
    // every child strand follows guides on one side only (none drawn through the shoulder between them)
    const { aG, aB, count } = g.strands;
    for (let i = 0; i < count; i++) {
      const w = [aB[i * 4], aB[i * 4 + 1], 1 - aB[i * 4] - aB[i * 4 + 1]], s = [0, 1, 2].filter((j) => w[j] > 1e-6).map((j) => D.side[aG[i * 3 + j]]);
      if (!s.every((x) => x === s[0])) assert.fail('a strand between a front guide and a back one');
    }
  }
});

test('long hair: deterministic, short cuts untouched (no drape, flyaways or chest follow), waved long hair gets more segments', async () => {
  const { strandMaterial } = await import('../src/hair_strands.js');
  const geo = await bodyOf(LONG), a = buildGroom(geo, LONG), b = buildGroom(geo, LONG);
  assert.equal(groomHash(a), groomHash(b)); assert.deepEqual(a.drape.side, b.drape.side);
  const short = buildGroom(await bodyOf(STYLES[1]), STYLES[1]); assert.equal(short.drape, null);
  const Us = strandMaterial(short, STYLES[1]).userData.strandUniforms, Ul = strandMaterial(a, LONG).userData.strandUniforms;
  assert.ok(Us.uFly.value.x === 0 && Us.uFly.value.w === 0 && Us.uBodyY.value.x < -10, 'short hair: none of it');
  assert.ok(Ul.uFly.value.x > 0 && Ul.uFly.value.x < 0.1 && Ul.uFly.value.w > 0, 'long hair: a few flyaways, waves in phase by lock');
  assert.ok(Ul.uBodyY.value.x > Ul.uBodyY.value.y && Ul.uBodyY.value.x < a.drape.hull.top, 'the chest takes over below the jaw');
  assert.ok(Ul.uClump.value.x > Us.uClump.value.x, 'long hair clumps tighter');
  const w = buildGroom(await bodyOf(WAVY), WAVY);
  assert.ok(a.segments <= HAIR_STRANDS.segments.range[1] && w.segments > HAIR_STRANDS.segments.range[1] && w.segments <= HAIR_STRANDS.segments.waved[1], `${a.segments} / ${w.segments} segments`);
  for (const device of ['desktop', 'phone']) { const g = buildGroom(await bodyOf(WAVY), WAVY, { device }); assert.ok(strandVertices(g) <= HAIR_STRANDS.budget[device].vertices); }
});

test('followBody: hanging hair rides the chest bone (identity at rest; a turned head leaves it on the shoulders)', async () => {
  const THREE = await import('three');
  await bodyOf(LONG);
  const F = makeFigure(assets, { spec: bodySpec('skill'), face: LONG, device: 'phone', level: 0, faceDetail: true });
  try {
    const mesh = F.hair.find((m) => m.name === 'hair_strands'); assert.ok(mesh?.userData.groom?.drape && mesh.userData.followBody);
    F.root.updateMatrixWorld(true);
    const I = new THREE.Matrix4().elements, M0 = mesh.userData.followBody(); assert.ok(M0 && M0.elements.every((x, i) => Math.abs(x - I[i]) < 1e-4), 'identity at rest');
    const p = new THREE.Vector3(0.1, 1.35, 0.08), before = p.clone().applyMatrix4(mesh.matrixWorld);
    F.root.getObjectByName('Neck').rotation.y += 0.4; F.root.updateMatrixWorld(true);
    const M = mesh.userData.followBody().clone(), ridden = p.clone().applyMatrix4(M).applyMatrix4(mesh.matrixWorld), headOnly = p.clone().applyMatrix4(mesh.matrixWorld);
    assert.ok(ridden.distanceTo(before) < 1e-3, `a chest-level point stays put (${ridden.distanceTo(before).toFixed(4)} m)`);
    assert.ok(headOnly.distanceTo(before) > 0.02, 'it would swing with the head');
  } finally { F.dispose(); }
});
