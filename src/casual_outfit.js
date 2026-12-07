// Casual clothes: a t-shirt, jeans and plain sneakers, as gear.js garments (data plus small functions, no three.js).
// Loose clothes cover the body without reshaping it: each garment is the skin under it pushed out onto a hull (the
// shirt hangs straight from the chest and shoulder blades instead of following the waist; the jeans run straight from
// the knee), and its loose parts (the shirt's hem and sleeves, the jeans' hems) carry a `pin` (1: rides the skin, 0:
// free) that src/cloth.js uses to let them swing and settle as the figure moves.
//
//   const outfit = casualOutfit({ shirt: '#3d6fb6', jeans: '#2b3d5c' });   // makeFigure(assets, { outfit, ... })

export const CASUAL = {
  slots: { shirt: 0, jeans: 1, shoes: 2, sole: 3 },
  shirt: {
    hemBelowHip: -0.07,        // the hem, from the hip joint (untucked, over the jeans' waist)
    neck: { side: 0.068, front: 0.082, back: 0.062, below: 0.1 }, // the crew neck's opening (radius by direction, m)
    ease: { chest: 0.016, hem: 0.03, shoulder: 0.004 },              // the hull's room over the body (m): chest, at the hem, on the shoulders
    exp: 2.6,                  // the hull's section: a superellipse (2 an ellipse, higher squarer)
    sleeve: 0.48,              // sleeve hem, as a fraction from the shoulder joint to the elbow
    sleeveEase: [0.008, 0.024], // the sleeve's room over the arm, at the shoulder and at the hem (m)
    thick: 0.004,              // cloth off the skin where it lies on it
    smooth: 30,                // smoothing passes (the skin's detail doesn't print through)
    pin: { hemFree: 0.26, sleeveFree: [0.25, 1] }, // the hem swings over this height (m); the sleeve from/to (fraction to its hem)
  },
  jeans: {
    waistAboveHip: 0.035,      // the waistband's top, from the hip joint
    hemAboveAnkle: 0.0,        // the hem, from the ankle joint (a slight break over the shoe)
    ease: { seat: 0.008, thigh: 0.011, knee: 0.016 },
    straight: [0.068, 0.064],  // straight leg: radius from the knee to the hem (m; never closer than `ease.knee` to the skin)
    thick: 0.005,
    crotchSmooth: 26,
    pin: { hemFree: 0.22, free: 0.55 }, // the hems move over this height (m), at most this free
  },
  shoes: { collar: 0.05, sole: 0.022, thick: 0.007, sections: 16, around: 20, exp: 2.2, toeBox: [0.046, 0.034] },
  /** Fabric shading per slot (src/gear.js garmentMaterial): weave 1 = cotton jersey knit, 2 = denim twill. */
  fabric: {
    shirt: { rough: 0.86, sheen: 0.3, knit: 0, weave: 1, weaveScale: 0.0008, thread: '#2f5a99' },
    jeans: { rough: 0.8, sheen: 0.12, knit: 0, weave: 2, weaveScale: 0.0007, thread: '#c8923e', weft: '#b9c0cc' },
    shoes: { rough: 0.55, sheen: 0.1, knit: 0.15, knitScale: 0.002 },
    sole: { rough: 0.7 },
  },
  colors: { shirt: '#355fa3', jeans: '#1f3358', shoes: '#ecebe6', sole: '#d9d6cf' },
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ARM = (s) => [`${s}Arm`, `${s}ForeArm`, `${s}Hand`, `${s === 'Left' ? 'L' : 'R'}Thumb`, `${s}FingerBase`, `${s}HandFinger1`];
const LEG = (s) => [`${s}UpLeg`, `${s}Leg`, `${s}Foot`, `${s}ToeBase`];
const side = (p) => (p.x >= 0 ? 'Left' : 'Right');

/** The casual garments: [shirt, jeans, shoes] for gear.js, each with a `pin(p, ctx)` for the cloth. */
export function casualGarments() {
  const C = CASUAL, S = C.slots, T = C.shirt, J = C.jeans;
  const armW = (ctx, i) => ctx.w(i, ARM('Left')) + ctx.w(i, ARM('Right'));
  const legW = (ctx, i) => ctx.w(i, LEG('Left')) + ctx.w(i, LEG('Right'));
  const armT = (p, ctx) => ctx.along(p, `${side(p)}Arm`, `${side(p)}ForeArm`).t;
  const neckOpen = (p, ctx) => {
    const n = ctx.j('Neck'), N = T.neck, dx = p.x - n.x, dz = p.z - n.z, th = Math.atan2(dx, dz);
    const R = N.side + (N.front - N.side) * Math.max(0, Math.cos(th)) ** 2 + (N.back - N.side) * Math.max(0, -Math.cos(th)) ** 2;
    return Math.hypot(dx, dz) - R;
  };
  const collarDist = (p, ctx) => Math.max(neckOpen(p, ctx), ctx.j('Neck').y - T.neck.below - p.y);
  const hemY = (ctx) => ctx.j('Hips').y + T.hemBelowHip;
  // the shirt's hull: by height, the torso's convex envelope (arms left out) over the shirt's span, plus ease growing
  // toward the hem: a straight fall from the chest and shoulder blades, never in at the waist
  const hull = (ctx) => {
    if (ctx._tee) return ctx._tee;
    const pr = ctx.profile, hem = hemY(ctx), top = ctx.j('LeftArm').y + 0.02, chest = ctx.j('Spine1').y;
    const env = Object.fromEntries(['x0', 'x1', 'z0', 'z1'].map((k) => [k, pr.envelope(k, hem - 0.02, top)]));
    const ease = (y) => T.ease.hem + (T.ease.chest - T.ease.hem) * sm(hem, chest, y);
    const ext = (k, y) => env[k](y) + (k.endsWith('0') ? -1 : 1) * ease(y);
    return (ctx._tee = { ext, hem, top, chest });
  };
  const inside = (x, y, z, ctx) => {
    const H = hull(ctx); if (y < H.hem - 0.03 || y > H.top) return false;
    const x0 = H.ext('x0', y), x1 = H.ext('x1', y), z0 = H.ext('z0', y), z1 = H.ext('z1', y);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
    return (Math.abs(x - cx) / hx) ** T.exp + (Math.abs(z - cz) / hz) ** T.exp < 1;
  };
  const push = (p, n, ctx) => {
    const at = (t) => inside(p.x + n.x * t, p.y + n.y * t, p.z + n.z * t, ctx);
    let t = 0; while (t < 0.2 && at(t)) t += 0.006;
    if (t > 0) { let lo = t - 0.006, hi = t; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (at(m)) lo = m; else hi = m; } t = hi; }
    return t;
  };
  const shirt = {
    name: 'shirt', slot: S.shirt, cover: 0.02, edgeSeed: null,
    field: (p, ctx, i) => {
      const a = armW(ctx, i), ft = Math.min(p.y - hemY(ctx), collarDist(p, ctx), ctx.j('Neck').y + 0.03 - p.y);
      return a > 0.5 ? Math.min((T.sleeve - armT(p, ctx)) * 0.3, ft + 0.2) : Math.min(ft, 0.5 - legW(ctx, i));
    },
    offset: (p, n, ctx, w) => {
      const a = Math.min(1, 2 * (w(ARM('Left')) + w(ARM('Right'))));
      const torso = push(p, n, ctx) * sm(0, 0.06, Math.max(0, collarDist(p, ctx))); // lies on the shoulders and round the neck
      const sleeve = T.sleeveEase[0] + (T.sleeveEase[1] - T.sleeveEase[0]) * sm(0.05, T.sleeve, armT(p, ctx));
      return T.thick + torso * (1 - a) + sleeve * a;
    },
    // gaux: [round (m, round the torso or the arm), height (m, from the neck), the distance to the nearest hem (m)]
    coords: (p, ctx, e0) => {
      const n = ctx.j('Neck'), e = Number.isFinite(e0) ? e0 : 1; // islands with no hem: no stitches
      if (Math.abs(p.x) > ctx.j('LeftArm').x - 0.02 && armT(p, ctx) > 0.02) { const s = side(p); return [ctx.around(p, `${s}Arm`, `${s}ForeArm`, [s === 'Left' ? 1 : -1, 0, 0]) * 0.055, p.y - n.y, e]; }
      return [Math.atan2(p.x, p.z) * 0.15, p.y - n.y, e];
    },
    smooth: { passes: T.smooth, mask: (p, ctx) => sm(ctx.j('Neck').y - 0.06, ctx.j('Neck').y - 0.16, p.y) },
    pin: (p, ctx) => {
      const H = hull(ctx), hem = 1 - (1 - sm(H.hem, H.hem + T.pin.hemFree, p.y)) * 0.9;
      const arm = Math.abs(p.x) > ctx.j('LeftArm').x - 0.01 ? 1 - 0.8 * sm(T.pin.sleeveFree[0], T.pin.sleeveFree[1], armT(p, ctx) / T.sleeve) : 1;
      return Math.min(hem, arm);
    },
  };
  // jeans: the legs and seat, a straight leg below the knee; the crotch and the front of the waist smoothed like cloth
  const ankleY = (ctx) => (ctx.j('LeftFoot').y + ctx.j('RightFoot').y) / 2;
  const waistY = (ctx) => ctx.j('Hips').y + J.waistAboveHip;
  const jeans = {
    name: 'jeans', slot: S.jeans, cover: 0.02,
    field: (p, ctx, i) => Math.min(waistY(ctx) - p.y, p.y - (ankleY(ctx) + J.hemAboveAnkle), 0.5 - armW(ctx, i)),
    offset: (p, n, ctx) => {
      const s = side(p), up = ctx.along(p, `${s}UpLeg`, `${s}Leg`), lo = ctx.along(p, `${s}Leg`, `${s}Foot`);
      const ease = up.t < 0.15 ? J.ease.seat + (J.ease.thigh - J.ease.seat) * sm(0, 0.15, up.t) : J.ease.thigh + (J.ease.knee - J.ease.thigh) * sm(0.5, 1, up.t);
      if (up.t < 0.95) return J.thick + ease;
      // below the knee: out to the straight leg's radius (radial, so the normal's tilt barely matters)
      const R = J.straight[0] + (J.straight[1] - J.straight[0]) * Math.max(0, Math.min(1, lo.t));
      return J.thick + Math.max(J.ease.knee, R - lo.d) * sm(0.95, 1.1, up.t) + ease * (1 - sm(0.95, 1.1, up.t));
    },
    // gaux: [round the leg (m; 0 on its outside seam), down from the waist (m), the distance to the nearest edge (m)]
    coords: (p, ctx, e0) => { const e = Number.isFinite(e0) ? e0 : 1, s = side(p), a = ctx.around(p, `${s}UpLeg`, `${s}Leg`, [s === 'Left' ? 1 : -1, 0, 0]); return [a * 0.085, waistY(ctx) - p.y, e]; },
    smooth: { passes: J.crotchSmooth, mask: (p, ctx) => Math.max(0.3, sm(0.18, 0.06, Math.abs(p.x)) * sm(ctx.j('Hips').y - 0.3, ctx.j('Hips').y - 0.2, p.y)) },
    pin: (p, ctx) => 1 - (1 - J.pin.free) * (1 - sm(ankleY(ctx), ankleY(ctx) + J.pin.hemFree, p.y)),
  };
  const shoe = {
    name: 'shoes', slot: S.shoes, cover: 0.0,
    field: (p, ctx, i) => Math.min(ankleY(ctx) + 0.02 - p.y, legW(ctx, i) - 0.5),
    loft: { from: (sd) => (sd > 0 ? 'LeftFoot' : 'RightFoot'), to: (sd) => (sd > 0 ? 'LeftToeBase' : 'RightToeBase'), sections: C.shoes.sections, around: C.shoes.around, exp: C.shoes.exp, thick: C.shoes.thick,
            sole: { thick: C.shoes.sole }, studs: [], studSize: [0, 0], window: [0.3, 0.68], min: C.shoes.toeBox },
    pin: () => 1,
  };
  return { key: 'casual1', garments: [shirt, jeans, shoe] };
}

/** The outfit material: one colour per slot and its fabric. */
export function casualMaterial(c = {}) {
  const C = CASUAL, S = C.slots, F = C.fabric, col = { ...C.colors, ...c };
  const slots = [];
  slots[S.shirt] = { color: col.shirt, ...F.shirt };
  slots[S.jeans] = { color: col.jeans, color2: F.jeans.weft, ...F.jeans };
  slots[S.shoes] = { color: col.shoes, ...F.shoes };
  slots[S.sole] = { color: col.sole, ...F.sole };
  // the sole's band on the shoe (gaux.y: height over the sole for a loft)
  const bands = [{ slot: S.shoes, from: -1, to: 0.024, color: 0 }];
  return { slots, bands, palette: [col.sole] };
}

/** A casual outfit for makeFigure: colours { shirt, jeans, shoes } (hex). */
export function casualOutfit(colors = {}) {
  const g = casualGarments();
  return { key: g.key, garments: g.garments, material: casualMaterial(colors), headwear: 'none', cloth: true };
}
