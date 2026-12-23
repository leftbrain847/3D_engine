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
export function greatHelm(m, level, bone, top, z, chest) {
  const s = at(bone), k = CASTLE_SOLDIERS.big.head;
  const r = (dy, rx, rz, tone = T.helm, dz = 0, e = 2.3) => along([0, top + dy * k, z + dz * k], [0, 1, 0], rx * k, rz * k, tone, s, e, [1, 0, 0]);
  if (level === 2) loft(m, [r(-0.24, 0.125, 0.14), r(0.1, 0.1, 0.11)], 3, { cap: [false, false] });
  else loft(m, level ? [r(-0.23, 0.11, 0.125), r(0.02, 0.128, 0.14), r(0.11, 0.09, 0.1)]
    : [r(-0.245, 0.104, 0.118), r(-0.23, 0.12, 0.136), r(-0.12, 0.124, 0.14), r(0.01, 0.129, 0.142), r(0.085, 0.112, 0.124), r(0.11, 0.062, 0.07)], level ? 6 : 12, { cap: [true, true] });
  if (!level) {
    // the eye slit and the upright reinforcing bar, proud of the face
    loft(m, [r(-0.118, 0.127, 0.145, T.slit, 0.001), r(-0.095, 0.128, 0.146, T.slit, 0.001)], 12, { cap: [false, false] });
    rod(m, [0, top - 0.225 * k, z + 0.142 * k], [0, top + 0.02 * k, z + 0.147 * k], 0.014, 0.014, 4, T.finial, s, { side: [1, 0, 0] });
    // the visor's rim over the slit
    loft(m, [r(-0.085, 0.131, 0.148, T.hem), r(-0.068, 0.146, 0.168, T.finial, 0.004), r(-0.052, 0.13, 0.146, T.hem)], 12, { cap: [false, false] });
  }
  if (level < 2) {
    // the gorget: a wide collar from the shoulders up under the helm
    const g = (y, rx, rz, tone) => along([0, y, -0.008], [0, 1, 0], rx, rz, tone, at(chest), 2.2, [1, 0, 0]);
    loft(m, [g(1.5, 0.2, 0.155, T.hem), g(1.545, 0.175, 0.14, T.finial), g(1.62, 0.085, 0.085, T.helm)], level ? 6 : 10, { cap: [false, false] });
  }
  // the crest: lobes rising from the crown, front to back, each sweeping further back and drooping
  // [root z, root y, tip back, tip up, half width, half thickness]
  const lobes = [[0.07, 0.08, 0.14, 0.34, 0.05, 0.05], [0.01, 0.1, 0.27, 0.36, 0.06, 0.058], [-0.05, 0.09, 0.36, 0.24, 0.058, 0.055], [-0.09, 0.05, 0.37, 0.07, 0.05, 0.048]];
  const use = level === 2 ? [[0.03, 0.07, 0.34, 0.36, 0.07, 0.15]] : level ? [lobes[0], lobes[1], lobes[3]] : lobes;
  for (const [z0, y0, back, up, w, th] of use) {
    const p = (yy, zz, f) => ({ c: [0, top + yy * k, z + zz * k], u: [w * f * k * 1.25, 0, 0], v: [0, th * f * k * 0.75, th * f * k * 0.75], e: 2, tone: T.plume, skin: s });
    const rows = [p(y0, z0, 0.55), p(y0 + up * 0.72, z0 - back * 0.22, 1.15), p(y0 + up, z0 - back * 0.62, 0.95), p(y0 + up * 0.66, z0 - back, 0.08)];
    loft(m, level ? [rows[0], rows[2], rows[3]] : rows, level === 2 ? 3 : level ? 4 : 6, { cap: [false, false] });
  }
}

