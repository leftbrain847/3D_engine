// Every number that shapes the aviation kit. Metres and radians. Planes face +z, up is +y, so the pilot's left is +x.
export const PLANE = {
  gear: 1.5,               // from the plane's origin down to the bottom of its wheels
  eye: [0, 1.12, -0.42],   // the pilot's eyes, for a first-person camera
  span: 10.4, length: 7.4, // for shadows and collisions
  colors: { body: '#2f6fde', trim: '#efe9da', metal: '#8b8c92', dark: '#22262b', leather: '#7a5338', tyre: '#2b2d30', skin: '#c99b78', glass: '#cfe3ea' },
  finish: { roughness: 0.42, metalness: 0.02 }, // moulded plastic, as the toy armies
  // fuselage stations nose to tail: [z, half width, top, bottom, squareness (2 = round)]
  hull: [[3.02, 0.36, 0.38, -0.36, 2], [2.94, 0.52, 0.52, -0.5, 2.1], [2.6, 0.64, 0.6, -0.62, 2.2], [2.0, 0.68, 0.62, -0.68, 2.3], [1.2, 0.69, 0.66, -0.72, 2.4],
    [0.5, 0.68, 0.7, -0.72, 2.4], [-0.2, 0.66, 0.72, -0.7, 2.4], [-1.0, 0.6, 0.76, -0.62, 2.3], [-1.8, 0.46, 0.6, -0.46, 2.2], [-2.8, 0.29, 0.42, -0.24, 2.1], [-3.7, 0.14, 0.3, -0.04, 2], [-4.1, 0.04, 0.2, 0.06, 2]],
  hullSides: 28, stripe: [8, 9],       // points round it; which strips of it carry the trim colour (both sides)
  cockpit: { z: [-0.98, 0.42], half: 0.86 },   // the opening: from and to, and half its width as an angle from straight up
  wing: { at: [0.5, -0.42, 0.45], tip: 5.2, chord: [1.75, 1.15], thick: 0.15, rise: 0.38, sweep: -0.12, aileron: [2.9, 4.85], hinge: 0.76 },
  tail: { at: [0.06, 0.2, -3.45], tip: 1.75, chord: [0.95, 0.62], thick: 0.11, hinge: 0.62 },
  fin: { at: [0.18, -3.4], h: 1.35, chord: [1.15, 0.6], thick: 0.11, hinge: 0.62 },
  prop: { r: 1.12, z: 3.1, blur: 9 },          // blur: rad/s over which blades turn into a disc
  throw: { aileron: 0.38, elevator: 0.42, rudder: 0.45 },
  dash: { w: 0.86, h: 0.31, y: 0.66, z: 0.2, tilt: 0.3, px: [768, 277], everyS: 0.05 },
};
export const AIRFIELD = {
  length: 760, width: 34, lift: 0.12,
  tarmac: '#6f716f', paint: '#e6e2d5', apron: '#7c7d78',
  apronAt: { x: -58, z: -190, w: 70, d: 130 }, // its strip joins the runway
  lights: { every: 38, color: '#ffe2a0', end: '#e4573d', start: '#58c58a' },
  hangar: { w: 24, d: 20, h: 9 }, tower: { h: 15 },
};
export const BALLOON = { r: 8, gores: 16, colors: ['#d8432f', '#efe9da'], basket: '#8a6a48', rope: '#5f4a39' };
export const SKY = { top: '#6f9dbd', horizon: '#c6d2d3', sun: '#fff1cf', r: 5200, sunSize: 0.9994 };
export const CLOUDS = { count: 46, color: '#f4f3ec', under: '#d3dbde', glow: 0.3, y: [360, 620], spread: 3400, size: [38, 95], shapes: 4, wind: 3.2 };
export const RING = { r: 17, tube: 1.5, next: '#e9b22c', later: '#efe9da' };
