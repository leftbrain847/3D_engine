// Things in the air: a painted sky, toy clouds, hot-air balloons and rings to fly through.
//   const sky = paintedSky({ sun: [-0.62, 0.72, -0.46] }); scene.add(sky.mesh); sky.update(camera);   // horizon = your fog colour
//   const clouds = toyClouds({ seed: 3 }); scene.add(clouds.group); clouds.update(dt, camera);
//   const b = toyBalloon({ colors: ['#d8432f', '#efe9da'] }); scene.add(b); const r = skyRing(); scene.add(r);
import * as THREE from 'three';
import { SKY, CLOUDS, BALLOON, RING } from './config.js';
import { painted, joinAll, placed, box, bar, skin } from './shape.js';

const rand = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function paintedSky({ sun = [-0.62, 0.72, -0.46], ...over } = {}) {
  const C = { ...SKY, ...over }, u = { uTop: { value: new THREE.Color(C.top) }, uLow: { value: new THREE.Color(C.horizon) }, uSun: { value: new THREE.Color(C.sunColor ?? SKY.sun) }, uDir: { value: new THREE.Vector3(...sun).normalize() }, uSize: { value: C.sunSize } };
  const material = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vDir; uniform vec3 uTop, uLow, uSun, uDir; uniform float uSize; void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(uLow, uTop, 1.0 - pow(1.0 - h, 2.6)); float s = max(dot(d, uDir), 0.0); c += uSun * (pow(s, 260.0) * 0.22 + pow(s, 12.0) * 0.07); c = mix(c, uSun, smoothstep(uSize, uSize + 0.0003, s)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(C.r, 32, 20), material); mesh.name = 'painted_sky'; mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, uniforms: u, update(camera) { mesh.position.setFromMatrixPosition(camera.matrixWorld); }, dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); } };
}

/** One lumpy cloud about 2 across, flat underneath: a ball pushed out to a union of puffs. */
function cloudShape(seed, C) {
  const R = rand(seed), puffs = Array.from({ length: 6 }, (_, i) => { const u = (i / 5) * 2 - 1; return { x: u * 0.78 + (R() - 0.5) * 0.12, y: 0.03 + R() * 0.12 + (1 - u * u) * 0.12, z: (R() - 0.5) * 0.36, r: 0.27 + (1 - u * u) * 0.17 + R() * 0.07 }; });
  const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, d = new THREE.Vector3(), top = new THREE.Color(C.color), low = new THREE.Color(C.under), col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { // march out along each direction to the last puff's skin
    d.fromBufferAttribute(p, i).normalize(); let far = 0.1;
    for (const q of puffs) { const b = d.x * q.x + d.y * q.y + d.z * q.z, k = b * b - (q.x * q.x + q.y * q.y + q.z * q.z) + q.r * q.r; if (k > 0) far = Math.max(far, b + Math.sqrt(k)); }
    const y = d.y * far; p.setXYZ(i, d.x * far, y < 0 ? y * 0.35 : y, d.z * far); c.copy(low).lerp(top, Math.max(0, Math.min(1, 0.3 + y * 1.9))); col.set([c.r, c.g, c.b], i * 3);
  }
  // weld by direction so the light rolls smoothly over each lump
  g.computeVertexNormals(); const n = g.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) ?? [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
}
export function toyClouds({ seed = 1, ...over } = {}) {
  const C = { ...CLOUDS, ...over }, R = rand(seed), group = new THREE.Group(); group.name = 'toy_clouds';
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: C.color, emissiveIntensity: C.glow }), each = Math.ceil(C.count / C.shapes), items = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const meshes = Array.from({ length: C.shapes }, (_, k) => { const m = new THREE.InstancedMesh(cloudShape(seed * 13 + k, C), material, each); m.frustumCulled = false; group.add(m); return m; });
  for (let i = 0; i < each * C.shapes; i++) { const s = C.size[0] + R() ** 1.6 * (C.size[1] - C.size[0]); items.push({ m: i % C.shapes, k: (i / C.shapes) | 0, x: (R() * 2 - 1) * C.spread, y: C.y[0] + R() * (C.y[1] - C.y[0]), z: (R() * 2 - 1) * C.spread, s, ry: R() * 6.283, sy: 0.7 + R() * 0.35 }); }
  const wrap = (v, c) => { const w = C.spread * 2; return c + ((((v - c + C.spread) % w) + w) % w) - C.spread; }; let drift = 0;
  const api = { group, items, /** Clouds drift, and wrap round so they are always about the camera. */ update(dt, camera) { drift += dt * C.wind; const e = camera.matrixWorld.elements; for (const c of items) { M.compose(P.set(wrap(c.x + drift, e[12]), c.y, wrap(c.z, e[14])), Q.setFromAxisAngle(UP, c.ry), S.set(c.s, c.s * c.sy, c.s)); meshes[c.m].setMatrixAt(c.k, M); } for (const m of meshes) m.instanceMatrix.needsUpdate = true; }, dispose() { group.removeFromParent(); for (const m of meshes) { m.geometry.dispose(); m.dispose(); } material.dispose(); } };
  return api;
}

