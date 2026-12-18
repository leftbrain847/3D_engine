/**
 * One liquid system for game hazards and pools: lava now, water next, as presets of the same shader so they match.
 * Ported from tomb_run's port of world_builder web/town.js (its water: low-roughness standard material, tiny
 * equirect env through PMREM with a fallback), with the lava rebuilt as dark cooling crust plates over molten flow.
 *
 *   liquidMaterial(preset, { renderer })      shared MeshStandardMaterial with a shader patch, cached per preset
 *   liquidSurface(preset, { len, wid, seed, renderer }) -> Group: the surface (len along x, wid along z, centred,
 *                                             lying in y = preset.lift) and its edge glow ring around the footprint
 *   updateLiquids(t)                          once per frame: one shared time uniform, no allocation
 *   disposeLiquids()                          frees every material, texture and geometry this module made
 *
 * How the surface moves: one 256 px tileable noise texture (a DataTexture, so it also exists without a DOM) carries
 * R = distance to the nearest cell edge (cracks between plates), G/A = smooth noise (warp, flow), B = a random value per
 * plate. The fragment shader samples it twice: a slow warp field and the drifting plates. Cracks breathe in width,
 * plates whose random phase peaks melt into the flow and then reform, and the molten colour flows under them.
 * Water uses the same parts the other way round (pattern.mode 'lines': the pattern colour sits on the cell edges as
 * foam, the base colour is the open water). All tunables live in LIQUID; nothing per frame but one uniform write.
 */
import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';

export const LIQUID = {
  // shared noise tile (256 px: at 128 the 8-bit edge field beads along the cracks in close views): size px, Worley cells per tile side, smooth-noise octaves, seed, and how R is scaled (F2-F1 in cells)
  noise: { size: 256, cells: 6, octaves: 4, seed: 7, edgeScale: 2.2 },
  // tiny equirect environment per preset, PMREM'd when a renderer is given; failures fall back to no env map
  env: { w: 128, h: 64 },
  // a surface plane's segments (1 = 2 triangles) and the edge ring's corner layout are fixed: 2 + 8 triangles in all
  surface: { segments: 1 },
  seedSpan: 97.31, // a seed shifts the pattern by seed * seedSpan (mod one tile) so neighbouring pools differ
  cacheVersion: 1, // bump when the shader text changes (program cache key)
  presets: {
    lava: {
      lift: 0.02, // surface height above the floor (render only)
      repeat: 0.42, // noise tiles per metre (one tile = 6 plates across, so plates are ~0.3 m)
      opacity: 1, // < 1 makes it transparent (water)
      fresnel: 0, // extra opacity at grazing angles (0..1)
      roughness: [0.92, 0.35], // [pattern (crust), base (molten)]
      metalness: 0,
      envIntensity: 0.35,
      env: { top: '#241810', mid: '#4a3018', low: '#0c0806', glows: [[0.12, 0.28, 0.10, '#ffb060'], [0.37, 0.34, 0.08, '#ff9a40'], [0.62, 0.26, 0.11, '#ffc078'], [0.86, 0.32, 0.09, '#ff8a38'], [0.5, 0.12, 0.14, '#8a6a48']] },
      base: '#a02806', // the liquid's own colour (molten rock); lit diffuse under the emission
      pattern: {
        mode: 'plates', // 'plates': pattern colour fills the cells (crust); 'lines': it sits on the cell edges (foam)
        color: '#2a201c', // crust
        grain: 0.5, // fine brightness grain on the pattern (0..1)
        variation: 0.6, // brightness spread between plates (0..1)
        width: 0.2, // crack half-width as a fraction of the edge field (0..1)
        widthPulse: 0.35, // crack width breathes by +- this fraction
        widthSpeed: 0.45, // rad/s of that breathing
        minPx: 1.6, // cracks stay at least this many pixel-footprints wide at distance (keeps them from mipping out)
        breakSpeed: 0.22, // rad/s of each plate's melt cycle
        breakAt: 0.9, // a plate melts while sin(phase) is above this (fewer = higher)
        breakMelt: 2.2, // crack widening at the peak of a melt (> 1 swallows the whole plate)
        channel: 0.6, channelAt: 0.5, // molten channels: cracks widen where the slow warp field is above channelAt
        heat: 0.28, // how far the crust glows dull red away from a crack (edge-field units)
        heatColor: '#d0300a', heatIntensity: 0.32,
      },
      flow: {
        speed: [0.035, 0.012], // tiles/s the crust drifts (u, v)
        warpSpeed: [-0.011, 0.017], // tiles/s of the warp field
        warpScale: 0.35, // warp field frequency relative to the plates
        warp: 0.34, // how far the warp bends the plates (tiles)
        detailScale: 1.7, // molten detail frequency relative to the plates
        detailSpeed: [-0.06, 0.04], // tiles/s of the molten detail (runs against the crust)
      },
      emissive: {
        color: '#d83204', hot: '#ffa020', intensity: 1.1, // molten emission from deep orange to yellow-hot
        hotAmount: 0.7, // how much of a crack's width (from its centre) runs yellow-hot
        pulseAmp: 0.18, pulseSpeed: 1.1, // the glow breathes (local phase from the flow noise)
      },
      normal: { plate: 0.9, flow: 0.15, round: 0.45 }, // bump: plates raised over cracks, flow ripples, plate rounding
      edge: {
        width: 0.55, // metres the floor glows beyond the footprint
        color: '#ff5a14', opacity: 0.85, power: 2.2, // falloff: opacity * (1 - d/width)^power
        lift: 0.008, // above the floor, below the surface
        pulseAmp: 0.15, pulseSpeed: 1.1,
        blending: 'additive',
      },
    },
  },
};

