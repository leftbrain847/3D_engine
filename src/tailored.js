// Tailored clothes: service dress for a kit's uniforms. A tunic (shirt or jacket cut, a collar), trousers (straight or
// bloused into boots), a belt, gloves, shoes or boots, a peaked or soft cap, and rank insignia (shoulder boards,
// chevrons, cuff rings, collar leaves, a sash, cords, a breast star), every colour from five slots so one cut takes any
// palette. The garments are src/casual_outfit.js's shirt, jeans and shoes run with this file's settings.
//
// A cut (a kit's data, no code):
//   { tunic: 'shirt' | 'jacket', collar: 'turndown' | 'open' | 'standing', collarColor?: slot, trousers: 'straight' |
//     'bloused', stripe?: slot, feet: 'shoes' | 'boots', cap: 'peaked' | 'soft' | 'none', gloves?: bool,
//     belt: slot | null, pockets: 0 | 2 | 4, buttons: n }
// colours: { primary (tunic, cap crown), secondary (trousers), accent (cap band, piping, stripe, chevrons), metal
//   (buttons, braid, buckle, badges), leather (belt, shoes, boots, peak) } as '#rrggbb'
// a rank (a kit's data; every field optional): { chevrons, bar, stars, big, gold, batons, sun, cuff, wide, capBraid,
//   leaves, cords, sash, sashColor, sashStripe (a centre stripe, or none), medal }
//
//   const outfit = tailoredOutfit(cut, { colors, rank });        // makeFigure(assets, { outfit, team, ... })
import * as THREE from 'three';
import { CASUAL, casualGarments } from './casual_outfit.js';

