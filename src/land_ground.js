// The ground material for src/land.js and the four small textures it reads, all drawn in code:
//   shape  (n x n, half float) normal x, normal z, occlusion, rim (how much the point stands proud of its neighbours)
//   kind   (n x n, bytes)      painted sand, path, rock, and how steep the cells beside the point are
//   bank   (n x n, bytes)      how tall the step around the point is: low banks are earth, tall faces are rock
//   detail (256, bytes)        tiling noise: broad, clumps, grain, rock cracks
// One MeshStandardMaterial, patched, so fog, shadows and tone mapping keep working.
//   const tex = groundTextures(n, seed, config); bakeGround(tex, grid, config, 0, 0, n - 1, n - 1); groundMaterial(tex, grid, config);
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Tiling noise: value noise at a few periods for r, g, b and cell borders (cracks) for a. */
function detailData(size, seed) {
  const rnd = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + (s + seed) * 74.7) * 43758.5453; return v - Math.floor(v); };
  const value = (u, v, p, s) => {
    const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
    const r = (di, dj) => rnd((i + di) % p, (j + dj) % p, s);
    return (r(0, 0) * (1 - a) + r(1, 0) * a) * (1 - b) + (r(0, 1) * (1 - a) + r(1, 1) * a) * b;
  };
  const fbm = (u, v, p, s) => (value(u, v, p, s) * 4 + value(u, v, p * 2, s + 1) * 2 + value(u, v, p * 4, s + 2)) / 7;
  const cracks = (u, v, p) => {
    const x = (u + (value(u, v, 8, 40) - 0.5) * 0.09) * p, y = (v + (value(u, v, 8, 41) - 0.5) * 0.09) * p, i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = (i + di + p) % p, b = (j + dj + p) % p, d = Math.hypot(i + di + rnd(a, b, 50) - x, j + dj + rnd(a, b, 51) - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return clamp((f2 - f1) * 3.2, 0, 1);
  };
  const data = new Uint8Array(size * size * 4), stretch = (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1) * 255;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, o = (j * size + i) * 4;
    data[o] = stretch(fbm(u, v, 4, 1)); data[o + 1] = stretch(fbm(u, v, 12, 11)); data[o + 2] = stretch(fbm(u, v, 48, 21)); data[o + 3] = cracks(u, v, 7) * 255;
  }
  return data;
}

const dataTexture = (data, size, type, aniso) => {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, type);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
};

export function groundTextures(n, seed, C) {
  const detail = dataTexture(detailData(256, seed), 256, THREE.UnsignedByteType, C.anisotropy); detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  const bank = dataTexture(new Uint8Array(n * n), n, THREE.UnsignedByteType, C.anisotropy); bank.format = THREE.RedFormat;
  return { bank, shape: dataTexture(new Uint16Array(n * n * 4), n, THREE.HalfFloatType, C.anisotropy), kind: dataTexture(new Uint8Array(n * n * 4), n, THREE.UnsignedByteType, C.anisotropy), detail };
}

const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** How much the ground rises and falls within a few cells of a point (m). */
export function reliefAt({ n, h }, i, j) {
  let lo = Infinity, hi = -Infinity;
  for (let dj = -3; dj <= 3; dj += 3) for (let di = -3; di <= 3; di += 3) {
    const y = h[clamp(j + dj, 0, n - 1) * n + clamp(i + di, 0, n - 1)];
    if (y < lo) lo = y; if (y > hi) hi = y;
  }
  return hi - lo;
}

