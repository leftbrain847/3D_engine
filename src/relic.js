/**
 * The level's goal relic for tomb_run: a big faceted ruby (preset 'ruby') or a small golden idol holding a ruby
 * (preset 'idol'), on a stepped carved-stone pedestal with inlaid gold bands, in a soft shaft of light from above.
 * It is the prize the player runs for and escapes with, so it must read as THE treasure across a dark room (~10-15 m)
 * and look rich up close.
 *
 * Parts (one draw each, <= 6 draws, <= 1500 triangles, one optional PointLight):
 *   pedestal   stone + gold bands in ONE mesh: a lofted chamfered-square profile (worn edges: seeded jitter, lighter
 *              chamfer faces), a shared MeshStandardMaterial patched so a per-vertex 'aRelicGold' attribute turns the
 *              gold bands metallic with a warm self-glow and rim (no env map in tomb). DOM: a seeded 128 x 256 canvas
 *              atlas (stone grain + incised glyph rows on the column sides; plain grain on top faces). No DOM: vertex colours.
 *   prize      ruby: an upright briolette (staggered triangular facets all over) with gems.js' faceted fake-refraction
 *              shader, an OWNED material (gemMaterial(kind, { color, owned: true })), so gems.disposeGems() never
 *              frees it; it hovers and turns.
 *              idol: a stylised low-poly seated figure (same pedestal material: gold, dark-gold eyes and grooves)
 *              cupping a smaller briolette ruby that turns in its hands.
 *   halo       one additive sprite (a radial alpha DataTexture shared by all relics), red, slow pulse.
 *   shaft      an open cone from above with a shader: soft edges (|N.V| falloff), vertical fade at both ends, slow
 *              drifting streaks; additive, no depth write.
 *   motes      optional dust (src/motes.js 'dust') inside the shaft; tomb's updateMotes drives it.
 *   light      optional red PointLight at the gem (lights the pedestal top and the room).
 *
 *   relic(preset, { r, pedestal: true, shaft: true, motes, seed, light }) -> THREE.Group
 *       Origin: the FLOOR under the pedestal centre. Sizes scale with r (tomb's level.ruby.r; RELIC units are r).
 *       userData.topY: height of the pedestal top above the origin in metres (= RELIC.pedestal.top * r). Tomb places
 *       it with group.position.set(level.ruby.x, level.ruby.top - group.userData.topY, level.ruby.z).
 *       pedestal: false keeps topY at 0 (the prize sits on the origin).
 *   setRelicTaken(group, k)   k 0..1: the prize lifts, shrinks and vanishes (hidden at 1); halo, shaft and light dim.
 *   updateRelics(t, dt)       once per frame: hover, turn, halo pulse, shaft streak time. No allocation.
 *                             The gem's facet twinkle runs on gems.js' shared time: call updateGems(t) too.
 *   disposeRelic(group)       removes it, frees what it owns (owned gem material, halo + shaft materials, motes).
 *   disposeRelics()           every live relic, then every cached geometry, material and texture.
 *   relicCacheInfo()          counts for tests.  relicTriangles(group) / relicDraws(group): budget helpers.
 */
import * as THREE from 'three';
import { gemMaterial, disposeGemMaterial } from './gems.js';
import { motesEmitter, disposeMotesEmitter } from './motes.js';

const HAS_DOM = typeof document !== 'undefined';

