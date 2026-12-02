// The football outfit: a uniform (uniform.js) as garments for src/gear.js, a material recipe, prints and the team
// atlas. Plain data and small functions; no imports from src/ and no three.js (src/figures.js passes what it needs).
//
//   footballOutfit(uniform, player) -> { key, garments, material, prints(cells), atlas(team), attachments }
//
// Garment fields read the body at rest through ctx (src/gear.js gearContext): joints, along(), around(), and
// ctx.w(i, bones) (the skin weight of vertex i on those bones). The body stands with arms down, facing +z, feet at y = 0;
// +x is the body's left.
import { withUniformDefaults, stripeBands } from './uniform.js';
import { HELMET, buildHelmet, buildCap, helmetPaint, helmetDecalItems } from './helmet.js';

/** Every size here, in metres (or as noted): what makes the gear look like football gear. */
export const OUTFIT = {
  slots: { jersey: 0, sleeve: 1, pants: 2, socks: 3, cleats: 4, gloves: 5, undershirt: 6 },
  jersey: {
    hemBelowHip: -0.05,        // jersey bottom, from the hip joint (tucked into the pants)
    neck: { side: 0.085, front: 0.11, back: 0.075, squash: 0.95, shift: 0.0, below: 0.13 }, // the neck opening (radius by direction, m)
    hull: { wide: 0.055, deep: 0.16, zc: 0.03, waist: [0.175, 0.14], top: 0.1, dome: 0.12, full: -0.02 }, // pads' box under the jersey
    sleeve: 0.42,              // sleeve hem, as a fraction from the shoulder joint to the elbow
    thick: 0.011,              // cloth off the skin
    pad: { lift: 0.06, radius: 0.16, height: 0.06, ride: 0.75 }, // shoulder pads under it
    collarBand: 0.016, yokeBand: 0.11, stripeWidth: 0.018, stripeGap: 0.012, stripeFromHem: 0.022,
  },
  pants: { waistAboveHip: 0.075, belowKnee: 0.075, thick: 0.012, thighPad: 0.012, kneePad: 0.018, belt: 0.035, stripeWidth: 0.016 },
  socks: { overlap: 0.035, aboveAnkle: 0.03, thick: 0.004, stripeWidth: 0.02, stripeTop: 0.05 },
  cleats: { aboveAnkle: 0.045, thick: 0.016, sole: 0.012, soleBand: 0.022, smooth: 20 },
  gloves: { cuff: 0.9, thick: 0.0035 },
  undershirt: { thick: 0.004, wrist: 0.96 },
  /** Prints on the jersey: front and back numbers (each digit a box), sleeve numbers, the nameplate. */
  prints: {
    front: { y: 0.17, h: 0.2, w: 0.11, gap: 0.006 },      // y: above the Spine joint
    back: { y: 0.1, h: 0.27, w: 0.145, gap: 0.008 },
    sleeve: { h: 0.06, w: 0.034, at: 0.065, gap: 0.002 },  // at: metres above the sleeve hem
    name: { above: 0.045, h: 0.05, w: 0.3 },
    armRadius: 0.06, legRadius: 0.085,                     // to turn angles round a limb into metres
  },
  colors: { soleDark: '#141414', belt: '#202020' },
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ARM = (s) => [`${s}Arm`, `${s}ForeArm`, `${s}Hand`, `${s === 'Left' ? 'L' : 'R'}Thumb`, `${s}FingerBase`, `${s}HandFinger1`];
const HAND = (s) => [`${s}Hand`, `${s === 'Left' ? 'L' : 'R'}Thumb`, `${s}FingerBase`, `${s}HandFinger1`];
const LEG = (s) => [`${s}UpLeg`, `${s}Leg`, `${s}Foot`, `${s}ToeBase`];
const side = (p) => (p.x >= 0 ? 'Left' : 'Right');

/** The garments a uniform asks for (the geometry depends only on these choices, not on colours: `key`). */
export function footballGarments(u = {}) {
  const O = OUTFIT, S = O.slots;
  const armW = (ctx, i) => ctx.w(i, ARM('Left')) + ctx.w(i, ARM('Right'));
  const legW = (ctx, i) => ctx.w(i, LEG('Left')) + ctx.w(i, LEG('Right'));
  const armT = (p, ctx) => ctx.along(p, `${side(p)}Arm`, `${side(p)}ForeArm`).t;
  // the neckline: a cylinder round the neck (wider and lower at the front); the band is measured out from it
  const neckOpen = (p, ctx) => {
    const n = ctx.j('Neck'), N = O.jersey.neck, dx = p.x - n.x, dz = p.z - (n.z + N.shift), th = Math.atan2(dx, dz);
    const R = N.side + (N.front - N.side) * Math.max(0, Math.cos(th)) ** 2 + (N.back - N.side) * Math.max(0, -Math.cos(th)) ** 2;
    return Math.hypot(dx * N.squash, dz) - R; // > 0 outside the opening
  };
  const collarDist = (p, ctx) => Math.max(neckOpen(p, ctx), ctx.j('Neck').y - O.jersey.neck.below - p.y);
  const hemY = (ctx) => ctx.j('Hips').y + O.jersey.hemBelowHip;
  // shoulder-pad caps over each shoulder
  const pads = (p, ctx) => {
    const P = O.jersey.pad; let b = 0;
    for (const s of ['Left', 'Right']) {
      const a = ctx.j(`${s}Arm`), c = { x: a.x * 0.82, y: a.y + P.lift, z: a.z - 0.01 };
      const d = Math.hypot((p.x - c.x) * 0.85, (p.y - c.y) * 1.2, p.z - c.z);
      b = Math.max(b, P.height * sm(P.radius, 0, d) ** 0.6);
    }
    return b;
  };
  // the hull the jersey hangs on: a boxy section (superellipse) that is pad-wide at the chest and narrows to the waist
  const hull = (p, ctx) => {
    const H = O.jersey.hull, s1 = ctx.j('Spine1'), hips = ctx.j('Hips'), arm = ctx.j('LeftArm');
    const top = s1.y + H.top, t = sm(hemY(ctx), s1.y + H.full, p.y);
    const over = (p.y - top) / H.dome; if (over >= 1) return 0;
    const k = over > 0 ? Math.sqrt(1 - over * over) : 1; // a dome over the shoulders, not a cut-off
    const hx = (H.waist[0] + (arm.x + H.wide - H.waist[0]) * t) * k, hz = (H.waist[1] + (H.deep - H.waist[1]) * t) * (0.5 + 0.5 * k), zc = hips.z + (s1.z + H.zc - hips.z) * t;
    const r = ((Math.abs(p.x) / hx) ** 4 + (Math.abs(p.z - zc) / hz) ** 4) ** 0.25;
    return Math.max(0, (1 - r) * Math.min(hx, hz)) * sm(hemY(ctx), hemY(ctx) + 0.1, p.y);
  };
  // one offset for the jersey's body and sleeves (they meet at the armpit): the pads' hull, fading down the arm
  const padded = (p, ctx, w) => {
    const a = Math.min(1, 2 * (w(ARM('Left')) + w(ARM('Right'))));
    return O.jersey.thick + Math.max(hull(p, ctx), pads(p, ctx)) * (1 - a * sm(0.1, 0.45, armT(p, ctx)));
  };
  const jersey = {
    name: 'jersey', slot: S.jersey, cover: 0.02,
    field: (p, ctx, i) => { const a = armW(ctx, i); const fa = O.jersey.sleeve - armT(p, ctx); const ft = Math.min(p.y - hemY(ctx), collarDist(p, ctx), ctx.j('Neck').y + 0.02 - p.y, 0.5 - ctx.w(i, ['Head', 'Neck1'])); return a > 0.5 ? Math.min(fa * 0.3, ft + 0.2) : Math.min(ft, 0.5 - legW(ctx, i)); },
    offset: (p, n, ctx, w) => padded(p, ctx, w),
    coords: (p, ctx) => [p.y - ctx.j('Spine').y, collarDist(p, ctx)],
    rigid: { bone: 'Spine1', amount: (p, ctx) => O.jersey.pad.ride * sm(0.01, O.jersey.pad.height, Math.max(pads(p, ctx), hull(p, ctx))) * (1 - sm(0.12, 0.3, armT(p, ctx))) },
  };
  // sleeves are part of the jersey shell above; a separate slot paints them: the jersey splits at the armpit
  const sleeve = {
    name: 'sleeve', slot: S.sleeve, cover: 0.02,
    field: (p, ctx, i) => Math.min((O.jersey.sleeve - armT(p, ctx)) * 0.3, armW(ctx, i) - 0.5),
    offset: (p, n, ctx, w) => padded(p, ctx, w),
    coords: (p, ctx) => {
      const s = side(p), a = ctx.j(`${s}Arm`), e = ctx.j(`${s}ForeArm`), L = Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z);
      const ang = ctx.around(p, `${s}Arm`, `${s}ForeArm`, [s === 'Left' ? 1 : -1, 0, 0]);
      return [ang * O.prints.armRadius, (O.jersey.sleeve - armT(p, ctx)) * L, Math.cos(ang)];
    },
    rigid: jersey.rigid,
  };
  const torso = { ...jersey, field: (p, ctx, i) => Math.min(jersey.field(p, ctx, i), 0.5 - armW(ctx, i)) };
  const kneeY = (ctx) => (ctx.j('LeftLeg').y + ctx.j('RightLeg').y) / 2;
  const pants = {
    name: 'pants', slot: S.pants, cover: 0.02,
    field: (p, ctx, i) => Math.min(ctx.j('Hips').y + O.pants.waistAboveHip - p.y, p.y - (kneeY(ctx) - O.pants.belowKnee), 0.5 - armW(ctx, i)),
    offset: (p, n, ctx) => {
      const k = ctx.j(`${side(p)}Leg`), front = Math.max(0, n.z);
      const knee = O.pants.kneePad * front * sm(0.09, 0, Math.hypot(p.y - k.y - 0.02, (p.x - k.x) * 0.8));
      const thigh = O.pants.thighPad * front * sm(k.y + 0.05, k.y + 0.15, p.y) * sm(ctx.j('Hips').y - 0.08, ctx.j('Hips').y - 0.18, p.y);
      const tuck = sm(hemY(ctx) - 0.05, hemY(ctx) + 0.02, p.y) * (hull(p, ctx) + O.jersey.thick + 0.007);
      return (O.pants.thick + Math.max(knee + thigh, tuck)) * (1 - 0.7 * sm(-0.3, -0.8, n.y));
    },
    coords: (p, ctx) => { const s = side(p), a = ctx.around(p, `${s}UpLeg`, `${s}Leg`, [s === 'Left' ? 1 : -1, 0, 0]); return [a * O.prints.legRadius, ctx.j('Hips').y + O.pants.waistAboveHip - p.y, Math.cos(a)]; },
  };
  const ankleY = (ctx) => (ctx.j('LeftFoot').y + ctx.j('RightFoot').y) / 2;
  const socks = {
    name: 'socks', slot: S.socks, cover: 0.015,
    field: (p, ctx, i) => Math.min(kneeY(ctx) - O.pants.belowKnee + O.socks.overlap - p.y, p.y - (ankleY(ctx) + O.socks.aboveAnkle - 0.02), legW(ctx, i) - 0.5),
    offset: () => O.socks.thick,
    coords: (p, ctx) => [0, kneeY(ctx) - O.pants.belowKnee + O.socks.overlap - p.y],
  };
  const cleats = {
    name: 'cleats', slot: S.cleats, cover: 0.012,
    field: (p, ctx, i) => Math.min(ankleY(ctx) + O.cleats.aboveAnkle - p.y, legW(ctx, i) - 0.5),
    offset: (p, n) => O.cleats.thick + O.cleats.sole * sm(-0.3, -0.8, n.y),
    coords: (p) => [0, p.y], smooth: O.cleats.smooth,
  };
  const gloves = {
    name: 'gloves', slot: S.gloves, cover: 0.03,
    field: (p, ctx, i) => Math.min(ctx.along(p, `${side(p)}ForeArm`, `${side(p)}Hand`).t - O.gloves.cuff, armW(ctx, i) - 0.5),
    offset: () => O.gloves.thick,
    coords: () => [0, 0],
  };
  const under = {
    name: 'undershirt', slot: S.undershirt, cover: 0.03,
    field: (p, ctx, i) => Math.min(armW(ctx, i) - 0.5, armT(p, ctx) - (O.jersey.sleeve - 0.08), O.undershirt.wrist - ctx.along(p, `${side(p)}ForeArm`, `${side(p)}Hand`).t + (armT(p, ctx) < 1 ? 1 : 0)),
    offset: () => O.undershirt.thick,
    coords: () => [0, 0],
  };
  const list = [torso, sleeve, pants, socks, cleats];
  if (u.gloves) list.push(gloves);
  if (u.undershirt) list.push(under);
  return { key: `fb1|g${u.gloves ? 1 : 0}|u${u.undershirt ? 1 : 0}`, garments: list };
}