/** Normals, occlusion and rims for the grid points i0..i1, j0..j1. Only those rows are rewritten. */
export function bakeGround(tex, grid, C, i0, j0, i1, j1) {
  const { n, cell, h } = grid, out = tex.shape.image.data, half = THREE.DataUtils.toHalfFloat;
  const H = (i, j) => h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
  const reach = [1, 2, 3, 5, 8, C.aoReach];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const y = h[j * n + i], nx = H(i - 1, j) - H(i + 1, j), ny = 2 * cell, nz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(nx, ny, nz);
    let occ = 0, around = 0;
    for (const [dx, dz] of DIRS) {
      // the highest horizon in this direction; far things count for less, so the shade is soft and wide
      const len = Math.hypot(dx, dz) * cell; let worst = 0;
      for (const r of reach) { const rise = (H(i + dx * r, j + dz * r) - y) / (r * len), v = (rise / Math.hypot(1, rise)) * (1 - 0.5 * r / C.aoReach); if (v > worst) worst = v; }
      occ += worst; around += H(i + dx * 2, j + dz * 2);
    }
    const o = (j * n + i) * 4;
    // steepness for rock: leans on the steeper side, so a wall only one cell wide still reads as rock
    const side = (a, b) => (0.4 * Math.abs(b - a) / 2 + 0.6 * Math.max(Math.abs(a - y), Math.abs(b - y))) / cell;
    tex.kind.image.data[o + 3] = (1 - 1 / Math.hypot(1, side(H(i - 1, j), H(i + 1, j)), side(H(i, j - 1), H(i, j + 1)))) * 255;
    tex.bank.image.data[j * n + i] = clamp(reliefAt(grid, i, j) / 12, 0, 1) * 255;
    out[o] = half(nx / l); out[o + 1] = half(nz / l); out[o + 2] = half(clamp(1 - C.aoStrength * occ / DIRS.length, 0.25, 1)); out[o + 3] = half(clamp((y - around / DIRS.length) / 1.6, -1, 1));
  }
  tex.shape.needsUpdate = true; tex.kind.needsUpdate = true; tex.bank.needsUpdate = true;
}

export function bakeKinds(tex, grid, { sand, path, rock }, i0, j0, i1, j1) {
  const { n } = grid, out = tex.kind.image.data;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * n + i;
    out[k * 4] = sand ? clamp(sand[k], 0, 1) * 255 : 0; out[k * 4 + 1] = path ? clamp(path[k], 0, 1) * 255 : 0; out[k * 4 + 2] = rock ? clamp(rock[k], 0, 1) * 255 : 0;
  }
  tex.kind.needsUpdate = true;
}

const HEAD = /* glsl */`
uniform sampler2D uShape, uKind, uBank, uDetail;
uniform vec3 uGrid;            // half size, cell, points per side
uniform vec3 uLevels;          // water level, high-grass from, high-grass to
uniform vec3 uLow, uGrass, uHigh, uSand, uPath, uRock;
varying vec3 vLand;
vec3 landNormal;
// 1 where the amount beats the noise: borders break up into tongues and patches
float landMask(float amount, float noise) { return smoothstep(0.42, 0.58, amount + (noise - 0.5) * 0.75 * smoothstep(0.0, 0.2, amount) * smoothstep(1.0, 0.8, amount)); }
`;

