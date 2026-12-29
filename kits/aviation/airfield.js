// An airfield in the same moulded look: runway with paint and lights, an apron, hangars, a control tower and a windsock.
//   const field = airfield({ at: { x: 0, z: 0, y: 6 }, paint: '#2f6fde' }); scene.add(field.group); field.update(t);
// The runway runs along z through `at`; the ground under it should be level. field.solids: [{ x, z, r, top }] to crash into.
import * as THREE from 'three';
import { AIRFIELD, PLANE } from './config.js';
import { painted, joinAll, placed, box, ball, bar, skin } from './shape.js';

function hangar(C, x, z, ry, wall, door) {
  const { w, d, h } = C, list = [], arch = (k, zz, r = 1) => { const a = -Math.PI / 2 + (Math.PI * k) / 16; return [Math.sin(a) * (w / 2) * r, h * 0.42 + Math.cos(a) * h * 0.58 * r, zz]; };
  const ring = (zz, r) => { const p = [[w / 2 * r, 0, zz]]; for (let k = 16; k >= 0; k--) p.push(arch(k, zz, r)); p.push([-w / 2 * r, 0, zz]); return p; };
  const roof = skin([ring(d / 2 + 0.5, 1.03), ring(-d / 2, 1.03)].reverse(), { closed: false }); list.push(painted(roof, wall), painted(skin([ring(d / 2 + 0.5, 1.0), ring(-d / 2, 1.0)], { closed: false }), '#5c584f'));
  const back = ring(-d / 2 + 0.05, 1), face = new THREE.ShapeGeometry(new THREE.Shape(back.map((p) => new THREE.Vector2(p[0], p[1])))); list.push(painted(face.clone().translate(0, 0, -d / 2 + 0.05), '#4a4842'), painted(face.rotateY(Math.PI).translate(0, 0, -d / 2), wall));
  for (const q of [-1, 1]) list.push(painted(box(w * 0.17, h * 0.62, 0.35, [q * w * 0.41, h * 0.31, d / 2 + 0.1]), door)); // slid-open doors
  for (const zz of [-d / 4, 0, d / 4, d / 2 + 0.4]) for (let k = 0; k < 16; k++) list.push(painted(bar(arch(k, zz, 1.035), arch(k + 1, zz, 1.035), 0.16, 0.16, 5), '#c3beb2'));
  for (const g of list) placed(g, [x, 0, z], [0, ry, 0]); return list;
}
function controlTower(C, x, z, wall, trim) {
  const h = C.h, list = [painted(placed(new THREE.CylinderGeometry(2.3, 3.1, h, 8), [0, h / 2, 0]), '#c9c2b2'), painted(placed(new THREE.CylinderGeometry(2.4, 2.4, 0.5, 8), [0, h * 0.55, 0]), wall),
    painted(placed(new THREE.CylinderGeometry(4.1, 3, 0.9, 8), [0, h + 0.4, 0]), trim), painted(placed(new THREE.CylinderGeometry(3.9, 3.4, 2.5, 8), [0, h + 2.1, 0]), '#3d5663'), painted(placed(new THREE.CylinderGeometry(4.5, 4.4, 0.45, 8), [0, h + 3.55, 0]), wall), painted(placed(new THREE.ConeGeometry(4.2, 1.1, 8), [0, h + 4.3, 0]), wall), painted(bar([0, h + 4.6, 0], [0, h + 8, 0], 0.09, 0.05), '#8b8c92'), painted(ball(0.28, [0, h + 8, 0]), '#e4573d')];
  for (let i = 0; i < 8; i++) { const a = ((i + 0) / 8) * Math.PI * 2; list.push(painted(bar([Math.sin(a) * 3.42, h + 0.85, Math.cos(a) * 3.42], [Math.sin(a) * 3.93, h + 3.35, Math.cos(a) * 3.93], 0.12), trim)); }
  list.push(painted(box(7, 3.2, 6, [5.2, 1.6, 0]), '#c9c2b2'), painted(box(7.6, 0.4, 6.6, [5.2, 3.4, 0]), wall), painted(box(1.3, 2.2, 0.2, [5.2, 1.1, 3.05]), '#4a4842'));
  for (const q of [-2, 2]) list.push(painted(box(1.3, 1, 0.2, [5.2 + q, 1.9, 3.05]), '#3d5663')); for (const g of list) g.translate(x, 0, z); return list;
}
/** The runway's paint as flat boxes: [x, z, w, d]. Pure. */
export function runwayPaint(C = AIRFIELD) {
  const out = [], L = C.length / 2, W = C.width / 2;
  for (const q of [-1, 1]) { out.push([q * (W - 1.2), 0, 0.7, C.length - 16]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) out.push([s * (3.2 + i * 3.1), q * (L - 22), 1.7, 26]); for (const s of [-1, 1]) out.push([s * 6.5, q * (L - 120), 4, 34]); }
  for (let z = -L + 60; z <= L - 60; z += 28) out.push([0, z, 0.9, 15]); return out;
}
export function airfield({ at = { x: 0, y: 0, z: 0 }, paint = PLANE.colors.body, config = {} } = {}) {
  const C = { ...AIRFIELD, ...config }, A = C.apronAt, group = new THREE.Group(); group.name = 'airfield'; group.position.set(at.x, at.y, at.z);
  const flat = (w, d, x, z, y) => placed(new THREE.PlaneGeometry(w, d), [x, y, z], [-Math.PI / 2, 0, 0]);
  const ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), paintMat = ground.clone(); paintMat.polygonOffsetFactor = -4; paintMat.polygonOffsetUnits = -8;
  const slab = new THREE.Mesh(joinAll([painted(flat(C.width, C.length, 0, 0, C.lift), C.tarmac), painted(flat(A.w, A.d, A.x, A.z, C.lift), C.apron), painted(flat(Math.abs(A.x), 16, A.x / 2, A.z, C.lift - 0.01), C.apron)]), ground), lines = new THREE.Mesh(joinAll(runwayPaint(C).map(([x, z, w, d]) => painted(flat(w, d, x, z, C.lift + 0.02), C.paint))), paintMat);
  slab.receiveShadow = lines.receiveShadow = true; lines.renderOrder = 1; group.add(slab, lines);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), solids = [], H = C.hangar, back = A.x - A.w / 2 - H.d / 2 + 2, list = [];
  [-38, 0, 38].forEach((dz, i) => { list.push(...hangar(H, back, A.z + dz, Math.PI / 2, i === 1 ? paint : '#a9a493', i === 1 ? '#efe9da' : paint)); solids.push({ x: at.x + back, z: at.z + A.z + dz, r: H.w * 0.55, top: at.y + H.h + 1 }); });
  list.push(...controlTower(C.tower, A.x + 4, A.z + A.d / 2 + 16, paint, '#efe9da')); solids.push({ x: at.x + A.x + 4, z: at.z + A.z + A.d / 2 + 16, r: 5.5, top: at.y + C.tower.h + 6 });
  const mast = [28, 0, -A.z * 0.2 - C.length / 4]; list.push(painted(bar(mast, [mast[0], 7, mast[2]], 0.12, 0.08), '#efe9da'));
  const main = new THREE.Mesh(joinAll(list), material); main.castShadow = main.receiveShadow = true; group.add(main);
  // edge lights: one instanced draw that glows a little
  const spots = [], half = C.length / 2; for (let z = -half; z <= half + 1; z += C.lights.every) for (const q of [-1, 1]) spots.push([q * (C.width / 2 + 1), z, C.lights.color]);
  for (let i = -4; i <= 4; i++) spots.push([i * 3.6, -half - 3, C.lights.start], [i * 3.6, half + 3, C.lights.end]);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 8, 6), new THREE.MeshBasicMaterial(), spots.length), M = new THREE.Matrix4(), c = new THREE.Color(); spots.forEach(([x, z, k], i) => { lamps.setMatrixAt(i, M.makeTranslation(x, 0.35, z)); lamps.setColorAt(i, c.set(k)); }); lamps.frustumCulled = false; group.add(lamps);
  const sockAt = (k, t = 0) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = 0.62 - k * 0.075; return [Math.cos(a) * r, Math.sin(a) * r - k * k * 0.045, k * 0.85]; });
  const sock = new THREE.Mesh(painted(skin([5, 4, 3, 2, 1, 0].map((k) => sockAt(k)), { caps: false }), (x, y, z) => (Math.round(z / 0.85) % 2 ? '#efe9da' : '#e4573d')), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); sock.position.set(mast[0], 6.8, mast[2]); group.add(sock);
  return { group, solids, sock, config: C, update(t) { sock.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.22; sock.rotation.x = 0.12 + Math.sin(t * 2.3) * 0.07; }, dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}
