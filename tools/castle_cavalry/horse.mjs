// The engine's detailed horse, read for the bake: skeleton, clips and mesh out of its GLB (meshopt), a quadric-error
// half-edge collapse for the toy levels, and the tack, mane and tail built round the shape.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loft, skin, V3 } from '../castle_soldiers/gear.js';
import { CASTLE_CAVALRY as C } from '../../kits/castle/soldiers/cavalry/config.js';

const { add, sub, mul, dot, cross, norm } = V3;
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export async function readHorse(url) {
  await MeshoptDecoder.ready;
  const file = readFileSync(url), jl = file.readUInt32LE(12), json = JSON.parse(file.subarray(20, 20 + jl));
  const bin = new Uint8Array(file.subarray(28 + jl));
  const views = json.bufferViews.map((v) => {
    const x = v.extensions?.EXT_meshopt_compression;
    if (!x) return { data: bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(x.count * x.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter);
    return { data: out, stride: x.byteStride };
  });
  const read = (i) => {
    const a = json.accessors[i], v = views[a.bufferView], T = COMP[a.componentType], n = SIZE[a.type], step = v.stride ?? n * T.BYTES_PER_ELEMENT;
    const dv = new DataView(v.data.buffer), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const k = a.normalized ? 1 / { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    return Array.from({ length: a.count }, (_, e) => Array.from({ length: n }, (_, c) => dv[get]((a.byteOffset ?? 0) + e * step + c * T.BYTES_PER_ELEMENT, true) * k));
  };
  const nodes = json.nodes.map((n) => ({ name: n.name, t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1], parent: -1, mesh: n.mesh }));
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { nodes[c].parent = i; }));
  const joints = json.skins[0].joints, ibm = read(json.skins[0].inverseBindMatrices).map((m) => new THREE.Matrix4().fromArray(m));
  const clips = Object.fromEntries(json.animations.map((a) => {
    const tracks = a.channels.map((c) => { const s = a.samplers[c.sampler]; return { node: c.target.node, path: c.target.path[0], t: read(s.input).map((x) => x[0]), v: read(s.output) }; });
    return [a.name, { tracks, seconds: Math.max(...tracks.map((x) => x.t[x.t.length - 1])) }];
  }));
  /** World matrices by node name at time t of a clip (null: rest). turn(name) -> a quaternion laid on a joint, in horse axes. */
  function pose(clip, t = 0, turn = null) {
    const local = nodes.map((n) => ({ t: new THREE.Vector3(...n.t), r: new THREE.Quaternion(...n.r), s: new THREE.Vector3(...n.s) }));
    if (clip) for (const k of clips[clip].tracks) {
      const u = ((t % clips[clip].seconds) + clips[clip].seconds) % clips[clip].seconds;
      let i = 0; while (i < k.t.length - 2 && k.t[i + 1] <= u) i++;
      const a = k.v[i], b = k.v[Math.min(i + 1, k.v.length - 1)], f = k.t.length > 1 ? Math.min(1, Math.max(0, (u - k.t[i]) / (k.t[i + 1] - k.t[i] || 1))) : 0;
      if (k.path === 'r') local[k.node].r.fromArray(a).normalize().slerp(new THREE.Quaternion(...b).normalize(), f);
      else local[k.node][k.path === 't' ? 't' : 's'].fromArray(a).lerp(new THREE.Vector3(...b), f);
    }
    const world = new Array(nodes.length), out = {};
    const solve = (i) => {
      if (world[i]) return world[i];
      const n = nodes[i], l = local[i], p = n.parent >= 0 ? solve(n.parent) : null, extra = turn?.(n.name);
      if (extra && p) { const pq = new THREE.Quaternion(); p.decompose(new THREE.Vector3(), pq, new THREE.Vector3()); l.r.premultiply(pq.clone().invert().multiply(extra).multiply(pq)); }
      const m = new THREE.Matrix4().compose(l.t, l.r, l.s);
      return (world[i] = p ? p.clone().multiply(m) : m);
    };
    nodes.forEach((n, i) => { out[n.name] = solve(i); });
    return out;
  }
  const rest = pose(null), names = joints.map((j) => nodes[j].name);
  const bindM = names.map((n, i) => rest[n].clone().multiply(ibm[i]));
  /** A mesh of the file in the rest pose: verts [{ p, n, w: [[joint name, share]] }], tris. */
  function mesh(name) {
    // the named node holds the mesh itself or in a child
    const named = json.nodes.find((n) => n.name === name), node = named.mesh != null ? named : json.nodes[named.children.find((c) => json.nodes[c].mesh != null)], pr = json.meshes[node.mesh].primitives[0];
    const P = read(pr.attributes.POSITION), N = read(pr.attributes.NORMAL), J = read(pr.attributes.JOINTS_0), W = read(pr.attributes.WEIGHTS_0), I = read(pr.indices).map((x) => x[0]);
    const verts = P.map((p, i) => {
      const at = new THREE.Vector3(), nn = new THREE.Vector3(), sum = W[i].reduce((a, b) => a + b, 0) || 1, w = [];
      for (let k = 0; k < 4; k++) {
        if (!W[i][k]) continue;
        const m = bindM[J[i][k]], s = W[i][k] / sum;
        at.addScaledVector(new THREE.Vector3(...p).applyMatrix4(m), s);
        nn.addScaledVector(new THREE.Vector3(...N[i]).transformDirection(m), s);
        w.push([names[J[i][k]], s]);
      }
      return { p: at.toArray(), n: nn.normalize().toArray(), w };
    });
    const tris = []; for (let i = 0; i < I.length; i += 3) tris.push([I[i], I[i + 1], I[i + 2]]);
    return { verts, tris };
  }
  return { clips, pose, rest, mesh };
}

