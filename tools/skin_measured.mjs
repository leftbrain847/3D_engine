// Trim the ISSA skin statistics (group statistics: one cell per group and site, pooled over sex and age, and the
// within-person site-minus-cheek differences per group) to the sites
// the faces use, into data/skin_measured.json. Only group statistics are copied, never anything per person.
//   node tools/skin_measured.mjs <skin_stats.json>
// The input: { source, space, cells: [{ group, sex, age, site, n, albedo, lab: { p5 .. p95 } }],
//   site_offsets: [{ group (null: pooled), site, vs: 'cheek', n, dlab: { p5 .. p95 } }] }
// built from the International Skin Spectra Archive (Xiao et al., Scientific Data 2025, doi:10.1038/s41597-025-04857-5).
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const P = ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95'];
const SITES = ['cheek', 'forehead', 'nose_tip', 'chin', 'neck', 'hand_back'];
const src = JSON.parse(await readFile(process.argv[2], 'utf8'));
const r4 = (a) => a.map((x) => Math.round(x * 1e4) / 1e4), r2 = (a) => a.map((x) => Math.round(x * 100) / 100);
const groups = {};
for (const c of src.cells) {
  if (!c.group || c.sex != null || c.age != null || !SITES.includes(c.site) || c.n < 10) continue;
  (groups[c.group] ||= {})[c.site] = {
    n: c.n,
    albedo: Object.fromEntries(P.map((k) => [k, r4(c.albedo[k])])),
    lab: Object.fromEntries(P.map((k) => [k, r2(c.lab[k])])),
  };
}
// within-person differences, site minus cheek (CIELAB), per group and pooled over every group (group null: 'all')
const offsets = {};
for (const o of src.site_offsets || []) {
  if (!SITES.includes(o.site) || o.vs !== 'cheek' || o.n < 10) continue;
  (offsets[o.group ?? 'all'] ||= {})[o.site] = { n: o.n, dlab: Object.fromEntries(P.map((k) => [k, r2(o.dlab[k])])) };
}
const out = {
  source: 'International Skin Spectra Archive (ISSA): Xiao et al., Scientific Data 2025, doi:10.1038/s41597-025-04857-5. Spectrophotometer readings, specular included.',
  space: 'albedo: linear-sRGB diffuse reflectance under D65 (CIE 1931 2 deg); lab: CIELAB D65',
  note: 'Group statistics only: percentiles per group and site, pooled over sex and age (groups), and percentiles of the within-person difference site minus cheek per group and over all groups (site_offsets); every cell n >= 10. No Latin American or Pacific groups; the deepest p10 is about L* 33.',
  made: 'node tools/skin_measured.mjs <skin_stats.json>',
  sites: SITES,
  groups,
  site_offsets: offsets,
};
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(new URL('../data/skin_measured.json', import.meta.url), JSON.stringify(out, null, 1).replace(/\[[-0-9.,\s]+\]/g, (a) => a.replace(/\s+/g, '')) + '\n'); // number arrays on one line
console.log(Object.entries(groups).map(([g, s]) => `${g}: ${Object.keys(s).join(' ')}`).join('\n'));