// ---------- noise (pure, no DOM) ----------
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** Tileable value noise, 0..1, size*size. */
export function liquidValueNoise(size, seed, octaves) {
  const out = new Float32Array(size * size), rnd = rng(seed);
  for (let o = 0; o < octaves; o++) {
    const g = 4 << o, grid = new Float32Array(g * g); for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    const amp = 1 / (1 << o);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * g, fy = y / size * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), X0 = x0 % g, X1 = (x0 + 1) % g, Y0 = y0 % g, Y1 = (y0 + 1) % g;
      out[y * size + x] += ((grid[Y0 * g + X0] * (1 - sx) + grid[Y0 * g + X1] * sx) * (1 - sy) + (grid[Y1 * g + X0] * (1 - sx) + grid[Y1 * g + X1] * sx) * sy) * amp;
    }
  }
  let lo = Infinity, hi = -Infinity; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}
/** Tileable Worley cells: { edge: F2-F1 (cells), id: 0..1 per cell }, size*size each. */
export function liquidCells(size, cells, seed) {
  const rnd = rng(seed), pts = [], ids = [];
  for (let i = 0; i < cells * cells; i++) { pts.push([rnd(), rnd()]); ids.push(rnd()); }
  const edge = new Float32Array(size * size), id = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x / size * cells, py = y / size * cells, cx = Math.floor(px), cy = Math.floor(py);
    let f1 = 9, f2 = 9, best = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const gx = cx + i, gy = cy + j, k = ((gy % cells + cells) % cells) * cells + ((gx % cells + cells) % cells);
      const d = Math.hypot(gx + pts[k][0] - px, gy + pts[k][1] - py);
      if (d < f1) { f2 = f1; f1 = d; best = k; } else if (d < f2) f2 = d;
    }
    edge[y * size + x] = f2 - f1; id[y * size + x] = ids[best];
  }
  return { edge, id };
}

// ---------- caches ----------
const U = { uTime: { value: 0 } }; // the one shared uniform every liquid material reads
const mats = new Map(), edgeMats = new Map(), envs = new Map(), geos = new Set(), envTargets = []; // PMREM targets: freed with dispose()
let noiseTex = null;

