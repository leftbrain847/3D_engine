// 1924 vehicles in 3D for the engine's vehicles.js (kits/1924/vehicles.js kinds car, truck, cart): a Model T-style
// tourer, a 1920s light truck and a horse cart, low-poly from primitives, merged to one mesh per material plus wheels
// that spin and front wheels that steer. Moved from world_builder web/street_vehicles.js and web/street_truck.js.
// Kit rules: imports nothing; the game passes T = { THREE, mergeGeometries } (three and BufferGeometryUtils).
// Origin at the vehicle's centre on the ground, front +z, so mesh.rotation.y = the vehicle's heading.
//
//   const m = makeVehicleMesh(T, car.type, { color: car.color });   // 'car' | 'truck' | 'cart'
//   m.position.set(car.x, 0, car.z); m.rotation.y = car.heading;
//   for (const w of m.userData.wheels) w.rotation.x = wheelSpin(car, dt);   // engine vehicles.js
//   for (const w of m.userData.front) w.rotation.y = steerAngle(car);
//   const pose = seatPose(car, 0, VEHICLES.kinds.cart.seatsAt);           // where a driver sits, looks and holds the reins
// A cart gets its horse from horse.js: h.root.position.z = CARS.cart.horseAt; m.add(h.root).

// per kind: seatY / seatX the seat's top and how far off the centre line (m); floor: where the feet rest; grip: the
// driver's hands from the seat (m ahead, up, apart): the wheel's rim, or the reins
export const CARS = {
  car: { track: 0.66, wb: 2.54, r: 0.36, seatY: 0.98, seatX: 0.3, floor: 0.55, grip: { ahead: 0.38, up: 0.4, apart: 0.26 } },
  truck: { offset: 0.3, seatY: 0.98, seatX: 0.25, floor: 0.62, grip: { ahead: 0.52, up: 0.26, apart: 0.26 } }, // the truck model's centre is this far behind the footprint's
  cart: { r: 0.62, track: 0.66, seatY: 1.35, seatX: 0.25, floor: 0.94, grip: { ahead: 0.36, up: 0.22, apart: 0.2 },
    horseAt: 1.3, cartAt: -1.05, shafts: { x: 0.43, y: 0.95, from: -0.4, to: 1.92, rise: 0.24 }, reins: { r: 0.008, color: 0x2a1c12 } },
  look: { ahead: 12, eye: 0.72 }, // a seated head looks this far ahead (m), from this high over the seat
};

const std = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.FrontSide, ...o });

/** Merge every mesh under root (except under the keep groups) into one mesh per material; keep groups merge on their own. */
export function bake(T, root, keep = []) {
  const { THREE, mergeGeometries } = T;
  root.updateMatrixWorld(true);
  const keepSet = new Set(keep);
  const inKeep = (o) => { for (let p = o; p; p = p.parent) if (keepSet.has(p)) return p; return null; };
  const groups = new Map([[root, new Map()]]); for (const k of keep) groups.set(k, new Map());
  root.traverse((m) => {
    if (!m.isMesh) return;
    const owner = inKeep(m) ?? root, bins = groups.get(owner);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    // into the owner's frame
    const mat = new THREE.Matrix4().copy(owner.matrixWorld).invert().multiply(m.matrixWorld); g.applyMatrix4(mat);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    (bins.get(m.material) ?? bins.set(m.material, []).get(m.material)).push(g);
  });
  const toRemove = []; root.traverse((m) => { if (m.isMesh) toRemove.push(m); });
  for (const m of toRemove) { m.removeFromParent(); m.geometry.dispose(); }
  for (const [owner, bins] of groups) for (const [mat, geos] of bins) {
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = true; mesh.receiveShadow = true; owner.add(mesh);
  }
  return root;
}

function spokedWheel(THREE, r, width, mats, spokes = 10) {
  const w = new THREE.Group();
  const add = (geo, mat, f) => { const m = new THREE.Mesh(geo, mat); f?.(m); w.add(m); return m; };
  add(new THREE.TorusGeometry(r - width * 0.5, width * 0.5, 8, 24), mats.rubber, (m) => { m.rotation.y = Math.PI / 2; });
  add(new THREE.TorusGeometry(r - width * 1.15, 0.02, 6, 24), mats.rim, (m) => { m.rotation.y = Math.PI / 2; });
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2; add(new THREE.CylinderGeometry(0.016, 0.022, r - width, 5), mats.spoke, (m) => { m.position.set(0, Math.cos(a) * (r - width) / 2, Math.sin(a) * (r - width) / 2); m.rotation.x = a; }); }
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), mats.hub, (m) => { m.rotation.z = Math.PI / 2; });
  return w;
}

