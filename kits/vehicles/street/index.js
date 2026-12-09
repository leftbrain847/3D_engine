// Street cars of today: a coupe, a sedan and a hatchback as vehicle kinds for vehicles.js, and a builder that draws them
// (extruded side profiles with a clear-coat body, glass, wheels with rims, headlights and a detailed rear: light
// clusters joined by a bar, lenses, reverse lamps, a lit plate, bumper, diffuser and exhausts). Roles dress a car:
// 'civ' (plain), 'racer' (spoiler, stripe, twin pipes, a headlight spot) and 'police' (two-tone doors, push bar and a
// red and blue light bar). From Getaway's cars. Imports nothing: the game passes THREE in.
//
//   const car = buildStreetCar(THREE, { shape: 'sedan', role: 'police', paint: 0x0c0d12 });
//   scene.add(car.group);   // front +z, wheels on y = 0; car.wheels spin about x, the front two steer about y
//   car.tailMat.color.setRGB(braking ? 8 : 2, 0.1, 0.15); car.red / car.blue / car.light flash the bar

// Speeds m/s, accel/brake m/s^2, lengths m, angles rad (vehicles.js documents each). seat 0 is the driver.
const SEATS = [{ side: 'left', fwd: -0.2 }, { side: 'right', fwd: -0.2 }, { side: 'left', fwd: -1.1 }, { side: 'right', fwd: -1.1 }];
export const vehicles = {
  sedan: { maxSpeed: 50, reverse: 8, accel: 6, brake: 9, coast: 0.4, wheelbase: 2.8, maxSteer: 0.6, turnRadius: 5.6, steerRate: 2,
    length: 4.8, width: 1.98, wheelRadius: 0.36, latAcc: 8, seatsAt: SEATS },
  coupe: { maxSpeed: 62, reverse: 8, accel: 8, brake: 10, coast: 0.4, wheelbase: 2.7, maxSteer: 0.62, turnRadius: 5.3, steerRate: 2.2,
    length: 4.55, width: 1.94, wheelRadius: 0.36, latAcc: 9, seatsAt: SEATS.slice(0, 2) },
  hatch: { maxSpeed: 45, reverse: 7, accel: 5, brake: 9, coast: 0.4, wheelbase: 2.55, maxSteer: 0.62, turnRadius: 5, steerRate: 2,
    length: 4, width: 1.82, wheelRadius: 0.36, latAcc: 8, seatsAt: SEATS },
};

/** Body and glass side profiles: [z, y] points around the side in metres, front at +z; width is the body's. */
export const STREET_SHAPES = {
  coupe: { body: [[-2.25, 0.32], [2.2, 0.32], [2.28, 0.5], [2.15, 0.78], [1.0, 0.95], [-1.6, 0.98], [-2.25, 0.92]], width: 1.94,
    glass: [[-1.45, 0.95], [0.95, 0.95], [0.1, 1.33], [-0.9, 1.33], [-1.7, 1.0]], gw: 1.62 },
  sedan: { body: [[-2.4, 0.34], [2.3, 0.34], [2.38, 0.52], [2.25, 0.84], [1.15, 0.98], [-1.85, 1.0], [-2.4, 0.95]], width: 1.98,
    glass: [[-1.6, 0.98], [1.05, 0.98], [0.35, 1.45], [-1.15, 1.45], [-1.9, 1.02]], gw: 1.7 },
  hatch: { body: [[-1.95, 0.34], [1.95, 0.34], [2.02, 0.52], [1.9, 0.8], [0.95, 0.96], [-1.85, 0.98], [-1.98, 0.9]], width: 1.82,
    glass: [[-1.85, 0.96], [0.9, 0.96], [0.2, 1.48], [-1.75, 1.46], [-1.9, 1.0]], gw: 1.6 },
};

