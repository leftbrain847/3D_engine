// Stand-in things for the motion gallery: enough shape to judge whether hands and feet meet what they should. Games use
// the real props (kits/). Held things sit where src/hands.js says a grip holds them.
import * as THREE from 'three';

const M = { wood: '#7a5233', steel: '#aeb2b5', iron: '#3a3a3c', white: '#e8e2d4', glass: '#5d7a55', brass: '#b98d3e', paper: '#e9e0c8', red: '#8d3b2e', dough: '#e5d2a8' };
const mats = {}, mat = (k) => (mats[k] ||= new THREE.MeshStandardMaterial({ color: M[k], roughness: k === 'steel' || k === 'brass' ? 0.35 : 0.75, metalness: k === 'steel' || k === 'brass' || k === 'iron' ? 0.7 : 0, side: THREE.DoubleSide }));
const mesh = (g, k, at = [0, 0, 0], rot = [0, 0, 0]) => { const m = new THREE.Mesh(g, mat(k)); m.position.set(...at); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; return m; };
const cyl = (r0, r1, h, k, at, rot, open = false) => mesh(new THREE.CylinderGeometry(r0, r1, h, 24, 1, open), k, at, rot), box = (w, h, d, k, at, rot) => mesh(new THREE.BoxGeometry(w, h, d), k, at, rot);
const group = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };

