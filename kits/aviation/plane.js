// A toy propeller plane with an open cockpit you can sit in: turning propeller, moving ailerons, elevator and rudder, a
// pilot, and a dash whose dials read what the game says.
//   const plane = toyPlane({ body: '#2f6fde' }); scene.add(plane.group);
//   plane.group.position.set(x, y + PLANE.gear, z);                         // on its wheels
//   plane.update(dt, { rpm: 0..1, aileron, elevator, rudder: -1..1 });      // right, nose up and right are positive
//   plane.inside(true);                                                     // first person: hides the pilot, shows the dash
//   plane.dash({ speed, alt, pitch, roll, heading, rpm });                  // km/h, m, radians
import * as THREE from 'three';
import { PLANE } from './config.js';
import { painted, paintedFaces, joinAll, placed, box, ball, bar, skin, wingSlab } from './shape.js';

const mix = (a, b, t) => a + (b - a) * t;
/** The fuselage's half width, top and bottom at z. */
export function hullAt(z, H = PLANE.hull) {
  let k = 0; while (k < H.length - 2 && H[k + 1][0] > z) k++;
  const a = H[k], b = H[k + 1], t = Math.max(0, Math.min(1, (a[0] - z) / (a[0] - b[0]))); return { w: mix(a[1], b[1], t), top: mix(a[2], b[2], t), low: mix(a[3], b[3], t), n: mix(a[4], b[4], t) };
}
const hullPoint = (z, ang, grow = 0) => { // ang from straight up, toward +x
  const q = hullAt(z), s = Math.sin(ang), c = Math.cos(ang), mid = (q.top + q.low) / 2, e = 2 / q.n;
  return [Math.sign(s) * Math.abs(s) ** e * (q.w + grow), mid + Math.sign(c) * Math.abs(c) ** e * ((q.top - q.low) / 2 + grow), z];
};
const wingAt = (W, side = 1) => (s) => ({ x: side * mix(W.at[0], W.tip, s), y: W.at[1] + (W.rise ?? 0) * s, lead: W.at[2] + W.chord[0] * 0.5 + (W.sweep ?? 0) * s - (W.chord[0] - W.chord[1]) * 0.35 * s, chord: mix(W.chord[0], W.chord[1], s), thick: W.thick * 2 * mix(1, 0.72, s) });

function hull(C) {
  const [z0, z1] = C.cockpit.z, n = C.hullSides, zs = new Set(C.hull.map((r) => r[0])); zs.add(z0); zs.add(z1);
  for (let k = 1; k < 5; k++) zs.add(mix(z0, z1, k / 5));
  const list = [...zs].sort((a, b) => b - a), half = C.cockpit.half, angles = [];
  // points round the hull, with one exactly on each edge of the cockpit
  for (let i = 0; i <= 6; i++) angles.push(-half + (2 * half * i) / 6);
  for (let i = 1; i < n - 6; i++) angles.push(half + ((2 * Math.PI - 2 * half) * i) / (n - 6));
  C.hullPoints = list.length * n;
  // the nose comes first, so rings run clockwise from the front
  return skin(list.map((z) => angles.map((a) => hullPoint(z, a))), { skip: (k, i) => i < 6 && list[k] <= z1 + 1e-6 && list[k + 1] >= z0 - 1e-6 });
}
function finSlab(F, f0, f1) { // a wing slab stood on end
  const g = wingSlab(wingAt({ at: [0, 0, F.at[1]], tip: F.h, chord: F.chord, thick: F.thick, sweep: -0.35 }), { f0, f1 });
  return g.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).translate(0, F.at[0], 0);
}