export const TAILORED = {
  slots: { tunic: 0, trousers: 1, shoes: 2, sole: 3, belt: 4, gloves: 5 },
  /** The colour slots a cut and a palette name. */
  colorSlots: ['primary', 'secondary', 'accent', 'metal', 'leather'],
  tunic: {
    // over CASUAL.shirt: a sleeve hem past the hand (the cuff below cuts it), a closer fit
    shirt: { sleeve: 3, sleeveEase: [0.01, 0.018], ease: { chest: 0.014, hem: 0.022, shoulder: 0.004 }, thick: 0.005 },
    cuff: 0.9,                  // the cuff, as a fraction down the forearm (elbow 0, wrist 1)
    hem: { shirt: 0.015, jacket: -0.07 }, // hemBelowHip (CASUAL.shirt): a shirt ends under the belt, a jacket's skirt above the crotch
    collars: {
      turndown: { neck: { side: 0.062, front: 0.07, back: 0.058, below: 0.1 }, neckTop: { front: 0.004, side: 0.03, back: 0.036 } },
      open: { neck: { side: 0.066, front: 0.11, back: 0.06, below: 0.16 }, neckTop: { front: -0.05, side: 0.026, back: 0.034 } },
      standing: { neck: { side: 0.01, front: 0.01, back: 0.01, below: 0.1 }, neckTop: { front: 0.026, side: 0.04, back: 0.046 } },
    },
    collarBand: -0.004,         // a coloured collar from this far under the Neck joint (m) up
  },
  belt: { width: 0.042, aboveHip: { shirt: 0.045, jacket: 0.115 }, thick: 0.0045, buckle: 0.02, smooth: 8 },
  trousers: {
    straight: { ease: { seat: 0.01, thigh: 0.014, knee: 0.018 }, straight: [0.016, 0.012] },
    bloused: { hemAboveAnkle: 0.19, ease: { seat: 0.012, thigh: 0.02, knee: 0.022 }, straight: [0.014, -0.004], blouse: { out: 0.018, over: 0.09 } },
    stripe: 0.007,              // half width of a side stripe (m round the leg)
  },
  boots: { height: 0.22, thick: 0.006, smooth: 6 },
  gloves: { thick: 0.0028, wrist: 0.75 }, // up the forearm from the wrist to this fraction (1 the wrist)
  fabric: {
    // wool serge: a fine texture, no woven pattern (the denim weave draws jeans' topstitching and slubs)
    wool: { rough: 0.84, sheen: 0.16, knit: 0.14, knitScale: 0.0016, fold: { drape: 0.09, tension: 0.06, sag: 0.04, amp: 0.012 } },
    leather: { rough: 0.42, sheen: 0.12 },
    metal: { rough: 0.32, sheen: 0.4 },
    cotton: { rough: 0.9, sheen: 0.1, knit: 0.3, knitScale: 0.002 },
    sole: { rough: 0.7 },
  },
  colors: { sole: '#1c1814', shirt: '#e8e2d2', gloves: '#f4f1ea', sash: '#a3322a', seam: 0.72 }, // seam: the tunic's darker stitching lines
  /** The slot colours when an outfit is given none. */
  palette: { primary: '#8a7a5a', secondary: '#6f6248', accent: '#a3322a', metal: '#c9a23a', leather: '#5a3d2b' },
  cap: {
    // over the head's box: [lift of the band's bottom over the head centre, x head height], crown, band, peak, badge (m)
    rough: 0.6, bandAt: 0.16, band: 0.034, out: 0.012, crown: { rise: 0.055, flare: [0.03, 0.045], tilt: 0.12 },
    peak: { reach: 0.065, width: 0.72, droop: 0.32, thick: 0.004 }, badge: 0.012,
    soft: { rise: 0.085, taper: 0.9, bill: 0.045, droop: 0.25 },
  },
  // shoulder boards: from `inner` to the shoulder's point + `out` (m), x the arm joint's distance from the middle; the slope
  // from the shoulder's top at `samples` (same fractions), no higher than `under` (m) over the Neck joint (not the jaw)
  // (a drop of more than `cliff` m between samples ends them), the slope kept within `slope` (rise over run: shoulders)
  board: { inner: 0.42, out: 0.012, samples: [0.47, 0.57, 0.67, 0.77], under: 0.015, cliff: 0.04, slope: [0.15, 0.7], width: 0.045, thick: 0.006, lift: 0.011 },
  /** Prints (front frame: metres over the joints; aux: round the sleeve, up from the cuff). */
  prints: {
    front: { w: 0.34 },
    chevrons: { at: 0.15, w: 0.085, h: 0.07 },        // at: down the arm from the shoulder joint (m)
    cuffs: { w: 0.4, h: 0.09 },
    leaves: { y: 0.012, w: 0.12, h: 0.035 },
    sash: { w: 0.42, h: 0.52, y: -0.24 },
    cords: { x: -0.085, y: -0.07, w: 0.1, h: 0.12 },
    medal: { x: 0.085, y: -0.17, s: 0.06 },
  },
  atlas: { scale: 900 },          // atlas pixels per metre of print
};

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a?.[k] && typeof a[k] === 'object' ? merge(a[k], v) : v; return o; };
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return `#${c.getHexString()}`; };
const ARM = Object.fromEntries(['Left', 'Right'].map((s) => [s, [`${s}Arm`, `${s}ForeArm`, `${s}Hand`, `${s === 'Left' ? 'L' : 'R'}Thumb`, `${s}FingerBase`, `${s}HandFinger1`]]));
const HAND = Object.fromEntries(['Left', 'Right'].map((s) => [s, [`${s}Hand`, `${s === 'Left' ? 'L' : 'R'}Thumb`, `${s}FingerBase`, `${s}HandFinger1`]]));
const LEG = Object.fromEntries(['Left', 'Right'].map((s) => [s, [`${s}UpLeg`, `${s}Leg`, `${s}Foot`, `${s}ToeBase`]]));
const side = (p) => (p.x >= 0 ? 'Left' : 'Right');

/** A cut with every missing field filled. */
export function tailoredCut(cut = {}) {
  return { tunic: 'shirt', collar: 'turndown', collarColor: null, trousers: 'straight', stripe: null, feet: 'shoes', cap: 'peaked', gloves: false, belt: 'leather', pockets: 2, buttons: 4, ...cut };
}

/** The settings CASUAL's garments run with for a cut. */
function settingsFor(c) {
  const TT = TAILORED.tunic, TR = TAILORED.trousers;
  const shirt = merge(merge(CASUAL.shirt, TT.shirt), { hemBelowHip: TT.hem[c.tunic] ?? TT.hem.shirt, ...TT.collars[c.collar] });
  const legs = c.trousers === 'bloused' ? TR.bloused : TR.straight;
  const jeans = merge(CASUAL.jeans, legs);
  return { ...CASUAL, shirt, jeans };
}

