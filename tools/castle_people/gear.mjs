// What the townsfolk, captain and banner carrier hold and wear beyond the soldiers' own pieces. Low-poly lofts, pure.
import { CASTLE_PEOPLE } from '../../kits/castle/soldiers/people/config.js';
import { CASTLE_SOLDIERS } from '../../kits/castle/soldiers/config.js';
import { loft, ring, rod, skin, V3 } from '../castle_soldiers/gear.js';

const T = CASTLE_PEOPLE.tone, F = CASTLE_PEOPLE.flag, { add, sub, mul, norm } = V3;
const at = (bone) => [[bone, 1]];
const along = (c, d, a, b, tone, s, e = 2.2, side) => ring(c, d, a, b, { tone, skin: s, e, side });

/** A mallet: grip at the origin, head up +y, striking along z. */
export function mallet(m, level, bone) {
  const s = at(bone);
  if (level === 2) return;
  rod(m, [0, -0.09, 0], [0, 0.34, 0], 0.024, 0.022, level ? 3 : 6, T.haft, s, { side: [1, 0, 0] });
  const h = (z, r) => along([0, 0.38, z], [0, 0, 1], r, r, T.mallet, s, 3, [1, 0, 0]);
  loft(m, level ? [h(-0.13, 0.075), h(0.13, 0.075)] : [h(-0.14, 0.06), h(-0.12, 0.082), h(0.12, 0.082), h(0.14, 0.06)], level ? 4 : 6);
}

/** A tied sack: its middle at the origin, lying along z. */
export function sack(m, level, bone) {
  const s = at(bone), r = (z, a, b, y = 0, tone = T.sack) => along([0, y, z], [0, 0, 1], a, b, tone, s, 2.6, [1, 0, 0]);
  if (level === 2) { loft(m, [r(-0.26, 0.1, 0.08), r(0, 0.18, 0.15), r(0.26, 0.08, 0.06)], 3, { cap: [false, false] }); return; }
  loft(m, level ? [r(-0.27, 0.1, 0.08), r(-0.1, 0.19, 0.155), r(0.16, 0.17, 0.14), r(0.3, 0.05, 0.05)]
    : [r(-0.29, 0.07, 0.04, -0.02), r(-0.25, 0.15, 0.11), r(-0.1, 0.2, 0.165), r(0.08, 0.185, 0.155), r(0.21, 0.13, 0.11, 0.01), r(0.27, 0.042, 0.042, 0.02, T.tie), r(0.3, 0.038, 0.038, 0.02, T.tie), r(0.37, 0.08, 0.06, 0.03)], level ? 4 : 10);
}

/** A squared beam: its middle at the origin, lying along z. */
export function timber(m, level, bone) {
  const s = at(bone), r = (z, a, tone) => along([0, 0, z], [0, 0, 1], a, a, tone, s, 7, [1, 0, 0]);
  const L = 0.82;
  if (level === 2) { loft(m, [r(-L, 0.08, T.timber), r(L, 0.08, T.timber)], 3, { cap: [false, false] }); return; }
  if (level) { loft(m, [r(-L, 0.08, T.timber), r(L, 0.08, T.timber)], 4); return; }
  // bevelled ends with darker end grain
  loft(m, [r(-L, 0.055, T.grain), r(-L + 0.018, 0.082, T.timber), r(L - 0.018, 0.082, T.timber), r(L, 0.055, T.grain)], 8);
}

