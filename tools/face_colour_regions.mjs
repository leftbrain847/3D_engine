// Trim the MCD-rPPG face colour statistics (group statistics over 596 people: percentiles of each person's regional
// colour relative to their own cheek, and of their cheek's blotchiness) to the metrics the faces use, into
// data/face_colour_regions.json, with the rejected metrics named and why. Only group statistics are copied, never
// anything per person. The pooled values the faces use (FACES.skin.regions) are worked out here too.
//   node tools/face_colour_regions.mjs <face_colour.json>
// The input: { source, population_caveat, method, counts, cells: [{ cell, n_people, metrics: { name: { n, p5 .. p95 } } }] }
// built from MCD-rPPG (Egorov et al., ACM MM 2025, doi:10.1145/3746027.3758255, CC BY 4.0).
import { readFile, writeFile } from 'node:fs/promises';

const P = ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95'];
/** The regions the faces tint (the analysis's names; _l/_r are image sides) and the blotch bands they use. */
export const REGION_SRC = { under_eye: ['under_eye_l', 'under_eye_r'], upper_lip: ['upper_lip'], nasolabial: ['nasolabial_l', 'nasolabial_r'], jaw: ['jaw_l', 'jaw_r'] };
export const BLOTCH_BANDS = ['6-12mm', '12-24mm'];
const r3 = (x) => Math.round(x * 1000) / 1000;
/** Pool sides by averaging their quantile functions (each percentile the mean of the sides'): the side-to-side lighting difference averages out instead of widening the spread. */
export const pool = (sides) => P.map((k) => r3(sides.reduce((s, d) => s + d[k], 0) / sides.length));
/** A blotch percentile less the camera's noise floor in quadrature (its median SD in that band): sqrt(p² - noise²). */
export const denoise = (b, noise) => Object.fromEntries(P.map((k) => [k, Math.sqrt(Math.max(0, b[k] ** 2 - noise.p50 ** 2))]));

if (import.meta.url === `file://${process.argv[1]}`) {
  const src = JSON.parse(await readFile(process.argv[2], 'utf8'));
  const all = src.cells.find((c) => c.cell === 'all'), M = all.metrics;
  const cut = (m) => ({ n: m.n, ...Object.fromEntries(P.map((k) => [k, m[k]])) });
  const regions = {};
  for (const names of Object.values(REGION_SRC)) for (const r of names) regions[r] = { da: cut(M[`region_vs_cheek.${r}.da`]), db: cut(M[`region_vs_cheek.${r}.db`]) };
  const blotch = {};
  for (const ch of ['cheek_l', 'cheek_r']) for (const b of BLOTCH_BANDS) (blotch[ch] ||= {})[b] = { a: cut(M[`blotch_before.${ch}.a.${b}`]), noise: cut(M[`blotch_before.${ch}.a.${b}.noise`]) };
  for (const v of [...Object.values(regions).flatMap((r) => [r.da, r.db]), ...Object.values(blotch).flatMap((c) => Object.values(c).flatMap((b) => [b.a, b.noise]))]) if (v.n < 10) throw new Error('a cell under 10 people');
  const used = {
    regions: Object.fromEntries(Object.entries(REGION_SRC).map(([k, names]) => [k, { da: pool(names.map((r) => regions[r].da)), db: pool(names.map((r) => regions[r].db)) }])),
    blotch: Object.fromEntries(BLOTCH_BANDS.map((b) => [b, pool(['cheek_l', 'cheek_r'].map((ch) => denoise(blotch[ch][b].a, blotch[ch][b].noise)))])),
  };
  const out = {
    source: 'MCD-rPPG: Egorov et al., ACM MM 2025, doi:10.1145/3746027.3758255, licensed CC BY 4.0. Front Full HD webcam video frames at rest; colour analysis of 596 people (group statistics only: no ids, no per-person rows).',
    license: 'CC BY 4.0 (the source dataset); these are derived group statistics, credited to it.',
    population: `${all.n_people} people; ${src.population_caveat}`,
    method: 'Uncalibrated webcam (sRGB assumed, auto exposure and white balance) to CIELAB D65. Faces aligned by the eyes (inter-pupil distance 63 px, assumed 63 mm, so 1 px = 1 mm), regions fixed rectangles in inter-pupil units (guessed fractions, checked on a mean face). Region values: per person, the region minus the same frame\'s cheek (same side for side regions), averaged over frames; percentiles over people. Blotchiness: per person, the mean aligned map with a 2D order-2 polynomial taken off (shading), difference-of-Gaussian bands (A-B mm = G(sigma A/2) - G(sigma B/2)), robust SD (1.4826 x MAD) in the cheek rectangle (about 28 x 26 mm), in CIELAB a* units; noise: the temporal noise floor of the mean map in that band.',
    made: 'node tools/face_colour_regions.mjs <face_colour.json>',
    percentiles: P,
    regions,
    blotch,
    used: {
      note: 'What FACES.skin.regions holds. Regions: da*, db* against the cheek, the two image sides pooled by averaging their percentiles (the side difference is mostly lighting). Blotch: cheek a* SD per band, each percentile less the band\'s median noise floor in quadrature, the two cheeks pooled the same way.',
      ...used,
    },
    rejected: {
      'every dL*': 'dominated by 3D shading (the lower face and jaw face away from overhead light), not skin colour',
      'left/right and symmetry metrics': 'side lighting, not skin',
      'flush (after exercise, absolute and relative)': 'absolute values carry the camera\'s auto exposure and white balance drift',
      'blotchiness at 3-6 mm': 'near the camera\'s resolution (0.7-1.1 px/mm before upsampling) and video compression',
      'blotchiness in L*': 'shading',
      'forehead, nose, chin against the cheek': 'kept from ISSA (data/skin_measured.json), which is calibrated; the webcam reads the forehead less red than ISSA does (the camera)',
      'perioral': 'not used: lies between the nasolabial and jaw regions, its median within 0.2 a* of the cheek',
      'age 25-34 cell': 'n = 12',
      'other cells (sex, age, BMI)': 'not used: the pooled cell only',
    },
  };
  await writeFile(new URL('../data/face_colour_regions.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify(out.used));
}