function dashboard(C, material) {
  const D = C.dash, canvas = typeof document === 'undefined' ? null : document.createElement('canvas'), group = new THREE.Group(); group.name = 'dash';
  const back = new THREE.Mesh(joinAll([painted(box(D.w + 0.08, D.h + 0.06, 0.05, [0, 0, 0.03]), C.colors.dark)]), material); group.add(back);
  group.position.set(0, D.y - D.h / 2, D.z); group.rotation.x = D.tilt;
  if (!canvas) return { group, draw() {}, dispose() { back.geometry.dispose(); } };
  [canvas.width, canvas.height] = D.px;
  const x = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.h), new THREE.MeshBasicMaterial({ map: texture })); face.rotation.y = Math.PI; group.add(face);
  const [W, H] = D.px, cy = H * 0.5, R = H * 0.4, font = (px) => `700 ${px}px system-ui, sans-serif`;
  const dial = (cx, r, name, value, ticks, turn) => {
    x.fillStyle = '#12161b'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#8b8c92'; x.stroke();
    x.strokeStyle = '#f4f6f3'; x.lineWidth = 3; x.fillStyle = '#f4f6f3'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= ticks; i++) { const a = -2.36 + (4.72 * i) / ticks, s = Math.sin(a), c = -Math.cos(a); x.beginPath(); x.moveTo(cx + s * r * 0.92, cy + c * r * 0.92); x.lineTo(cx + s * r * 0.76, cy + c * r * 0.76); x.stroke(); }
    const a = -2.36 + 4.72 * Math.max(0, Math.min(1, turn)); x.strokeStyle = '#e9b22c'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * r * 0.7, cy - Math.cos(a) * r * 0.7); x.stroke(); x.lineCap = 'butt';
    x.fillStyle = '#f4f6f3'; x.font = font(r * 0.34); x.fillText(value, cx, cy + r * 0.42); x.font = font(r * 0.2); x.fillText(name, cx, cy + r * 0.72);
  };
  return {
    group, canvas,
    draw({ speed = 0, alt = 0, pitch = 0, roll = 0, heading = 0, rpm = 0 }) {
      x.fillStyle = '#2b2622'; x.fillRect(0, 0, W, H);
      dial(W * 0.18, R * 0.94, 'KM/H', String(Math.round(speed)), 8, speed / 400);
      // the little horizon: sky over ground, turned and slid
      const cx = W * 0.5; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.translate(cx, cy); x.rotate(-roll); const y = Math.max(-R * 0.85, Math.min(R * 0.85, pitch * R * 1.5));
      x.fillStyle = '#5b9cc4'; x.fillRect(-R * 2, -R * 3, R * 4, R * 3 + y); x.fillStyle = '#7d6a49'; x.fillRect(-R * 2, y, R * 4, R * 3); x.fillStyle = '#f4f6f3'; x.fillRect(-R * 2, y - 2, R * 4, 4); x.restore();
      x.strokeStyle = '#8b8c92'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.strokeStyle = '#e9b22c'; x.lineWidth = 7; x.beginPath(); x.moveTo(cx - R * 0.6, cy); x.lineTo(cx - R * 0.2, cy); x.lineTo(cx, cy + R * 0.16); x.lineTo(cx + R * 0.2, cy); x.lineTo(cx + R * 0.6, cy); x.stroke();
      dial(W * 0.82, R * 0.94, 'METRES', String(Math.max(0, Math.round(alt))), 10, (alt % 1000) / 1000);
      const deg = ((Math.round(heading * 57.29578) % 360) + 360) % 360, names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      x.fillStyle = '#12161b'; x.fillRect(cx - R * 0.5, cy + R * 0.72, R, R * 0.42); x.fillStyle = '#f4f6f3'; x.font = font(R * 0.3); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${names[Math.round(deg / 45) % 8]} ${deg}`, cx, cy + R * 0.94);
      for (const q of [-1, 1]) { x.fillStyle = '#12161b'; x.fillRect(cx + q * R * 1.22 - 7, cy - R * 0.8, 14, R * 1.6); x.fillStyle = '#e9b22c'; x.fillRect(cx + q * R * 1.22 - 7, cy + R * 0.8 - R * 1.6 * rpm, 14, R * 1.6 * rpm); } // power
      texture.needsUpdate = true;
    },
    dispose() { back.geometry.dispose(); face.geometry.dispose(); face.material.dispose(); texture.dispose(); },
  };
}

export function toyPlane(colors = {}, config = {}) {
  const C = { ...PLANE, ...config, colors: { ...PLANE.colors, ...colors } }, K = C.colors, W = C.wing, T = C.tail, F = C.fin, group = new THREE.Group(); group.name = 'toy_plane';
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...C.finish }), both = new THREE.MeshStandardMaterial({ vertexColors: true, ...C.finish, side: THREE.DoubleSide });
  const mesh = (list, mat = material, parent = group) => { const m = new THREE.Mesh(joinAll(list), mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // the body: hull with a cream flash down each side, a metal cowl ring, wings, tail and undercarriage in one draw
  const body = [paintedFaces(hull(C), (x, y, z, ids) => { const n = C.hullSides, cap = ids.some((q) => q >= C.hullPoints), at = ids.map((q) => q % n), i = Math.max(...at) - Math.min(...at) > 1 ? n - 1 : Math.min(...at); return z > 2.75 || cap ? K.metal : C.stripe.includes(i) || C.stripe.includes(n + 5 - i) ? K.trim : K.body; })];
  const wingPaint = (x) => (Math.abs(x) > W.tip * 0.84 ? K.trim : K.body), s = (x) => (x - W.at[0]) / (W.tip - W.at[0]), [a0, a1] = W.aileron.map(s);
  for (const mirror of [false, true]) {
    const w = wingAt(W);
    body.push(paintedFaces(wingSlab(w, { f1: W.hinge, mirror, along: 14 }), wingPaint), paintedFaces(wingSlab(w, { s1: a0, f0: W.hinge, mirror, across: 3, along: 4 }), () => K.body), paintedFaces(wingSlab(w, { s0: a1, f0: W.hinge, mirror, across: 3, along: 4 }), wingPaint));
    body.push(paintedFaces(wingSlab(wingAt(T), { f1: T.hinge, mirror }), (x) => (Math.abs(x) > T.tip * 0.8 ? K.trim : K.body)));
    const q = mirror ? -1 : 1; // undercarriage leg, spat and wheel
    body.push(painted(bar([q * 0.62, -0.5, 0.2], [q * 1.25, -1.12, 0.12], 0.085, 0.06), K.trim), painted(ball(0.36, [q * 1.27, -1.06, 0.08], [0.46, 0.72, 1.35]), K.body), painted(placed(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 18), [q * 1.27, -C.gear + 0.26, 0.1], [0, 0, Math.PI / 2]), K.tyre));
    for (let i = 0; i < 3; i++) body.push(painted(bar([q * (0.62 - i * 0.02), -0.16 - i * 0.16, 2.45], [q * (0.76 - i * 0.02), -0.2 - i * 0.17, 2.18], 0.05), K.metal)); // exhaust stubs
  }
  body.push(painted(bar([0, -0.5, 2.1], [0, -1.18, 2.16], 0.075, 0.06), K.trim), painted(placed(new THREE.CylinderGeometry(0.24, 0.24, 0.15, 18), [0, -C.gear + 0.24, 2.18], [0, 0, Math.PI / 2]), K.tyre), painted(ball(0.32, [0, -1.12, 2.16], [0.42, 0.7, 1.25]), K.body));
  body.push(paintedFaces(finSlab(F, 0, F.hinge), (x, y) => (y > F.at[0] + F.h * 0.72 ? K.trim : K.body)));
  // the cockpit: a padded rim, seat back and windscreen frame
  const [z0, z1] = C.cockpit.z, half = C.cockpit.half, rim = [];
  for (let i = 0; i <= 8; i++) rim.push(hullPoint(mix(z0, z1, i / 8), half, 0.015)); for (let i = 1; i <= 8; i++) rim.push(hullPoint(z1, mix(half, -half, i / 8), 0.015));
  for (let i = 1; i <= 8; i++) rim.push(hullPoint(mix(z1, z0, i / 8), -half, 0.015)); for (let i = 1; i < 8; i++) rim.push(hullPoint(z0, mix(-half, half, i / 8), 0.015));
  body.push(painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.map((p) => new THREE.Vector3(...p)), true, 'catmullrom', 0.2), 72, 0.045, 8, true), K.leather));
  body.push(painted(box(0.66, 0.8, 0.12, [0, 0.28, z0 + 0.14], [-0.12, 0, 0]), K.leather), painted(box(0.7, 0.12, 0.62, [0, -0.12, z0 + 0.45]), K.leather), painted(ball(0.3, [0, 0.66, z0 - 0.42], [0.72, 0.72, 2.3]), K.body));
  mesh(body);
  // the tub's inside
  const tub = []; for (let k = 0; k <= 6; k++) { const z = mix(z1 + 0.02, z0 - 0.02, k / 6), r = []; for (let i = 0; i <= 14; i++) r.push(hullPoint(z, half + ((2 * Math.PI - 2 * half) * i) / 14, -0.035)); tub.push(r); }
  mesh([painted(skin(tub, { closed: false }), K.dark), painted(new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 32 }, (_, i) => { const p = hullPoint(z1 + 0.03, (i / 32) * Math.PI * 2, -0.02); return new THREE.Vector2(p[0], p[1]); }))).translate(0, 0, z1 + 0.03), K.dark)], both).castShadow = false;
  // windscreen: a curved pane and its frame
  const paneAt = (u, v) => { const a = u * 0.95, r = 0.47 - v * 0.09; return [Math.sin(a) * r, 0.68 + v * 0.36 - u * u * 0.12 * (1 + v), z1 + 0.02 + Math.cos(a) * r * 0.62 - v * 0.24]; };
  const pane = skin(Array.from({ length: 4 }, (_, k) => Array.from({ length: 13 }, (_, i) => paneAt(i / 6 - 1, k / 3))), { closed: false });
  const glassMat = new THREE.MeshStandardMaterial({ color: K.glass, transparent: true, opacity: 0.16, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false }), glass = new THREE.Mesh(pane, glassMat); glass.name = 'windscreen'; group.add(glass);
  const edge = []; for (let k = 0; k <= 4; k++) edge.push(paneAt(-1, k / 4)); for (let i = 1; i <= 12; i++) edge.push(paneAt(i / 6 - 1, 1)); for (let k = 3; k >= 0; k--) edge.push(paneAt(1, k / 4));
  mesh([painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 44, 0.016, 6), K.metal)]);

  // moving surfaces, each turning about its own hinge
  const hinged = (g, paint, at, axis) => { g.translate(-at[0], -at[1], -at[2]); const pivot = new THREE.Group(); pivot.position.set(...at); mesh([painted(g, paint)], material, pivot); pivot.userData.axis = new THREE.Vector3(...axis).normalize(); group.add(pivot); return pivot; };
  const hingeLine = (at, f, u) => { const q = at(u); return [q.x, q.y, q.lead - f * q.chord]; };
  const lineAxis = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const flaps = [false, true].map((mirror) => { const at = wingAt(W, mirror ? -1 : 1), a = hingeLine(at, W.hinge, a0 + 0.004), b = hingeLine(at, W.hinge, a1 - 0.004); return hinged(wingSlab(wingAt(W), { s0: a0 + 0.004, s1: a1 - 0.004, f0: W.hinge, mirror, across: 3, along: 4 }), K.trim, a, mirror ? lineAxis(b, a) : lineAxis(a, b)); });
  const tl = wingAt(T), root = hingeLine(tl, T.hinge, 0); root[0] = 0;
  const elevator = [false, true].map((mirror) => hinged(wingSlab(tl, { f0: T.hinge, mirror, across: 3 }), K.trim, root, [1, 0, 0]));
  const fl = wingAt({ at: [0, 0, F.at[1]], tip: F.h, chord: F.chord, thick: F.thick, sweep: -0.35 })(0.4), rudder = hinged(finSlab(F, F.hinge, 1), K.trim, [0, F.at[0], fl.lead - F.hinge * fl.chord], [0, 1, 0]);

  // propeller: blades that fade into a disc
  const P = C.prop, prop = new THREE.Group(); prop.position.z = P.z; group.add(prop);
  const spinner = []; for (let k = 0; k <= 7; k++) { const u = k / 7; spinner.push(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = 0.27 * Math.sqrt(1 - u * u * 0.999); return [Math.sin(a) * r, Math.cos(a) * r, 0.46 - (1 - u) * 0.56]; })); }
  mesh([painted(skin(spinner.reverse()), K.trim)], material, prop);
  const blades = new THREE.Group(), tips = []; prop.add(blades);
  for (let i = 0; i < 3; i++) { const g = ball(1, [0, P.r * 0.52, 0], [0.12, P.r * 0.5, 0.035], 12); tips.push(painted(g, (x, y) => (y > P.r * 0.86 ? '#e9b22c' : K.dark)).applyMatrix4(new THREE.Matrix4().makeRotationZ((i * Math.PI * 2) / 3))); }
  mesh(tips, material, blades);
  const discMat = new THREE.MeshBasicMaterial({ color: '#d9dcd8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), disc = new THREE.Mesh(new THREE.CircleGeometry(P.r, 40), discMat); disc.name = 'prop_disc'; prop.add(disc);

  // the pilot: a toy bust in a leather cap, goggles and scarf
  const pilot = mesh([painted(ball(0.3, [0, 0.42, -0.5], [1.05, 1.1, 0.75]), K.leather), painted(ball(0.19, [0, 0.98, -0.42], [0.95, 1.1, 1]), K.skin), painted(ball(0.215, [0, 1.02, -0.47], [0.98, 1.05, 0.98]), K.leather),
    painted(ball(0.075, [0.075, 1.02, -0.25], [1, 0.85, 0.5]), K.dark), painted(ball(0.075, [-0.075, 1.02, -0.25], [1, 0.85, 0.5]), K.dark), painted(placed(new THREE.TorusGeometry(0.15, 0.07, 8, 16), [0, 0.76, -0.45], [Math.PI / 2, 0, 0]), K.trim)]); pilot.name = 'pilot';
  const board = dashboard(C, material); group.add(board.group);
  let wait = 0, spin = 0;
  const turn = (g, a) => g.quaternion.setFromAxisAngle(g.userData.axis, a);
  return {
    group, material, config: C,
    update(dt, { rpm = 0, aileron = 0, elevator: up = 0, rudder: yaw = 0 } = {}) {
      const rate = rpm * 42; spin = (spin + Math.min(rate, 17) * dt) % (Math.PI * 2); prop.rotation.z = -spin; const fast = Math.max(0, Math.min(1, (rate - 8) / P.blur)); discMat.opacity = fast * 0.11; blades.visible = fast < 0.96; wait -= dt;
      // +x is the left wing: rolling right drops its aileron and lifts the right one
      turn(flaps[0], aileron * C.throw.aileron * -1); turn(flaps[1], aileron * C.throw.aileron); for (const e of elevator) turn(e, up * C.throw.elevator); turn(rudder, yaw * C.throw.rudder);
    },
    inside(on) { pilot.visible = !on; discMat.opacity *= on ? 0.6 : 1; },
    dash(v) { if (wait > 0) return; wait = C.dash.everyS; board.draw(v); },
    parts: { flaps, elevator, rudder, prop, pilot, board },
    dispose() { group.removeFromParent(); group.traverse((o) => o.geometry?.dispose()); board.dispose(); for (const m of [material, both, glassMat, discMat]) m.dispose(); },
  };
}