/** The arm's bone lengths (m): upper arm, forearm, and the cuff's distance from the shoulder joint. */
function armLengths(ctx, s = 'Left') {
  const A = ctx.j(`${s}Arm`), E = ctx.j(`${s}ForeArm`), W = ctx.j(`${s}Hand`);
  const L1 = Math.hypot(E.x - A.x, E.y - A.y, E.z - A.z), L2 = Math.hypot(W.x - E.x, W.y - E.y, W.z - E.z);
  return { L1, L2, cuff: L1 + TAILORED.tunic.cuff * L2 };
}
/** How far (m) a point lies down the arm from the shoulder joint, along the bones. */
function fromShoulder(p, ctx) {
  const s = side(p), { L1, L2 } = armLengths(ctx, s);
  const up = ctx.along(p, `${s}Arm`, `${s}ForeArm`).t;
  return up < 1 ? up * L1 : L1 + ctx.along(p, `${s}ForeArm`, `${s}Hand`).t * L2;
}
/** How far (m) a point lies up the sleeve from its cuff (negative past the cuff). */
const fromCuff = (p, ctx) => armLengths(ctx, side(p)).cuff - fromShoulder(p, ctx);
/** A sleeve's gaux.y at a distance d (m) down the arm: from the shoulder joint's height under the neck, on down. */
const sleeveY = (ctx, d) => ctx.j('LeftArm').y - ctx.j('Neck').y - d;

/** The garments for a cut: tunic, trousers, shoes (+ belt, gloves, boot shafts). -> { key, garments } */
export function tailoredGarments(cut) {
  const c = tailoredCut(cut), S = TAILORED.slots, C = settingsFor(c);
  const base = casualGarments(C), [shirt, jeans, shoe] = base.garments;
  const armW = (ctx, i) => ctx.w(i, ARM.Left) + ctx.w(i, ARM.Right);
  const legW = (ctx, i) => ctx.w(i, LEG.Left) + ctx.w(i, LEG.Right);
  const ankleY = (ctx) => (ctx.j('LeftFoot').y + ctx.j('RightFoot').y) / 2;
  // the tunic: the shirt with sleeves to the cuff. gaux on the sleeves: round the arm, and down it from the shoulder joint's
  // height (about the torso's own height under the neck there: no jump at the seam, where the fold noise would speckle);
  // gaux.z is +1 on the sleeves and -1 on the torso, so the sleeves' marks (aux prints) never land on the torso
  const tunic = {
    ...shirt, name: 'tunic', slot: S.tunic,
    field: (p, ctx, i) => {
      const f = shirt.field(p, ctx, i); if (armW(ctx, i) <= 0.5) return f;
      return Math.min(fromCuff(p, ctx) * 0.3, f); // the cuff (the shirt's own sleeve hem, TAILORED.tunic.shirt.sleeve, lies past the hand)
    },
    coords: (p, ctx) => {
      if (Math.abs(p.x) > ctx.j('LeftArm').x - 0.02 && ctx.along(p, `${side(p)}Arm`, `${side(p)}ForeArm`).t > 0.02) {
        const s = side(p); return [ctx.around(p, `${s}Arm`, `${s}ForeArm`, [s === 'Left' ? 1 : -1, 0, 0]) * 0.055, sleeveY(ctx, fromShoulder(p, ctx)), 1];
      }
      return [Math.atan2(p.x, p.z) * 0.15, p.y - ctx.j('Neck').y, -1];
    },
  };
  // round the leg about the shin's own axis below the knee (the thigh's axis there drifts off the shin: a side stripe wandered)
  const trousers = {
    ...jeans, name: 'trousers', slot: S.trousers,
    coords: (p, ctx, e0) => {
      const q = jeans.coords(p, ctx, e0), s = side(p), ref = [s === 'Left' ? 1 : -1, 0, 0];
      if (p.y < ctx.j(`${s}Leg`).y) q[0] = ctx.around(p, `${s}Leg`, `${s}Foot`, ref) * 0.085;
      return q;
    },
  };
  const shoes = { ...shoe, slot: S.shoes };
  const list = [tunic, trousers, shoes];
  if (c.belt) {
    const B = TAILORED.belt, mid = (ctx) => ctx.j('Hips').y + (B.aboveHip[c.tunic] ?? B.aboveHip.shirt);
    list.push({
      name: 'belt', slot: S.belt, cover: 0.0,
      field: (p, ctx, i) => Math.min(B.width / 2 - Math.abs(p.y - mid(ctx)), 0.5 - armW(ctx, i)),
      dir: shirt.dir,
      offset: (p, n, ctx, w) => shirt.offset(p, n, ctx, w) + B.thick,
      coords: (p, ctx, e0) => [Math.atan2(p.x, p.z) * 0.15, p.y - mid(ctx), Number.isFinite(e0) ? e0 : 1],
      smooth: { passes: B.smooth, mask: () => 1 },
      after: shirt.after,
    });
  }
  if (c.gloves) {
    const G = TAILORED.gloves;
    list.push({
      name: 'gloves', slot: S.gloves, cover: 0.0,
      field: (p, ctx, i) => {
        const s = side(p), h = ctx.w(i, HAND[s]); if (h > 0.5) return h - 0.5;
        return armW(ctx, i) > 0.5 ? (ctx.along(p, `${s}ForeArm`, `${s}Hand`).t - G.wrist) * 0.3 : -1;
      },
      offset: () => G.thick,
      coords: (p, ctx, e0) => [0, 0, Number.isFinite(e0) ? e0 : 1],
    });
  }
  if (c.feet === 'boots') {
    const K = TAILORED.boots;
    list.push({
      name: 'boots', slot: S.shoes, cover: 0.0,
      field: (p, ctx, i) => Math.min(p.y - (ankleY(ctx) - 0.01), ankleY(ctx) + K.height - p.y, legW(ctx, i) - 0.5),
      offset: () => K.thick,
      coords: (p, ctx, e0) => [0, 1, Number.isFinite(e0) ? e0 : 1], // off the shoes' sole band
      smooth: K.smooth,
    });
  }
  const key = `tailored1|${c.tunic}|${c.collar}|${c.trousers}|${c.feet}|${c.belt ? 1 : 0}|${c.gloves ? 1 : 0}`;
  return { key, garments: list };
}