/** Shares folded onto the kept bones: [[kept name, share]]. */
export function fold(w) {
  const m = new Map();
  for (const [n, s] of w) { const k = C.fold[n] ?? n; m.set(k, (m.get(k) ?? 0) + s); }
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** One vertex a place (UV seams shut). */
export function weld(mesh, eps = 2e-3) {
  const seen = new Map(), id = [], verts = [];
  for (const [i, v] of mesh.verts.entries()) {
    const key = v.p.map((x) => Math.round(x / eps)).join();
    if (!seen.has(key)) { seen.set(key, verts.length); verts.push(v); }
    id[i] = seen.get(key);
  }
  return { verts, tris: mesh.tris.map((t) => t.map((i) => id[i])).filter(([a, b, c]) => a !== b && b !== c && a !== c) };
}

/** Quadric-error half-edge collapse down to `target` triangles: a kept vertex keeps its place, normal and weights. */
export function decimate(mesh, target, cost = () => 1) {
  const P = mesh.verts.map((v) => v.p), tris = mesh.tris.map((t) => [...t]), dead = new Uint8Array(tris.length);
  const fan = P.map(() => new Set()), Q = P.map(() => new Float64Array(10)), stamp = new Uint32Array(P.length), gone = new Uint8Array(P.length);
  const faceN = (a, b, c) => cross(sub(b, a), sub(c, a));
  const plane = (q, n, p, k) => { const [a, b, c] = n, d = -dot(n, p); const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let i = 0; i < 10; i++) q[i] += v[i] * k; };
  const edges = new Map();
  tris.forEach((t, f) => {
    const n = faceN(...t.map((i) => P[i])), area = Math.hypot(...n), u = norm(n);
    for (const [k, i] of t.entries()) { fan[i].add(f); plane(Q[i], u, P[i], area); const j = t[(k + 1) % 3], key = i < j ? `${i},${j}` : `${j},${i}`; edges.set(key, [...(edges.get(key) ?? []), { i, j, u }]); }
  });
  // an open edge is held where it is by a wall standing on it
  for (const list of edges.values()) if (list.length === 1) { const { i, j, u } = list[0], e = sub(P[j], P[i]), n = norm(cross(e, u)); plane(Q[i], n, P[i], dot(e, e) * 4); plane(Q[j], n, P[j], dot(e, e) * 4); }
  const err = (u, v) => { const [x, y, z] = P[v], q = Q[u].map((a, i) => a + Q[v][i]); return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; };
  const heap = [];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= e.c) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= e.c) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const around = (u) => { const s = new Set(); for (const f of fan[u]) for (const i of tris[f]) if (i !== u) s.add(i); return s; };
  // short edges cost a little too, so flat places thin out evenly instead of into slivers
  const offer = (u) => { for (const v of around(u)) { const d = sub(P[u], P[v]); push({ u, v, c: (err(u, v) + 2e-3 * dot(d, d) ** 2) * cost(mesh.verts[u]), su: stamp[u], sv: stamp[v] }); } };
  P.forEach((_, u) => offer(u));
  let live = tris.length;
  while (live > target && heap.length) {
    const { u, v, su, sv } = pop();
    if (gone[u] || gone[v] || stamp[u] !== su || stamp[v] !== sv) continue;
    const nu = around(u), nv = around(v); if (!nu.has(v)) continue;
    const shared = [...fan[u]].filter((f) => tris[f].includes(v));
    if ([...nu].filter((x) => nv.has(x)).length !== shared.length) continue;
    let bad = false;
    for (const f of fan[u]) {
      if (tris[f].includes(v)) continue;
      const was = faceN(...tris[f].map((i) => P[i])), now = faceN(...tris[f].map((i) => P[i === u ? v : i]));
      if (dot(norm(was), norm(now)) < 0.25) { bad = true; break; }
    }
    if (bad) continue;
    for (let i = 0; i < 10; i++) Q[v][i] += Q[u][i];
    for (const f of [...fan[u]]) {
      if (tris[f].includes(v)) { dead[f] = 1; live--; for (const i of tris[f]) fan[i].delete(f); }
      else { tris[f][tris[f].indexOf(u)] = v; fan[v].add(f); fan[u].delete(f); }
    }
    gone[u] = 1; stamp[v]++;
    const ring = around(v); offer(v);
    for (const x of ring) { stamp[x]++; offer(x); }
  }
  const keep = tris.filter((_, f) => !dead[f]), id = new Map(), verts = [];
  for (const t of keep) for (const i of t) if (!id.has(i)) { id.set(i, verts.length); verts.push(mesh.verts[i]); }
  return { verts, tris: keep.map((t) => t.map((i) => id.get(i))) };
}