/** A cloak from the shoulders to the calves, following the back, in deep folds. rows: [y, half width, z, weights]. */
export function cloak(m, b, level) {
  const chest = [[b.Spine1, 1]], waist = [[b.Spine, 0.6], [b.Hips, 0.4]];
  const low = (leg) => (p) => [[b.Hips, 1 - leg], [p[0] >= 0 ? b.LeftUpLeg : b.RightUpLeg, leg]];
  const rows = [[1.58, 0.22, -0.11, chest], [1.5, 0.36, -0.185, chest], [1.25, 0.4, -0.2, chest], [1.04, 0.46, -0.2, waist], [0.76, 0.55, -0.205, low(0.45)], [0.4, 0.63, -0.215, low(0.6)]];
  if (level === 2) {
    const v = [[1.55, 0.34, -0.17, chest], [0.42, 0.66, -0.22, low(0.55)]].flatMap(([y, w, z, sk]) => [-w, w].map((x) => ({ x, y, z, sk })));
    const put = (dz) => v.map((c) => m.verts.push({ p: [c.x, c.y, c.z + dz], ...skin(typeof c.sk === 'function' ? c.sk([c.x]) : c.sk), tone: T.cloak }) - 1);
    const out = put(-0.012), inn = put(0.012);
    m.tris.push([out[0], out[1], out[3]], [out[0], out[3], out[2]], [inn[0], inn[3], inn[1]], [inn[0], inn[2], inn[3]]);
    return;
  }
  const use = level ? [rows[0], rows[2], rows[5]] : rows, cols = level ? 6 : 12;
  // two faces a little apart, the edges curling forward round the body, three folds running down
  const face = (dz, shade) => use.map(([y, w, z, sk], i) => Array.from({ length: cols + 1 }, (_, c) => {
    const u = (c / cols) * 2 - 1, ridge = 0.5 + 0.5 * Math.cos(u * 3 * Math.PI), deep = 0.085 * Math.min(1, i / (level ? 1 : 3));
    const p = [u * w, y - (i === 0 ? 0.03 * u * u : 0), z + 0.11 * u * u * u * u - deep * (1 - ridge) + 0.02 * deep + dz];
    return m.verts.push({ p, ...skin(typeof sk === 'function' ? sk(p) : sk), tone: Math.round((i === use.length - 1 ? T.hem : T.cloak) * shade * (0.8 + 0.2 * (1 - ridge))) }) - 1;
  }));
  const out = face(-0.011, 1), inn = face(0.011, 0.72);
  for (let i = 0; i + 1 < use.length; i++) for (let c = 0; c < cols; c++) {
    m.tris.push([out[i][c], out[i][c + 1], out[i + 1][c + 1]], [out[i][c], out[i + 1][c + 1], out[i + 1][c]]);
    m.tris.push([inn[i][c], inn[i + 1][c + 1], inn[i][c + 1]], [inn[i][c], inn[i + 1][c], inn[i + 1][c + 1]]);
  }
}

/** A sheathed knife at the right of the belt. */
export function knife(m, level, bone) {
  if (level) return;
  const s = at(bone), o = { side: [1, 0, 0] };
  rod(m, [-0.19, 1.07, 0.07], [-0.235, 0.82, 0.075], 0.032, 0.012, level ? 3 : 4, T.scabbard, s, o);
  rod(m, [-0.185, 1.075, 0.07], [-0.165, 1.19, 0.068], 0.022, 0.026, level ? 3 : 4, T.finial, s, o);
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
  const s = at(bone), r = level === 2 ? 0.05 : 0.036;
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
  const rows = [0, 0.34, 0.66, 1];
  for (const side of [1, -1]) {
    const gap = F.gap * side;
    const v = (u, h, tone) => {
      // the fly end is cut to a swallowtail
      const notch = u > 0.999 ? F.notch * F.length * Math.max(0, 1 - Math.abs(h - 0.5) * 2) : 0;
      return m.verts.push({ p: [gap, top - h * H * (1 - 0.06 * u) - 0.03 * H * u, -(u * F.length - notch)], ...weights(u), tone }) - 1;
    };
    for (let j = 0; j + 1 < rows.length; j++) for (let c = 0; c < cols; c++) {
      const tone = j === 1 || c === 1 ? T.device : T.flag;
      // a swallowtail needs a middle row on the last column
      const strips = c === cols - 1 && j === 1 ? [[rows[1], 0.5], [0.5, rows[2]]] : [[rows[j], rows[j + 1]]];
      for (const [h0, h1] of strips) {
        const a = v(c / cols, h0, tone), b = v((c + 1) / cols, h0, tone), d = v(c / cols, h1, tone), e = v((c + 1) / cols, h1, tone);
        if (side > 0) m.tris.push([a, b, e], [a, e, d]); else m.tris.push([a, e, b], [a, d, e]);
      }
    }
  }
}

export { along, ring, V3 };