/** The outfit material for a cut in colours (slot colours, the collar, stripe, buckle and sole bands). */
export function tailoredMaterial(cut, colors) {
  const c = tailoredCut(cut), S = TAILORED.slots, F = TAILORED.fabric, K = TAILORED.colors, col = colors;
  const palette = []; const pal = (x) => { const k = palette.indexOf(x); if (k >= 0) return k; palette.push(x); return palette.length - 1; };
  const wool = (hex) => ({ color: hex, color2: shade(hex, 1.03), thread: shade(hex, 0.97), ...F.wool });
  const slots = [];
  slots[S.tunic] = wool(col.primary);
  slots[S.trousers] = wool(col.secondary);
  slots[S.shoes] = { color: col.leather, ...F.leather };
  slots[S.sole] = { color: K.sole, ...F.sole };
  const beltCol = c.belt ? col[c.belt] || col.leather : col.leather;
  slots[S.belt] = { color: beltCol, ...(c.belt === 'metal' ? F.metal : F.leather) };
  slots[S.gloves] = { color: K.gloves, ...F.cotton };
  const bands = [{ slot: S.shoes, from: -1, to: 0.024, color: pal(K.sole) }];
  if (c.collarColor) bands.push({ slot: S.tunic, from: TAILORED.tunic.collarBand, to: 1, color: pal(col[c.collarColor]) });
  if (c.stripe) bands.push({ slot: S.trousers, from: -TAILORED.trousers.stripe, to: TAILORED.trousers.stripe, color: pal(col[c.stripe]), axis: 1 });
  if (c.belt) { const b = TAILORED.belt.buckle; bands.push({ slot: S.belt, from: -b, to: b, color: pal(c.belt === 'metal' ? col.leather : col.metal), axis: 1 }); }
  return { slots, bands, palette: palette.slice(0, 8) };
}

// ---- insignia and front details, drawn into the outfit's atlas ------------------------------------------------------
const starPath = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; g[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); };
const leaf = (g, x, y, l, w, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -w, l / 2, 0); g.quadraticCurveTo(0, w, -l / 2, 0); g.fill(); g.restore(); };

/** What a rank shows (missing fields: none). */
export function rankParts(rank = {}) {
  const r = { chevrons: 0, bar: 0, stars: 0, big: 0, gold: 0, batons: 0, sun: 0, cuff: 0, wide: 0, capBraid: 0, leaves: 0, cords: 0, sash: 0, sashColor: TAILORED.colors.sash, sashStripe: null, medal: 0, ...rank };
  r.board = !!(r.stars || r.big || r.gold || r.batons || r.sun);
  return r;
}