/** Things in a hand: +y runs along the grip, +z out of the palm. */
export const HELD = {
  spoon: () => group(cyl(0.004, 0.004, 0.16, 'steel', [0, 0.03, 0]), mesh(new THREE.SphereGeometry(0.018, 16, 8).scale(1, 1.5, 0.4), 'steel', [0, 0.125, 0])),
  ladle: () => group(cyl(0.006, 0.006, 0.34, 'wood', [0, -0.1, 0]), mesh(new THREE.SphereGeometry(0.028, 16, 8).scale(1, 1.4, 0.4), 'wood', [0, -0.29, 0])),
  knife: () => group(cyl(0.012, 0.012, 0.11, 'wood'), box(0.003, 0.2, 0.04, 'steel', [0, 0.155, -0.005])),
  fork: () => group(cyl(0.004, 0.004, 0.17, 'steel', [0, 0.04, 0]), box(0.02, 0.04, 0.003, 'steel', [0, 0.14, 0])),
  lid: () => group(cyl(0.012, 0.012, 0.03, 'iron'), cyl(0.05, 0.14, 0.03, 'steel', [0, 0, 0.05], [Math.PI / 2, 0, 0])),
  plate: () => group(cyl(0.12, 0.075, 0.018, 'white', [0, 0, 0.1], [Math.PI / 2, 0, 0])),
  bottle: () => group(cyl(0.037, 0.037, 0.19, 'glass', [0, -0.01, 0]), cyl(0.013, 0.035, 0.05, 'glass', [0, 0.11, 0]), cyl(0.013, 0.013, 0.07, 'glass', [0, 0.17, 0])),
  tray: () => group(cyl(0.2, 0.19, 0.012, 'steel')),
  cup: () => group(cyl(0.036, 0.03, 0.09, 'white')), glass: () => group(cyl(0.034, 0.028, 0.06, 'white', [0, 0.06, 0]), cyl(0.004, 0.004, 0.07, 'white'), cyl(0.03, 0.03, 0.004, 'white', [0, -0.036, 0])),
  cigar: () => group(cyl(0.008, 0.008, 0.12, 'wood', [0, 0.02, 0])), match: () => group(cyl(0.0015, 0.0015, 0.05, 'wood', [0, 0.02, 0])), pen: () => group(cyl(0.005, 0.003, 0.16, 'wood', [0, 0.02, 0])),
  cards: () => group(...[-24, -12, 0, 12, 24].map((d) => { const c = box(0.06, 0.09, 0.001, 'paper', [0, 0.04, 0]); const h = new THREE.Group(); h.add(c); h.rotation.z = (d * Math.PI) / 180; return h; })), card: () => group(box(0.06, 0.09, 0.001, 'paper', [0, 0.04, 0])),
  watch: () => group(cyl(0.024, 0.024, 0.008, 'brass', [0, 0, 0.012], [Math.PI / 2, 0, 0])), phone: () => group(cyl(0.012, 0.012, 0.2, 'iron'), cyl(0.032, 0.024, 0.04, 'iron', [0, 0.11, 0])), gavel: () => group(cyl(0.01, 0.01, 0.24, 'wood', [0, 0.07, 0]), cyl(0.032, 0.032, 0.09, 'wood', [0, 0.19, 0], [Math.PI / 2, 0, 0])),
  stamp: () => group(cyl(0.012, 0.018, 0.08, 'wood'), box(0.05, 0.015, 0.03, 'brass', [0, -0.045, 0])), key: () => group(cyl(0.004, 0.004, 0.08, 'iron', [0, 0.05, 0])), brush: () => group(box(0.05, 0.14, 0.03, 'wood')), cloth: () => group(box(0.1, 0.1, 0.012, 'white')), crate: () => group(box(0.4, 0.28, 0.3, 'wood')), receiver: () => group(cyl(0.012, 0.012, 0.12, 'iron'), cyl(0.026, 0.02, 0.04, 'iron', [0, 0.07, 0])),
  rifle_up: () => { const g = group(cyl(0.012, 0.014, 0.75, 'iron', [0, 0.72, 0]), box(0.035, 0.42, 0.06, 'wood', [0, 0.17, 0]), box(0.03, 0.4, 0.04, 'wood', [0, 0.54, 0])); return g; },
};
/** Things in both hands: their middle between the hands, x from right to left. */
export const HELD_BOTH = {
  pot: () => group(cyl(0.16, 0.15, 0.2, 'steel', [0, 0, 0.1])), broom: (d) => { const g = group(cyl(0.012, 0.012, 1.4, 'wood', [0, -0.3, 0]), box(0.3, 0.14, 0.05, 'dough', [0, -1.04, 0])); g.userData.along = true; void d; return g; },
  paper: () => group(box(0.42, 0.3, 0.002, 'paper', [0, 0.06, 0.01])), crate: () => group(box(0.42, 0.26, 0.32, 'wood', [0, 0.05, 0.12])), rifle: () => { const g = group(cyl(0.012, 0.014, 0.75, 'iron', [0, 0.3, 0]), box(0.035, 0.42, 0.06, 'wood', [0, -0.25, 0]), box(0.03, 0.4, 0.04, 'wood', [0, 0.12, 0])); g.userData.along = true; return g; },
};
const table = (y, z = 0.5, w = 1.1, d = 0.55) => group(box(w, 0.05, d, 'wood', [0, y - 0.025, z + 0.02]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.06, y - 0.05, 0.06, 'wood', [a * (w / 2 - 0.05), (y - 0.05) / 2, z + 0.02 + b * (d / 2 - 0.05)])));
const PROP = {
  pot: (y) => cyl(0.16, 0.15, 0.16, 'steel', [0, y + 0.08, 0.5], [0, 0, 0], true), board: (y) => box(0.4, 0.025, 0.28, 'dough', [0, y + 0.012, 0.42]), dough: (y) => mesh(new THREE.SphereGeometry(0.12, 20, 12).scale(1, 0.45, 0.8), 'dough', [0, y + 0.03, 0.47]), sink: (y) => box(0.6, 0.02, 0.4, 'steel', [0, y + 0.005, 0.45]),
  plate: (y) => cyl(0.13, 0.08, 0.02, 'white', [0, y + 0.01, 0.43]), goblet: (y) => cyl(0.034, 0.028, 0.12, 'white', [-0.02, y + 0.06, 0.62]), oven: () => box(0.8, 0.85, 0.5, 'iron', [0, 0.43, 0.82]),
};
/** What stands round an act: a table, what is on it, a seat, a wall, steps. */
export function actStage(a) {
  const g = new THREE.Group(); if (!a) return g; const seated = a.seat != null;
  if (a.table) g.add(table(a.table, a.tableZ ?? (seated ? 0.62 : 0.52))); if (a.prop && PROP[a.prop]) g.add(PROP[a.prop](a.table ?? 0));
  if (seated) g.add(box(0.42, 0.04, 0.42, 'wood', [0, a.seat - 0.02, -0.08]), box(0.42, 0.5, 0.03, 'wood', [0, a.seat + 0.3, -0.31]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.04, a.seat, 0.04, 'wood', [x * 0.18, a.seat / 2, -0.08 + z * 0.18])));
  for (const [w, h, d, x, y, z, k] of a.blocks || []) g.add(box(w, h, d, k || 'wood', [x, y, z]));
  return g;
}
/** Hang an act's held things on a figure with hands. -> { update(), dispose() } */
export function holdThings(fig, a) {
  const made = [], h = fig.hands; if (!h || !a?.held) return { update() {}, dispose() {} };
  for (const s of ['left', 'right']) { const n = a.held[s], at = n && h.hold(s, a.grips?.[s]); if (!n) continue; const o = HELD[n](), b = h.bone(s); if (at) { o.position.copy(at.position); o.quaternion.copy(at.quaternion); } else { const F = h.sides[s].J.frame, i = h.sides[s].hqi; o.position.copy(F.y.clone().multiplyScalar(0.09).addScaledVector(F.z, 0.03)).applyQuaternion(i); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F.z.clone().applyQuaternion(i)); } b.add(o); made.push(o); }
  let both = null; if (a.held.both) { both = HELD_BOTH[a.held.both](); fig.root.add(both); made.push(both); }
  const L = new THREE.Vector3(), R = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const inHand = (s, v) => { const at = h.hold(s, a.grips?.[s]); return at ? h.bone(s).localToWorld(v.copy(at.position)) : h.bone(s).getWorldPosition(v); };
  return { update() { if (!both) return; fig.root.worldToLocal(inHand('left', L)); fig.root.worldToLocal(inHand('right', R)); both.position.copy(L).add(R).multiplyScalar(0.5); x.subVectors(L, R).normalize(); if (both.userData.along) { y.copy(R).sub(L).normalize(); if (a.held.both === 'rifle') y.negate(); both.quaternion.setFromUnitVectors(z.set(0, 1, 0), y); } else { z.set(0, 0, 1).addScaledVector(x, -x.z).normalize(); y.crossVectors(z, x); both.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); } }, dispose() { for (const o of made) o.removeFromParent(); } };
}