function noiseTexture() {
  if (noiseTex) return noiseTex;
  const N = LIQUID.noise, n = N.size, c = liquidCells(n, N.cells, N.seed);
  const g = liquidValueNoise(n, N.seed + 1, N.octaves), a = liquidValueNoise(n, N.seed + 2, N.octaves);
  const data = new Uint8Array(n * n * 4), b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < n * n; i++) { data[i * 4] = b(c.edge[i] * N.edgeScale); data[i * 4 + 1] = b(g[i]); data[i * 4 + 2] = b(c.id[i]); data[i * 4 + 3] = b(a[i]); }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return (noiseTex = t);
}

function envFor(name, P, renderer) {
  if (envs.has(name)) return envs.get(name);
  let env = null;
  if (HAS_DOM && P.env) {
    try {
      const C = LIQUID.env, c = document.createElement('canvas'); c.width = C.w; c.height = C.h; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, C.h); g.addColorStop(0, P.env.top); g.addColorStop(0.5, P.env.mid); g.addColorStop(1, P.env.low);
      x.fillStyle = g; x.fillRect(0, 0, C.w, C.h);
      for (const [gx, gy, gr, col] of P.env.glows) {
        const r = gr * C.w, rg = x.createRadialGradient(gx * C.w, gy * C.h, 0, gx * C.w, gy * C.h, r);
        rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(gx * C.w - r, gy * C.h - r, 2 * r, 2 * r);
      }
      const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      if (renderer) { const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); env = rt.texture; envTargets.push(rt); pm.dispose(); t.dispose(); } else env = t;
    } catch (e) { console.warn('liquid env map skipped:', e && e.message); env = null; } // the liquid still reads through colour and emission
  }
  envs.set(name, env);
  return env;
}

const presetOf = (name) => { const P = LIQUID.presets[name]; if (!P) throw new Error(`unknown liquid preset ${name}`); return P; };
const col = (c) => new THREE.Color(c);
const v2 = (a) => new THREE.Vector2(a[0], a[1]);

// ---------- the surface material ----------
const FRAG_PARS = /* glsl */`
uniform float uTime; uniform sampler2D uLiqNoise;
uniform float uRepeat, uInvert, uVariation, uFresnel;
uniform vec4 uCrack;   // width, widthPulse, widthSpeed, minPx
uniform vec4 uBreak;   // breakSpeed, breakAt, heat, melt
uniform vec2 uChannel; // amount, at
uniform vec2 uFlow, uWarpSpeed, uDetailSpeed, uRough;
uniform vec3 uWarp;    // warpScale, warp, detailScale
uniform vec3 uBaseCol, uPatCol, uHeatCol, uEmCol, uHotCol;
uniform vec4 uEm;      // intensity, hotAmount, pulseAmp, pulseSpeed
uniform float uHeatI, uGrain;
uniform vec3 uBump;    // plate, flow, round
varying vec2 vLiqUv;
float lqMask, lqMolten, lqHeat, lqH, lqDet, lqBreath, lqCore;
`;
const FRAG_COLOR = /* glsl */`
{
  vec2 lq = vLiqUv * uRepeat;
  vec4 w = texture2D(uLiqNoise, lq * uWarp.x + uTime * uWarpSpeed);
  vec4 n = texture2D(uLiqNoise, lq + (w.ga - 0.5) * uWarp.y + uTime * uFlow);
  vec4 f = texture2D(uLiqNoise, lq * uWarp.z + uTime * uDetailSpeed);
  float e = n.r;
  float open = smoothstep(uBreak.y, 1.0, sin(n.b * 6.2832 + uTime * uBreak.x));
  float wid = uCrack.x * (1.0 + uCrack.y * sin(uTime * uCrack.z + w.a * 6.2832)) + open * uBreak.w
    + uChannel.x * smoothstep(uChannel.y, 1.0, w.g);
  wid = max(wid, fwidth(e) * uCrack.w);
  lqMolten = 1.0 - smoothstep(wid * 0.45, wid, e);
  lqHeat = 1.0 - smoothstep(wid, wid + uBreak.z, e);
  lqCore = 1.0 - smoothstep(0.0, wid * uEm.y, e);
  lqMask = mix(1.0 - lqMolten, lqMolten, uInvert);
  lqDet = f.a;
  lqBreath = 1.0 + uEm.z * sin(uTime * uEm.w + f.g * 4.0);
  lqH = (1.0 - lqMolten) * smoothstep(0.0, uBump.z, e) * uBump.x + f.g * uBump.y;
  vec3 pat = uPatCol * (1.0 - uVariation * 0.5 + uVariation * n.b) * (1.0 - uGrain + 2.0 * uGrain * n.g);
  diffuseColor.rgb = mix(uBaseCol, pat, lqMask);
}
`;
const FRAG_ROUGH = /* glsl */`
roughnessFactor = mix(uRough.y, uRough.x, lqMask);
`;
const FRAG_NORMAL = /* glsl */`
{
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  float dhx = dFdx(lqH), dhy = dFdy(lqH);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  normal = normalize(abs(det) * normal - grad);
  float fr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 5.0);
  diffuseColor.a = mix(diffuseColor.a, 1.0, uFresnel * fr);
}
`;
const FRAG_EMIT = /* glsl */`
{
  vec3 hot = mix(uEmCol, uHotCol, clamp(lqCore * (0.55 + 0.9 * lqDet), 0.0, 1.0));
  float open = 1.0 - lqMask;
  totalEmissiveRadiance = (hot * open * uEm.x + uHeatCol * uHeatI * lqHeat * lqMask) * lqBreath;
}
`;
const VERT_PARS = 'varying vec2 vLiqUv;\n';