/** Everything tunable. Lengths are in units of r (the relic size tomb passes), unless marked m. */
export const RELIC = {
  maxTriangles: 1500, maxDraws: 6,
  presets: {
    ruby: {
      prize: 'gem',
      gem: { kind: 'ruby_shard', color: 0xd4082c, // gems.js kind (its look) + our own deeper ruby colour
        cut: { n: 16, // sides per ring; rings [y, radius] from the bottom tip up, each staggered by half a side
          rings: [[-1.0, 0], [-0.86, 0.2], [-0.66, 0.45], [-0.42, 0.66], [-0.14, 0.79], [0.14, 0.78], [0.38, 0.67], [0.58, 0.51], [0.75, 0.34], [0.89, 0.17], [1.0, 0]] },
        // gem shader overrides on the owned material (gems.js GEM.look keys): a deep ruby, dark at the centre, saturated
        look: { bodyBase: 0.2, envGain: 1.5, saturate: 1.9, centreDark: 0.4, facetVar: 0.38, fresnelGain: 0.6, reflectTint: 0.75, twinkle: 0.22 },
        height: 1.2, // half-height of the cut (r)
        lift: 0.22, // gap from the pedestal top to the bottom tip (r)
      },
      hover: { amp: 0.06, speed: 1.6 }, // r, rad/s
      spin: 0.45, // rad/s the gem turns
      shaftHole: { y: 1.42, radius: 0.95, depth: 0.85 }, // r: the shaft dims (by depth) where a view ray passes through this sphere (y above the pedestal top)
      halo: { scale: 4.2, opacity: 0.5, color: 0xff2440, pulse: 0.15, pulseSpeed: 1.9 }, // scale: sprite size in r
    },
    idol: {
      prize: 'idol',
      gem: { kind: 'ruby_shard', color: 0xd4082c,
        cut: { n: 10, rings: [[-1.0, 0], [-0.7, 0.5], [-0.25, 0.86], [0.2, 0.84], [0.62, 0.52], [1.0, 0]] },
        look: { bodyBase: 0.2, envGain: 1.5, saturate: 1.8, centreDark: 0.45, facetVar: 0.38, fresnelGain: 0.6, reflectTint: 0.75, twinkle: 0.22 },
        height: 0.24, // r
        at: [0, 0.66, 0.3], // where the hands hold it, from the idol's feet (r)
      },
      hover: { amp: 0, speed: 0 },
      spin: 0.5, // rad/s the gem turns in the hands
      idolSpin: 0, // rad/s the idol turns (0: it faces +z)
      shaftHole: { y: 0.8, radius: 0.75, depth: 0.45 }, // gold can take some shaft: a shallow hole (a deep one shows as a dark disc)
      halo: { scale: 3.2, opacity: 0.5, color: 0xff3048, pulse: 0.15, pulseSpeed: 1.9, at: 'gem' },
    },
  },
  pedestal: {
    top: 0.94, // r: pedestal top height (tomb: level.ruby.top is 0.8 m above the floor at r 0.85)
    outline: { corner: 0.24, steps: 3 }, // rounded square: corner radius (share of half-width), points per corner
    // profile rings from the floor up: [y, half-width, band tag of the band to the NEXT ring]
    // tags: s stone, e worn edge (lighter), t step top, d recess (darker), g gold inlay
    profile: [
      [0.0, 1.13, 'e'], [0.03, 1.16, 's'], [0.15, 1.16, 'e'], [0.19, 1.11, 't'],
      [0.19, 0.99, 'e'], [0.22, 0.96, 's'], [0.33, 0.96, 'e'], [0.36, 0.91, 't'],
      [0.36, 0.74, 'd'], [0.39, 0.68, 's'], [0.5, 0.665, 'g'], [0.5, 0.695, 'g'], [0.565, 0.695, 'g'], [0.565, 0.655, 's'],
      [0.69, 0.64, 'd'], [0.72, 0.7, 'e'], [0.79, 0.84, 's'], [0.83, 0.86, 'g'], [0.865, 0.86, 'e'], [0.9, 0.82, 't'],
      [0.94, 0.8, 't'],
    ],
    // per-ring wear: radial jitter (share of half-width), extra chip on a few edge-ring vertices
    wear: { jitter: 0.008, chip: 0.03, chipShare: 0.22 },
    uvRepeat: 4, // the side atlas repeats once per face of the square
    topScale: 0.2, // planar uv scale of horizontal faces
  },
  colors: { s: 0x8c8274, e: 0xa89e8e, t: 0x968c7c, d: 0x564c42, g: 0xd8a848, gd: 0x4a3410, gb: 0xf0cc70, jitter: 0.07 },
  material: {
    stoneRoughness: 0.88,
    goldMetal: 0.7, goldRoughness: 0.3,
    goldGlow: 0.1, // self-glow of gold (share of its colour): reads in a dark tomb without an env map
    goldRim: 0.7, goldRimPower: 2.5, // warm fresnel rim on gold
    tex: { w: 128, h: 256 }, // stone atlas: top half = column sides (glyph rows), bottom half = horizontal faces
    grain: { blotches: 160, cracks: 7, base: 220, spread: 34 },
    glyphs: { rows: [[0.4, 0.49], [0.58, 0.68]], perFace: 4, dark: 'rgba(40,30,20,0.55)', light: 'rgba(255,248,230,0.35)', width: 2 },
  },
  idol: {
    outline: { corner: 0.3, steps: 2 },
    // lofted parts: { rings: [[y, hx, hz, tag]], at: [x, z] }
    parts: [
      { rings: [[0, 0.44, 0.36, 'gd'], [0.025, 0.46, 0.38, 'g'], [0.09, 0.46, 0.38, 'g'], [0.11, 0.42, 0.34, 'g']], at: [0, 0] }, // base slab
      { rings: [[0.11, 0.39, 0.3, 'g'], [0.24, 0.39, 0.3, 'g'], [0.29, 0.3, 0.22, 'g']], at: [0, 0.04] }, // folded legs
      { rings: [[0.27, 0.24, 0.17, 'g'], [0.56, 0.22, 0.16, 'g'], [0.78, 0.3, 0.18, 'g'], [0.86, 0.26, 0.15, 'g'], [0.9, 0.12, 0.1, 'g']], at: [0, 0] }, // torso
      { rings: [[0.88, 0.13, 0.12, 'g'], [0.93, 0.25, 0.22, 'g'], [1.2, 0.26, 0.22, 'g'], [1.25, 0.21, 0.18, 'g']], at: [0, 0] }, // head
      { rings: [[1.18, 0.27, 0.23, 'gb'], [1.42, 0.42, 0.26, 'gb'], [1.47, 0.39, 0.23, 'gd']], at: [0, -0.01] }, // flared headdress
    ],
    // boxes: [cx, cy, cz, hx, hy, hz, tag] (ears, brow, nose, eyes, mouth, belt)
    boxes: [
      [-0.275, 1.05, 0, 0.035, 0.11, 0.08, 'g'], [0.275, 1.05, 0, 0.035, 0.11, 0.08, 'g'],
      [0, 1.14, 0.215, 0.2, 0.025, 0.025, 'gb'],
      [0, 1.06, 0.235, 0.035, 0.065, 0.03, 'g'],
      [-0.1, 1.09, 0.222, 0.055, 0.022, 0.012, 'gd'], [0.1, 1.09, 0.222, 0.055, 0.022, 0.012, 'gd'],
      [0, 0.98, 0.222, 0.075, 0.014, 0.012, 'gd'],
      [0, 0.44, 0.0, 0.235, 0.03, 0.175, 'gd'],
    ],
    // arms: [from, to, half-thickness, tag]: shoulders down to elbows, forearms forward to the cupped hands
    beams: [
      [[-0.3, 0.8, 0], [-0.31, 0.56, 0.06], 0.06, 'g'], [[0.3, 0.8, 0], [0.31, 0.56, 0.06], 0.06, 'g'],
      [[-0.31, 0.56, 0.06], [-0.12, 0.6, 0.3], 0.055, 'g'], [[0.31, 0.56, 0.06], [0.12, 0.6, 0.3], 0.055, 'g'],
    ],
  },
  shaft: {
    height: 6.2, // r: cone top above the pedestal top
    bottomRadius: 1.35, topRadius: 0.55, // r
    segments: 20,
    color: 0xffe2b0, opacity: 0.34,
    edgePower: 1.6, // |N.V| ^ p: soft cone edges
    fadeBottom: 0.12, fadeTop: 0.45, // share of the height that fades in at the bottom, out at the top
    streaks: 7, streakDepth: 0.35, streakSpeed: 0.08, // vertical light streaks around the cone, drifting
    takenDim: 0.75, // share of the shaft that goes when the prize is taken
    holeSoft: [0.6, 1.2], // soft edge of the shaft hole in front of the prize (share of its radius; depth per preset)
    renderOrder: 3,
  },
  halo: { tex: 64, stops: [[0, 1], [0.22, 0.42], [0.55, 0.1], [1, 0]], renderOrder: 4 },
  light: { color: 0xff3a3a, intensity: 0.5, distance: 6, decay: 1.4 }, // distance in r
  motes: { preset: 'dust', w: 1.4, d: 1.4, h: 4.5 }, // r: box inside the shaft, from the pedestal top up
  taken: { lift: 0.9, shrinkFrom: 0.45 }, // r the prize rises; k where it starts to shrink to nothing at 1
  seedPhase: [12.9898, 43758.5453],
};