/** Where a ray from o along d first meets the mesh from outside: the farthest hit (m), or 0. */
export function reach(mesh, o, d, first = false) {
  let best = 0, close = Infinity;
  for (const t of mesh.tris) {
    const [a, b, c] = t.map((i) => mesh.verts[i].p), e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-10) continue;
    const s = sub(o, a), u = dot(s, p) / det; if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) continue;
    const h = dot(e2, q) / det;
    best = Math.max(best, h); if (h > 0) close = Math.min(close, h);
  }
  // first: the skin next to a point inside (a head's ray must not run on to the legs); else the outermost
  return first ? (close < Infinity ? close : 0) : best;
}
const nearest = (mesh, p) => { let best = null, d = Infinity; for (const v of mesh.verts) { const x = sub(v.p, p), l = dot(x, x); if (l < d) { d = l; best = v; } } return best; };

const HOOF = /hoof/, T = C.tone;
/** Tone of a hide vertex: hooves, muzzle and eyes a darker shade. */
function hideTone(v) {
  const top = v.w.reduce((a, b) => (b[1] > a[1] ? b : a))[0], [x, y, z] = v.p;
  if (HOOF.test(top) && y < 0.105) return T.hoof;
  if ((top === 'head' || top === 'jaw') && y < 1.47 && z > 1.22) return T.muzzle;
  if (Math.hypot(Math.abs(x) - 0.105, y - 1.7, z - 1.08) < 0.035) return T.eye;
  return T.hide;
}

const top = (v) => v.w.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
const bump = (x, mid, half) => Math.max(0, 1 - ((x - mid) / half) ** 2);
const CHILD = { femur: 'tibia', tibia: 'hcannon', hcannon: 'hpastern', hpastern: 'hhoof', humerus: 'radius', radius: 'fcannon', fcannon: 'fpastern', fpastern: 'fhoof' };

/**
 * The welded horse remoulded as a toy: a rounded barrel, shoulder and haunch mass, an arched neck, a wedge head with a
 * jaw, sturdy legs with knees and hocks. thick: 1 near, more farther off. Normals come out smooth over the whole hide.
 */
