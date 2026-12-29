// Small drawing helpers for the aviation kit: coloured pieces joined into one geometry, so a plane costs few draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paint a geometry one colour, or by fn(x, y, z) -> colour, and keep only what the shared material reads. */
export function painted(g, color) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(), one = typeof color !== 'function';
  if (one) c.set(color);
  for (let i = 0; i < p.count; i++) { if (!one) c.set(color(p.getX(i), p.getY(i), p.getZ(i))); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', p); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.index) out.setIndex(g.index); else out.setIndex([...Array(p.count).keys()]);
  return out;
}
/** As painted, but each quad of a skin() is one flat colour, so edges between colours are crisp: fn(x, y, z of its middle, its point numbers). */
export function paintedFaces(g, fn) {
  const ids = [...g.index.array], flat = g.toNonIndexed(), p = flat.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let k = 0; k < p.count; k += 6) {
    const n = Math.min(6, p.count - k), m = [0, 0, 0]; for (let v = 0; v < n; v++) for (let q = 0; q < 3; q++) m[q] += p.array[(k + v) * 3 + q] / n;
    c.set(fn(...m, ids.slice(k, k + n))); for (let v = 0; v < n; v++) a.set([c.r, c.g, c.b], (k + v) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.setIndex([...Array(p.count).keys()]); g.dispose(); return flat;
}
export const joinAll = (list) => { const g = mergeGeometries(list); for (const q of list) q.dispose(); return g; };

/** Move, turn and scale a geometry in place. */
export const placed = (g, [x, y, z], [rx, ry, rz] = [0, 0, 0], s = [1, 1, 1]) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s)));
export const box = (w, h, d, at, turn) => placed(new THREE.BoxGeometry(w, h, d), at, turn);
export const ball = (r, at, s, seg = 14) => placed(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), at, [0, 0, 0], s);

/** A round bar from a to b. */
export function bar(a, b, r0, r1 = r0, sides = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), sides);
  return g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
}

/**
 * A skin over rings of points: rings[k] = [[x, y, z], ...], all the same length. closed joins each ring's end to its start;
 * caps fill the first and last ring; skip(k, i) leaves a quad out. Faces look out when the rings run anticlockwise
 * seen from the end the list runs toward.
 */
export function skin(rings, { closed = true, caps = true, skip = null } = {}) {
  const m = rings[0].length, pos = [], idx = [], row = closed ? m : m - 1;
  for (const r of rings) for (const p of r) pos.push(...p);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < row; i++) {
    if (skip?.(k, i)) continue;
    const a = k * m + i, b = k * m + ((i + 1) % m), c = a + m, d = b + m; idx.push(a, b, c, b, d, c);
  }
  if (caps && closed) for (const k of [0, rings.length - 1]) {
    const base = pos.length / 3, mid = [0, 0, 0]; for (const p of rings[k]) for (let q = 0; q < 3; q++) mid[q] += p[q] / m;
    pos.push(...mid); for (const p of rings[k]) pos.push(...p);
    for (let i = 0; i < m; i++) { const a = base + 1 + i, b = base + 1 + ((i + 1) % m); idx.push(...(k ? [base, a, b] : [base, b, a])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Half the thickness of a wing at f (0 leading edge, 1 trailing edge), 0..1. */
export const foil = (f) => 1.98 * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1015 * f ** 4) / 0.198;
/**
 * A slab of wing from chord share f0 to f1. at(s): { x, y, lead, chord, thick } for s 0 (root) to 1 (tip), lying along x.
 * s0, s1: the part of the span. Rounded at the tip when s1 is 1.
 */
export function wingSlab(at, { s0 = 0, s1 = 1, f0 = 0, f1 = 1, across = 10, along = 9, mirror = false } = {}) {
  const rings = [];
  for (let k = 0; k <= along; k++) {
    const u = k / along, s = s0 + (s1 - s0) * (s1 === 1 ? Math.sin(u * Math.PI / 2) : u), w = at(s);
    const end = s1 === 1 ? Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (s - 0.86) / 0.14) ** 2)) : 1, lead = w.lead - (w.chord * (1 - end)) / 2, chord = w.chord * end, ring = [];
    const f = (i) => { const q = i / across; return f0 + (f1 - f0) * (f0 === 0 ? q * q * (1.6 - 0.6 * q) : q); }, y = (q) => foil(q) * w.thick * 0.5 * (0.35 + 0.65 * end);
    for (let i = 0; i <= across; i++) ring.push([w.x, w.y + y(f(i)), lead - f(i) * chord]);
    for (let i = across; i >= 0; i--) ring.push([w.x, w.y - y(f(i)) * 0.7, lead - f(i) * chord]);
    rings.push(mirror ? ring.map((p) => [-p[0], p[1], p[2]]).reverse() : ring);
  }
  return skin(rings);
}
