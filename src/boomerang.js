/**
 * A carved, painted wooden boomerang for tomb_run, readable when it spins fast.
 *
 *   boomerangMesh(opts)                         -> Group { model (spinner mesh), blur (smear disc) }
 *   updateBoomerangSpin(group, spinRadPerSec, dt)  drives the shown rotation and the blur (no allocation)
 *   disposeBoomerangs()                         frees the shared geometry, textures and materials
 *
 * The boomerang lies flat (thickness along Y, flat underside down). The group's origin is the boomerang's centre of mass,
 * so the game moves the group and may tilt or turn the group itself; the spin is applied to the child mesh, never to
 * the group. At high spin a detailed model turns into flicker, so two devices keep it readable (all in BOOMERANG.blur):
 *  1. a smear disc: one alpha quad with a radial texture drawn from the same outline (coverage per radius, painted band
 *     colours at their radii), opacity rising with spin;
 *  2. a wagon-wheel-safe shown rotation: above blur.threshold the mesh turns at spin * blur.displayRatio (integrated,
 *     so it is smooth), blended in with the same smoothstep as the blur, so the eye sees a slowly turning solid
 *     boomerang inside a faint ring rather than aliased jumps.
 * Works without a DOM (node tests): the grain texture and the smear texture are then skipped and plain colours remain.
 */
import * as THREE from 'three';

export const BOOMERANG = {
  span: 0.6, // m, tip to tip along the chord (tomb's two-box one spanned ~0.9 m; this is the carved size)
  armAngleDeg: 105, // angle between the two arms
  elbowRadius: 0.07, // m, centre-line radius of the bend
  widthElbow: 0.068, widthTip: 0.044, // m, plan width at the elbow and at the arm ends
  tipRound: 0.16, // fraction of each arm end that is rounded off in plan
  thicknessElbow: 0.017, thicknessTip: 0.009, // m, peak thickness of the aerofoil
  edgeThickness: 0.003, // m, the rim all the way round
  profile: { peak: 0.36, sharp: 0.62, across: 7 }, // peak = chord fraction of max thickness; sharp = exponent (<1 rounder); across = points over the top
  curveSegments: 36, // slices along the whole centre line
  colors: { woodLight: '#e0b274', woodDark: '#b07a42', underside: '#b88a52', grain: '#6a4524' },
  emissive: 0.35, // 0..1: self-lit share of the painted wood, so it stays visible in the dark tomb (the lab's key light is a torch)
  grainSize: 256, // px, texture is grainSize x grainSize (top painted half v 0.5..1, bare underside v 0..0.5)
  seed: 4417,
  // painted bands along the arm: at = 0..1 tip to tip (0.5 is the elbow), width = fraction of the whole length
  bands: [
    { at: 0.5, width: 0.075, color: '#c8892f' }, // ochre at the elbow
    { at: 0.5 - 0.115, width: 0.022, color: '#efe6d2' }, { at: 0.5 + 0.115, width: 0.022, color: '#efe6d2' }, // white pinstripes
    { at: 0.13, width: 0.06, color: '#a3321f' }, { at: 0.87, width: 0.06, color: '#a3321f' }, // red near the tips
    { at: 0.215, width: 0.018, color: '#efe6d2' }, { at: 0.785, width: 0.018, color: '#efe6d2' },
  ],
  wear: { amount: 0.5, scuffs: 70, edgeWear: 0.5, bandEdgeJitter: 0.004 }, // amount 0..1 scales the paint scuffs and the grime
  // spin readability
  blur: {
    threshold: 4, // rad/s: no smear, true rotation below this
    fullAt: 22, // rad/s: smear and slow-down fully in by here (tomb throws at 22)
    maxOpacity: 0.85, // disc opacity at fullAt
    textureSize: 128, // px (power of two)
    gain: 6, // smear alpha = coverage * gain (swept coverage alone is very faint)
    tint: '#f0c890', // smear colour where there is no band
    rimFade: 0.12, // fraction of the radius over which the smear fades at the outside
    additive: false, // true: additive blend (glows on dark tombs); false: normal alpha
    blurRadius: 2, // texture bins of softening
  },
  displayRatio: 0.11, // shown rotation / true spin once fully blurred (22 rad/s -> ~2.4 rad/s, 0.04 rad per frame at 60 fps)
};