export function mould(mesh, rest, thick = 1, M = C.mould) {
  const at = (n) => [rest[n].elements[12], rest[n].elements[13], rest[n].elements[14]];
  const verts = mesh.verts.map((v) => {
    const name = top(v), [part, side] = name.split('_'), share = (re) => v.w.reduce((a, [n, s]) => a + (re.test(n) ? s : 0), 0);
    let [x, y, z] = v.p;
    // the trunk: by how far down the legs' own weights have not taken over
    const trunk = share(/back|chest|pelvis|loin|scapula|femur|humerus|root/);
    if (y > 0.82) {
      const k = Math.min(1, (y - 0.82) / 0.16) * trunk;
      x *= 1 + (M.barrel - 1) * k * bump(z, -0.08, 0.85);
      x += Math.sign(x) * k * Math.min(1, Math.abs(x) * 8) * (M.shoulder * bump(z, 0.42, 0.28) + M.haunch * bump(z, -0.58, 0.34));
      y += (y < 1.15 ? -0.05 : 0) * k * bump(z, -0.05, 0.5); // a deeper belly
    }
    const neck = share(/neck|head|jaw|ear/);
    if (neck > 0) { const a = M.arch * neck * bump(z, 0.72, 0.3); y += a * 0.75; z -= a * 0.45; }
    if (share(/head|jaw/) > 0.5) { const k = z < 1.12 ? M.jaw : z > 1.2 ? M.muzzle : 1; x *= k; }
    const leg = CHILD[part] ? part : /hoof/.test(part) ? 'hoof' : null;
    if (leg) {
      const a = at(name), c = CHILD[leg] ? at(`${CHILD[leg]}_${side}`) : [a[0], 0, a[2]];
      const u = Math.max(0, Math.min(1, (a[1] - y) / (a[1] - c[1] || 1))), cx = a[0] + (c[0] - a[0]) * u, cz = a[2] + (c[2] - a[2]) * u;
      let g = M[leg];
      if (leg === 'radius' || leg === 'tibia') g = 1 + (g - 1) * (1 - 0.45 * u); // the forearm and gaskin taper down
      g += (M.knee - g) * bump(y, 0.52, 0.09) * (side && /fcannon|radius/.test(leg) ? 1 : 0);
      g += (M.hock - g) * bump(y, 0.575, 0.1) * (/hcannon|tibia/.test(leg) ? 1 : 0);
      // hooves and pasterns thicken less far off: a wide tilted sole would cut the ground
      g = 1 + (g * (thick > 1 && /hoof|pastern/.test(leg) ? M.fartherFoot : thick) - 1) * share(/radius|tibia|cannon|pastern|hoof/);
      x = cx + (x - cx) * g; z = cz + (z - cz) * g;
    }
    return { ...v, p: [x, y, z] };
  });
  // smooth normals: from the faces, then evened over the neighbours so no flat shows
  let n = verts.map(() => [0, 0, 0]);
  for (const t of mesh.tris) { const [a, b, c] = t.map((i) => verts[i].p), f = cross(sub(b, a), sub(c, a)); for (const i of t) n[i] = add(n[i], f); }
  n = n.map(norm);
  const near = verts.map(() => new Set());
  for (const t of mesh.tris) for (const i of t) for (const j of t) near[i].add(j);
  for (let pass = 0; pass < 4; pass++) n = n.map((_, i) => norm([...near[i]].reduce((a, j) => add(a, n[j]), [0, 0, 0])));
  const out = n.reduce((a, x, i) => a + Math.sign(dot(x, mesh.verts[i].n)), 0) < 0 ? -1 : 1;
  verts.forEach((v, i) => { v.n = mul(n[i], out); });
  return { verts, tris: mesh.tris };
}

/** The hide into a mesh under way. B: bone index by name. */
export function addHide(m, src, B) {
  const base = m.verts.length;
  for (const v of src.verts) m.verts.push({ p: v.p, n: v.n, ...skin(fold(v.w).map(([n, s]) => [B[n], s])), tone: hideTone(v) });
  for (const t of src.tris) m.tris.push(t.map((i) => base + i));
}