/** A great helm (flat-topped, eye slit, breathing holes) with a tall plume. top: the crown's height, z its middle. */
export function greatHelm(m, level, bone, top, z) {
  const s = at(bone), k = CASTLE_SOLDIERS.big.head;
  const r = (dy, rx, rz, tone = T.helm, dz = 0, e = 2.3) => along([0, top + dy * k, z + dz * k], [0, 1, 0], rx * k, rz * k, tone, s, e, [1, 0, 0]);
  if (level === 2) return;
  loft(m, level ? [r(-0.23, 0.11, 0.125), r(-0.02, 0.128, 0.14), r(0.05, 0.09, 0.1)]
    : [r(-0.245, 0.104, 0.118), r(-0.23, 0.12, 0.136), r(-0.12, 0.124, 0.14), r(-0.02, 0.129, 0.142), r(0.035, 0.112, 0.124), r(0.055, 0.062, 0.07)], level ? 6 : 14, { cap: [true, true] });
  if (!level) {
    // the eye slit and the upright reinforcing bar, proud of the face
    loft(m, [r(-0.118, 0.127, 0.145, T.slit, 0.001), r(-0.095, 0.128, 0.146, T.slit, 0.001)], 14, { cap: [false, false] });
    rod(m, [0, top - 0.225 * k, z + 0.142 * k], [0, top + 0.02 * k, z + 0.147 * k], 0.014, 0.014, 4, T.finial, s, { side: [1, 0, 0] });
  }
  // the plume: a crest that sweeps up and back
  const big = 1.3, p = (y, zz, w, h) => ({ c: [0, top + (0.05 + (y - 0.05) * big) * k, z + zz * big * k], u: [w * big * k, 0, 0], v: [0, h * big * k * 0.8, h * big * k * 0.6], e: 2, tone: T.plume, skin: s });
  loft(m, [p(0.05, 0.02, 0.02, 0.025), p(0.17, -0.01, 0.05, 0.065), p(0.23, -0.11, 0.055, 0.075), p(0.17, -0.22, 0.042, 0.055), p(0.06, -0.27, 0.008, 0.01)], level ? 4 : 8, { cap: [false, false] });
}

/** A cloak from the shoulders to the calves, following the back. rows: [y, half width, z, weights]. */
export function cloak(m, b, level) {
  const chest = [[b.Spine1, 1]], waist = [[b.Spine, 0.6], [b.Hips, 0.4]];
  const low = (leg) => (p) => [[b.Hips, 1 - leg], [p[0] >= 0 ? b.LeftUpLeg : b.RightUpLeg, leg]];
  const rows = [[1.57, 0.17, -0.11, chest], [1.49, 0.265, -0.19, chest], [1.25, 0.25, -0.2, chest], [1.04, 0.27, -0.2, waist], [0.76, 0.31, -0.24, low(0.45)], [0.44, 0.34, -0.29, low(0.6)]];
  if (level === 2) {
    const v = [[1.55, 0.2, -0.16, chest], [0.5, 0.33, -0.27, low(0.55)]].flatMap(([y, w, z, sk]) => [-w, w].map((x) => ({ x, y, z, sk })));
    const put = (dz) => v.map((c) => m.verts.push({ p: [c.x, c.y, c.z + dz], ...skin(typeof c.sk === 'function' ? c.sk([c.x]) : c.sk), tone: T.cloak }) - 1);
    const out = put(-0.008), inn = put(0.008);
    m.tris.push([out[0], out[1], out[3]], [out[0], out[3], out[2]], [inn[0], inn[3], inn[1]], [inn[0], inn[2], inn[3]]);
    return;
  }
  const use = level ? [rows[0], rows[2], rows[5]] : rows, cols = level ? 4 : 8;
  // two faces a little apart, the edges curling forward round the body, folds running down
  const face = (dz, shade) => use.map(([y, w, z, sk], i) => Array.from({ length: cols + 1 }, (_, c) => {
    const u = (c / cols) * 2 - 1, fold = level ? 0 : 0.018 * (c % 2 ? 1 : -1) * Math.min(1, i / 2);
    const p = [u * w, y - (i === 0 ? 0.03 * u * u : 0), z + 0.11 * u * u * u * u + fold + dz];
    return m.verts.push({ p, ...skin(typeof sk === 'function' ? sk(p) : sk), tone: Math.round((i === use.length - 1 ? T.hem : T.cloak) * shade * (c % 2 ? 0.86 : 1)) }) - 1;
  }));
  const out = face(-0.009, 1), inn = face(0.009, 0.72);
  for (let i = 0; i + 1 < use.length; i++) for (let c = 0; c < cols; c++) {
    m.tris.push([out[i][c], out[i][c + 1], out[i + 1][c + 1]], [out[i][c], out[i + 1][c + 1], out[i + 1][c]]);
    m.tris.push([inn[i][c], inn[i + 1][c + 1], inn[i][c + 1]], [inn[i][c], inn[i + 1][c], inn[i + 1][c + 1]]);
  }
}