/** Atlas items for a cut, colours and rank. */
export function tailoredAtlas(cut, colors, rank) {
  const c = tailoredCut(cut), r = rankParts(rank), col = colors, P = TAILORED.prints, px = TAILORED.atlas.scale, items = [];
  const seam = shade(col.primary, TAILORED.colors.seam);
  // the tunic's front: placket, buttons, pockets; an open collar's shirt, tie and lapels. Drawn over the front from the
  // hem to the Neck joint (h in metres given by the body: a fixed cell, stretched)
  items.push({ key: 'front', w: Math.round(P.front.w * px * 0.5), h: 300, draw(g, x, y, w, h) {
    const X = (u) => x + u * w, Y = (v) => y + (1 - v) * h; // v: 0 hem, 1 neck
    g.save(); g.lineWidth = 2; g.strokeStyle = seam; g.lineCap = 'round';
    const top = c.collar === 'open' ? 0.72 : 0.96;
    g.beginPath(); g.moveTo(X(0.5), Y(0.02)); g.lineTo(X(0.5), Y(top)); g.stroke(); // placket
    if (c.collar === 'open') { // shirt and tie in the V, lapel edges
      g.fillStyle = TAILORED.colors.shirt; g.beginPath(); g.moveTo(X(0.36), Y(1)); g.lineTo(X(0.5), Y(top)); g.lineTo(X(0.64), Y(1)); g.closePath(); g.fill();
      g.fillStyle = shade(col.primary, 0.6); g.beginPath(); g.moveTo(X(0.485), Y(0.97)); g.lineTo(X(0.515), Y(0.97)); g.lineTo(X(0.525), Y(top + 0.04)); g.lineTo(X(0.5), Y(top)); g.lineTo(X(0.475), Y(top + 0.04)); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(X(0.33), Y(1)); g.lineTo(X(0.5), Y(top)); g.lineTo(X(0.67), Y(1)); g.stroke();
      g.beginPath(); g.moveTo(X(0.36), Y(0.9)); g.lineTo(X(0.27), Y(0.86)); g.moveTo(X(0.64), Y(0.9)); g.lineTo(X(0.73), Y(0.86)); g.stroke();
    }
    const pocket = (u, v, pw, ph) => { g.strokeRect(X(u - pw / 2), Y(v), pw * w, ph * h); g.beginPath(); g.moveTo(X(u - pw / 2 - 0.01), Y(v - 0.03)); g.lineTo(X(u + pw / 2 + 0.01), Y(v - 0.03)); g.stroke(); };
    if (c.pockets >= 2) { pocket(0.27, 0.78, 0.22, 0.17); pocket(0.73, 0.78, 0.22, 0.17); }
    if (c.pockets >= 4) { pocket(0.25, 0.22, 0.26, 0.17); pocket(0.75, 0.22, 0.26, 0.17); }
    g.fillStyle = col.metal; g.strokeStyle = shade(col.metal, 0.6); g.lineWidth = 1.2;
    for (let k = 0; k < c.buttons; k++) { const v = top - 0.03 - (k * (top - 0.12)) / Math.max(1, c.buttons - 1); g.beginPath(); g.arc(X(0.5), Y(v), 5, 0, Math.PI * 2); g.fill(); g.stroke(); }
    if (c.pockets >= 2) for (const u of [0.27, 0.73]) { g.beginPath(); g.arc(X(u), Y(0.81), 4, 0, Math.PI * 2); g.fill(); }
    g.restore();
  } });
  if (r.chevrons) items.push({ key: 'chevrons', w: 96, h: 80, draw(g, x, y, w, h) {
    g.save(); g.strokeStyle = col.accent; g.lineWidth = h * 0.13; g.lineJoin = 'miter';
    for (let k = 0; k < r.chevrons; k++) { const y0 = y + h * (0.18 + k * 0.22); g.beginPath(); g.moveTo(x + w * 0.1, y0); g.lineTo(x + w * 0.5, y0 + h * 0.32); g.lineTo(x + w * 0.9, y0); g.stroke(); }
    if (r.bar) { g.fillStyle = col.accent; g.fillRect(x + w * 0.1, y + h * 0.88, w * 0.8, h * 0.1); }
    g.restore();
  } });
  if (r.cuff) items.push({ key: 'cuffs', w: 256, h: 64, draw(g, x, y, w, h) {
    g.save(); g.fillStyle = col.metal; let v = 0.12; // from the cuff (bottom) up
    for (let k = 0; k < r.cuff; k++) { const t = r.wide && k === 0 ? 0.2 : 0.08; g.fillRect(x, y + h * (1 - v - t), w, h * t); v += t + 0.07; }
    g.restore();
  } });
  if (r.leaves) items.push({ key: 'leaves', w: 128, h: 40, draw(g, x, y, w, h) {
    g.save(); g.fillStyle = col.metal; for (const u of [0.12, 0.88]) for (const [dx, a] of [[-0.06, -0.6], [0.06, 0.6], [0, 0]]) leaf(g, x + w * (u + dx), y + h * 0.5, w * 0.12, h * 0.25, a + Math.PI / 2); g.restore();
  } });
  if (r.sash) for (const back of [0, 1]) items.push({ key: `sash${back}`, w: 160, h: 200, draw(g, x, y, w, h) {
    g.save(); g.translate(x + (back ? w : 0), y); g.scale(back ? -1 : 1, 1); // the back's print is seen mirrored
    const band = (k, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(w * (0.08 - k), 0); g.lineTo(w * (0.3 + k), 0); g.lineTo(w * (0.96 + k), h * 0.96); g.lineTo(w * (0.74 - k), h * 0.96); g.closePath(); g.fill(); };
    band(0.02, col.metal); band(0, r.sashColor); if (r.sashStripe) band(-0.075, r.sashStripe); g.restore();
  } });
  if (r.cords) items.push({ key: 'cords', w: 96, h: 112, draw(g, x, y, w, h) {
    g.save(); g.strokeStyle = col.metal; g.lineWidth = 5;
    for (const k of [0, 1]) { g.beginPath(); g.moveTo(x + w * 0.1, y + h * 0.06); g.quadraticCurveTo(x + w * (0.1 + 0.15 * k), y + h * (0.9 + 0.08 * k), x + w * 0.9, y + h * (0.55 + 0.1 * k)); g.stroke(); }
    g.restore();
  } });
  if (r.medal) items.push({ key: 'medal', w: 72, h: 72, draw(g, x, y, w, h) {
    g.save(); g.fillStyle = col.metal; starPath(g, x + w / 2, y + h / 2, w * 0.48); g.fill(); g.fillStyle = r.sashColor; g.beginPath(); g.arc(x + w / 2, y + h / 2, w * 0.15, 0, Math.PI * 2); g.fill(); g.restore();
  } });
  if (r.board) items.push({ key: 'board', w: 200, h: 64, draw(g, x, y, w, h) {
    g.save(); g.fillStyle = r.gold ? col.metal : col.primary; g.fillRect(x, y, w, h);
    g.strokeStyle = r.gold ? shade(col.metal, 0.7) : col.metal; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    const cy = y + h / 2, mark = r.gold ? col.accent : col.metal;
    const row = (n, rr) => { for (let k = 0; k < n; k++) { g.fillStyle = mark; starPath(g, x + (w * (k + 1)) / (n + 1), cy, rr); g.fill(); } };
    row(r.stars, h * 0.26); row(r.big, h * 0.38);
    if (r.batons) { g.strokeStyle = col.accent; g.lineWidth = h * 0.13; g.beginPath(); g.moveTo(x + w * 0.3, y + h * 0.15); g.lineTo(x + w * 0.62, y + h * 0.85); g.moveTo(x + w * 0.62, y + h * 0.15); g.lineTo(x + w * 0.3, y + h * 0.85); g.stroke(); }
    if (r.sun) { g.fillStyle = col.accent; g.beginPath(); g.arc(x + w * (r.batons ? 0.82 : 0.5), cy, h * 0.26, 0, Math.PI * 2); g.fill(); }
    g.restore();
  } });
  if (!r.board && c.tunic) items.push({ key: 'board', w: 200, h: 64, draw(g, x, y, w, h) { g.fillStyle = col.accent; g.fillRect(x, y, w, h); } }); // plain boards in the accent
  return items;
}