/** A Model T-style tourer: black body and fenders, brass radiator, spoked wheels, a windscreen and a folded-up top. */
export function makeCar(T, M = {}, color = 0x1c1f22) {
  const { THREE } = T;
  const C = CARS.car, g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const fender = std(THREE, 0x0e0e0e, { roughness: 0.5, side: THREE.DoubleSide });
  const black = std(THREE, 0x0e0e0e, { roughness: 0.5 }), brass = std(THREE, 0xb08a4a, { roughness: 0.32, metalness: 1 }), nickel = std(THREE, 0xc9c6bd, { roughness: 0.25, metalness: 1 });
  const leather = std(THREE, 0x3a2418, { roughness: 0.75 }), canvas = std(THREE, 0x2b2925, { roughness: 0.9 }), glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.2 });
  const wheelM = { rubber: std(THREE, 0x161412, { roughness: 0.92 }), rim: black, spoke: M.door ?? std(THREE, 0x6b4a2a), hub: nickel };
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const wb = C.wb / 2;
  // chassis rails and running boards
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.06, 0.1, 3.2), black, s * 0.36, 0.46, 0); add(new THREE.BoxGeometry(0.24, 0.03, 1.2), black, s * 0.78, 0.42, -0.05); }
  // fenders: a curved strip over each wheel
  for (const s of [-1, 1]) for (const z of [wb, -wb]) {
    const arc = new THREE.CylinderGeometry(C.r + 0.08, C.r + 0.08, 0.2, 14, 1, true, -0.1, Math.PI + 0.2).rotateZ(Math.PI / 2); // axis across the car, over the top half
    add(arc, fender, s * C.track, C.r, z);
  }
  // hood, radiator, cowl
  add(new THREE.BoxGeometry(0.62, 0.42, 0.95), paint, 0, 0.86, wb - 0.05);
  add(new THREE.CylinderGeometry(0.31, 0.31, 0.95, 12, 1, false, 0, Math.PI), paint, 0, 1.07, wb - 0.05, Math.PI / 2, 0, -Math.PI / 2).scale.set(1, 1, 0.35);
  add(new THREE.BoxGeometry(0.6, 0.62, 0.1), brass, 0, 0.92, wb + 0.47);
  add(new THREE.BoxGeometry(0.48, 0.5, 0.02), black, 0, 0.92, wb + 0.53);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.1, 10, 8), black, s * 0.45, 1.02, wb + 0.45); add(new THREE.CircleGeometry(0.085, 12), glass, s * 0.45, 1.02, wb + 0.551); }
  // the tub: an open body with a curved back
  // the shape's x runs along the car (0 = the cowl, negative = back), y up; extruded across the car's width
  const tub = new THREE.Shape(); tub.moveTo(-2.25, 0); tub.lineTo(0, 0); tub.lineTo(0, 0.5); tub.quadraticCurveTo(-0.3, 0.62, -0.6, 0.62); tub.lineTo(-2.0, 0.66); tub.quadraticCurveTo(-2.3, 0.6, -2.25, 0);
  const tg = new THREE.ExtrudeGeometry(tub, { depth: 1.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); tg.rotateY(-Math.PI / 2); tg.translate(0.61, 0.5, wb - 0.6); // across: -1.22..0 -> centred
  add(tg, paint, 0, 0, 0);
  add(new THREE.BoxGeometry(1.1, 0.06, 1.3), black, 0, 1.13, -0.55); // the tub's open top, dark inside
  for (const z of [-0.15, -1.0]) { add(new THREE.BoxGeometry(1.05, 0.14, 0.42), leather, 0, 0.98, z); add(new THREE.BoxGeometry(1.05, 0.42, 0.1), leather, 0, 1.2, z - 0.24); }
  // windscreen, steering column and wheel (left-hand drive)
  add(new THREE.BoxGeometry(1.0, 0.45, 0.02), glass, 0, 1.42, wb - 0.6);
  add(new THREE.BoxGeometry(1.04, 0.03, 0.03), nickel, 0, 1.65, wb - 0.6);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.5, 0.03), nickel, s * 0.51, 1.4, wb - 0.6);
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), black, C.seatX, 1.15, wb - 0.85, -0.7, 0, 0);
  add(new THREE.TorusGeometry(0.17, 0.014, 6, 20), black, C.seatX, 1.33, wb - 1.0, -0.9, 0, 0);
  // the top: up, on four bows
  for (const [x, z] of [[-0.55, wb - 0.62], [0.55, wb - 0.62], [-0.55, -1.25], [0.55, -1.25]]) add(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 5), black, x, 1.55, z);
  add(new THREE.BoxGeometry(1.2, 0.04, 2.25), canvas, 0, 1.98, -0.45);
  add(new THREE.BoxGeometry(1.2, 0.36, 0.04), canvas, 0, 1.8, -1.55);
  add(new THREE.BoxGeometry(0.46, 0.14, 0.01), std(THREE, 0x9aa3a6, { roughness: 0.2, metalness: 0.2 }), 0, 1.82, -1.575); // the celluloid back window
  // spare tyre and a tail lamp
  add(new THREE.TorusGeometry(C.r - 0.05, 0.05, 8, 20), wheelM.rubber, 0, 0.9, -1.72);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), std(THREE, 0x7a0e0a, { emissive: 0x200000 }), -0.5, 0.7, -1.72, Math.PI / 2, 0, 0);
  const wheels = [[1, wb], [-1, wb], [1, -wb], [-1, -wb]].map(([s, z]) => { const w = spokedWheel(THREE, C.r, 0.09, wheelM); w.position.set(s * C.track, C.r, z); g.add(w); return w; });
  bake(T, g, wheels);
  g.userData.wheels = wheels; g.userData.front = wheels.slice(0, 2); g.userData.r = C.r;
  return g;
}