/** Blanket, saddle, breast strap, bridle, mane and tail round the hide `body` (full detail, for fitting). */
export function addTack(m, body, B, level) {
  const near = level === 0;
  const weights = (p) => fold(nearest(body, p).w).map(([n, s]) => [B[n], s]);
  // the hide's surface at z, `a` radians round from the top, from an axis at height cy, stood off by `off`
  const on = (z, a, off, cy = 1.2) => { const d = [Math.sin(a), Math.cos(a), 0], r = reach(body, [0, cy, z], d); return add([0, cy, z], mul(d, r + off)); };
  /** A sheet over the back: rows of z, columns of angle, its own thickness at the edge. tone(i, j) a face. */
  const drape = (zs, angles, off, tone, cy) => {
    const grid = zs.map((z) => angles.map((a) => on(z, a, off, cy))), W = grid.map((r) => r.map(weights));
    const made = new Map(), vert = (i, j, t) => { const k = `${i},${j},${t}`; if (!made.has(k)) made.set(k, m.verts.push({ p: grid[i][j], ...skin(W[i][j]), tone: t }) - 1); return made.get(k); };
    for (let i = 0; i + 1 < zs.length; i++) for (let j = 0; j + 1 < angles.length; j++) {
      const t = tone(i, j), a = vert(i, j, t), b = vert(i, j + 1, t), c = vert(i + 1, j + 1, t), d = vert(i + 1, j, t);
      m.tris.push([a, c, b], [a, d, c]);
    }
  };
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  // ---- the saddle blanket: a plain rectangle close round the barrel, a straight hem, its edges turned in
  {
    const K = C.blanket, zz = span(K.z[0], K.z[1], near ? 5 : 2);
    const dz = (K.z[1] - K.z[0]) / (zz.length - 1), w = [[B.back, 1]];
    // the widest the hide is anywhere near a point of the sheet, so nothing shows through between its corners
    const far = (o, d, z) => Math.max(...span(-0.6, 0.6, 4).flatMap((k) => span(-0.04, 0.04, 2).map((e) => reach(body, [o[0], o[1] + (d[1] ? 0 : e), z + k * dz], d))));
    for (const s of [-1, 1]) {
      const rows = zz.map((z) => {
        const out = (a) => { const d = [s * Math.sin(a), Math.cos(a), 0]; return add([0, 1.2, z], mul(d, far([0, 1.2, z], d, z) + K.off)); };
        const side = (y) => [s * (far([0, y, z], [s, 0, 0], z) + K.off), y, z];
        const pts = near ? [out(0), out(0.5), out(1.0), side(1.2), side(1.06), side(K.hem + K.border), side(K.hem)] : [out(0), out(0.9), side(1.2), side(K.hem)];
        // below its widest the cloth hangs straight
        for (let k = near ? 4 : 3; k < pts.length; k++) pts[k][0] = s * Math.max(Math.abs(pts[k][0]), Math.abs(pts[k - 1][0]) - 0.012);
        return pts;
      });
      // faces of one tone share their corners, so the light runs smoothly over the cloth
      const seen = new Map(), vert = (p, tone) => { const k = `${p}|${tone}`; if (!seen.has(k)) seen.set(k, m.verts.push({ p, ...skin(w), tone }) - 1); return seen.get(k); };
      const face = (q, tone) => {
        const [a, b, c, d] = q.map((p) => vert(p, tone));
        if (s > 0) m.tris.push([a, b, c], [a, c, d]); else m.tris.push([a, c, b], [a, d, c]);
      };
      const n = rows[0].length, turned = (p) => [p[0] - s * K.thick, p[1] + (p[1] < K.hem + 0.01 ? K.thick * 0.4 : -K.thick), p[2]];
      for (let i = 0; i + 1 < rows.length; i++) {
        const [r, q] = [rows[i], rows[i + 1]];
        for (let k = 0; k + 1 < n; k++) face([r[k], q[k], q[k + 1], r[k + 1]], k < (near ? 2 : 1) ? T.band : near && k === n - 2 ? T.border : T.cloth);
        face([r[n - 1], q[n - 1], turned(q[n - 1]), turned(r[n - 1])], T.strap);
      }
      for (const [r, back] of [[rows[0], true], [rows[rows.length - 1], false]]) for (let k = 0; k + 1 < n; k++) {
        const q = back ? [turned(r[k]), r[k], r[k + 1], turned(r[k + 1])] : [r[k], turned(r[k]), turned(r[k + 1]), r[k + 1]];
        face(q, T.strap);
      }
    }
  }
  // ---- the saddle: seat rising to a tall pommel and cantle
  const top = (z) => on(z, 0, 0, 1.2)[1], w = [[B.back, 1]];
  const sec = (z, rx, ry, dy) => ({ c: [0, top(z) + dy, z], u: [rx, 0, 0], v: [0, ry, 0], e: 2.6, tone: T.saddle, skin: w });
  if (near) loft(m, [sec(-0.3, 0.1, 0.02, 0.055), sec(-0.27, 0.18, 0.075, 0.055), sec(-0.2, 0.185, 0.055, 0.025), sec(-0.05, 0.16, 0.038, 0.028), sec(0.08, 0.13, 0.042, 0.035), sec(0.15, 0.09, 0.07, 0.075), sec(0.19, 0.035, 0.035, 0.12)], 8);
  else loft(m, [sec(-0.28, 0.15, 0.07, 0.05), sec(-0.05, 0.16, 0.038, 0.028), sec(0.18, 0.06, 0.06, 0.08)], 4);
  // ---- girth, and the strap across the chest
  drape(near ? [0.14, 0.21] : [0.13, 0.22], span(1.9, 2 * Math.PI - 1.9, near ? 10 : 4), 0.016, () => T.strap, 1.18);
  // round the chest: rays from inside the forehand, level, from one flank to the other
  const chest = (a, y, off) => { const d = [Math.sin(a), 0, Math.cos(a)], o = [0, y, 0.3]; return add(o, mul(d, reach(body, o, d) + off)); };
  const band = (pts, width, tone, up = [0, 1, 0]) => {
    const W = pts.map(weights), ids = pts.map((p, i) => [-1, 1].map((s) => m.verts.push({ p: add(p, mul(up, (s * width) / 2)), ...skin(W[i]), tone }) - 1));
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = ids[i], [c, d] = ids[i + 1]; m.tris.push([a, c, d], [a, d, b]); }
  };
  band(span(-1.75, 1.75, near ? 10 : 4).map((a) => chest(a, 1.15 - 0.03 * Math.cos(a), 0.022)), 0.085, T.border);
  // ---- bridle: noseband, headpiece, cheek pieces
  if (near) {
    const head = [[B.head, 1]], axis = norm([0, -0.82, 0.57]), side = [1, 0, 0], front = norm(cross(side, axis)), poll = [0, 1.76, 1.02];
    const round = (k, off) => { const o = add(poll, mul(axis, k)); return span(0, 2 * Math.PI, 10).map((a) => { const d = add(mul(side, Math.sin(a)), mul(front, Math.cos(a))); return add(o, mul(d, Math.min(0.16, reach(body, o, d, true)) + off)); }); };
    for (const k of [0.36, 0.06]) { const pts = round(k, 0.008), ids = pts.map((p) => [-0.016, 0.016].map((s) => m.verts.push({ p: add(p, mul(axis, s)), ...skin(head), tone: T.strap }) - 1)); for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = ids[i], [c, d] = ids[i + 1]; m.tris.push([a, c, d], [a, d, b]); } }
    for (const s of [-1, 1]) band([0.06, 0.2, 0.36].map((k) => { const o = add(poll, mul(axis, k)), d = [s, 0, 0]; return add(o, mul(d, Math.min(0.14, reach(body, o, d, true)) + 0.01)); }), 0.028, T.strap, front);
  }
  // ---- mane: one moulded mass along the crest, falling to the right, with locks cut in its lower edge
  const crest = [[0.47, 0], [0.57, 0], [0.68, 0], [0.79, 0], [0.89, 0], [0.97, 0]].map(([z]) => [0, 0.9 + reach(body, [0, 0.9, z], [0, 1, 0]), z]);
  const picks = near ? [0, 1, 2, 3, 4, 5] : [0, 2, 5];
  loft(m, picks.map((i, k) => {
    const c = crest[i], deep = [0.1, 0.2, 0.25, 0.24, 0.18, 0.08][i] * (near && k % 2 ? 0.72 : 1);
    return { c: add(c, [-deep * 0.4, 0.05 - deep * 0.55, 0]), u: [0.055, 0, 0], v: mul(norm([-0.5, -0.87, 0]), deep), e: 2.2, tone: T.mane, skin: weights(c) };
  }), near ? 7 : 4);
  // the forelock
  if (near) {
    const h = [[B.head, 1]], f = (p, r) => ({ c: p, u: [r, 0, 0], v: [0, r * 0.5, r * 0.5], tone: T.mane, skin: h });
    const y = (z) => 1.6 + reach(body, [0, 1.6, z], [0, 1, 0]);
    loft(m, [f([0, y(1.0) + 0.01, 1.0], 0.04), f([-0.01, y(1.07) + 0.025, 1.08], 0.045), f([-0.025, y(1.13) - 0.01, 1.15], 0.008)], 5);
  }
  // ---- tail: rooted inside the rump, narrow at the dock, full below it, ending in a point
  const tl = (y, z, rx, rz, b) => ({ c: [0, y, z], u: [rx, 0, 0], v: [0, rz * 0.45, rz], e: 2, tone: T.mane, skin: b });
  const t1 = [[B.tail1, 1]], t13 = [[B.tail1, 0.5], [B.tail3, 0.5]], t3 = [[B.tail3, 1]];
  const tail = [tl(1.33, -0.6, 0.07, 0.07, [[B.pelvis, 1]]), tl(1.36, -0.82, 0.065, 0.06, [[B.pelvis, 0.4], [B.tail1, 0.6]]), tl(1.24, -0.95, 0.09, 0.085, t1), tl(1.04, -1.0, 0.11, 0.095, t13), tl(0.82, -1.01, 0.105, 0.09, t3), tl(0.63, -0.99, 0.075, 0.065, t3), tl(0.46, -0.94, 0.01, 0.01, t3)];
  loft(m, near ? tail : [tail[0], tail[2], tail[4], tail[6]], near ? 8 : 4);
}