// ---------- caches ----------
const geos = new Map(); // key -> BufferGeometry (pedestal per seed, idol, gem cuts, shaft)
let stoneMat = null, stoneTex = null, haloTex = null;
const live = []; // relic groups (an array: updateRelics walks it without an iterator)

function rng(seed) { let a = (seed >>> 0) || 1; return () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296; }
const presetOf = (p) => { const P = RELIC.presets[p]; if (!P) throw new Error(`relic: unknown preset ${p}`); return P; };

// ---------- geometry builders (non-indexed: flat facets) ----------
// accumulates positions, colours and the gold flag; tri() winds each triangle away from centre o
function sink() { return { pos: [], col: [], gold: [] }; }
const C = new THREE.Color();
function tri(S, a, b, c, o, tag, k = 1) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const mx = (a[0] + b[0] + c[0]) / 3 - o[0], my = (a[1] + b[1] + c[1]) / 3 - o[1], mz = (a[2] + b[2] + c[2]) / 3 - o[2];
  if (nx * mx + ny * my + nz * mz < 0) S.pos.push(...a, ...c, ...b); else S.pos.push(...a, ...b, ...c);
  if (tag) {
    C.setHex(RELIC.colors[tag]).multiplyScalar(k);
    const g = tag[0] === 'g' ? 1 : 0;
    for (let i = 0; i < 3; i++) { S.col.push(C.r, C.g, C.b); S.gold.push(g); }
  }
}
function toGeometry(S, withColour = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3));
  if (withColour) { g.setAttribute('color', new THREE.Float32BufferAttribute(S.col, 3)); g.setAttribute('aRelicGold', new THREE.Float32BufferAttribute(S.gold, 1)); }
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
/** Rounded-square outline (unit half-width): `steps` points per corner along a corner arc of radius `corner`. */
function outlinePts({ corner, steps }) {
  const pts = [], k = 1 - corner;
  for (let q = 0; q < 4; q++) {
    const cx = q === 0 || q === 3 ? k : -k, cz = q < 2 ? k : -k;
    for (let s = 0; s < steps; s++) { const a = (q + (steps === 1 ? 0.5 : s / (steps - 1))) * Math.PI / 2; pts.push([cx + corner * Math.cos(a), cz + corner * Math.sin(a)]); }
  }
  return pts;
}
/** Loft an outline through rings [y, hx, hz, tag, jitter[]?]; caps at both ends. at: [x, z] offset. */
function loft(S, outline, rings, { at = [0, 0], jit = null, capBottom = true } = {}) {
  const R = rings.map(([y, hx, hz], i) => outline.map(([x, z], j) => { const w = jit ? 1 + jit[i][j] : 1; return [at[0] + x * hx * w, y, at[1] + z * hz * w]; }));
  const n = outline.length;
  for (let i = 0; i + 1 < R.length; i++) {
    const A = R[i], B = R[i + 1], tag = rings[i][3], k = rings[i][4] ?? 1;
    const o = [at[0], (rings[i][0] + rings[i + 1][0]) / 2 - (Math.abs(rings[i][0] - rings[i + 1][0]) < 1e-6 ? 1 : 0), at[1]];
    for (let j = 0; j < n; j++) { const m = (j + 1) % n; tri(S, A[j], A[m], B[m], o, tag, k); tri(S, A[j], B[m], B[j], o, tag, k); }
  }
  const fan = (Rg, y, tag, k, down) => { const c = [at[0], y, at[1]], o = [at[0], y + (down ? 1 : -1), at[1]]; for (let j = 0; j < n; j++) tri(S, c, Rg[j], Rg[(j + 1) % n], o, tag, k); };
  const last = rings.length - 1;
  fan(R[last], rings[last][0], rings[last - 1][3], rings[last - 1][4] ?? 1, false);
  if (capBottom) fan(R[0], rings[0][0], rings[0][3], rings[0][4] ?? 1, true);
}
/** A box [cx, cy, cz, hx, hy, hz]. */
function box(S, [cx, cy, cz, hx, hy, hz, tag]) {
  const v = (i) => [cx + (i & 1 ? hx : -hx), cy + (i & 2 ? hy : -hy), cz + (i & 4 ? hz : -hz)], o = [cx, cy, cz];
  for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { tri(S, v(a), v(b), v(c), o, tag); tri(S, v(a), v(c), v(d), o, tag); }
}
/** A square beam of half-thickness w from a to b (an arm). */
function beam(S, a, b, w, tag) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize().multiplyScalar(w);
  const v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(w);
  const P = (p, s, t) => [p[0] + u.x * s + v.x * t, p[1] + u.y * s + v.y * t, p[2] + u.z * s + v.z * t];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]], A = corners.map(([s, t]) => P(a, s, t)), B = corners.map(([s, t]) => P(b, s, t));
  const o = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; tri(S, A[j], A[m], B[m], o, tag); tri(S, A[j], B[m], B[j], o, tag); }
  tri(S, A[0], A[1], A[2], o, tag); tri(S, A[0], A[2], A[3], o, tag); tri(S, B[0], B[1], B[2], o, tag); tri(S, B[0], B[2], B[3], o, tag);
}

