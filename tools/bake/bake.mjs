// Works out a room's light once (tools/bake/room_bake.c) and writes it as a small picture and a few numbers for src/room_light.js.
//   import { bakeRoom } from '../../tools/bake/bake.mjs';
//   await bakeRoom({ shell, loose: [mesh, ...], lamps: [{ x, y, z, r, power, up }], file: 'light/kitchen' });   // -> light/kitchen.webp, _d.webp, .json
// Needs gcc and Python with Pillow and OpenCV; run by hand when a room changes, never in a game or in CI.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { SHELL, wallAt } from '../../src/room_shell.js';

export const BAKE = {
  rays: 256, looseRays: 48, bounces: 5, off: 0.03, // rays a texel, rays a loose triangle; a texel looks out from this far off its wall (past the mouldings)
  probe: 0.7, // m between the places the light is measured in the air
  albedo: { wall: 0.62, panel: 0.35, floor: 0.32, ceiling: 0.75, beam: 0.25, curtain: 0.3, leaf: 0.35, loose: 0.38 },
  noShade: new Set(['trim', 'cornice', 'panel', 'frame', 'glass', 'metal']), // too fine to shade by, or laid on the wall
  quality: 88,
};
const here = dirname(fileURLToPath(import.meta.url));

function tool() { const exe = join(tmpdir(), 'room_bake_exe'), src = join(here, 'room_bake.c'); if (!existsSync(exe) || statSync(exe).mtimeMs < statSync(src).mtimeMs) execFileSync('gcc', ['-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', exe, src, '-lm']); return exe; }

export async function bakeRoom({ shell, loose = [], lamps, file, albedo = {} }, C = BAKE) {
  const A = { ...C.albedo, ...albedo }, at = shell.atlas, tris = [], v = new THREE.Vector3();
  const push = (g, al, uv, matrix = null) => { const P = g.attributes.position, U = uv ? g.attributes.uv1 : null, I = g.index; const n = I ? I.count : P.count; for (let k = 0; k < n; k += 3) { const c = [0, 1, 2].map((q) => (I ? I.getX(k + q) : k + q)), t = []; for (const i of c) { v.fromBufferAttribute(P, i); if (matrix) v.applyMatrix4(matrix); t.push(v.x, v.y, v.z); } if (U) for (const i of c) t.push(U.getX(i), U.getY(i)); else t.push(-1, -1, -1, -1, -1, -1); tris.push([...t, al]); } };
  for (const [slot, g] of Object.entries(shell.geometry)) if (!C.noShade.has(slot)) push(g, A[slot] ?? 0.5, ['wall', 'floor', 'ceiling', 'reveal'].includes(slot));
  for (const m of loose) { m.updateWorldMatrix?.(true, false); if (m.isInstancedMesh) { const q = new THREE.Matrix4(); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, q); push(m.geometry, m.userData.albedo ?? A.loose, false, q.premultiply(m.matrixWorld).clone()); } } else push(m.geometry, m.userData.albedo ?? A.loose, false, m.matrixWorld); }
  // the texels
  const { w, d, h } = shell.size, X = new Float32Array(at.width * at.height * 8), set = (i, p, n, al) => { X.set([...p, ...n, al, 1], i * 8); };
  for (const [face, f] of Object.entries(at.faces)) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const i = (f.y + y) * at.width + f.x + x, a = (x / (f.w - 1) - 0.5) * f.mw, b = (y / (f.h - 1)) * f.mh, e = 0.02, ca = Math.max(-f.mw / 2 + e, Math.min(f.mw / 2 - e, a)), cb = Math.max(e, Math.min(f.mh - e, b));
    if (face === 'floor') set(i, [ca, 0.002, cb - f.mh / 2], [0, 1, 0], A.floor); else if (face === 'ceiling') set(i, [ca, h - 0.002, cb - f.mh / 2], [0, -1, 0], A.ceiling);
    else { const F = wallAt(w, d, face), hole = shell.openings[face].find((o) => a > o.u0 && a < o.u1 && b > o.y0 && b < o.y1), k = hole ? -1 : 1; set(i, F.at(ca, cb, hole ? -0.12 : C.off), [F.N[0] * k, 0, F.N[1] * k], A.wall); }
  }
  const nx = Math.max(2, Math.ceil(w / C.probe) + 1), ny = Math.max(2, Math.ceil(h / C.probe) + 1), nz = Math.max(2, Math.ceil(d / C.probe) + 1), probes = [], hx = w / 2 - SHELL.wall - 0.06, hz = d / 2 - SHELL.wall - 0.06;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) probes.push((x / (nx - 1) * 2 - 1) * hx, 0.06 + (y / (ny - 1)) * (h - 0.12), (z / (nz - 1) * 2 - 1) * hz);
  const head = new Int32Array([tris.length, at.width * at.height, probes.length / 3, lamps.length, C.rays, C.looseRays, C.bounces, 0]), dim = new Int32Array([at.width, at.height]), LL = new Float32Array(lamps.flatMap((l) => [l.x, l.y, l.z, l.r ?? 0.06, l.power ?? 1, l.up ?? 0]));
  const tmp = mkdtempSync(join(tmpdir(), 'bake-')), buf = (t) => Buffer.from(t.buffer, t.byteOffset, t.byteLength); writeFileSync(join(tmp, 'in.bin'), Buffer.concat([buf(head), buf(new Float32Array(tris.flat())), buf(dim), buf(X), buf(new Float32Array(probes)), buf(LL)]));
  execFileSync(tool(), [join(tmp, 'in.bin'), join(tmp, 'out.bin')]); const o = readFileSync(join(tmp, 'out.bin')), E = new Float32Array(o.buffer.slice(o.byteOffset, o.byteOffset + o.length)), nX = at.width * at.height;
  const top = (k) => { const l = []; for (let i = 0; i < nX; i++) if (X[i * 8 + 7]) l.push(E[i * 5 + k]); l.sort((a, b) => a - b); return Math.max(1e-3, l[Math.floor(l.length * 0.999)]); }, range = [top(0), top(1)];
  const nP = probes.length / 3, pr = Buffer.alloc(nP * 2), pd = Buffer.alloc(nP * 4, 255); for (let i = 0; i < nP; i++) { const q = (nX + i) * 5; for (const k of [0, 1]) pr[i * 2 + k] = Math.round(255 * Math.sqrt(Math.min(1, E[q + k] / range[k]))); for (const k of [0, 1, 2]) pd[i * 4 + k] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, E[q + 2 + k]))); }
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(join(tmp, 'faces.json'), JSON.stringify({ ...at, range }));
  execFileSync('python3', [join(here, 'write_map.py'), join(tmp, 'out.bin'), join(tmp, 'in.bin'), join(tmp, 'faces.json'), `${file}.webp`, `${file}_d.webp`, String(C.quality)]);
  const json = { width: at.width, height: at.height, range: range.map((r) => +r.toFixed(4)), probes: { n: [nx, ny, nz], half: [+hx.toFixed(3), +hz.toFixed(3)], y: [0.06, +(h - 0.06).toFixed(3)], data: pr.toString('base64'), way: pd.toString('base64') } }; writeFileSync(`${file}.json`, JSON.stringify(json) + '\n');
  return { ...json, bytes: statSync(`${file}.webp`).size + statSync(`${file}_d.webp`).size };
}