const HAS_DOM = typeof document !== 'undefined';
const cache = { geo: null, blurGeo: null, tex: null, blurTex: null, mat: null, blurMats: new Set(), info: null };

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };

/** Centre line (x,z + heading) at n+1 stations, plus width and thickness per station. Pure numbers, no three objects. */
export function boomerangOutline(cfg = BOOMERANG) {
  const tau = (180 - cfg.armAngleDeg) * Math.PI / 180, R = cfg.elbowRadius, n = cfg.curveSegments;
  const arm = (cfg.span / 2 - R * Math.sin(tau / 2)) / Math.cos(tau / 2); // straight length of each arm so the tips are span apart
  const arcLen = R * tau, total = 2 * arm + arcLen;
  const st = [];
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) {
    const d = -total / 2 + (total * i) / n; // signed path distance from the elbow
    const theta = tau * Math.min(1, Math.max(0, 0.5 + d / arcLen)) - tau / 2;
    st.push({ d, s: i / n, theta, x: 0, z: 0 });
  }
  for (let i = 1; i <= n; i++) { // integrate the tangent (sin t, cos t) by the midpoint rule
    const h = (st[i].d - st[i - 1].d), th = (st[i].theta + st[i - 1].theta) / 2;
    x += Math.sin(th) * h; z += Math.cos(th) * h; st[i].x = x; st[i].z = z;
  }
  // put the apex of the centre line (d = 0) at the origin, then compute the centre of mass of the plan (weighted by width)
  const mid = st.reduce((b, p) => (Math.abs(p.d) < Math.abs(b.d) ? p : b), st[0]);
  const ax = mid.x, az = mid.z;
  let m = 0, cx = 0, cz = 0;
  for (const p of st) {
    p.x -= ax; p.z -= az;
    const u = Math.abs(p.d) / (total / 2), tip = Math.min(1, (1 - u) / cfg.tipRound);
    const round = tip >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - tip) * (1 - tip)));
    p.w = Math.max(0.0015, lerp(cfg.widthElbow, cfg.widthTip, smooth(0, 1, u)) * round);
    p.t = Math.max(0.0005, lerp(cfg.thicknessElbow, cfg.thicknessTip, u) * round);
    m += p.w; cx += p.w * p.x; cz += p.w * p.z;
  }
  cx /= m; cz /= m;
  for (const p of st) { p.x -= cx; p.z -= cz; p.r = Math.hypot(p.x, p.z); }
  return { stations: st, total, arm, arcLen, centre: { x: cx, z: cz } };
}