/** Pedestal in unit r: origin at the floor, top at RELIC.pedestal.top. uv: side atlas (top half) or planar (bottom half). */
function pedestalGeometry(seed) {
  const key = `pedestal|${seed}`; if (geos.has(key)) return geos.get(key);
  const P = RELIC.pedestal, W = P.wear, r = rng(seed * 7919 + 17), out = outlinePts(P.outline), S = sink();
  const jit = P.profile.map(([, , tag]) => out.map(() => (r() * 2 - 1) * W.jitter - (tag === 'e' && r() < W.chipShare ? W.chip * r() : 0)));
  const rings = P.profile.map(([y, w, tag]) => [y, w, w, tag, 1 + (r() * 2 - 1) * RELIC.colors.jitter]);
  loft(S, out, rings, { jit, capBottom: false });
  const g = toGeometry(S);
  // uv per triangle: horizontal faces planar xz (bottom half of the atlas), sides around the perimeter x height (top half)
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) {
    const flat = Math.abs(n.getY(t)) > 0.7;
    const a0 = Math.atan2(p.getZ(t), p.getX(t));
    for (let k = 0; k < 3; k++) {
      const i = t + k;
      if (flat) { uv[i * 2] = 0.5 + p.getX(i) * P.topScale; uv[i * 2 + 1] = 0.25 + p.getZ(i) * P.topScale; continue; }
      let a = Math.atan2(p.getZ(i), p.getX(i));
      if (a - a0 > Math.PI) a -= 2 * Math.PI; else if (a0 - a > Math.PI) a += 2 * Math.PI; // keep one triangle on one side of the seam
      uv[i * 2] = (a / (2 * Math.PI) + 0.5) * P.uvRepeat; uv[i * 2 + 1] = 0.5 + 0.5 * Math.min(1, Math.max(0, p.getY(i) / P.top));
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geos.set(key, g);
  return g;
}

function idolGeometry() {
  if (geos.has('idol')) return geos.get('idol');
  const I = RELIC.idol, out = outlinePts(I.outline), S = sink();
  for (const part of I.parts) loft(S, out, part.rings, { at: part.at });
  for (const b of I.boxes) box(S, b);
  for (const [a, b, w, tag] of I.beams) beam(S, a, b, w, tag);
  const g = toGeometry(S);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); // gold ignores the stone map (uv 0,0: a plain texel)
  geos.set('idol', g);
  return g;
}