function surfaceUniforms(P) {
  const T = P.pattern, F = P.flow, E = P.emissive, B = P.normal;
  return {
    uTime: U.uTime, uLiqNoise: { value: noiseTexture() },
    uRepeat: { value: P.repeat }, uInvert: { value: T.mode === 'lines' ? 1 : 0 }, uVariation: { value: T.variation }, uFresnel: { value: P.fresnel },
    uCrack: { value: new THREE.Vector4(T.width, T.widthPulse, T.widthSpeed, T.minPx) },
    uBreak: { value: new THREE.Vector4(T.breakSpeed, T.breakAt, T.heat, T.breakMelt) },
    uChannel: { value: v2([T.channel, T.channelAt]) },
    uFlow: { value: v2(F.speed) }, uWarpSpeed: { value: v2(F.warpSpeed) }, uDetailSpeed: { value: v2(F.detailSpeed) },
    uRough: { value: v2(P.roughness) }, uWarp: { value: new THREE.Vector3(F.warpScale, F.warp, F.detailScale) },
    uBaseCol: { value: col(P.base) }, uPatCol: { value: col(T.color) }, uHeatCol: { value: col(T.heatColor) }, uHeatI: { value: T.heatIntensity }, uGrain: { value: T.grain },
    uEmCol: { value: col(E.color) }, uHotCol: { value: col(E.hot) },
    uEm: { value: new THREE.Vector4(E.intensity, E.hotAmount, E.pulseAmp, E.pulseSpeed) },
    uBump: { value: new THREE.Vector3(B.plate, B.flow, B.round) },
  };
}

/** The shared surface material for a preset (cached by preset name). opts.renderer lets the env map go through PMREM. */
export function liquidMaterial(preset, opts = {}) {
  if (mats.has(preset)) return mats.get(preset);
  const P = presetOf(preset), transparent = P.opacity < 1;
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: P.roughness[0], metalness: P.metalness, transparent, opacity: P.opacity, depthWrite: !transparent,
    envMap: envFor(preset, P, opts.renderer), envMapIntensity: P.envIntensity,
  });
  const uniforms = surfaceUniforms(P);
  m.userData.liquid = { preset, uniforms };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERT_PARS + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvLiqUv = uv;');
    sh.fragmentShader = FRAG_PARS + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMIT}`);
  };
  m.customProgramCacheKey = () => `liquid${LIQUID.cacheVersion}`; // one program for every preset: they differ by uniforms only
  mats.set(preset, m);
  return m;
}

// ---------- the edge glow ----------
const EDGE_VERT = /* glsl */`
varying float vK;
#include <fog_pars_vertex>
void main() {
  vK = uv.x;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const EDGE_FRAG = /* glsl */`
uniform float uTime; uniform vec3 uColor; uniform vec4 uEdge; // opacity, power, pulseAmp, pulseSpeed
varying float vK;
#include <fog_pars_fragment>
void main() {
  float a = uEdge.x * pow(clamp(vK, 0.0, 1.0), uEdge.y) * (1.0 + uEdge.z * sin(uTime * uEdge.w));
  gl_FragColor = vec4(uColor * a, a);
  #include <fog_fragment>
}`;
/** The shared additive edge-glow material for a preset (cached). */
export function liquidEdgeMaterial(preset) {
  if (edgeMats.has(preset)) return edgeMats.get(preset);
  const E = presetOf(preset).edge;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: col(E.color) }, uEdge: { value: new THREE.Vector4(E.opacity, E.power, E.pulseAmp, E.pulseSpeed) } }]),
    vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, transparent: true, depthWrite: false, fog: true,
    blending: E.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  m.uniforms.uTime = U.uTime; // shared after the merge (merge clones)
  edgeMats.set(preset, m);
  return m;
}