/** A 1920s light truck (spoked wooden wheels, brass radiator, open cab, plank bed), centred on its footprint and merged. */
export function makeTruck(T, M = {}, color) {
  const { THREE } = T;
  const g = new THREE.Group(), t = truckBody(THREE, M, { color }); t.position.z = CARS.truck.offset; g.add(t);
  const wheels = t.userData.wheels; bake(T, g, wheels);
  g.userData.wheels = wheels; g.userData.front = wheels.slice(0, 2); g.userData.r = 0.38;
  return g;
}

/** A two-wheeled cart: a plank bed, a bench and shafts out to where the horse (horse.js) is put in at CARS.cart.horseAt. */
export function makeCart(T, M = {}) {
  const { THREE } = T;
  const C = CARS.cart, S = C.shafts, g = new THREE.Group();
  const wood = M.wood3 ?? std(THREE, 0x6b4a2a), iron = std(THREE, 0x2a2a2a, { metalness: 0.6, roughness: 0.4 });
  const add = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const cart = new THREE.Group(); cart.position.z = C.cartAt; g.add(cart);
  add(cart, new THREE.BoxGeometry(1.4, 0.08, 2.0), wood, 0, 0.9, 0);
  for (const s of [-1, 1]) add(cart, new THREE.BoxGeometry(0.05, 0.35, 2.0), wood, s * 0.7, 1.1, 0);
  add(cart, new THREE.BoxGeometry(1.4, 0.35, 0.05), wood, 0, 1.1, -1.0);
  add(cart, new THREE.BoxGeometry(1.3, 0.08, 0.4), wood, 0, 1.3, 0.75); add(cart, new THREE.BoxGeometry(1.3, 0.35, 0.06), wood, 0, 1.47, 0.55);
  add(cart, new THREE.BoxGeometry(1.3, 0.05, 0.42), wood, 0, 0.97, 1.2, 0.25, 0, 0); // the footboard, tipped up toward the horse
  add(cart, new THREE.BoxGeometry(0.9, 0.5, 0.7), std(THREE, 0x8a7a5a, { roughness: 0.95 }), 0.1, 1.2, -0.4); // a load under canvas
  add(cart, new THREE.CylinderGeometry(0.04, 0.04, C.track * 2 + 0.12, 6), iron, 0, C.r, 0, 0, 0, Math.PI / 2);
  // the shafts: from under the bed out along the horse's flanks, tipped up a little toward its shoulders
  const len = Math.hypot(S.to - S.from, S.rise), tip = Math.atan2(S.rise, S.to - S.from);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.028, 0.04, len, 8), wood, s * S.x, S.y + S.rise / 2, (S.from + S.to) / 2, Math.PI / 2 - tip, 0, 0);
  const wheels = [1, -1].map((s) => { const w = spokedWheel(THREE, C.r, 0.07, { rubber: iron, rim: wood, spoke: wood, hub: iron }, 12); w.position.set(s * C.track, C.r, C.cartAt); g.add(w); return w; });
  bake(T, g, wheels);
  g.userData.wheels = wheels; g.userData.front = []; g.userData.r = C.r;
  return g;
}