/** Briolette: rings of n points staggered by half a side, so every facet is a triangle; tips at both ends. Unit r. */
function gemCutGeometry(preset) {
  const key = `gem|${preset}`; if (geos.has(key)) return geos.get(key);
  const G = presetOf(preset).gem, { n, rings } = G.cut, S = sink(), h = G.height;
  const R = rings.map(([y, rad], i) => (rad === 0 ? [[0, y * h, 0]] : Array.from({ length: n }, (_, j) => { const a = (j + i * 0.5) / n * Math.PI * 2; return [Math.cos(a) * rad * h, y * h, Math.sin(a) * rad * h]; })));
  for (let i = 0; i + 1 < R.length; i++) {
    const A = R[i], B = R[i + 1], o = [0, (rings[i][0] + rings[i + 1][0]) / 2 * h, 0];
    if (A.length === 1) { for (let j = 0; j < n; j++) tri(S, A[0], B[j], B[(j + 1) % n], o); continue; }
    if (B.length === 1) { for (let j = 0; j < n; j++) tri(S, B[0], A[j], A[(j + 1) % n], o); continue; }
    for (let j = 0; j < n; j++) { const m = (j + 1) % n; tri(S, A[j], A[m], B[j], o); tri(S, B[j], A[m], B[m], o); }
  }
  const g = toGeometry(S, false);
  geos.set(key, g);
  return g;
}

function shaftGeometry() {
  if (geos.has('shaft')) return geos.get('shaft');
  const H = RELIC.shaft, g = new THREE.CylinderGeometry(H.topRadius, H.bottomRadius, H.height, H.segments, 1, true);
  g.translate(0, H.height / 2, 0); // base at y 0 (the pedestal top)
  geos.set('shaft', g);
  return g;
}

// ---------- textures ----------
function stoneTexture() {
  if (!HAS_DOM) return null;
  if (stoneTex) return stoneTex;
  const M = RELIC.material, { w, h } = M.tex, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), r = rng(4242), Gr = M.grain;
  x.fillStyle = `rgb(${Gr.base},${Gr.base},${Gr.base})`; x.fillRect(0, 0, w, h);
  for (let i = 0; i < Gr.blotches; i++) {
    const v = Gr.base + (r() * 2 - 1) * Gr.spread, rad = 2 + r() * 9;
    x.fillStyle = `rgba(${v | 0},${(v * 0.98) | 0},${(v * 0.94) | 0},0.35)`;
    x.beginPath(); x.arc(r() * w, r() * h, rad, 0, Math.PI * 2); x.fill();
  }
  x.strokeStyle = 'rgba(60,50,40,0.45)'; x.lineWidth = 1;
  for (let i = 0; i < Gr.cracks; i++) { let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 18; py += r() * 14; x.lineTo(px, py); } x.stroke(); }
  // glyph rows on the column sides: the side atlas (canvas rows 0..h/2) maps y / top -> row (1 - y / top) * h / 2
  const Gl = M.glyphs, top = RELIC.pedestal.top, half = h / 2;
  // the gold band between the rows: plain light (the map multiplies the gold colour)
  const band = RELIC.pedestal.profile.filter((p) => p[2] === 'g').map((p) => p[0]);
  x.fillStyle = 'rgb(250,246,238)';
  for (let i = 0; i + 1 < band.length; i++) if (band[i + 1] - band[i] < 0.1) { const y0 = (1 - band[i + 1] / top) * half - 1, y1 = (1 - band[i] / top) * half + 1; x.fillRect(0, y0, w, y1 - y0); }
  for (const [ya, yb] of Gl.rows) {
    const y0 = (1 - yb / top) * half, y1 = (1 - ya / top) * half, cw = w / Gl.perFace, pad = 3;
    for (let k = 0; k < Gl.perFace; k++) {
      const gx = k * cw + pad, gy = y0 + pad, gw = cw - pad * 2, gh = y1 - y0 - pad * 2, kind = Math.floor(r() * 4);
      const path = (dx, dy) => {
        x.beginPath();
        if (kind === 0) { x.rect(gx + dx, gy + dy, gw, gh); x.moveTo(gx + gw / 2 + dx, gy + dy); x.lineTo(gx + gw / 2 + dx, gy + gh + dy); } // framed bar
        else if (kind === 1) { const cx = gx + gw / 2 + dx, cy = gy + gh / 2 + dy; for (let s = 0; s < 18; s++) { const a = s * 0.7, rr = 1 + s * Math.min(gw, gh) / 40; s ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx, cy); } } // spiral
        else if (kind === 2) { x.moveTo(gx + dx, gy + gh + dy); x.lineTo(gx + gw / 2 + dx, gy + dy); x.lineTo(gx + gw + dx, gy + gh + dy); x.moveTo(gx + gw * 0.3 + dx, gy + gh * 0.6 + dy); x.lineTo(gx + gw * 0.7 + dx, gy + gh * 0.6 + dy); } // step pyramid mark
        else { x.arc(gx + gw / 2 + dx, gy + gh / 2 + dy, Math.min(gw, gh) * 0.35, 0, Math.PI * 2); x.moveTo(gx + dx, gy + gh / 2 + dy); x.lineTo(gx + gw + dx, gy + gh / 2 + dy); } // sun eye
      };
      x.lineWidth = Gl.width; x.strokeStyle = Gl.light; path(0.8, 0.8); x.stroke(); // lit lower lip of the cut
      x.strokeStyle = Gl.dark; path(0, 0); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); // no colour space: tomb's r128-like linear pipeline
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true;
  return (stoneTex = t);
}
function haloTexture() {
  if (haloTex) return haloTex;
  const n = RELIC.halo.tex, s = RELIC.halo.stops, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const rr = Math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1); let a = 0;
    for (let i = 1; i < s.length; i++) if (rr <= s[i][0]) { a = s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (rr - s[i - 1][0]) / (s[i][0] - s[i - 1][0]); break; }
    const o = (y * n + x) * 4; data[o] = data[o + 1] = data[o + 2] = 255; data[o + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (haloTex = t);
}