/** The prints for one body (ctx: its gear context): front details and the rank's marks. cells: atlas cells by key. */
export function tailoredPrints(cut, rank, cells, ctx) {
  const c = tailoredCut(cut), r = rankParts(rank), S = TAILORED.slots, P = TAILORED.prints, out = [];
  const n = ctx.j('Neck'), hem = ctx.j('Hips').y + (TAILORED.tunic.hem[c.tunic] ?? 0), sp = ctx.j('Spine1'), z = ctx.j('Spine').z;
  const top = n.y + (c.collar === 'open' ? 0 : 0.01);
  const front = (key, x, y, w, h) => cells[key] && out.push({ slot: S.tunic, frame: 'front', at: [x, y], size: [w, h], cell: cells[key], z });
  front('front', 0, (top + hem) / 2, P.front.w, top - hem);
  if (r.chevrons) out.push({ slot: S.tunic, frame: 'aux', at: [0, sleeveY(ctx, P.chevrons.at)], size: [P.chevrons.w, P.chevrons.h], cell: cells.chevrons });
  if (r.cuff) out.push({ slot: S.tunic, frame: 'aux', at: [0, sleeveY(ctx, armLengths(ctx).cuff) + P.cuffs.h / 2 - 0.004], size: [P.cuffs.w, P.cuffs.h], cell: cells.cuffs });
  if (r.leaves) front('leaves', 0, n.y + P.leaves.y, P.leaves.w, P.leaves.h);
  if (r.sash) {
    front('sash0', 0, sp.y + P.sash.y + 0.1, P.sash.w, P.sash.h);
    if (cells.sash1) out.push({ slot: S.tunic, frame: 'back', at: [0, sp.y + P.sash.y + 0.1], size: [P.sash.w, P.sash.h], cell: cells.sash1, z });
  }
  if (r.cords) front('cords', P.cords.x, sp.y + P.cords.y + 0.1, P.cords.w, P.cords.h);
  if (r.medal) front('medal', P.medal.x, sp.y + P.medal.y + 0.1, P.medal.s, P.medal.s);
  return out.filter((p) => p.cell);
}

