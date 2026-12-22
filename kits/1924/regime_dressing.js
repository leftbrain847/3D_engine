// The look of an occupied town's street dressing, as data for src/street_dressing.js: sizes, the garrison's colours, and four posters.
//
//   const d = buildStreetDressing(plan, REGIME_DRESSING);
export const REGIME_DRESSING = {
  poster: { w: 0.62, h: 0.93, px: [200, 300], out: 0.03 }, drape: { w: 0.8, h: 3.4, base: '#8c1f24', stripe: '#efe4c8', edge: '#c9a24a', folds: 6 },
  string: { sag: 0.09, bulb: 0.11, colors: ['#ffcf7a', '#ff9d5c', '#ffe3a6'], wire: '#2a2622' }, ammo: { color: '#5a6244', band: '#2f3327', letter: '#d9cfa8' },
  bags: { w: 2.0, d: 0.6, rows: 4, perRow: 4, rise: 0.23, colors: ['#b79f74', '#a98f66', '#c2ac82', '#9f8a66'] },
  wall: { w: 6, h: 2.6, d: 0.35, color: '#c9ad84', brick: '#8d4f3b', pocks: 46 }, stand: { w: 4.2, d: 2.6, h: 0.8, color: '#7a5a3a', rail: '#8c1f24' },
  cannon: { iron: '#33363a', wood: '#5b3d26', brass: '#b8913f', recoil: 0.55, back: 1.6 }, // recoil (m) and how fast it rolls back
};
/** The poster designs: ground, ink, three lines of type and a picture. `eye`, `fist`, `sun`, `silence`. */
export const POSTERS = {
  eye: { bg: '#e8d9b4', ink: '#8c1f24', top: 'EL GENERAL', big: 'TE VE', foot: 'SIEMPRE' }, fist: { bg: '#8c1f24', ink: '#f0e2bd', top: 'ORDEN', big: 'Y PAZ', foot: 'POR LA FUERZA' },
  sun: { bg: '#d99a3a', ink: '#2b2a2f', top: 'VIVA', big: 'BOMBASTO', foot: 'PADRE DEL PUEBLO' }, silence: { bg: '#2f3b45', ink: '#ead9b0', top: 'LAS PAREDES', big: 'OYEN', foot: 'CALLE USTED' },
};
REGIME_DRESSING.posters = POSTERS;