const COLOUR = /* glsl */`
{
  vec2 p = vLand.xz, rp = mat2(0.8, -0.6, 0.6, 0.8) * p;
  vec2 guv = ((p + uGrid.x) / uGrid.y + 0.5) / uGrid.z;
  vec4 shape = texture2D(uShape, guv), kind = texture2D(uKind, guv);
  vec3 N = vec3(shape.x, sqrt(max(0.0, 1.0 - shape.x * shape.x - shape.y * shape.y)), shape.y);
  float ao = shape.z, rim = shape.w, dist = length(vViewPosition), close = 1.0 - smoothstep(18.0, 75.0, dist);
  // screen derivatives are taken here, outside any branch, for the rock's samples
  vec3 ddx = dFdx(vLand), ddy = dFdy(vLand);
  float tall = smoothstep(0.34, 0.6, texture2D(uBank, guv).r);
  vec4 broad = texture2D(uDetail, rp / 173.0), mid = texture2D(uDetail, p / 41.0 + 0.37), fine = texture2D(uDetail, rp / 9.0 + 0.71), tiny = texture2D(uDetail, mat2(0.6, 0.8, -0.8, 0.6) * p / 3.7);
  float grain = (fine.b - 0.5) * 0.5 + (tiny.b - 0.5) * 0.5 * close;

  // grass: slow drift between the low and middle greens, the high tone up top; calm and matte close up
  vec3 col = mix(uLow, uGrass, smoothstep(0.22, 0.7, broad.r + (mid.g - 0.5) * 0.35));
  col = mix(col, uHigh, max(smoothstep(uLevels.y, uLevels.z, vLand.y + (mid.r - 0.5) * 6.0), 0.55 * smoothstep(0.62, 0.9, mid.r)));
  col = mix(col, col * vec3(1.09, 1.02, 0.86), smoothstep(0.55, 0.85, broad.g) * 0.7);
  col *= 1.0 + (mid.g - 0.5) * 0.14 + (fine.g - 0.5) * 0.07 + grain * 0.1;
  // the ground's own small bumps: a height gradient read from the texture itself (metres per metre)
  const float E = 1.0 / 128.0;
  vec2 q = rp / 9.0 + 0.71;
  vec2 gq = vec2(texture2D(uDetail, q + vec2(E, 0.0)).g - fine.g, texture2D(uDetail, q + vec2(0.0, E)).g - fine.g) / (E * 9.0);
  vec2 slopeG = (mat2(0.8, 0.6, -0.6, 0.8) * gq) * 0.07 * (1.0 - 0.6 * smoothstep(40.0, 140.0, dist));

  float edge = mid.g * 0.55 + fine.g * 0.45;
  float sandW = landMask(max(kind.r, 1.0 - smoothstep(uLevels.x + 0.2, uLevels.x + 1.5, vLand.y)), edge);
  float pathW = smoothstep(0.22, 0.78, kind.g + (edge - 0.5) * 0.5 * smoothstep(0.0, 0.25, kind.g) * smoothstep(1.0, 0.75, kind.g));
  float creep = max(rim, 0.0) * mix(0.16, 0.08, tall);
  float steep = kind.a + (mid.g - 0.5) * 0.1 * tall + (fine.r - 0.5) * 0.06 * tall - creep;
  float rockW = max(smoothstep(mix(0.13, 0.16, tall), mix(0.3, 0.23, tall), steep) * (1.0 - smoothstep(0.25, 0.6, kind.r)), landMask(kind.b, edge));

  vec3 sandCol = uSand * (1.0 + (mid.r - 0.5) * 0.14 + grain * 0.06 + max(rim, 0.0) * 0.16);
  vec3 pathCol = uPath * vec3(0.9, 0.93, 0.93) * (1.0 + (mid.g - 0.5) * 0.14 + grain * 0.1);
  col = mix(col, pathCol, pathW);
  col = mix(col, sandCol, sandW);
  // wind ripples on the sand, faded out before they could shimmer
  float phase = dot(p, vec2(0.8, 0.6)) * 4.6 + mid.r * 11.0 + fine.r * 2.5;
  float ripAmp = sandW * (1.0 - smoothstep(0.7, 2.0, length(vec2(dot(ddx.xz, vec2(0.8, 0.6)), dot(ddy.xz, vec2(0.8, 0.6)))) * 4.6)) * smoothstep(uLevels.x + 0.4, uLevels.x + 1.8, vLand.y);
  slopeG = mix(slopeG, vec2(0.8, 0.6) * cos(phase) * 0.22 * ripAmp, sandW);
  col *= 1.0 + sin(phase) * ripAmp * 0.05;
  vec3 bend = vec3(slopeG.x, 0.0, slopeG.y);

  // cliffs: rock sampled from the side, broad layers first and a few cracks. Low banks are packed earth instead.
  if (rockW > 0.001) {
    float side = smoothstep(-0.25, 0.25, abs(N.x) - abs(N.z));
    vec2 ux = vec2(p.y, vLand.y), uz = vec2(p.x, vLand.y), xx = vec2(ddx.z, ddx.y), xy = vec2(ddy.z, ddy.y), zx = vec2(ddx.x, ddx.y), zy = vec2(ddy.x, ddy.y);
    #define SIDE(S, O) mix(textureGrad(uDetail, uz / S + O, zx / S, zy / S), textureGrad(uDetail, ux / S + O, xx / S, xy / S), side)
    vec4 big = SIDE(vec2(47.0, 61.0), vec2(0.0));
    vec4 small = SIDE(vec2(13.0, 10.0), vec2(0.0));
    float cr = SIDE(vec2(19.0, 67.0), vec2(0.0)).a;
    float su = SIDE(vec2(13.0, 10.0), vec2(E, 0.0)).g, sv = SIDE(vec2(13.0, 10.0), vec2(0.0, E)).g;
    const float LAYER = 3.6;
    float yy = vLand.y / LAYER + (big.r - 0.5) * 0.9 + (small.g - 0.5) * 0.16, layer = floor(yy), f = yy - layer;
    float tone = fract(sin(layer * 91.7) * 4375.85), soft = clamp((abs(ddx.y) + abs(ddy.y)) / LAYER * 1.5, 0.05, 0.5);
    float seam = (1.0 - smoothstep(0.0, 0.12 + soft, f)) + smoothstep(1.0 - soft, 1.0, f) * 0.5;
    float lip = smoothstep(0.7 - soft, 0.92, f) * (1.0 - smoothstep(1.0 - soft, 1.0, f));
    float crack = (1.0 - smoothstep(0.0, 0.2, cr)) * smoothstep(0.45, 0.75, small.r) * mix(0.4, 1.0, close);
    vec3 stone = uRock * (0.8 + tone * 0.38 + (big.g - 0.5) * 0.2 + (small.b - 0.5) * 0.05);
    stone = mix(stone, stone * vec3(1.09, 1.0, 0.88), step(0.62, fract(tone * 7.3)) * 0.6);
    stone *= 1.0 - seam * 0.32 - crack * 0.28;
    stone *= 1.0 + lip * 0.16 + max(rim, 0.0) * 0.14;
    vec3 earth = mix(uPath, uLow, 0.35) * (0.82 + (small.g - 0.5) * 0.18 + (small.b - 0.5) * 0.06 + (big.g - 0.5) * 0.2);
    col = mix(col, mix(earth, stone, tall), rockW);
    // bumps from the samples: across the face, and up it (the ledge profile's own slope plus noise)
    float t0 = clamp(f / 0.3, 0.0, 1.0), t1 = clamp((f - 0.75) / 0.25, 0.0, 1.0);
    float ledge = (6.0 * t0 * (1.0 - t0) / 0.3 - 6.0 * t1 * (1.0 - t1) / 0.25) * 0.85 / LAYER * (1.0 - smoothstep(0.15, 0.45, soft));
    float along = (su - small.g) / (E * 13.0) * 0.4, up = (sv - small.g) / (E * 10.0) * 0.3 + ledge * 0.6;
    vec3 face = vec3(along * (1.0 - side), up, along * side) * mix(0.2, 1.0, tall);
    bend = mix(bend, face, rockW);
  }
  // wet and dim under the water
  col *= mix(1.0, 0.72, 1.0 - smoothstep(uLevels.x - 1.6, uLevels.x + 0.15, vLand.y));
  diffuseColor.rgb = col * ao;
  landNormal = normalize(N - (bend - N * dot(bend, N)));
}
`;

const NORMAL = /* glsl */`
normal = normalize((viewMatrix * vec4(landNormal, 0.0)).xyz);
`;

export function groundMaterial(tex, grid, C) {
  const m = new THREE.MeshStandardMaterial({ roughness: C.roughness, metalness: 0, envMapIntensity: C.envMap });
  m.name = 'land_ground';
  const col = (c) => ({ value: new THREE.Color(c) });
  const uniforms = {
    uShape: { value: tex.shape }, uBank: { value: tex.bank }, uKind: { value: tex.kind }, uDetail: { value: tex.detail },
    uGrid: { value: new THREE.Vector3(grid.size / 2, grid.cell, grid.n) }, uLevels: { value: new THREE.Vector3(C.waterLevel, C.highFrom, C.highTo) },
    uLow: col(C.colors.low), uGrass: col(C.colors.grass), uHigh: col(C.colors.high), uSand: col(C.colors.sand), uPath: col(C.colors.path), uRock: col(C.colors.rock),
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', NORMAL);
  };
  m.customProgramCacheKey = () => 'land_ground';
  return m;
}