/** A flat ring around a len x wid rectangle (x by z, centred, y = 0), w wide. uv.x = 1 on the rectangle, 0 outside. */
export function liquidEdgeGeometry(len, wid, w) {
  const hx = len / 2, hz = wid / 2, ox = hx + w, oz = hz + w;
  const pos = [-hx, 0, -hz, hx, 0, -hz, hx, 0, hz, -hx, 0, hz, -ox, 0, -oz, ox, 0, -oz, ox, 0, oz, -ox, 0, oz];
  const uv = [1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const idx = [];
  for (let i = 0; i < 4; i++) { const a = i, b = (i + 1) % 4, A = a + 4, B = b + 4; idx.push(A, a, b, A, b, B); } // facing +y
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

/**
 * A liquid patch sized exactly to a len x wid footprint (len along local x, wid along local z, centred on the group's
 * origin; the group's y = 0 is the floor). Children: [surface, edge]. UVs are in metres, shifted by the seed.
 */
export function liquidSurface(preset, { len, wid, seed = 0, renderer } = {}) {
  if (!(len > 0 && wid > 0)) throw new Error('liquidSurface needs len > 0 and wid > 0');
  const P = presetOf(preset), S = LIQUID.surface, g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(len, wid, S.segments, S.segments);
  geo.rotateX(-Math.PI / 2); // plane in x/z facing +y; uv v then runs along -z, which the shader does not care about
  const tile = 1 / P.repeat, off = (seed * LIQUID.seedSpan) % tile, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len + off, uv.getY(i) * wid + off * 0.61);
  uv.needsUpdate = true; geos.add(geo);
  const surf = new THREE.Mesh(geo, liquidMaterial(preset, { renderer })); surf.position.y = P.lift; surf.name = `liquid_${preset}`;
  g.add(surf);
  if (P.edge && P.edge.width > 0) {
    const eg = liquidEdgeGeometry(len, wid, P.edge.width); geos.add(eg);
    const edge = new THREE.Mesh(eg, liquidEdgeMaterial(preset)); edge.position.y = P.edge.lift; edge.name = `liquid_${preset}_edge`;
    edge.renderOrder = 1; g.add(edge);
  }
  g.userData.liquid = { preset, len, wid, seed };
  return g;
}

/** Once per frame: advance every liquid (one shared uniform). */
export function updateLiquids(t) { U.uTime.value = t; }

/** Free every material, texture and geometry this module made; later calls build fresh ones. */
export function disposeLiquids() {
  for (const m of mats.values()) m.dispose();
  for (const m of edgeMats.values()) m.dispose();
  for (const e of envs.values()) e?.dispose();
  for (const rt of envTargets) rt.dispose(); envTargets.length = 0;
  for (const g of geos) g.dispose();
  noiseTex?.dispose(); noiseTex = null;
  mats.clear(); edgeMats.clear(); envs.clear(); geos.clear();
}

/** For tests and tools: what the module is holding. */
export const liquidStats = () => ({ materials: mats.size + edgeMats.size, geometries: geos.size, noise: !!noiseTex, time: U.uTime.value });