// ---- rigid pieces: caps and shoulder boards -------------------------------------------------------------------------
const ring = (rx, rz, y0, h, seg = 28) => { const g = new THREE.CylinderGeometry(1, 1, h, seg, 1, true); g.scale(rx, 1, rz); g.translate(0, y0 + h / 2, 0); return g; };
function joinGeos(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g)); let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(1); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.color) col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// a peak or bill tips down about the front of the band (z = front, at height y); its inner part stays inside the crown
const hinge = (g, droop, front, y) => { g.translate(0, 0, -front); g.rotateX(droop); g.translate(0, y, front); };

/** A cap over a head's box (fit): { crown, band, peak, badge, braid? } geometries about the head's centre. */
export function capGeometry(kind, fit, rank = {}) {
  const C = TAILORED.cap, [w, h, d] = fit.size, rx = w / 2 + C.out, rz = d / 2 + C.out, y0 = h * C.bandAt, r = rankParts(rank), out = {};
  if (kind === 'soft') {
    const K = C.soft, side = new THREE.CylinderGeometry(1, 1, K.rise, 28, 1, false); side.scale(rx * K.taper, 1, rz * K.taper); side.translate(0, y0 + K.rise / 2, 0);
    // the top a little lower at the back, the bill short and steep
    out.crown = side;
    const bill = new THREE.CylinderGeometry(1, 1, 0.004, 20, 1, false, -0.85, 1.7); bill.scale(rx * 0.95, 1, rz + K.bill); hinge(bill, K.droop, rz * K.taper, y0 + 0.003);
    out.peak = bill;
  } else {
    const H = C.crown, band = ring(rx, rz, y0, C.band);
    const crown = new THREE.CylinderGeometry(1, 1, H.rise, 28, 1, false); // flares from the band to a wide flat top
    const P = crown.attributes.position; for (let i = 0; i < P.count; i++) { const t = P.getY(i) / H.rise + 0.5; P.setX(i, P.getX(i) * (rx + H.flare[0] * t)); P.setZ(i, P.getZ(i) * (rz + H.flare[1] * t)); }
    crown.translate(0, y0 + C.band + H.rise / 2, -0.008); crown.computeVertexNormals(); crown.rotateX(-H.tilt * 0.3);
    const Pk = C.peak, peak = new THREE.CylinderGeometry(1, 1, Pk.thick, 24, 1, false, -Pk.width * Math.PI / 2, Pk.width * Math.PI); peak.scale(rx * 0.98, 1, rz + Pk.reach); hinge(peak, Pk.droop, rz, y0 + 0.003);
    out.crown = crown; out.band = band; out.peak = peak;
    const badge = new THREE.CylinderGeometry(C.badge, C.badge, 0.004, 12); badge.rotateX(Math.PI / 2); badge.translate(0, y0 + C.band + 0.012, rz + 0.012);
    const braids = []; for (let k = 0; k < r.capBraid; k++) braids.push(ring(rx + 0.0015, rz + 0.0015, y0 + 0.004 + k * 0.009, 0.004));
    if (r.leaves) { const e = new THREE.CylinderGeometry(1, 1, 0.006, 24, 1, true, -Pk.width * Math.PI / 2, Pk.width * Math.PI); e.scale(rx * 0.98 + 0.002, 1, rz + Pk.reach + 0.002); hinge(e, Pk.droop, rz, y0 + 0.006); braids.push(e); }
    out.badge = badge; if (braids.length) out.braid = joinGeos(braids);
  }
  return out;
}

/** The highest shoulder skin (rest y, below the neck's top) over x near xs, and the skin's mean z there (body profile). */
function shoulderTop(ctx, xs) {
  const pr = ctx.profile, n = ctx.j('Neck'), step = pr.step || 0.02;
  for (let y = n.y + TAILORED.board.under; y > n.y - 0.25; y -= step / 2) {
    const s = pr.section(y); let zs = 0, k = 0; for (let i = 0; i < s.length; i += 2) if (Math.abs(s[i] - xs) < 0.012) { zs += s[i + 1]; k++; }
    if (k) return { y, z: zs / k };
  }
  return null;
}

/**
 * Shoulder boards for a body: [{ side, at: [x, y, z], angle (about z), length }] (rest metres). The shoulder's slope is
 * a line fitted to its top at a few points between the neck and the arm (the profile leaves the arms out, so it is
 * carried on to the shoulder's point).
 */