/** The seat's position in the vehicle's frame (x: + is the left side, as the engine's 'left' door). */
export function seatLocal(v, seat, seatsAt) {
  const s = seatsAt[Math.min(seat, seatsAt.length - 1)], C = CARS[v.type] ?? CARS.car;
  return { x: (s.side === 'left' ? 1 : -1) * C.seatX, y: C.seatY, z: s.fwd };
}

export const toWorld = (v, x, y, z) => { const c = Math.cos(v.heading), n = Math.sin(v.heading); return { x: v.x + x * c + z * n, y, z: v.z - x * n + z * c }; };

/**
 * How someone sits in seat of v, for the crowd (town.js createCrowd draw items): where they stand (x, y: 0, z), the
 * seat's height (sit), the floor their feet rest on, heading, where the head looks (lookAt: ahead), and for the
 * driver's seat (0) where the hands go (grip: { l, r }, world: the wheel's rim or the reins).
 */
export function seatPose(v, seat, seatsAt) {
  const C = CARS[v.type] ?? CARS.car, s = seatLocal(v, seat, seatsAt), L = CARS.look, at = toWorld(v, s.x, 0, s.z);
  const out = { x: at.x, y: 0, z: at.z, heading: v.heading, sit: s.y, floor: C.floor, lookAt: toWorld(v, s.x, s.y + L.eye, s.z + L.ahead), grip: null };
  if (seat === 0 && C.grip) { const G = C.grip; out.grip = { l: toWorld(v, s.x + G.apart / 2, s.y + G.up, s.z + G.ahead), r: toWorld(v, s.x - G.apart / 2, s.y + G.up, s.z + G.ahead) }; }
  return out;
}


function sweep(THREE, shape, pts, steps = 40) {
  return new THREE.ExtrudeGeometry(shape, { steps, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3(pts) });
}
function rect(THREE, w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2); return s; }
function roundRect(THREE, w, h, r) { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; }