/** The farthest horse: a handful of prisms strung on the joints. */
export function farHorse(m, at, B) {
  const one = (n) => [[B[n], 1]], tone = T.hide;
  const r = (c, rx, ry, b, t = tone, u = [1, 0, 0], v = [0, 1, 0]) => ({ c, u: mul(u, rx), v: mul(v, ry), tone: t, skin: one(b) });
  loft(m, [r([0, 1.22, -0.8], 0.3, 0.3, 'pelvis'), r([0, 1.18, 0.55], 0.3, 0.34, 'chest')], 4);
  loft(m, [r([0, 1.3, 0.45], 0.17, 0.27, 'neck1', tone, [1, 0, 0], [0, 0.6, -0.8]), r([0, 1.8, 1.0], 0.14, 0.17, 'head', tone, [1, 0, 0], [0, 0.6, -0.8]), r([0, 1.42, 1.3], 0.08, 0.085, 'head', T.muzzle, [1, 0, 0], [0, 0.6, -0.8])], 3, { cap: [false, false] });
  loft(m, [r([0, 1.3, -0.72], 0.08, 0.08, 'pelvis', T.mane, [1, 0, 0], [0, 0.6, 0.8]), r([0, 1.0, -1.0], 0.13, 0.11, 'tail1', T.mane, [1, 0, 0], [0, 0, 1]), r([0, 0.55, -0.97], 0.035, 0.035, 'tail3', T.mane, [1, 0, 0], [0, 0, 1])], 3, { cap: [false, false] });
  for (const s of ['L', 'R']) for (const [a, hoof] of [['humerus', 'fhoof'], ['femur', 'hhoof']]) {
    const j = (n) => at[`${n}_${s}`], h = j(hoof), mid = hoof === 'fhoof' ? j('fcannon') : j('hcannon');
    const flat = (p, rad, bn, t = tone) => ({ c: p, u: [rad, 0, 0], v: [0, 0, rad], tone: t, skin: one(`${bn}_${s}`) });
    loft(m, [flat(j(a), 0.2, a), flat(mid, 0.12, hoof === 'fhoof' ? 'fcannon' : 'hcannon'), flat([h[0], 0, h[2] + 0.01], 0.155, hoof, T.hoof)], 3, { cap: [false, false] });
  }
}
