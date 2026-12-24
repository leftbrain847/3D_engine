// Bakes soft shade into the machines drawn in code: how much sky each corner sees past the parts it is fixed to and the ground.
//   node tools/beast/shade.mjs            writes kits/siege/shade_data.js for every kind with `fixed`
// Run it again after changing a kind's draw(): src/beast_rig.js refuses shade made for another shape.
import { writeFileSync } from 'node:fs';
import { beastShape } from '../../src/beast_rig.js';
import { SIEGE_KINDS } from '../../kits/siege/index.js';

const CELL = 0.05, REACH = 1.5, RAYS = 40, LEVELS = [0, 1];
const DIRS = Array.from({ length: RAYS * 2 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / (RAYS * 2), r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; });
/** Which joint group each corner belongs to: fixed parts shade each other, a moving part only itself. */
function bake(kind, level) {
  const S = beastShape({ ...kind, shade: null }, level), n = S.position.length / 3, P = S.position, fixed = new Set(kind.fixed.map((f) => kind.joints.findIndex((j) => j.name === f))), group = (v) => (fixed.has(S.bone[v * 4]) ? -1 : S.bone[v * 4]), out = new Uint8Array(n), groups = new Map();
  for (let t = 0; t < S.index.length; t += 3) { const g = group(S.index[t]); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(t); }
  for (const [g, tris] of groups) {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const t of tris) for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) { const e = P[S.index[t + i] * 3 + c]; lo[c] = Math.min(lo[c], e); hi[c] = Math.max(hi[c], e); }
    const N = [0, 1, 2].map((c) => Math.ceil((hi[c] - lo[c]) / CELL) + 3), V = new Uint8Array(N[0] * N[1] * N[2]), id = (x, y, z) => { const i = Math.floor((x - lo[0]) / CELL) + 1, j = Math.floor((y - lo[1]) / CELL) + 1, k = Math.floor((z - lo[2]) / CELL) + 1; return i < 0 || j < 0 || k < 0 || i >= N[0] || j >= N[1] || k >= N[2] ? -1 : i + N[0] * (j + N[1] * k); };
    for (const t of tris) { const [a, b, c] = [0, 1, 2].map((i) => P.subarray(S.index[t + i] * 3, S.index[t + i] * 3 + 3)), m = Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / CELL * 1.5) + 1; for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v; V[id(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v)] = 1; } }
    const seen = new Map();
    for (const t of tris) for (let q = 0; q < 3; q++) {
      const v = S.index[t + q]; if (out[v]) continue; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = S.normal[v * 3], b = S.normal[v * 3 + 1], c = S.normal[v * 3 + 2], key = [x, y, z, a, b, c].map((e) => Math.round(e * 60)).join(); if (seen.has(key)) { out[v] = seen.get(key); continue; }
      let sum = 0, all = 0; for (const [dx, dy, dz] of DIRS) { const d = dx * a + dy * b + dz * c; if (d < 0.12) continue; const k = d * (0.6 + 0.4 * dy); let open = 1; for (let s = CELL * 2.2; s < REACH; s += CELL * 0.9) { const py = y + dy * s + b * 0.03; if (g === -1 && py < 0) { open = 0.35; break; } const e = id(x + dx * s + a * 0.03, py, z + dz * s + c * 0.03); if (e >= 0 && V[e]) { open = 0.75 * s / REACH; break; } } all += k; sum += k * open; }
      out[v] = Math.max(1, Math.round(Math.min(1, 0.16 + 0.98 * sum / all) * 15) * 17); seen.set(key, out[v]);
    }
  }
  return out;
}
/** 16 steps of shade, two corners a byte. */
const pack = (a) => { const b = Buffer.alloc(Math.ceil(a.length / 2)); a.forEach((v, i) => { b[i >> 1] |= Math.round(v / 17) << (i % 2 ? 4 : 0); }); return b.toString('base64'); };
const text = SIEGE_KINDS.filter((k) => k.fixed).map((k) => `  ${k.name}: [${LEVELS.map((l) => { const s = bake(k, l); console.log(k.name, l, s.length, 'corners, mean', (s.reduce((a, b) => a + b, 0) / s.length / 255).toFixed(2)); return `\n    { n: ${s.length}, data: '${pack(s)}' }`; }).join(',')}],`).join('\n');
writeFileSync(new URL('../../kits/siege/shade_data.js', import.meta.url), `// Written by tools/beast/shade.mjs: run it again after changing a machine's draw(). Shade for the near and middle level, 4 bits a corner.\nexport const SIEGE_SHADE = {\n${text}\n};\n`);