export function boardPlaces(ctx) {
  const B = TAILORED.board, out = [];
  for (const s of [1, -1]) {
    const ax = Math.abs(ctx.j(s > 0 ? 'LeftArm' : 'RightArm').x), x0 = B.inner * ax, x1 = ax + B.out;
    // samples out to the arm, stopping at a cliff (past the shoulder's top the profile, which leaves the arm out, finds
    // only the trunk's side, far lower)
    const pts = [];
    for (const f of B.samples) { const t = shoulderTop(ctx, f * ax * s); if (!t || (pts.length && pts[pts.length - 1][1].y - t.y > B.cliff)) break; pts.push([f * ax, t]); }
    let slope = -0.4, y0 = ctx.j('Neck').y - 0.02, z = ctx.j('Neck').z;
    if (pts.length >= 2) {
      const mx = pts.reduce((a, [x]) => a + x, 0) / pts.length, my = pts.reduce((a, [, t]) => a + t.y, 0) / pts.length;
      let sxy = 0, sxx = 0; for (const [x, t] of pts) { sxy += (x - mx) * (t.y - my); sxx += (x - mx) ** 2; }
      slope = Math.min(-B.slope[0], Math.max(-B.slope[1], sxx ? sxy / sxx : slope)); y0 = my - slope * mx; z = pts.reduce((a, [, t]) => a + t.z, 0) / pts.length;
    }
    const xm = (x0 + x1) / 2, ang = Math.atan(slope);
    out.push({ side: s, at: [xm * s, y0 + slope * xm + B.lift / Math.cos(ang), z], angle: s * ang, length: (x1 - x0) / Math.cos(ang) });
  }
  return out;
}

/** The rigid pieces: the cap on the Head bone, shoulder boards on the shoulders. */
export function tailoredPieces(cut, colors, rank, fit, cells, detail, atlas, ctx) {
  const c = tailoredCut(cut), col = colors, r = rankParts(rank), out = [], C = fit.center;
  const mat = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  if (c.cap !== 'none') { // one mesh, its parts' colours per vertex (one draw)
    const g = capGeometry(c.cap, fit, r), parts = [[g.crown, col.primary], [g.peak, c.cap === 'soft' ? col.primary : col.leather], [g.band, col.accent], [g.badge, col.metal], [g.braid, col.metal]].filter(([x]) => x);
    const geo = joinGeos(parts.map(([x, hex]) => { const y = x.index ? x.toNonIndexed() : x, k = new THREE.Color(hex), n = y.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); y.setAttribute('color', new THREE.BufferAttribute(a, 3)); return y; }));
    out.push({ name: 'cap', bone: 'Head', at: [...C], meshes: [{ geometry: geo, material: mat('#ffffff', TAILORED.cap.rough, { vertexColors: true, side: THREE.DoubleSide }), name: 'cap' }] });
  }
  // shoulder boards near only (a far figure's boards are a pixel or two)
  if (ctx?.profile && c.tunic && cells.board && detail !== 'far') {
    const B = TAILORED.board, [u0, v0, u1, v1] = cells.board;
    const m = atlas ? new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.55 }) : mat(r.gold ? col.metal : r.board ? col.primary : col.accent, 0.55);
    for (const pl of boardPlaces(ctx)) {
      const g = new THREE.BoxGeometry(pl.length, B.thick, B.width, 1, 1, 1), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (pl.side > 0 ? uv.getX(i) : 1 - uv.getX(i)) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      g.rotateZ(pl.angle);
      out.push({ name: `board${pl.side > 0 ? 'L' : 'R'}`, bone: pl.side > 0 ? 'LeftShoulder' : 'RightShoulder', at: pl.at, meshes: [{ geometry: g, material: m, name: 'board' }] });
    }
  }
  return out;
}

/** Everything figures.js needs to dress a figure in a cut, colours and rank. */
export function tailoredOutfit(cut, o = {}) {
  const c = tailoredCut(cut), colors = { ...TAILORED.palette, ...(o.colors || {}) }, rank = rankParts(o.rank);
  const g = tailoredGarments(c);
  return {
    key: g.key, garments: g.garments, material: tailoredMaterial(c, colors), cut: c, colors, rank,
    atlas: () => tailoredAtlas(c, colors, rank),
    prints: (cells, ctx) => tailoredPrints(c, rank, cells, ctx),
    pieces: (T, fit, cells, detail, atlas, ctx) => tailoredPieces(c, colors, rank, fit, cells, detail, atlas, ctx),
    headwear: c.cap === 'none' ? 'none' : 'hat',
  };
}