// ---------- materials ----------
/** Shared stone + gold material: vertex colours, per-vertex gold flag drives metalness, roughness, glow and rim. */
function stoneMaterial() {
  if (stoneMat) return stoneMat;
  const M = RELIC.material;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: M.stoneRoughness, metalness: 0, flatShading: true, map: stoneTexture() });
  const U = { uGoldMetal: { value: M.goldMetal }, uGoldRough: { value: M.goldRoughness }, uGoldGlow: { value: M.goldGlow }, uGoldRim: { value: M.goldRim }, uGoldRimPow: { value: M.goldRimPower } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRelicGold;\nvarying float vRelicGold;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRelicGold = aRelicGold;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRelicGold;\nuniform float uGoldMetal, uGoldRough, uGoldGlow, uGoldRim, uGoldRimPow;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uGoldRough, vRelicGold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, uGoldMetal, vRelicGold);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float relicRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), uGoldRimPow);
totalEmissiveRadiance += vRelicGold * diffuseColor.rgb * (uGoldGlow + uGoldRim * relicRim);`);
  };
  m.customProgramCacheKey = () => 'relic_stone_gold_v1';
  m.name = 'relic_stone';
  return (stoneMat = m);
}

const SHAFT_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
uniform vec4 uHole; // prize centre and radius in the shaft's own space
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vHole;
void main() {
  vUv = uv;
  vHole = vec4((modelMatrix * vec4(uHole.xyz, 1.0)).xyz, uHole.w * length(modelMatrix[0].xyz));
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SHAFT_FRAG_SRC = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor; uniform vec2 uState; // opacity, time
uniform vec4 uShape; // edgePower, fadeBottom, fadeTop, streaks
uniform vec2 uStreak; // depth, speed
uniform vec3 uHoleShape; // depth, soft start, soft end
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vHole;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float edge = pow(abs(dot(normalize(vN), V)), uShape.x);
  float v = vUv.y; // 0 bottom, 1 top
  float fade = smoothstep(0.0, uShape.y, v) * (1.0 - smoothstep(1.0 - uShape.z, 1.0, v));
  float a = vUv.x * 6.2832 * uShape.w;
  float uTime = uState.y;
  float streak = 1.0 - uStreak.x * (0.5 + 0.5 * sin(a + uTime * uStreak.y * 6.2832 + sin(a * 2.3 - uTime * 0.7) * 0.8));
  // the cone's surface in front of the prize would wash it out: dim it where the view ray passes through the prize
  vec3 toC = vHole.xyz - cameraPosition, ray = normalize(vW - cameraPosition);
  float miss = length(toC - ray * dot(toC, ray)) / vHole.w;
  float hole = 1.0 - uHoleShape.x * (1.0 - smoothstep(uHoleShape.y, uHoleShape.z, miss));
  gl_FragColor = vec4(uColor * (edge * fade * streak * uState.x * hole), 1.0);
  #include <fog_fragment>
}`;