/** Every number the builder uses. */
export const STREET_CAR = {
  bevel: { body: 0.12, glass: 0.08 }, // the bevel puts the surface this far past the profile
  wheel: { radius: 0.36, width: 0.28, rim: 0.23, track: 0.86, maxBase: 1.45 },
  paint: { civ: { metalness: 0.4, roughness: 0.4 }, racer: { metalness: 0.7, roughness: 0.26 }, police: { metalness: 0.7, roughness: 0.26 } },
  head: 0xeaf2ff, headGlow: 6, tail: 0xff1020, tailGlow: 2, plateGlow: 1.3,
  police: { doors: 0xf2f2f2, red: 0xff0000, blue: 0x0040ff, light: { intensity: 30, distance: 22, decay: 1.5 } },
  racer: { spot: { intensity: 260, distance: 70, angle: 0.5, penumbra: 0.45, decay: 1.4 } },
};

const cache = new WeakMap(); // THREE -> shared geometries and materials (one set per three.js instance)
function shared(THREE) {
  if (cache.has(THREE)) return cache.get(THREE);
  const C = STREET_CAR;
  const profile = (pts, width, bevel) => {
    const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 1 });
    g.rotateY(-Math.PI / 2); g.translate(width / 2 - bevel, 0, 0); g.computeVertexNormals();
    return g;
  };
  const geos = {};
  for (const [k, s] of Object.entries(STREET_SHAPES)) geos[k] = { body: profile(s.body, s.width, C.bevel.body), glass: profile(s.glass, s.gw, C.bevel.glass) };
  const wheel = new THREE.CylinderGeometry(C.wheel.radius, C.wheel.radius, C.wheel.width, 20); wheel.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(C.wheel.rim, C.wheel.rim, C.wheel.width + 0.01, 12); rim.rotateZ(Math.PI / 2);
  const s = {
    geos, wheel, rim,
    tyre: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb0b4bc, metalness: 1, roughness: 0.25 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x05070b, metalness: 0.3, roughness: 0.04, clearcoat: 1, envMapIntensity: 2.2 }),
    head: new THREE.MeshBasicMaterial({ color: new THREE.Color(C.head).multiplyScalar(C.headGlow) }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.6 }),
  };
  cache.set(THREE, s);
  return s;
}

/**
 * Build one street car. opts: { shape: 'coupe' | 'sedan' | 'hatch' (default by role), role: 'civ' | 'racer' | 'police',
 * paint: hex, lights: true (the police bar's point light and the racer's spot; false for crowds of cars) }.
 * Returns { group, wheels, tailMat, shape, red?, blue?, light?, spot? }. Front +z, origin on the ground at the centre.
 */
