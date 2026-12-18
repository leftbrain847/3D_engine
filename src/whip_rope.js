/**
 * Whip anchor and whip rope for tomb_run (replaces the gold ball and the straight line).
 *
 *   whipAnchor(preset, { highlight, glint })  Group. THE CATCH POINT IS THE GROUP ORIGIN (the centre of the iron ring's
 *                                             hole, where the whip bites). Place the group at the anchor position {x,y,z};
 *                                             the carved stone it hangs from sits ABOVE the origin (and a wall plate /
 *                                             lintel behind or over it), so it reads as attached with nothing under it.
 *                                             Presets (WHIP_ROPE.anchors): 'ring_corbel' (iron ring on a short chain from a
 *                                             carved stone corbel stub) and 'post' (iron ring set into a stone lintel).
 *                                             Two draws (stone, iron). Geometry, stone material and textures are shared.
 *   setAnchorHighlight(group, k)              k 0 = idle .. 1 = active (in range); drives the iron's warm rim glint
 *                                             (WHIP_ROPE.glint.idle -> .active). The game sets it each frame, no allocation.
 *   whipRope()                                Mesh: a low-segment braided tube (segments x sides from WHIP_ROPE.rope),
 *                                             one dynamic geometry per rope, one shared material and texture.
 *   updateWhipRope(rope, from, to, { sag })   Rewrites the rope's vertex buffers in place (no allocation) so its end
 *                                             rings are centred exactly on from and to ({x,y,z}); sag is a multiplier on
 *                                             WHIP_ROPE.rope.sagFrac (1 default; 0 taut; >1 slack when tension is low).
 *   disposeWhipRopes()                        frees every geometry, material and texture this module made.
 *
 * Rope shape: a parabola P(s) = lerp(from, to, s) + w * sagFrac * sag * 4 s (1 - s), where w is the world "down"
 * with its along-the-rope part removed (so the sag is always downward, scales with the span, and fades to zero when
 * the rope hangs straight down). Texture v runs along the arc length at a fixed world period, so braid density is the
 * same on a 0.2 m and an 8 m span. Glint: a fresnel rim added to the iron's emissive by a patched shader (no
 * post-processing). Works without a DOM (node tests): canvas textures are then skipped and plain colours remain.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WHIP_ROPE = {
  iron: { color: 0x8a847a, roughness: 0.5, metalness: 0.45 }, // metalness kept modest: with no env map high values go black
  stone: { color: 0xa89c86, roughness: 0.95, metalness: 0, texture: { size: 64, speckle: 90, cracks: 3, seed: 7 } },
  glint: { color: 0xffa850, idle: 0.5, active: 2.2, power: 2.2, enabled: true }, // rim = color * k * (1 - N.V)^power, k lerps idle..active
  chainLinks: 3, // links in the ring_corbel chain
  anchors: {
    ring_corbel: {
      ringRadius: 0.17, ringTube: 0.03, ringSegs: [8, 14], // torus radial / tubular segments
      link: { radius: 0.045, tube: 0.011, pitch: 0.065, segs: [4, 8] }, // chain link: torus radius, tube, centre spacing
      staple: [0.07, 0.03, 0.07], // iron bracket under the corbel (w, h, d)
      corbel: { tiers: [[0.36, 0.13, 0.52], [0.46, 0.14, 0.42]], backPlate: [0.8, 0.5, 0.12], backRise: 0.1, backGap: 0.02 }, // tier boxes lower first (w, h, d); wall plate behind
    },
    post: {
      ringRadius: 0.17, ringTube: 0.03, ringSegs: [8, 14],
      lintel: [1.0, 0.24, 0.36], // w, h, d; its underside sits just over the ring (embed below)
      embed: 0.035, // how far the ring's top is set up into the stone
      collar: [0.2, 0.025, 0.2], // iron plate under the lintel around the post
      post: { radius: 0.03, height: 0.06, segs: 6 }, // short iron eye post between the collar and the ring
    },
  },
  rope: {
    radius: 0.028, segments: 12, sides: 4, // <= 16 x 4
    sagFrac: 0.06, // sag at the middle as a fraction of the span, at multiplier 1
    sidePhase: Math.PI / 4, // rotates the 4 sides so a flat faces the camera less often
    texPeriod: 0.09, // metres of rope per texture repeat along its length
    color: 0xe6c690, emissive: 0x4a3418, roughness: 0.9, metalness: 0, // emissive keeps it readable in the dark
    texture: { size: 64, strands: 3, dark: '#50402a', light: '#ffffff', mid: '#c8c8c8', seed: 5 },
    minLength: 1e-4, // below this the end rings coincide and the frame falls back to a fixed axis
    verticalBlend: 0.96, // |tangent.y| above this: use the x axis as the frame reference
  },
};

const HAS_DOM = typeof document !== 'undefined';
const geoCache = new Map();
const matCache = new Map();
const texCache = new Map();
const ironMats = new Set();
const ropeGeos = new Set();

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function texture(name, paint) {
  if (!HAS_DOM) return null;
  if (texCache.has(name)) return texCache.get(name);
  const c = document.createElement('canvas');
  paint(c);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(name, t);
  return t;
}

function stoneTexture() {
  const T = WHIP_ROPE.stone.texture;
  return texture('stone', (c) => {
    c.width = c.height = T.size;
    const g = c.getContext('2d'), r = rng(T.seed);
    g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, T.size, T.size);
    for (let i = 0; i < T.speckle; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,50,40,0.25)' : 'rgba(255,250,235,0.3)'; g.fillRect(r() * T.size, r() * T.size, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(50,40,30,0.5)'; g.lineWidth = 1;
    for (let i = 0; i < T.cracks; i++) { let x = r() * T.size, y = r() * T.size; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 16; y += (r() - 0.2) * 12; g.lineTo(x, y); } g.stroke(); }
  });
}

// a diagonal strand braid, tileable both ways; u around the rope, v along it
function ropeTexture() {
  const T = WHIP_ROPE.rope.texture;
  return texture('rope', (c) => {
    const n = T.size; c.width = c.height = n;
    const g = c.getContext('2d'), r = rng(T.seed);
    g.fillStyle = T.mid; g.fillRect(0, 0, n, n);
    const k = T.strands;
    for (let s = 0; s < k; s++) {
      for (const off of [-n, 0, n]) { // draw shifted copies so diagonals wrap seamlessly
        const x0 = (s / k) * n + off;
        g.strokeStyle = T.dark; g.lineWidth = n / (k * 5);
        g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + n, n); g.stroke();
        g.strokeStyle = T.light; g.lineWidth = n / (k * 3.5);
        g.beginPath(); g.moveTo(x0 + n / (k * 2.2), 0); g.lineTo(x0 + n / (k * 2.2) + n, n); g.stroke();
      }
    }
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(40,30,20,${0.08 + r() * 0.1})`; g.fillRect(r() * n, r() * n, 1, 1); }
  });
}

function stoneMat() {
  if (matCache.has('stone')) return matCache.get('stone');
  const S = WHIP_ROPE.stone;
  const m = new THREE.MeshStandardMaterial({ color: S.color, roughness: S.roughness, metalness: S.metalness, map: stoneTexture() });
  matCache.set('stone', m); return m;
}

// per-anchor iron material: the glint strength is a per-material uniform (the program is shared by cache key)
function ironMat(glintOn) {
  const I = WHIP_ROPE.iron, G = WHIP_ROPE.glint;
  const m = new THREE.MeshStandardMaterial({ color: I.color, roughness: I.roughness, metalness: I.metalness });
  const u = { value: 0 };
  m.userData.glint = u; m.userData.glintOn = glintOn;
  if (glintOn) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlint = u; sh.uniforms.uGlintColor = { value: new THREE.Color(G.color) }; sh.uniforms.uGlintPow = { value: G.power };
      sh.fragmentShader = 'uniform float uGlint;\nuniform vec3 uGlintColor;\nuniform float uGlintPow;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlintColor * uGlint * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), uGlintPow);');
    };
    m.customProgramCacheKey = () => 'whip_iron_glint';
  }
  ironMats.add(m);
  return m;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const torus = (R, t, segs, rotY = 0, y = 0) => { const g = new THREE.TorusGeometry(R, t, segs[0], segs[1]); if (rotY) g.rotateY(rotY); return g.translate(0, y, 0); };

function anchorGeos(preset) {
  if (geoCache.has(preset)) return geoCache.get(preset);
  const P = WHIP_ROPE.anchors[preset];
  if (!P) throw new Error(`whipAnchor: unknown preset ${preset}`);
  const stone = [], iron = [];
  const ringTop = P.ringRadius + P.ringTube;
  iron.push(torus(P.ringRadius, P.ringTube, P.ringSegs)); // the catch ring, centre at the origin, in the XY plane
  if (preset === 'ring_corbel') {
    const L = P.link, n = WHIP_ROPE.chainLinks;
    for (let i = 0; i < n; i++) iron.push(torus(L.radius, L.tube, L.segs, i % 2 ? Math.PI / 2 : 0, P.ringRadius + L.radius * 0.6 + i * L.pitch));
    const topY = P.ringRadius + L.radius * 0.6 + (n - 1) * L.pitch + L.radius + L.tube;
    const [sw, sh, sd] = P.staple; iron.push(box(sw, sh, sd, 0, topY + sh / 2 - L.tube, 0));
    let y = topY + sh - L.tube;
    for (const [w, h, d] of P.corbel.tiers) { stone.push(box(w, h, d, 0, y + h / 2, 0)); y += h; }
    const [bw, bh, bd] = P.corbel.backPlate, zBack = -P.corbel.tiers[0][2] / 2 - bd / 2 + P.corbel.backGap;
    stone.push(box(bw, bh, bd, 0, y - bh / 2 + P.corbel.backRise, zBack));
  } else {
    const [lw, lh, ld] = P.lintel, under = ringTop - P.embed;
    const pr = P.post;
    stone.push(box(lw, lh, ld, 0, under + lh / 2, 0));
    iron.push(box(P.collar[0], P.collar[1], P.collar[2], 0, under - P.collar[1] / 2, 0));
    iron.push(new THREE.CylinderGeometry(pr.radius, pr.radius, pr.height, pr.segs).translate(0, under - P.collar[1] - pr.height / 2 + 0.01, 0));
  }
  const out = { stone: mergeGeometries(stone.map((g) => g.toNonIndexed())), iron: mergeGeometries(iron.map((g) => g.toNonIndexed())) };
  for (const g of [...stone, ...iron]) g.dispose();
  geoCache.set(preset, out);
  return out;
}

export function whipAnchor(preset = 'ring_corbel', { highlight = 0, glint = WHIP_ROPE.glint.enabled } = {}) {
  const geo = anchorGeos(preset), grp = new THREE.Group();
  grp.name = `whip_anchor_${preset}`;
  const iron = new THREE.Mesh(geo.iron, ironMat(glint)), stone = new THREE.Mesh(geo.stone, stoneMat());
  grp.add(stone, iron);
  grp.userData = { preset, iron, stone, ironMaterial: iron.material };
  setAnchorHighlight(grp, highlight);
  return grp;
}

export function setAnchorHighlight(group, k) {
  const G = WHIP_ROPE.glint, u = group.userData.ironMaterial.userData.glint;
  const c = k < 0 ? 0 : k > 1 ? 1 : k;
  u.value = G.idle + (G.active - G.idle) * c;
  group.userData.highlight = c;
}

// ---------- rope ----------
export function whipRope() {
  const R = WHIP_ROPE.rope, S = R.segments, N = R.sides, ring = N + 1; // N + 1 verts per ring so u can wrap
  const nv = (S + 1) * ring;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = new Uint16Array(S * N * 6);
  let k = 0;
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) {
    const a = i * ring + j, b = a + 1, c = a + ring, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const na = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  const ua = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', ua);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  for (let i = 0; i <= S; i++) for (let j = 0; j <= N; j++) uv[(i * ring + j) * 2] = j / N; // u is fixed
  g.boundingSphere = new THREE.Sphere();
  ropeGeos.add(g);
  if (!matCache.has('rope')) matCache.set('rope', new THREE.MeshStandardMaterial({ color: R.color, emissive: R.emissive, roughness: R.roughness, metalness: R.metalness, map: ropeTexture() }));
  const m = new THREE.Mesh(g, matCache.get('rope'));
  m.name = 'whip_rope';
  // sin/cos of the side angles, so updates do no trig per side
  m.userData.sides = Float32Array.from({ length: (N + 1) * 2 }, (_, q) => { const a = R.sidePhase + ((q >> 1) / N) * Math.PI * 2; return q & 1 ? Math.sin(a) : Math.cos(a); });
  m.userData.arc = new Float32Array(S + 1);
  return m;
}

export function updateWhipRope(rope, from, to, opts) {
  const R = WHIP_ROPE.rope, S = R.segments, N = R.sides, ring = N + 1;
  const g = rope.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, uv = g.attributes.uv.array;
  const sd = rope.userData.sides, arc = rope.userData.arc;
  const mult = opts && opts.sag !== undefined ? Math.max(0, opts.sag) : 1;
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  // w = down minus its part along the chord, scaled by sag
  let wx = 0, wy = -1, wz = 0;
  if (len > R.minLength) { const dn = -dy / len; wx = -dn * dx / len; wy = -1 - dn * dy / len; wz = -dn * dz / len; }
  const sg = R.sagFrac * mult * len, ax = wx * sg, ay = wy * sg, az = wz * sg;
  let px = from.x, py = from.y, pz = from.z, run = 0;
  for (let i = 0; i <= S; i++) {
    const s = i / S, q = 4 * s * (1 - s), dq = 4 * (1 - 2 * s);
    const cx = from.x + dx * s + ax * q, cy = from.y + dy * s + ay * q, cz = from.z + dz * s + az * q;
    if (i) { const ex = cx - px, ey = cy - py, ez = cz - pz; run += Math.sqrt(ex * ex + ey * ey + ez * ez); }
    arc[i] = run; px = cx; py = cy; pz = cz;
    // tangent
    let tx = dx + ax * dq, ty = dy + ay * dq, tz = dz + az * dq;
    let tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (tl < R.minLength) { tx = 1; ty = 0; tz = 0; tl = 1; }
    tx /= tl; ty /= tl; tz /= tl;
    // frame: u = normalize(t x ref), v = t x u; ref = up, or x when the rope is near vertical
    let rx = 0, ry = 1, rz = 0;
    if (Math.abs(ty) > R.verticalBlend) { rx = 1; ry = 0; }
    let ux = ty * rz - tz * ry, uy = tz * rx - tx * rz, uz = tx * ry - ty * rx;
    const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    for (let j = 0; j <= N; j++) {
      const c = sd[j * 2], sn = sd[j * 2 + 1];
      const nx = ux * c + vx * sn, ny = uy * c + vy * sn, nz = uz * c + vz * sn;
      const o = (i * ring + j) * 3;
      pos[o] = cx + nx * R.radius; pos[o + 1] = cy + ny * R.radius; pos[o + 2] = cz + nz * R.radius;
      nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
    }
  }
  const inv = 1 / R.texPeriod;
  for (let i = 0; i <= S; i++) { const v = arc[i] * inv; for (let j = 0; j <= N; j++) uv[(i * ring + j) * 2 + 1] = v; }
  const bs = g.boundingSphere;
  bs.center.set(from.x + dx * 0.5 + ax * 0.5, from.y + dy * 0.5 + ay * 0.5, from.z + dz * 0.5 + az * 0.5);
  bs.radius = len * 0.5 + Math.sqrt(ax * ax + ay * ay + az * az) + R.radius * 2;
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
}

export function disposeWhipRopes() {
  for (const v of geoCache.values()) { v.stone.dispose(); v.iron.dispose(); }
  for (const g of ropeGeos) g.dispose();
  for (const m of ironMats) m.dispose();
  for (const m of matCache.values()) m.dispose();
  for (const t of texCache.values()) t.dispose();
  geoCache.clear(); matCache.clear(); texCache.clear(); ironMats.clear(); ropeGeos.clear();
}