function shaftMaterial() {
  const H = RELIC.shaft;
  const m = new THREE.ShaderMaterial({
    name: 'relic_shaft',
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uColor: { value: new THREE.Color(H.color) }, uState: { value: new THREE.Vector2(H.opacity, 0) },
      uShape: { value: new THREE.Vector4(H.edgePower, H.fadeBottom, H.fadeTop, H.streaks) }, uStreak: { value: new THREE.Vector2(H.streakDepth, H.streakSpeed) },
    }]),
    vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG_SRC, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  // per-frame floats live in vector uniforms: writing a float into a uniform's 'value' field (shared shape with uniforms
  // that hold objects) allocates a heap number under V8; a vector's own x / y fields do not
  m.uniforms.uHole = { value: new THREE.Vector4(0, -1e4, 0, 1) };
  m.uniforms.uHoleShape = { value: new THREE.Vector3(0, H.holeSoft[0], H.holeSoft[1]) };
  return m;
}

// gems.js packs its look into vec uniforms: [uniform, component] per GEM.look key we may override
const LOOK_SLOTS = { ior: ['uBody', 'x'], bodyBase: ['uBody', 'y'], envGain: ['uBody', 'z'], saturate: ['uBody', 'w'],
  centreDark: ['uCentre', 'x'], centrePower: ['uCentre', 'y'], facetVar: ['uCentre', 'z'], fire: ['uCentre', 'w'],
  fresnelBase: ['uFres', 'x'], fresnelPower: ['uFres', 'y'], fresnelGain: ['uFres', 'z'], reflectTint: ['uFres', 'w'],
  glintPower: ['uGlint', 'x'], glintGain: ['uGlint', 'y'], twinkle: ['uGlint', 'z'], twinkleSpeed: ['uGlint', 'w'] };
function lookOverride(m, look = {}) {
  for (const [k, v] of Object.entries(look)) { const s = LOOK_SLOTS[k]; if (!s) throw new Error(`relic: no gem look slot ${k}`); m.uniforms[s[0]].value[s[1]] = v; }
}