function paintWood(cfg) {
  const S = cfg.grainSize, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(cfg.seed), col = cfg.colors, half = S / 2;
  const top = g.createLinearGradient(0, 0, S, 0); // lengthwise tone drift
  top.addColorStop(0, col.woodLight); top.addColorStop(0.5, col.woodDark); top.addColorStop(1, col.woodLight);
  g.fillStyle = top; g.fillRect(0, 0, S, half); // canvas top = v 1 = the painted top face
  g.fillStyle = col.underside; g.fillRect(0, half, S, half);
  // grain: long wavy streaks along u (x), thin and dense, two halves
  g.lineCap = 'round';
  for (let i = 0; i < S * 1.4; i++) {
    const y = r() * S, len = 40 + r() * S * 0.9, x0 = r() * S - 20, amp = 0.5 + r() * 2.2, ph = r() * 6.28, fr = 0.01 + r() * 0.03;
    g.strokeStyle = col.grain; g.globalAlpha = 0.05 + r() * 0.16; g.lineWidth = 0.5 + r() * 1.5;
    g.beginPath();
    for (let k = 0; k <= 12; k++) { const px = x0 + (len * k) / 12; const py = y + Math.sin(px * fr + ph) * amp; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  }
  for (let i = 0; i < 40; i++) { // pale pores / chatter
    g.strokeStyle = '#e8c890'; g.globalAlpha = 0.05 + r() * 0.09; g.lineWidth = 0.5;
    const y = r() * S, x = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + r() * 30, y + (r() - 0.5) * 1.5); g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

/** Colour (rgb 0..255) of the painted top at path fraction s, or null for bare wood. */
export function boomerangBandAt(s, cfg = BOOMERANG) {
  for (let i = cfg.bands.length - 1; i >= 0; i--) { const b = cfg.bands[i]; if (Math.abs(s - b.at) <= b.width / 2) return b.color; }
  return null;
}

function paintTop(cfg) {
  const wood = paintWood(cfg), S = cfg.grainSize, half = S / 2, r = rng(cfg.seed ^ 0x9e37), W = cfg.wear;
  const paint = document.createElement('canvas'); paint.width = S; paint.height = half; // the top face only (v 0.5..1)
  const g = paint.getContext('2d');
  for (const b of cfg.bands) {
    g.fillStyle = b.color;
    const x0 = (b.at - b.width / 2) * S, x1 = (b.at + b.width / 2) * S, j = cfg.wear.bandEdgeJitter * S;
    g.beginPath(); g.moveTo(x0, 0);
    const p0 = r() * 6, p1 = r() * 6; // low-frequency wobble, like a hand-brushed edge
    for (let y = 0; y <= half; y += 4) g.lineTo(x0 + Math.sin(y * 0.09 + p0) * j, y);
    for (let y = half; y >= 0; y -= 4) g.lineTo(x1 + Math.sin(y * 0.11 + p1) * j, y);
    g.closePath(); g.fill();
  }
  // the brush shows the grain through the paint: keep a little streak
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < S * 0.9; i++) { g.strokeStyle = '#000'; g.globalAlpha = 0.04 + r() * 0.2 * W.amount; g.lineWidth = 0.5 + r(); const y = r() * half, x = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 40, y + (r() - 0.5)); g.stroke(); }
  for (let i = 0; i < W.scuffs * W.amount; i++) { // scuffs and chips through to the wood
    g.globalAlpha = 0.5 + r() * 0.5; g.lineWidth = 0.6 + r() * 2.2; g.strokeStyle = '#000';
    const x = r() * S, y = r() * half, a = r() * 6.28, l = 3 + r() * 16;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4); g.stroke();
  }
  const edge = g.createLinearGradient(0, 0, 0, half); // worn along both rims (v edges): more paint loss at the edge
  const e = W.edgeWear;
  g.globalAlpha = 1; g.fillStyle = edge;
  edge.addColorStop(0, `rgba(0,0,0,${0.55 * e})`); edge.addColorStop(0.12, 'rgba(0,0,0,0)'); edge.addColorStop(0.88, 'rgba(0,0,0,0)'); edge.addColorStop(1, `rgba(0,0,0,${0.55 * e})`);
  g.fillRect(0, 0, S, half);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  const out = wood.getContext('2d');
  out.drawImage(paint, 0, 0);
  out.globalAlpha = 0.35 * W.amount; out.fillStyle = '#2a1a0e'; // grime and dark rims on everything
  const rim = out.createLinearGradient(0, 0, 0, S);
  rim.addColorStop(0, 'rgba(30,18,8,0.7)'); rim.addColorStop(0.07, 'rgba(30,18,8,0)'); rim.addColorStop(0.43, 'rgba(30,18,8,0)'); rim.addColorStop(0.5, 'rgba(30,18,8,0.5)'); rim.addColorStop(0.57, 'rgba(30,18,8,0)'); rim.addColorStop(0.93, 'rgba(30,18,8,0)'); rim.addColorStop(1, 'rgba(30,18,8,0.7)');
  out.globalAlpha = 0.5 * W.amount + 0.2; out.fillStyle = rim; out.fillRect(0, 0, S, S); out.globalAlpha = 1;
  return wood;
}