export function buildStreetCar(THREE, { shape, role = 'civ', paint = 0x9aa3ad, lights = true } = {}) {
  const C = STREET_CAR, S = shared(THREE);
  const kind = shape || (role === 'racer' ? 'coupe' : 'sedan');
  const sh = STREET_SHAPES[kind];
  if (!sh) throw new Error(`street car shape ${kind}: one of ${Object.keys(STREET_SHAPES).join(', ')}`);
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const g = new THREE.Group();
  const finish = C.paint[role] || C.paint.civ;
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: paint, ...finish, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 });
  const body = new THREE.Mesh(S.geos[kind].body, bodyMat); body.castShadow = true; g.add(body);
  const glass = new THREE.Mesh(S.geos[kind].glass, S.glass); glass.castShadow = true; g.add(glass);
  const nose = sh.body[2][0], tailZ = sh.body[0][0], hw = sh.width / 2;
  g.add(box(sh.width * 0.6, 0.14, 0.06, S.dark, 0, 0.46, nose + 0.13)); // grille
  if (role === 'police') {
    g.add(box(sh.width + 0.04, 0.34, 2.1, new THREE.MeshPhysicalMaterial({ color: C.police.doors, metalness: 0.3, roughness: 0.3, clearcoat: 1 }), 0, 0.68, -0.15));
    g.add(box(1.4, 0.05, 0.12, S.dark, 0, 0.5, nose + 0.15)); // push bar
  } else if (role === 'racer') {
    g.add(box(1.8, 0.06, 0.4, bodyMat, 0, 1.18, tailZ + 0.25)); // spoiler
    for (const x of [-0.7, 0.7]) g.add(box(0.06, 0.2, 0.1, S.dark, x, 1.05, tailZ + 0.25));
    const stripe = box(0.34, 0.01, 1.1, new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3 }), 0, 0.965, 1.55); stripe.rotation.x = 0.12; g.add(stripe);
  }
  const wz = Math.min(C.wheel.maxBase, nose - 0.75), wheels = [];
  for (const [x, z] of [[-C.wheel.track, wz], [C.wheel.track, wz], [-C.wheel.track, -wz], [C.wheel.track, -wz]]) {
    const w = new THREE.Group(); w.position.set(x, C.wheel.radius, z);
    w.add(new THREE.Mesh(S.wheel, S.tyre), new THREE.Mesh(S.rim, S.metal));
    g.add(w); wheels.push(w);
  }
  for (const x of [-0.62, 0.62]) { const h = box(0.42, 0.11, 0.05, S.head, x, 0.7, nose + 0.06); h.rotation.x = -0.5; g.add(h); }
  // the rear, what a chase camera looks at: clusters at the corners joined by a thin bar, reverse lamps, a lit plate,
  // a dark diffuser with exhausts and a bumper line
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.tail).multiplyScalar(C.tailGlow) });
  const tz = tailZ - 0.14, tailY = sh.body[sh.body.length - 1][1] - 0.14;
  g.add(box(sh.width * 0.62, 0.035, 0.04, tailMat, 0, tailY + 0.02, tz));
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x300406, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55 });
  const revMat = new THREE.MeshBasicMaterial({ color: 0x9aa0a8 });
  for (const sx of [-1, 1]) {
    g.add(box(0.42, 0.13, 0.06, tailMat, sx * (hw - 0.3), tailY, tz));
    g.add(box(0.44, 0.16, 0.03, lensMat, sx * (hw - 0.3), tailY, tz - 0.035));
    g.add(box(0.12, 0.06, 0.04, revMat, sx * (hw - 0.62), tailY - 0.03, tz));
    g.add(box(0.22, 0.12, 0.1, bodyMat, sx * (hw + 0.08), 1.02, sh.glass[1][0] - 0.2)); // mirror
  }
  g.add(box(0.52, 0.13, 0.03, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfe4ea).multiplyScalar(C.plateGlow) }), 0, tailY - 0.2, tz - 0.01));
  g.add(box(sh.width * 0.96, 0.05, 0.06, S.dark, 0, tailY - 0.31, tz)); // bumper
  g.add(box(sh.width * 0.8, 0.12, 0.3, S.dark, 0, 0.36, tailZ + 0.12)); // diffuser
  if (role !== 'civ') for (const sx of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12).rotateX(Math.PI / 2), S.metal);
    pipe.position.set(sx * (role === 'racer' ? 0.32 : 0.55), 0.36, tz - 0.02); g.add(pipe);
  }
  for (const z of [wz, -wz]) g.add(box(sh.width - 0.05, 0.3, 0.9, S.dark, 0, 0.46, z)); // dark wheel wells, so tyres read from behind
  const car = { group: g, wheels, tailMat, shape: kind };
  if (role === 'police') {
    const red = new THREE.MeshBasicMaterial({ color: C.police.red }), blue = new THREE.MeshBasicMaterial({ color: C.police.blue });
    const top = sh.glass[2][1] + 0.08;
    g.add(box(0.6, 0.12, 0.28, red, -0.33, top, -0.4), box(0.6, 0.12, 0.28, blue, 0.33, top, -0.4));
    Object.assign(car, { red, blue });
    if (lights) { const L = C.police.light, light = new THREE.PointLight(C.police.red, L.intensity, L.distance, L.decay); light.position.set(0, 2.2, 0); g.add(light); car.light = light; }
  } else if (role === 'racer' && lights) {
    const P = C.racer.spot, spot = new THREE.SpotLight(C.head, P.intensity, P.distance, P.angle, P.penumbra, P.decay);
    spot.position.set(0, 0.9, 2.2); spot.target.position.set(0, 0, 18); g.add(spot, spot.target); car.spot = spot;
  }
  return car;
}

// What this item adds to a kit (kits/merge.js joins the items of a tag; useKit registers the result).
export const part = { vehicles };