function truckBody(THREE, M, o = {}) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: o.color ?? 0x1d2420, roughness: 0.42, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.35 });
  const dusty = paint.clone(); dusty.roughness = 0.7; dusty.clearcoat = 0.15; dusty.color.multiplyScalar(1.25);
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.55 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x181614, roughness: 0.92 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.32, metalness: 1 });
  const nickel = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.25, metalness: 1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.18, envMapIntensity: 1.2 });
  const wood = M.wood3 ?? new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 }), woodSpoke = M.door ?? wood;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const track = 0.72, wb = 1.25, R = 0.38;
  // wheels
  const wheel = (x, z) => {
    const w = new THREE.Group(); w.position.set(x, R, z); g.add(w);
    const t = new THREE.Mesh(new THREE.TorusGeometry(R - 0.045, 0.05, 14, 40), rubber); t.rotation.y = Math.PI / 2; w.add(t);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.018, 8, 40), black); rim.rotation.y = Math.PI / 2; w.add(rim);
    const felloe = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.05, 40, 1, true), woodSpoke); felloe.rotation.z = Math.PI / 2; w.add(felloe);
    for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, R - 0.12, 8), woodSpoke); const a = (i / 12) * Math.PI * 2; s.position.set(0, Math.cos(a) * (R - 0.12) / 2, Math.sin(a) * (R - 0.12) / 2); s.rotation.x = a; w.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 20), nickel); hub.rotation.z = Math.PI / 2; w.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass); cap.rotation.z = -Math.sign(x) * Math.PI / 2; cap.position.x = Math.sign(x) * 0.07; w.add(cap);
    w.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    return w;
  };
  const wheels = [wheel(track, wb), wheel(-track, wb), wheel(track, -wb), wheel(-track, -wb)];
  // frame + axles
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.1, 3.3), black, s * 0.38, 0.5, -0.05);
  add(new THREE.CylinderGeometry(0.03, 0.03, track * 2, 10), black, 0, R, wb, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.04, 0.04, track * 2, 10), black, 0, R, -wb, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 16), black, 0, R, -wb, 0, 0, Math.PI / 2); // differential
  // fenders: thin curved sheet swept over each wheel and down into the running board
  const fShape = roundRect(THREE, 0.24, 0.012, 0.005);
  for (const s of [-1, 1]) {
    const fx = s * track;
    const front = [new THREE.Vector3(fx, 0.62, wb + 0.52), new THREE.Vector3(fx, 0.78, wb + 0.32), new THREE.Vector3(fx, 0.84, wb), new THREE.Vector3(fx, 0.78, wb - 0.3), new THREE.Vector3(fx, 0.6, wb - 0.5), new THREE.Vector3(fx, 0.47, wb - 0.72)];
    add(sweep(THREE, fShape, front), paint, 0, 0, 0);
    add(new THREE.BoxGeometry(0.26, 0.02, 1.05), black, fx, 0.46, 0.0);                            // running board
    add(new THREE.BoxGeometry(0.26, 0.008, 1.0), M.rubberMat || rubber, fx, 0.475, 0.0);
    const rear = [new THREE.Vector3(fx, 0.47, -wb + 0.75), new THREE.Vector3(fx, 0.62, -wb + 0.45), new THREE.Vector3(fx, 0.82, -wb + 0.12), new THREE.Vector3(fx, 0.82, -wb - 0.18), new THREE.Vector3(fx, 0.66, -wb - 0.5)];
    add(sweep(THREE, fShape, rear), paint, 0, 0, 0);
  }
  // radiator: brass shell, dark core
  add(new THREE.BoxGeometry(0.56, 0.62, 0.1), brass, 0, 0.98, wb + 0.25);
  add(new THREE.BoxGeometry(0.46, 0.52, 0.02), black, 0, 0.98, wb + 0.31);
  for (let i = 0; i < 14; i++) add(new THREE.BoxGeometry(0.46, 0.006, 0.01), nickel, 0, 0.75 + i * 0.035, wb + 0.322);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), brass, 0, 1.31, wb + 0.25); // filler cap
  // hood with a rounded section and louvres
  const hood = new THREE.Shape(); hood.moveTo(-0.27, 0); hood.lineTo(-0.27, 0.42); hood.quadraticCurveTo(-0.27, 0.52, -0.15, 0.53); hood.lineTo(0.15, 0.53); hood.quadraticCurveTo(0.27, 0.52, 0.27, 0.42); hood.lineTo(0.27, 0); hood.lineTo(-0.27, 0);
  const hg = new THREE.ExtrudeGeometry(hood, { depth: 0.85, bevelEnabled: false }); hg.translate(0, 0.72, wb + 0.2 - 0.85);
  add(hg, paint, 0, 0, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) add(new THREE.BoxGeometry(0.012, 0.16, 0.035), black, s * 0.272, 0.96, wb - 0.55 + i * 0.07);
  // headlamps: lathe bowls with glass
  const lampProfile = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; lampProfile.push(new THREE.Vector2(Math.sin(a) * 0.1, -Math.cos(a) * 0.08)); }
  for (const s of [-1, 1]) {
    const l = add(new THREE.LatheGeometry(lampProfile, 24), black, s * 0.42, 1.0, wb + 0.38, -Math.PI / 2, 0, 0);
    add(new THREE.CircleGeometry(0.098, 24), glass, s * 0.42, 1.0, wb + 0.381);
    add(new THREE.TorusGeometry(0.1, 0.008, 6, 24), nickel, s * 0.42, 1.0, wb + 0.382);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), black, s * 0.42, 0.82, wb + 0.32, 0.2, 0, 0); // lamp bracket
  }
  // cowl + cab
  const cabZ = wb - 0.75;
  add(new THREE.BoxGeometry(0.98, 0.55, 0.25), paint, 0, 0.98, cabZ);
  const cab = new THREE.Shape(); cab.moveTo(-0.5, 0); cab.lineTo(0.5, 0); cab.lineTo(0.5, 1.15); cab.lineTo(-0.5, 1.15); cab.lineTo(-0.5, 0);
  const win = new THREE.Path(); win.moveTo(-0.4, 0.55); win.lineTo(0.4, 0.55); win.lineTo(0.4, 1.02); win.lineTo(-0.4, 1.02); win.lineTo(-0.4, 0.55); cab.holes.push(win);
  const back = new THREE.ExtrudeGeometry(cab, { depth: 0.04, bevelEnabled: false }); back.translate(0, 0.72, cabZ - 1.0);
  add(back, dusty, 0, 0, 0);
  add(new THREE.BoxGeometry(1.08, 0.05, 1.2), black, 0, 1.92, cabZ - 0.45);                        // roof
  for (const [x, z] of [[-0.5, cabZ + 0.1], [0.5, cabZ + 0.1], [-0.5, cabZ - 1.0], [0.5, cabZ - 1.0]]) add(new THREE.BoxGeometry(0.04, 1.08, 0.04), black, x, 1.38, z);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.45, 0.65), dusty, s * 0.5, 0.95, cabZ - 0.6);   // low doors
  add(new THREE.BoxGeometry(0.86, 0.4, 0.02), glass, 0, 1.3, cabZ + 0.11);                         // windscreen
  add(new THREE.BoxGeometry(0.9, 0.03, 0.03), nickel, 0, 1.1, cabZ + 0.12);
  add(new THREE.BoxGeometry(0.9, 0.12, 0.4), M.leather || black, 0, 0.92, cabZ - 0.8);              // seat
  add(new THREE.BoxGeometry(0.9, 0.42, 0.1), M.leather || black, 0, 1.12, cabZ - 0.98);
  const sw = add(new THREE.TorusGeometry(0.16, 0.012, 8, 28), black, 0.2, 1.18, cabZ - 0.2, -0.9, 0, 0);
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), black, 0.2, 1.0, cabZ - 0.05, -0.75, 0, 0);
  // bed: planks with stake sides
  const bedZ = cabZ - 1.05 - 0.85;
  add(new THREE.BoxGeometry(1.24, 0.05, 1.7), wood, 0, 0.66, bedZ);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.04, 0.32, 1.7), wood, s * 0.62, 0.84, bedZ);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.05, 0.38, 0.05), black, s * 0.645, 0.84, bedZ - 0.75 + i * 0.5);
  }
  add(new THREE.BoxGeometry(1.24, 0.32, 0.04), wood, 0, 0.84, bedZ - 0.85);
  add(new THREE.BoxGeometry(0.1, 0.05, 0.02), M.plate || nickel, 0, 0.62, bedZ - 0.88);
  // tail light
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x7a0e0a, roughness: 0.3, emissive: 0x200000 }), -0.55, 0.62, bedZ - 0.87, Math.PI / 2, 0, 0);
  if (o.cargo) o.cargo(g, bedZ);
  g.userData.wheels = wheels;
  return g;
}

/** A vehicle mesh by kind. o: { color, materials (wood3, door, leather, ...: optional shared materials) }. */
export function makeVehicleMesh(T, kind, o = {}) {
  const M = o.materials ?? {};
  if (kind === 'car') return makeCar(T, M, o.color);
  if (kind === 'truck') return makeTruck(T, M, o.color ?? 0x1d2420);
  if (kind === 'cart') return makeCart(T, M);
  throw new Error(`street_1924: no vehicle mesh for kind '${kind}' (car, truck, cart)`);
}

/** Free a vehicle mesh's geometries and the materials it made (pass the shared ones you gave it as keep). */
export function disposeVehicleMesh(g, keep = []) {
  const k = new Set(keep);
  g.removeFromParent();
  g.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); for (const mat of [].concat(m.material)) if (!k.has(mat)) mat.dispose(); });
}