/** A short sword in its scabbard, hung at the left hip. */
export function scabbard(m, level, bone) {
  if (level === 2) return;
  const s = at(bone), a = [0.2, 1.08, 0.02], b = [0.31, 0.55, -0.09];
  rod(m, a, b, 0.036, 0.022, level ? 3 : 6, T.scabbard, s, { side: [1, 0, 0] });
  if (level) return;
  const d = norm(sub(a, b)), g = add(a, mul(d, 0.015)), h = add(a, mul(d, 0.15));
  rod(m, add(g, [0, 0, -0.085]), add(g, [0, 0, 0.085]), 0.018, 0.018, 4, T.finial, s, { side: [1, 0, 0] });
  rod(m, g, h, 0.018, 0.018, 5, T.belt, s);
  rod(m, h, add(h, mul(d, 0.035)), 0.03, 0.024, 6, T.finial, s);
}

/** The banner's pole (grip at the origin, up +y), and its hoist rings. */
export function pole(m, level, bone) {
  const s = at(bone), r = level === 2 ? 0.04 : 0.03;
  rod(m, [0, F.butt, 0], [0, F.top, 0], r, r * 0.85, level === 2 ? 3 : level ? 4 : 7, T.pole, s, { cap: [!level, level !== 2], side: [1, 0, 0] });
  if (level === 2) return;
  const tip = (y, w) => along([0, y, 0], [0, 1, 0], w, w * 0.5, T.finial, s, 1.3, [1, 0, 0]);
  loft(m, [tip(F.top, 0.035), tip(F.top + 0.07, 0.075), tip(F.top + 0.22, 0.004)], 4, { cap: [true, false] });
  if (level) return;
  for (const y of [F.top - 0.06, F.top - F.height + 0.04]) rod(m, [0, y - 0.02, 0], [0, y + 0.02, 0], 0.046, 0.046, 7, T.finial, s, { side: [1, 0, 0] });
}

/** The cloth, both faces, in pole space: hoist at z = 0, flying toward -z, a swallowtail end. bones: [pole, flag1..3].
 *  A darker cross is woven in, so it reads as a flag and not a sheet of card. */
export function flag(m, level, bones) {
  const cols = level === 2 ? 3 : level ? 3 : F.columns, top = F.top - 0.02, H = F.height;
  const weights = (u) => { const s = u * 3, i = Math.min(2, Math.floor(s + 1e-9)), k = s - i; return skin([[bones[i], 1 - k], [bones[i + 1], k]]); };
  // rows of the cloth as shares of its height, with the tone of each band
  const rows = level ? [0, 1] : [0, 0.38, 0.62, 1];
  for (const side of [1, -1]) {
    const gap = 0.007 * side;
    const v = (u, h, tone) => {
      // the fly end is cut to a swallowtail
      const notch = u > 0.999 ? 0.22 * F.length * Math.max(0, 1 - Math.abs(h - 0.5) * 2) : 0;
      return m.verts.push({ p: [gap, top - h * H * (1 - 0.06 * u) - 0.03 * H * u, -(u * F.length - notch)], ...weights(u), tone }) - 1;
    };
    for (let j = 0; j + 1 < rows.length; j++) for (let c = 0; c < cols; c++) {
      const tone = !level && (j === 1 || c === 1) ? T.device : T.flag;
      // a swallowtail needs a middle row on the last column
      const mid = c === cols - 1 && rows.length === 2;
      const strips = mid ? [[0, 0.5], [0.5, 1]] : [[rows[j], rows[j + 1]]];
      for (const [h0, h1] of strips) {
        const a = v(c / cols, h0, tone), b = v((c + 1) / cols, h0, tone), d = v(c / cols, h1, tone), e = v((c + 1) / cols, h1, tone);
        if (side > 0) m.tris.push([a, b, e], [a, e, d]); else m.tris.push([a, e, b], [a, d, e]);
      }
    }
  }
}

export { along, ring, V3 };
