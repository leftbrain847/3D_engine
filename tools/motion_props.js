// Stand-in things for the motion gallery: enough shape to judge whether hands and feet meet what they should. Games use
// the real props (kits/). Held things sit where src/hands.js says a grip holds them.
import * as THREE from 'three';
import { shapePen } from '../src/shape_pen.js';
import { heldThing } from '../kits/street_1924/held.js';

const M = { wood: '#7a5233', steel: '#aeb2b5', iron: '#3a3a3c', white: '#e8e2d4', glass: '#5d7a55', brass: '#b98d3e', paper: '#e9e0c8', red: '#8d3b2e', lace: '#2b1c12', salt: '#f7f4ea', rag: '#5f7f98', dough: '#e5d2a8' };
const mats = {}, mat = (k) => (mats[k] ||= new THREE.MeshStandardMaterial({ color: M[k], roughness: k === 'steel' || k === 'brass' ? 0.35 : 0.75, metalness: k === 'steel' || k === 'brass' || k === 'iron' ? 0.7 : 0, side: THREE.DoubleSide }));
const mesh = (g, k, at = [0, 0, 0], rot = [0, 0, 0]) => { const m = new THREE.Mesh(g, mat(k)); m.position.set(...at); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; return m; };
const cyl = (r0, r1, h, k, at, rot, open = false) => mesh(new THREE.CylinderGeometry(r0, r1, h, 24, 1, open), k, at, rot), box = (w, h, d, k, at, rot) => mesh(new THREE.BoxGeometry(w, h, d), k, at, rot);
const group = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };

/** Things in a hand: +y runs along the grip, +z out of the palm. */
export const HELD = {
  spoon: () => group(cyl(0.004, 0.004, 0.16, 'steel', [0, 0.03, 0]), mesh(new THREE.SphereGeometry(0.018, 16, 8).scale(1, 1.5, 0.4), 'steel', [0, 0.125, 0])),
  ladle: () => group(cyl(0.006, 0.006, 0.34, 'wood', [0, -0.1, 0]), mesh(new THREE.SphereGeometry(0.028, 16, 8).scale(1, 1.4, 0.4), 'wood', [0, -0.29, 0])),
  knife: () => group(cyl(0.012, 0.012, 0.11, 'wood'), box(0.042, 0.2, 0.003, 'steel', [-0.012, 0.155, 0])),
  table_knife: () => group(cyl(0.008, 0.008, 0.1, 'steel'), box(0.018, 0.12, 0.002, 'steel', [-0.004, 0.11, 0])), fork: () => group(cyl(0.004, 0.004, 0.17, 'steel', [0, 0.04, 0]), box(0.02, 0.04, 0.003, 'steel', [0, 0.14, 0])),
  lid: () => group(cyl(0.012, 0.012, 0.03, 'iron'), cyl(0.05, 0.14, 0.03, 'steel', [0, 0, 0.05], [Math.PI / 2, 0, 0])),
  plate: () => group(cyl(0.12, 0.075, 0.018, 'dough', [0, 0.115, 0], [-Math.PI / 2, 0, 0])),
  bottle: () => group(cyl(0.037, 0.037, 0.19, 'glass', [0, -0.01, 0]), cyl(0.013, 0.035, 0.05, 'glass', [0, 0.11, 0]), cyl(0.013, 0.013, 0.07, 'glass', [0, 0.17, 0])),
  tray: () => group(cyl(0.2, 0.19, 0.012, 'steel', [0, 0.014, 0])),
  cup: () => group(cyl(0.036, 0.03, 0.09, 'white')), glass: () => group(cyl(0.034, 0.028, 0.06, 'white', [0, 0.06, 0]), cyl(0.004, 0.004, 0.07, 'white'), cyl(0.03, 0.03, 0.004, 'white', [0, -0.036, 0])),
  cigar: () => group(cyl(0.0095, 0.0095, 0.13, 'wood', [0, 0.02, 0])), match: () => group(cyl(0.002, 0.002, 0.06, 'dough', [0, 0.03, 0]), mesh(new THREE.SphereGeometry(0.006, 10, 8).scale(1, 2.2, 1), 'red', [0, 0.068, 0])), pen: () => group(cyl(0.005, 0.003, 0.16, 'wood', [0, 0.02, 0])),
  lace: () => group(cyl(0.003, 0.003, 0.15, 'red', [0, 0.065, 0])),
  envelope: () => group(box(0.11, 0.22, 0.004, 'paper', [0, 0.09, 0])),
  cards: () => group(...[-24, -12, 0, 12, 24].map((d) => { const c = box(0.06, 0.09, 0.001, 'paper', [0, 0.04, 0]); const h = new THREE.Group(); h.add(c); h.rotation.z = (d * Math.PI) / 180; return h; })), card: () => group(box(0.06, 0.09, 0.001, 'paper', [0, 0.04, 0])),
  watch: () => group(cyl(0.024, 0.024, 0.008, 'brass', [0, 0, 0.012], [Math.PI / 2, 0, 0])), phone: () => group(cyl(0.012, 0.012, 0.2, 'iron'), cyl(0.032, 0.024, 0.04, 'iron', [0, 0.11, 0])), gavel: () => group(cyl(0.01, 0.01, 0.24, 'wood', [0, 0.07, 0]), cyl(0.032, 0.032, 0.09, 'wood', [0, 0.19, 0], [0, 0, Math.PI / 2])),
  stamp: () => group(cyl(0.014, 0.014, 0.1, 'wood', [0, 0.005, 0]), mesh(new THREE.SphereGeometry(0.024, 16, 12), 'red', [0, 0.066, 0]), box(0.07, 0.022, 0.045, 'brass', [0, -0.049, 0])), key: () => group(cyl(0.006, 0.006, 0.12, 'brass', [0, 0.04, 0]), mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 20), 'brass', [0, -0.045, 0]), box(0.022, 0.018, 0.004, 'brass', [0.012, 0.08, 0])), brush: () => group(box(0.055, 0.15, 0.03, 'wood', [0, 0, 0.0]), box(0.05, 0.14, 0.03, 'dough', [0, 0, 0.03])), crate: () => group(box(0.4, 0.28, 0.3, 'wood')), receiver: () => group(cyl(0.012, 0.012, 0.12, 'iron'), cyl(0.026, 0.02, 0.04, 'iron', [0, 0.07, 0])),
  rifle_up: () => { const g = group(cyl(0.012, 0.014, 0.75, 'iron', [0, 0.72, 0]), box(0.035, 0.42, 0.06, 'wood', [0, 0.17, 0]), box(0.03, 0.4, 0.04, 'wood', [0, 0.54, 0])); return g; },
};
/** Things in both hands: their middle between the hands, x from right to left. */
export const HELD_BOTH = {
  pot: () => group(cyl(0.16, 0.15, 0.2, 'steel', [0, 0, 0.02]), ...[-1, 1].map((k) => mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 20), 'iron', [k * 0.165, 0, 0.02], [Math.PI / 2, 0, 0]))), broom: (d) => { const g = group(cyl(0.012, 0.012, 1.4, 'wood', [0, -0.3, 0]), box(0.3, 0.14, 0.05, 'dough', [0, -1.04, 0])); g.userData.along = true; void d; return g; },
  laces: () => { // from the knot on his left shoe to each hand, slack in the middle
    const g = group(...[0, 1].map(() => mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), 12, 0.0028, 6), 'lace')), ...[-1, 1].map((k) => mesh(new THREE.TorusGeometry(0.016, 0.0026, 6, 16).scale(1.5, 1, 1), 'lace', [0.13 + k * 0.024, 0.112, 0.385], [-1.1, 0, k * 0.35]))), K = new THREE.Vector3(0.13, 0.11, 0.385);
    g.userData.place = (L, R) => { g.visible = Math.max(L.distanceTo(K), R.distanceTo(K)) < 0.24; [R, L].forEach((to, i) => { const p = g.children[i].geometry.attributes.position, b = (g.children[i].userData.rest ??= p.array.slice()); for (let v = 0; v < p.count; v++) { const u = b[v * 3 + 1]; p.setXYZ(v, K.x + (to.x - K.x) * u + b[v * 3], K.y + (to.y - K.y) * u - 0.05 * u * (1 - u) + b[v * 3 + 2], K.z + (to.z - K.z) * u + b[v * 3 + 2]); } p.needsUpdate = true; g.children[i].frustumCulled = false; }); }; return g; },
  paper: () => group(box(0.5, 0.32, 0.002, 'paper', [0, 0.07, 0.004])), crate: () => group(box(0.42, 0.26, 0.32, 'wood', [0, 0.05, 0.12])), rifle: () => { const g = group(cyl(0.012, 0.014, 0.75, 'iron', [0, 0.3, 0]), box(0.035, 0.42, 0.06, 'wood', [0, -0.25, 0]), box(0.03, 0.4, 0.04, 'wood', [0, 0.12, 0])); g.userData.along = true; return g; },
};
const table = (y, z = 0.5, w = 1.1, d = 0.55) => group(box(w, 0.05, d, 'wood', [0, y - 0.025, z + 0.02]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.06, y - 0.05, 0.06, 'wood', [a * (w / 2 - 0.05), (y - 0.05) / 2, z + 0.02 + b * (d / 2 - 0.05)])));
const PROP = {
  pot: (y) => cyl(0.16, 0.15, 0.16, 'steel', [0, y + 0.08, 0.5], [0, 0, 0], true), board: (y) => group(box(0.42, 0.025, 0.26, 'dough', [0.03, y + 0.012, 0.46]), cyl(0.016, 0.011, 0.16, 'red', [0.13, y + 0.04, 0.47], [0, 0, Math.PI / 2]), ...[0, 1, 2, 3].map((k) => cyl(0.013, 0.013, 0.006, 'red', [-0.03 - k * 0.02, y + 0.029, 0.47 + (k % 2) * 0.02]))), dough: (y) => mesh(new THREE.SphereGeometry(0.12, 20, 12).scale(1.2, 0.42, 0.95), 'dough', [0, y + 0.012, 0.47]), sink: (y) => box(0.6, 0.02, 0.4, 'steel', [0, y + 0.005, 0.45]),
  brazier: () => group(cyl(0.2, 0.14, 0.2, 'iron', [0, 0.68, 0.62], [0, 0, 0], true), mesh(new THREE.SphereGeometry(0.17, 16, 8).scale(1, 0.35, 1), 'red', [0, 0.72, 0.62]), ...[0, 1, 2].map((k) => cyl(0.012, 0.012, 0.62, 'iron', [Math.cos(k * 2.1) * 0.13, 0.31, 0.62 + Math.sin(k * 2.1) * 0.13]))),
  shoe_box: () => group(box(0.16, 0.2, 0.3, 'wood', [0.04, 0.1, 0.52]), mesh(new THREE.SphereGeometry(0.05, 16, 10).scale(1, 0.8, 2.7), 'iron', [0.04, 0.25, 0.52]), cyl(0.045, 0.05, 0.12, 'iron', [0.04, 0.3, 0.6])),
  door: () => { // pushed away from him, on the hinge of src/acts_everyday.js DOOR
    const H = [0.42, 0.58], g = group(box(0.1, 2.15, 0.16, 'white', [H[0] + 0.05, 1.07, H[1] + 0.03]), box(0.1, 2.15, 0.16, 'white', [H[0] - 0.89, 1.07, H[1] + 0.03]), box(1.04, 0.1, 0.16, 'white', [H[0] - 0.42, 2.1, H[1] + 0.03])), d = group(box(0.83, 2.04, 0.04, 'wood', [-0.415, 1.02, 0.02]), mesh(new THREE.SphereGeometry(0.03, 16, 12), 'brass', [-0.72, 1.02, -0.06]), cyl(0.01, 0.01, 0.06, 'brass', [-0.72, 1.02, -0.02], [Math.PI / 2, 0, 0])); d.position.set(H[0], 0, H[1]); g.add(d);
    g.userData.follow = (fig, t, a) => { if (!a.opens) return; if (t < (a.ajar ? 0.7 : a.opens[0])) d.rotation.y = (a.ajar || 0) * Math.PI / 180; else if (t <= a.opens[1]) { const p = fig.hands?.hold('right', 'cup'), v = p ? fig.root.worldToLocal(fig.hands.bone('right').localToWorld(p.position.clone())) : null; if (v) d.rotation.y = Math.max(0, Math.atan2(v.z - H[1], H[0] - v.x) + 0.083); } else if (a.ajar) d.rotation.y = 0; }; return g; },
  papers: (y) => group(...[-0.08, 0.13].map((x, i) => box(0.2, 0.012 - i * 0.004, 0.28, 'paper', [x, y + 0.006, 0.44], [0, i * 0.12 - 0.04, 0]))), block: (y) => cyl(0.07, 0.08, 0.03, 'wood', [-0.1, y + 0.015, 0.5]), key_set: (y) => group(box(0.12, 0.02, 0.16, 'wood', [-0.1, y + 0.01, 0.47]), box(0.012, 0.008, 0.12, 'brass', [-0.1, y + 0.034, 0.47]), cyl(0.014, 0.014, 0.012, 'iron', [-0.1, y + 0.044, 0.42])),
  plate_pan: (y) => group(cyl(0.13, 0.08, 0.02, 'white', [0.07, y + 0.01, 0.45]), cyl(0.13, 0.12, 0.06, 'iron', [-0.21, y + 0.03, 0.47], [0, 0, 0], true)), plate: (y) => cyl(0.13, 0.08, 0.02, 'white', [0, y + 0.01, 0.43]), goblet: (y) => { const g = HELD.glass(); g.position.set(0.07, y + 0.038, 0.5); return g; }, oven: () => { // the door follows his hand while he has hold of it
    const g = group(box(0.9, 0.42, 0.55, 'iron', [0, 0.21, 0.9]), box(0.9, 0.2, 0.55, 'iron', [0, 1.02, 0.9]), box(0.18, 0.5, 0.55, 'iron', [-0.36, 0.67, 0.9]), box(0.15, 0.5, 0.55, 'iron', [0.375, 0.67, 0.9]), box(0.6, 0.5, 0.05, 'iron', [0, 0.67, 1.15])), d = group(box(0.48, 0.5, 0.03, 'iron', [-0.24, 0.67, 0]), cyl(0.012, 0.012, 0.2, 'brass', [-0.44, 0.84, -0.04])); d.position.set(0.3, 0, 0.61); g.add(d);
    g.userData.follow = (fig, t, a) => { if (t < a.opens[0]) d.rotation.y = 0; else if (t <= a.opens[1]) { const p = fig.hands?.hold('right', 'handle'), v = p ? fig.root.worldToLocal(fig.hands.bone('right').localToWorld(p.position.clone())) : null; if (v) d.rotation.y = -Math.max(0, Math.atan2(0.61 - v.z, 0.3 - v.x) - 0.09); } }; return g; },
};
/** A held thing by name: the 1924 kit's own, a stand-in where it has none. */
const RAG = () => { const r = new THREE.SphereGeometry(1, 28, 18), p = r.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.12 * Math.sin(x * 7 + y * 3) + 0.1 * Math.sin(y * 9 - x * 4); p.setXYZ(i, x * 0.062 * k, y * 0.088 * k, z * 0.02 * (1 + 0.35 * Math.sin(x * 9 + y * 8))); } r.computeVertexNormals(); return mesh(r, 'rag'); };
const thing = (n) => n === 'cloth' ? group(RAG()) : heldThing(THREE, shapePen(1), n) ?? HELD[n]();
/** Grains that fall from his right hand into the pot. */
function falling(g) {
  const N = 40, d = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0028), mat('salt'), N), M = new THREE.Matrix4(), v = new THREE.Vector3(); d.frustumCulled = false; g.add(d);
  g.userData.follow = (fig, t, name) => { const on = name.endsWith('_loop'), h = fig.hands?.hold('right', 'pinch'); d.visible = on && !!h; if (!d.visible) return; const p = d.userData.from ??= Array.from({ length: N }, () => new THREE.Vector3(0, -9, 0)); for (let i = 0; i < N; i++) { const u = (t * 2.4 + i / N) % 1; if (u < (d.userData.last?.[i] ?? 1)) p[i].copy(g.worldToLocal(fig.hands.bone('right').localToWorld(v.copy(h.position)))); (d.userData.last ??= [])[i] = u; d.setMatrixAt(i, M.makeTranslation(p[i].x + Math.sin(i * 9) * 0.02 * u, p[i].y - 0.36 * u * u, p[i].z + Math.cos(i * 5) * 0.02 * u)); } d.instanceMatrix.needsUpdate = true; };
}
/** What stands round an act: a table, what is on it, a seat, a wall, steps. */
export function actStage(a) {
  const g = new THREE.Group(); if (!a) return g; const seated = a.seat != null;
  if (a.rest) { const o = thing(a.held.right); o.position.set(...a.rest); if (a.lies) { const y = new THREE.Vector3(...a.lies).normalize(), x = new THREE.Vector3(0, 1, 0).addScaledVector(y, -y.y).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); } g.add(o); g.userData.follow = (fig, t) => { o.visible = (a.keep !== 'start' && t < a.once[1][0]) || (a.keep !== 'end' && t > a.once.at(-2)[0]); }; }
  if (a.table) g.add(table(a.table, a.tableZ ?? (seated ? 0.62 : 0.52))); if (a.prop && PROP[a.prop]) { const p = PROP[a.prop](a.table ?? 0); g.add(p); if (p.userData.follow) g.userData.follow = (fig, t) => p.userData.follow(fig, t, a); }
  if (a.name === 'season') falling(g);
  if (seated) g.add(box(0.42, 0.04, 0.42, 'wood', [0, a.seat - 0.02, -0.08]), box(0.42, 0.5, 0.03, 'wood', [0, a.seat + 0.3, -0.31]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.04, a.seat, 0.04, 'wood', [x * 0.18, a.seat / 2, -0.08 + z * 0.18])));
  if (a.rungs) { // the ladder runs down past him as he climbs, as the ground does under a walk
    const L = new THREE.Group(), R = a.rungs; for (let i = -6; i < 14; i++) L.add(cyl(0.014, 0.014, 0.44, 'wood', [0, i * R.gap + 0.02, R.z], [0, 0, Math.PI / 2])); for (const k of [-1, 1]) L.add(box(0.04, 6, 0.06, 'wood', [k * 0.23, 1.2, R.z]));
    g.add(L); g.userData.follow = (fig, t, name) => { const u = Math.max(0, name === a.name ? 0 : t - (a.in ?? 0.7)); L.position.y = -((u * a.pace[1]) % R.gap) + 0.466 - R.gap; };
  }
  if (a.treads) { const L = new THREE.Group(); while (g.children.length) L.add(g.children[0]); for (const [w, h, d, x, y, z, k] of a.blocks) L.add(box(w, h, d, k, [x, y, z])); g.add(L); g.userData.follow = (fig, t, name) => { const u = Math.max(0, name === a.name ? 0 : t - (a.in ?? 0.7)), z = (u * a.pace[0]) % a.treads.run; L.position.set(0, (a.treads.front - z) * (a.treads.rise / a.treads.run) * a.slope, a.treads.at - z); }; return g; }
  for (const [w, h, d, x, y, z, k] of a.blocks || []) g.add(box(w, h, d, k || 'wood', [x, y, z]));
  return g;
}
/** Hang an act's held things on a figure with hands. -> { update(), dispose() } */
export function holdThings(fig, a) {
  // a thing is in the hand once the hand has gone for it, and gone when the hand lets go
  const first = a?.once?.find(([t, o]) => t > 0 && (o.handR || o.handL)), last = a?.once?.at(-1), inT = a?.in ?? 0.7, outT = a?.out ?? 0.6;
  const seen = (action, t) => a?.rest ? (a.keep === 'start' || t >= a.once[1][0]) && (a.keep === 'end' || t <= a.once.at(-2)[0]) : a?.shows ? t >= a.shows[0] && t <= a.shows[1] : (!action || !a ? true : a.once ? !first || (t > first[0] * 0.7 && t < last[0] - (last[0] - (a.once.at(-2)?.[0] ?? 0)) * 0.4) : action === a.name ? t > inT * 0.6 : action === `${a.name}_out` ? t < outT * 0.4 : true);
  const made = [], h = fig.hands; if (!h || !a?.held) return { update() {}, dispose() {} };
  for (const s of ['left', 'right']) { const n = a.held[s], at = n && h.hold(s, a.grips?.[s]); if (!n) continue; const o = thing(n), b = h.bone(s);
 if (at) { o.position.copy(at.position); o.quaternion.copy(at.quaternion); } else { const F = h.sides[s].J.frame, i = h.sides[s].hqi; o.position.copy(F.y.clone().multiplyScalar(0.09).addScaledVector(F.z, 0.03)).applyQuaternion(i); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F.z.clone().applyQuaternion(i)); } if (a.roll?.[s]) o.rotateY(a.roll[s] * Math.PI / 180); b.add(o); made.push(o); }
  let both = null; if (a.held.both) { both = HELD_BOTH[a.held.both](); fig.root.add(both); made.push(both); }
  const L = new THREE.Vector3(), R = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const inHand = (s, v) => { const at = h.hold(s, a.grips?.[s]); return at ? h.bone(s).localToWorld(v.copy(at.position)) : h.bone(s).getWorldPosition(v); };
  return { update(action, t = 0) { const on = seen(action, t); for (const o of made) o.visible = on; if (!both) return; fig.root.worldToLocal(inHand('left', L)); fig.root.worldToLocal(inHand('right', R)); if (both.userData.place) return both.userData.place(L, R); both.position.copy(L).add(R).multiplyScalar(0.5); x.subVectors(L, R).normalize(); if (both.userData.along) { y.copy(R).sub(L).normalize(); if (a.held.both === 'rifle') y.negate(); both.quaternion.setFromUnitVectors(z.set(0, 1, 0), y); } else { z.set(0, 0, 1).addScaledVector(x, -x.z).normalize(); y.crossVectors(z, x); both.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); } }, dispose() { for (const o of made) o.removeFromParent(); } };
}