function buildGeometry(cfg, outline) {
  const st = outline.stations, K = cfg.profile.across, M = K + 2, n = st.length;
  const pos = [], uv = [], idx = [];
  // top strip: bottom-left corner, K points over the top, bottom-right corner; flat bottom strip: two points
  const topRing = (p, out) => {
    const nx = Math.cos(p.theta), nz = -Math.sin(p.theta); // in-plane normal to the tangent (sin t, cos t)
    for (let k = 0; k < M; k++) {
      let f = k === 0 ? 0 : k === M - 1 ? 1 : (k - 1) / (K - 1); // 0..1 across the width
      let y = 0;
      if (k !== 0 && k !== M - 1) {
        const x = Math.min(1, Math.max(0, f)), px = Math.pow(x, Math.log(0.5) / Math.log(cfg.profile.peak)); // moves the peak to profile.peak
        y = cfg.edgeThickness + (p.t - cfg.edgeThickness) * Math.pow(Math.max(0, Math.sin(Math.PI * px)), cfg.profile.sharp);
      }
      const o = (f - 0.5) * p.w;
      out.push(p.x + nx * o, y, p.z + nz * o, f);
    }
  };
  for (let i = 0; i < n; i++) {
    const ring = []; topRing(st[i], ring);
    for (let k = 0; k < M; k++) { pos.push(ring[k * 4], ring[k * 4 + 1], ring[k * 4 + 2]); uv.push(st[i].s, 0.5 + 0.5 * ring[k * 4 + 3]); }
  }
  const topCount = n * M;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < M - 1; k++) {
    const a = i * M + k, b = a + 1, c = a + M, d = c + 1;
    idx.push(a, c, b, b, c, d); // wound so the normals face +Y (tests check)
  }
  for (let i = 0; i < n; i++) { // flat underside, its own vertices (hard edge)
    const p = st[i], nx = Math.cos(p.theta), nz = -Math.sin(p.theta);
    for (const f of [0, 1]) { pos.push(p.x + nx * (f - 0.5) * p.w, 0, p.z + nz * (f - 0.5) * p.w); uv.push(p.s, 0.5 * f); }
  }
  for (let i = 0; i < n - 1; i++) { const a = topCount + i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

function buildBlurTexture(cfg, outline) {
  const B = cfg.blur, S = B.textureSize, half = S / 2;
  const R = Math.max(...outline.stations.map((p) => p.r + p.w / 2)); // disc radius
  const cov = new Float32Array(half), cr = new Float32Array(half), cg = new Float32Array(half), cb = new Float32Array(half), wsum = new Float32Array(half);
  const st = outline.stations, tint = rgb(B.tint), dr = R / half;
  for (let i = 0; i < st.length; i++) {
    const p = st[i], ds = outline.total / (st.length - 1), k = Math.min(half - 1, Math.floor(p.r / dr));
    const hex = boomerangBandAt(p.s, cfg), c = hex ? rgb(hex) : tint;
    cov[k] += p.w * ds / (2 * Math.PI * Math.max(p.r, dr) * dr); wsum[k] += p.w; cr[k] += c[0] * p.w; cg[k] += c[1] * p.w; cb[k] += c[2] * p.w;
  }
  // soften: the smear is a box blur of the per-radius values, and colours are carried across empty bins
  const sm = (a) => { const o = new Float32Array(half), rr = B.blurRadius; for (let i = 0; i < half; i++) { let s = 0, c = 0; for (let j = -rr; j <= rr; j++) { const k = i + j; if (k >= 0 && k < half) { s += a[k]; c++; } } o[i] = s / c; } return o; };
  const covS = sm(cov), rS = sm(cr), gS = sm(cg), bS = sm(cb), wS = sm(wsum);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const rad = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half, k = Math.min(half - 1, Math.floor(rad * half)), o = (y * S + x) * 4;
    const fade = rad >= 1 ? 0 : Math.min(1, (1 - rad) / B.rimFade);
    const a = Math.min(1, covS[k] * B.gain) * fade, w = wS[k] || 1;
    img.data[o] = wS[k] > 1e-6 ? rS[k] / w : tint[0]; img.data[o + 1] = wS[k] > 1e-6 ? gS[k] / w : tint[1]; img.data[o + 2] = wS[k] > 1e-6 ? bS[k] / w : tint[2];
    img.data[o + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, radius: R };
}

function ensure(cfg) {
  if (cache.geo) return cache;
  const outline = boomerangOutline(cfg);
  cache.geo = buildGeometry(cfg, outline);
  cache.tex = HAS_DOM ? (() => { const t = new THREE.CanvasTexture(paintTop(cfg)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })() : null;
  cache.mat = new THREE.MeshStandardMaterial({ color: cache.tex ? 0xffffff : cfg.colors.woodLight, map: cache.tex, roughness: 0.78, metalness: 0, emissive: cache.tex ? new THREE.Color(cfg.emissive, cfg.emissive, cfg.emissive) : new THREE.Color(cfg.colors.woodLight).multiplyScalar(cfg.emissive), emissiveMap: cache.tex });
  let radius = Math.max(...outline.stations.map((p) => p.r + p.w / 2));
  if (HAS_DOM) { const b = buildBlurTexture(cfg, outline); cache.blurTex = b.tex; radius = b.radius; }
  cache.blurGeo = new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2);
  cache.info = { radius, outline };
  return cache;
}

function newBlurMaterial(cfg) {
  const B = cfg.blur;
  return new THREE.MeshBasicMaterial({
    map: cache.blurTex, color: cache.blurTex ? 0xffffff : B.tint, transparent: true, opacity: 0, depthWrite: false,
    blending: B.additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, fog: true,
  });
}

/** A boomerang Group (origin = centre of mass, flat). userData: spin (true angle), shown (shown angle), model, blur.
 *  opts: { config } to override BOOMERANG (the cache is built from the first config used). Geometry, grain texture,
 *  smear texture and model material are shared; each group owns a clone of the smear material (its own opacity). */
export function boomerangMesh(opts = {}) {
  const cfg = opts.config || BOOMERANG, c = ensure(cfg);
  const group = new THREE.Group(); group.name = 'boomerang';
  const model = new THREE.Mesh(c.geo, c.mat); model.name = 'boomerang_model';
  const bm = newBlurMaterial(cfg); c.blurMats.add(bm);
  const blur = new THREE.Mesh(c.blurGeo, bm); blur.name = 'boomerang_blur';
  blur.position.y = cfg.thicknessElbow * 0.5; blur.renderOrder = 2; blur.visible = false; blur.frustumCulled = false;
  group.add(model, blur);
  group.userData = { spin: 0, shown: 0, model, blur, blurMat: bm, cfg };
  return group;
}

/** Advance the spin by dt at spinRadPerSec: sets the model's shown rotation and the smear opacity. No allocation. */
export function updateBoomerangSpin(group, spinRadPerSec, dt) {
  const u = group.userData, B = u.cfg.blur, k = smooth(B.threshold, B.fullAt, Math.abs(spinRadPerSec));
  u.spin += spinRadPerSec * dt;
  u.shown += spinRadPerSec * lerp(1, u.cfg.displayRatio, k) * dt;
  u.model.rotation.y = u.shown;
  u.blurMat.opacity = B.maxOpacity * k;
  u.blur.visible = k > 0.001;
}

/** Free the shared geometry, textures and every smear material made so far. Groups made before must not be drawn after. */
export function disposeBoomerangs() {
  cache.geo?.dispose(); cache.blurGeo?.dispose(); cache.tex?.dispose(); cache.blurTex?.dispose(); cache.mat?.dispose();
  for (const m of cache.blurMats) m.dispose();
  cache.blurMats.clear();
  cache.geo = cache.blurGeo = cache.tex = cache.blurTex = cache.mat = cache.info = null;
}

/** Size facts for tests and tools: triangle count of the model, disc radius, outline. */
export function boomerangInfo(cfg = BOOMERANG) { const c = ensure(cfg); return { triangles: c.geo.index.count / 3, discRadius: c.info.radius, outline: c.info.outline }; }