// ---------- the relic ----------
/** Build a relic. See the header for the contract (origin at the floor, userData.topY in metres). */
export function relic(preset = 'ruby', { r = 0.85, pedestal = true, shaft = true, motes = true, seed = 1, light = true } = {}) {
  const P = presetOf(preset), group = new THREE.Group(), body = new THREE.Group();
  body.scale.setScalar(r); group.add(body);
  const top = pedestal ? RELIC.pedestal.top : 0;
  let ped = null;
  if (pedestal) { ped = new THREE.Mesh(pedestalGeometry(seed), stoneMaterial()); ped.name = 'relic_pedestal'; body.add(ped); }

  // prize: the thing that lifts when taken
  const prize = new THREE.Group(); prize.position.y = top; body.add(prize);
  const gemMat = gemMaterial(P.gem.kind, { color: P.gem.color, owned: true });
  lookOverride(gemMat, P.gem.look);
  const gem = new THREE.Mesh(gemCutGeometry(preset), gemMat); gem.name = 'relic_gem';
  let idol = null, gemY;
  if (P.prize === 'idol') {
    idol = new THREE.Mesh(idolGeometry(), stoneMaterial()); idol.name = 'relic_idol'; prize.add(idol);
    gem.position.set(P.gem.at[0], P.gem.at[1], P.gem.at[2]); gemY = P.gem.at[1];
  } else { gemY = P.gem.lift + P.gem.height; gem.position.y = gemY; }
  prize.add(gem);

  const H = P.halo, haloMat = new THREE.SpriteMaterial({ map: haloTexture(), color: H.color, transparent: true, opacity: H.opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(H.scale); halo.renderOrder = RELIC.halo.renderOrder;
  halo.position.copy(gem.position); prize.add(halo);

  let sh = null;
  if (shaft) { sh = new THREE.Mesh(shaftGeometry(), shaftMaterial()); sh.material.uniforms.uHoleShape.value.x = P.shaftHole.depth; sh.position.y = top; sh.renderOrder = RELIC.shaft.renderOrder; sh.name = 'relic_shaft'; body.add(sh); }

  let pl = null;
  if (light) { const L = RELIC.light; pl = new THREE.PointLight(L.color, L.intensity, L.distance * r, L.decay); pl.position.set(gem.position.x, top + gemY, gem.position.z); body.add(pl); }

  let mo = null;
  if (motes && shaft) {
    const Mo = RELIC.motes; mo = motesEmitter(Mo.preset, { seed, volume: { w: Mo.w * r, h: Mo.h * r, d: Mo.d * r } });
    mo.position.y = top * r; group.add(mo);
  }

  const phase = Math.abs(Math.sin((seed + 1) * RELIC.seedPhase[0]) * RELIC.seedPhase[1]) % 1 * Math.PI * 2;
  group.name = `relic_${preset}`;
  group.userData = { relic: true, preset, r, seed, topY: top * r, body, pedestal: ped, prize, gem, idol, halo, shaft: sh, light: pl, motes: mo,
    gemY, phase, state: new Float64Array(2) }; // state: [taken k, time t] (a typed array: float writes never allocate)
  live.push(group);
  apply(group);
  return group;
}

// pose one relic from its time and taken state (no allocation)
function apply(g) {
  const d = g.userData, P = RELIC.presets[d.preset], T = RELIC.taken, k = d.state[0], t = d.state[1];
  const vanish = k <= T.shrinkFrom ? 1 : Math.max(0, 1 - (k - T.shrinkFrom) / (1 - T.shrinkFrom));
  d.prize.position.y = (d.pedestal ? RELIC.pedestal.top : 0) + k * T.lift;
  d.prize.scale.setScalar(vanish || 1e-4);
  d.prize.visible = k < 1;
  if (d.idol) { d.idol.rotation.y = t * P.idolSpin; d.gem.rotation.y = t * P.spin; }
  else { d.gem.position.y = d.gemY + Math.sin(t * P.hover.speed + d.phase) * P.hover.amp * (1 - k); d.gem.rotation.y = t * P.spin + d.phase; d.halo.position.y = d.gem.position.y; }
  const pulse = 1 + P.halo.pulse * Math.sin(t * P.halo.pulseSpeed + d.phase);
  d.halo.material.opacity = P.halo.opacity * pulse * (1 - k);
  if (d.shaft) {
    const u = d.shaft.material.uniforms, st = u.uState.value; st.x = RELIC.shaft.opacity * (1 - k * RELIC.shaft.takenDim); st.y = t;
    // hole centre in the shaft's own space (the vertex shader maps it to world with the shaft's model matrix)
    const h = u.uHole.value;
    h.x = d.gem.position.x; h.y = d.prize.position.y - d.shaft.position.y + P.shaftHole.y; h.z = d.gem.position.z;
    h.w = Math.max(1e-4, P.shaftHole.radius * (1 - k));
  }
  if (d.light) { d.light.intensity = RELIC.light.intensity * pulse * (1 - k); d.light.visible = k < 1; }
}

/** k 0..1: the prize lifts (RELIC.taken.lift r), shrinks from RELIC.taken.shrinkFrom and is hidden at 1; halo, shaft
 *  and light dim with it. Tomb drives k over its pickup animation. */
export function setRelicTaken(group, k) {
  const d = group.userData; if (!d.relic) return;
  d.state[0] = Math.min(1, Math.max(0, k));
  apply(group);
}

/** Once per frame: hover, turn, halo pulse and shaft streaks for every live relic. No allocation. */
export function updateRelics(t, dt) {
  void dt;
  for (let i = 0; i < live.length; i++) { live[i].userData.state[1] = t; apply(live[i]); }
}

/** Remove one relic and free what it owns: its owned gem material, halo and shaft materials, its motes emitter.
 *  Shared geometries, the stone material and textures stay cached (disposeRelics frees them). */
export function disposeRelic(group) {
  const i = live.indexOf(group); if (i < 0) return false;
  live.splice(i, 1);
  const d = group.userData;
  group.parent?.remove(group);
  disposeGemMaterial(d.gem.material);
  d.halo.material.dispose();
  if (d.shaft) d.shaft.material.dispose();
  if (d.motes) disposeMotesEmitter(d.motes);
  if (d.light) d.light.dispose();
  // the pedestal geometry is cached per seed: free it once no live relic still uses it, so a relic per level doesn't leak
  const ped = group.getObjectByName('relic_pedestal')?.geometry;
  if (ped && !live.some((g) => g.getObjectByName('relic_pedestal')?.geometry === ped)) {
    for (const [k, g] of geos) if (g === ped) { geos.delete(k); g.dispose(); }
  }
  return true;
}

/** Every live relic, then every cached geometry, material and texture this module made. */
export function disposeRelics() {
  while (live.length) disposeRelic(live[live.length - 1]);
  for (const g of geos.values()) g.dispose();
  geos.clear();
  stoneMat?.dispose(); stoneMat = null;
  for (const t of [stoneTex, haloTex]) t?.dispose();
  stoneTex = haloTex = null;
}

/** Counts for tests: cached geometries, materials, textures, live relics. */
export const relicCacheInfo = () => ({ geometries: geos.size, materials: stoneMat ? 1 : 0, textures: [stoneTex, haloTex].filter(Boolean).length, relics: live.length });
/** Triangles a relic draws (meshes: position count / 3, sprites 2; points 0). */
export function relicTriangles(group) {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; else if (o.isSprite) n += 2; });
  return n;
}
/** Draw calls a relic makes (meshes, sprites, points). */
export function relicDraws(group) { let n = 0; group.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints) n++; }); return n; }