/** The outfit material: slot colours, roughness, bands (collar, yoke, sleeve, pants and sock stripes). */
export function footballMaterial(u) {
  const O = OUTFIT, S = O.slots, J = u.jersey;
  const palette = []; const pal = (c) => { const k = palette.indexOf(c); if (k >= 0) return k; palette.push(c); return palette.length - 1; };
  const bands = [];
  bands.push({ slot: S.jersey, from: -1, to: O.jersey.collarBand, color: pal(J.collar) });
  if (J.yoke && J.yoke !== J.body) bands.push({ slot: S.jersey, from: O.jersey.collarBand, to: O.jersey.yokeBand, color: pal(J.yoke) });
  // sleeve stripes: count bands from the hem up, cycling the colours
  const ss = J.sleeveStripes || {}; const n = ss.count || 0;
  for (let k = 0; k < n; k++) {
    const from = O.jersey.stripeFromHem + k * (O.jersey.stripeWidth + O.jersey.stripeGap);
    bands.push({ slot: S.sleeve, from, to: from + O.jersey.stripeWidth, color: pal(ss.colors?.[k % (ss.colors.length || 1)] || J.collar) });
  }
  bands.push({ slot: S.sleeve, from: -1, to: 0.008, color: pal(J.collar) }); // the hem's binding
  const limbStripe = (slot, st, width) => {
    const cs = st?.colors?.length ? st.colors : ['#ffffff'];
    for (const [a, b, c] of stripeBands(st?.style, cs.length)) bands.push({ slot, from: a * width, to: b * width, color: pal(cs[c]), axis: 1 });
  };
  limbStripe(S.pants, u.pants.stripe, O.pants.stripeWidth);
  bands.push({ slot: S.pants, from: -1, to: O.pants.belt, color: pal(OUTFIT.colors.belt) });
  // socks: horizontal stripes near the top
  if (u.socks.stripe?.style && u.socks.stripe.style !== 'none') {
    const cs = u.socks.stripe.colors?.length ? u.socks.stripe.colors : ['#ffffff'];
    for (const [a, b, c] of stripeBands(u.socks.stripe.style, cs.length)) bands.push({ slot: S.socks, from: O.socks.stripeTop + a * O.socks.stripeWidth, to: O.socks.stripeTop + b * O.socks.stripeWidth, color: pal(cs[c]) });
  }
  bands.push({ slot: S.cleats, from: -1, to: O.cleats.soleBand, color: pal(OUTFIT.colors.soleDark) });
  const slots = [];
  slots[S.jersey] = { color: J.body, color2: J.pattern === 'vstripes' ? (J.sleeve !== J.body ? J.sleeve : '#111111') : J.body, pattern: J.pattern === 'vstripes' ? 'vstripes' : 'none', patternScale: 0.1, rough: 0.72 };
  slots[S.sleeve] = { color: J.sleeve, color2: J.pattern === 'vstripes' ? (J.body) : J.sleeve, pattern: J.pattern === 'vstripes' ? 'vstripes' : 'none', patternScale: 0.1, rough: 0.72 };
  slots[S.pants] = { color: u.pants.color, rough: 0.55 };
  slots[S.socks] = { color: u.socks.color, rough: 0.9 };
  slots[S.cleats] = { color: u.cleats, rough: 0.35 };
  slots[S.gloves] = { color: u.gloves || '#222222', rough: 0.6 };
  slots[S.undershirt] = { color: u.undershirt || '#222222', rough: 0.8 };
  return { slots, bands, palette: palette.slice(0, 8) };
}