/** A hot-air balloon about 20 m tall, its middle at the origin. */
export function toyBalloon({ colors = BALLOON.colors, r = BALLOON.r } = {}) {
  const n = BALLOON.gores * 3, rings = [], skinAt = (u) => { const a = u * Math.PI; return [Math.sin(a) ** 0.92 * (u > 0.55 ? 1 - (u - 0.55) * 0.75 : 1), Math.cos(a) * (u > 0.5 ? 1.32 : 1)]; };
  for (let k = 0; k <= 20; k++) { const u = 0.93 - (k / 20) * 0.928, [w, y] = skinAt(u); rings.push(Array.from({ length: n }, (_, i) => { const a = -(i / n) * Math.PI * 2, puff = 1 + 0.035 * Math.abs(Math.sin((i / 3) * Math.PI)); return [Math.cos(a) * w * r * puff, y * r, Math.sin(a) * w * r * puff]; })); }
  // each gore gets its own colour, so the seams stay crisp
  const list = []; for (let g = 0; g < BALLOON.gores; g++) list.push(painted(skin(rings.map((q) => [0, 1, 2, 3].map((i) => q[(g * 3 + i) % n])), { closed: false }), colors[g % colors.length]));
  const by = -r * 1.95, b = r * 0.17; list.push(painted(box(b * 2, b * 1.5, b * 2, [0, by, 0]), BALLOON.basket), painted(box(b * 2.2, b * 0.25, b * 2.2, [0, by + b * 0.8, 0]), BALLOON.rope));
  for (const x of [-1, 1]) for (const z of [-1, 1]) list.push(painted(bar([x * b, by + b * 0.8, z * b], [x * r * 0.2, -r * 1.22, z * r * 0.2], r * 0.008, r * 0.008, 5), BALLOON.rope));
  const mesh = new THREE.Mesh(joinAll(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide })); mesh.name = 'toy_balloon'; mesh.castShadow = true; return mesh;
}

/** A ring to fly through, facing along z. */
export function skyRing({ r = RING.r, tube = RING.tube, color = RING.next } = {}) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), new THREE.MeshStandardMaterial({ color, roughness: 0.42, emissive: color, emissiveIntensity: 0.25 })); mesh.name = 'sky_ring'; mesh.castShadow = true; return mesh;
}
/** Did a flight from a to b ({x,y,z}) pass through a ring at c facing along heading (0 = +z)? Either way round. Pure. */
export function throughRing(a, b, c, heading, r = RING.r, pitch = 0) {
  const n = [Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)], side = (p) => (p.x - c.x) * n[0] + (p.y - c.y) * n[1] + (p.z - c.z) * n[2], sa = side(a), sb = side(b);
  if (sa * sb > 0 || sa === sb) return false; const t = sa / (sa - sb); return Math.hypot(a.x + (b.x - a.x) * t - c.x, a.y + (b.y - a.y) * t - c.y, a.z + (b.z - a.z) * t - c.z) <= r;
}
