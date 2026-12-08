// Fit FACES.skin.ramp: each melanin anchor's tone (sRGB hex) so the rendered cheek's albedo (face_skin.js skinSites)
// (as the archive would read it, specular included) lands on FACES.skin.target there (CIELAB knots from ISSA, data/skin_measured.json). Prints the ramp to paste in.
//   node tools/fit_skin_ramp.mjs
import { FACES, labToLin, linHex } from '../src/faces.js';
import { skinSites } from '../src/face_skin.js';
import { FACE_RENDER } from '../src/face_config.js';

const S = FACES.skin, n = S.ramp.length;
const at = (m) => { // the target knots, linear between them
  const T = S.target; let k = 0; while (k < T.length - 2 && m > T[k + 1][0]) k++;
  const [m0, ...a] = T[k], [m1, ...b] = T[k + 1], t = (m - m0) / (m1 - m0);
  return a.map((x, i) => x + (b[i] - x) * t);
};
const ramp = [];
for (let i = 0; i < n; i++) {
  const want = at(i / (n - 1)), w = labToLin(want).map((x) => x - FACE_RENDER.measuredSpecular); // the reading less its specular: the diffuse albedo
  let hex = linHex(w);
  for (let k = 0; k < 8; k++) { // the cheek's own factors (shade, blood) depend a little on the tone: iterate
    const got = skinSites({ colors: { skin: hex } }).albedo.cheek, tone = skinSites({ colors: { skin: hex } }).tone;
    hex = linHex(tone.map((t, j) => t * w[j] / got[j]));
  }
  const lab = skinSites({ colors: { skin: hex } }).lab.cheek;
  console.log(i / (n - 1), hex, 'want', want.map((x) => x.toFixed(1)).join(' '), 'got', lab.map((x) => x.toFixed(1)).join(' '));
  ramp.push(hex);
}
console.log(`ramp: [${ramp.map((h) => `'${h}'`).join(', ')}],`);