/** Atlas items for a team: block or font digits with the number's fill and outline, the helmet decal, names. */
export function footballAtlas(u, names = []) {
  const N = u.jersey.number, font = N.font || 'block';
  const families = { sans: '900 {s}px "Arial Black", "Helvetica Neue", Arial, sans-serif', serif: 'bold {s}px Georgia, "Times New Roman", serif' };
  const digit = (d, fill, outline) => ({
    key: `d${d}:${fill}`, w: 96, h: 160,
    draw(ctx, x, y, w, h, T) {
      const o = outline ? 9 : 0;
      if (font === 'block') T.blockGlyph(ctx, String(d), x + o + 2, y + o + 2, w - 2 * o - 4, h - 2 * o - 4, fill, o, outline);
      else {
        ctx.save(); ctx.font = families[font].replace('{s}', Math.round(h * 0.95)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        if (outline) { ctx.lineWidth = o * 2; ctx.strokeStyle = outline; ctx.strokeText(String(d), x + w / 2, y + h * 0.54); }
        ctx.fillStyle = fill; ctx.fillText(String(d), x + w / 2, y + h * 0.54); ctx.restore();
      }
    },
  });
  const items = [];
  for (let d = 0; d < 10; d++) items.push(digit(d, N.fill, N.outline));
  const plate = u.jersey.nameplate || {};
  for (const nm of [...new Set(names.filter(Boolean))]) {
    items.push({ key: `name:${nm}`, w: 512, h: 72, draw(ctx, x, y, w, h) {
      ctx.save(); ctx.font = `bold ${Math.round(h * 0.78)}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = plate.color || N.fill; const t = nm.toUpperCase(); const m = ctx.measureText(t).width; const k = Math.min(1, (w - 24) / Math.max(1, m));
      ctx.translate(x + w / 2, y + h * 0.54); ctx.scale(k, 1); ctx.fillText(t, 0, 0); ctx.restore();
    } });
  }
  return items;
}

/** The prints for one player: number digits front, back and on the sleeves, and the nameplate. cells: atlas cells. */
export function footballPrints(u, player, cells, ctx) {
  const O = OUTFIT, P = O.prints, S = O.slots, N = u.jersey.number, out = [];
  const num = player.number == null ? '' : String(player.number), spine = ctx.j('Spine');
  const row = (slot, frame, cx, y, box, z = 0) => {
    const n = num.length, total = n * box.w + (n - 1) * box.gap;
    [...num].forEach((d, k) => out.push({ slot, frame, at: [cx - total / 2 + box.w / 2 + k * (box.w + box.gap), y], size: [box.w, box.h], cell: cells[`d${d}:${N.fill}`], z }));
  };
  if (num) {
    row(S.jersey, 'front', 0, spine.y + P.front.y, P.front, spine.z);
    row(S.jersey, 'back', 0, spine.y + P.back.y, P.back, spine.z);
    if (N.onSleeves) row(S.sleeve, 'aux', 0, P.sleeve.at, P.sleeve);
  }
  if (u.jersey.nameplate?.show && player.name && cells[`name:${player.name}`]) {
    out.push({ slot: S.jersey, frame: 'back', at: [0, spine.y + P.back.y + P.back.h / 2 + P.name.above], size: [P.name.w, P.name.h], cell: cells[`name:${player.name}`], z: spine.z });
  }
  return out;
}

/** Everything figures.js needs to dress one player in this uniform. */
export function footballOutfit(uniform, player = {}) {
  const u = withUniformDefaults(uniform);
  const g = footballGarments(u);
  return {
    key: g.key, garments: g.garments, material: footballMaterial(u), uniform: u,
    atlas: (names) => [...footballAtlas(u, names), ...helmetDecalItems(u.helmet)],
    prints: (cells, ctx) => footballPrints(u, player, cells, ctx),
    pieces: (T, fit, cells, detail, atlas) => footballPieces(T, u, fit, cells, detail, atlas),
    headwear: u.headwear,
  };
}

/** The rigid pieces: a helmet (shell, mask, strap, visor) or a cap, on the Head bone. T: { THREE, paintedShellMaterial }. */
export function footballPieces(T, u, fit, cells, detail, atlas) {
  const { THREE } = T, c = fit.center;
  if (u.headwear === 'none') return [];
  if (u.headwear === 'cap') {
    const g = buildCap(THREE, fit), m = new THREE.MeshStandardMaterial({ color: u.cap, roughness: 0.85 });
    return [{ name: 'cap', bone: 'Head', at: [c[0], c[1], c[2]], meshes: [{ geometry: g.crown, material: m, name: 'crown' }, { geometry: g.bill, material: m, name: 'bill' }] }];
  }
  const h = u.helmet, parts = buildHelmet(THREE, h, fit, detail), paint = helmetPaint(h, fit, cells);
  const shell = T.paintedShellMaterial({ color: h.shell, finish: HELMET.finish[h.finish] || HELMET.finish.gloss, stripes: paint.stripes, decals: detail === 'near' ? paint.decals : [], atlas });
  const mask = new THREE.MeshStandardMaterial({ color: h.facemask, roughness: 0.35, metalness: 0.2 });
  const strap = new THREE.MeshStandardMaterial({ color: '#efefef', roughness: 0.6 });
  const meshes = [{ geometry: parts.shell, material: shell, name: 'shell' }, { geometry: parts.mask, material: mask, name: 'mask' }, { geometry: parts.strap, material: strap, name: 'strap' }];
  if (parts.visor && u.visor) {
    const [col, op, met] = HELMET.visorTint[u.visor] || HELMET.visorTint.smoke;
    meshes.push({ geometry: parts.visor, material: new THREE.MeshPhysicalMaterial({ color: col, transparent: true, opacity: op, metalness: met, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), name: 'visor' });
  }
  return [{ name: 'helmet', bone: 'Head', at: [c[0], c[1] + HELMET.lift, c[2] + HELMET.back], meshes }];
}
