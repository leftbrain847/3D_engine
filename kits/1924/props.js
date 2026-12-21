// 1924 props: small low-poly pieces for rooms and plots (stash crate, closet, bushes, soup pot, wine glass, rifle,
// pistol, cell key, frying pan, poison vial, firecracker) and an occupied town's street pieces (sandbag wall,
// checkpoint barrier, sentry box, flagpole with flag, barbed wire for wall tops). No imports from src/ or three: the game passes THREE.
//
//   buildProp(THREE, name, opts?) -> THREE.Group   origin at the floor (or table top) under the prop's centre,
//       front facing +z, long props (rifle, pistol, key, pan) lying along +x. group.userData.prop = { name, footprint }
//       with footprint { w, d, h } in metres (= PROPS[name].size). opts.colors: { slot: '#hex' } overrides the colours.
//   disposeProp(group)   releases it; shared geometry and materials are freed when the last prop using them goes.
//   propStats() -> { geometries, materials, live }   cache sizes, for tests.
//
// One mesh per colour slot (merged boxes, cylinders and blobs), so a prop is 1-3 draws and a few hundred triangles at
// most (PROPS.budget). Geometry is built once per prop name and shared; materials once per colour. Sizes are metres.
import { colors } from './colors.js';

const C = colors.tokens;
const PI = Math.PI;

export const PROPS = {
  budget: { tris: 400, draws: 3 }, // per prop, phone
  seg: 8, // cylinder segments
  roughness: 0.8,
  glass: { opacity: 0.45, roughness: 0.1 }, // slots named glass are see-through
  metal: { metalness: 0.6, roughness: 0.45 }, // slots named metal or brass
  stash_crate: { size: [0.8, 0.8, 0.8], colors: { wood: C.sand, band: C.brown } },
  closet: { size: [1.0, 2.0, 0.55], colors: { wood: C.brown, trim: C.charcoal, brass: C.gold } },
  bushes: { size: [1.4, 1.0, 1.0], colors: { leaf: C.forest, leaf2: C.green } },
  soup_pot: { size: [0.36, 0.26, 0.3], colors: { metal: C.charcoal, soup: C.ochre } },
  wine_glass: { size: [0.08, 0.18, 0.08], colors: { glass: C.white, wine: C.oxblood } },
  rifle: { size: [1.1, 0.14, 0.06], colors: { wood: C.brown, metal: C.tar } },
  pistol: { size: [0.22, 0.14, 0.04], colors: { metal: C.tar, wood: C.brown } },
  cell_key: { size: [0.14, 0.012, 0.05], colors: { brass: C.ochre } },
  frying_pan: { size: [0.5, 0.06, 0.28], colors: { metal: C.black } },
  poison_vial: { size: [0.04, 0.11, 0.04], colors: { glass: C.green, cork: C.sand } },
  firecracker: { size: [0.04, 0.17, 0.04], colors: { paper: C.red, fuse: C.cream } },
  // an occupied town (UAT #12, 2026-12-21): checkpoints and guard posts from basic pieces
  sandbag_wall: { size: [2.0, 0.9, 0.6], colors: { sack: C.sand, sack2: '#bba57c' }, rows: 3, perRow: 4 }, // bags staggered, top row one fewer
  checkpoint_barrier: { size: [3.2, 1.1, 0.3], colors: { wood: C.brown, paint: C.white, stripe: C.red }, stripes: 8, pole: 0.09 }, // a striped pole on two posts, raised by its counterweight
  sentry_box: { size: [1.1, 2.4, 1.1], colors: { wood: C.forest, trim: C.cream, roof: C.charcoal }, wall: 0.05, door: 0.7 }, // open at the front (+z)
  flagpole: { size: [1.4, 6.0, 0.3], colors: { pole: C.white, flag: C.red, flag2: C.cream }, flag: [1.2, 0.8], pole: 0.05 }, // the flag flies toward +x from the top
  barbed_wire: { size: [2.0, 0.45, 0.3], colors: { metal: C.tar }, strands: 3, barbs: 5 }, // one 2 m run of angle posts and strands, for a wall top (repeat it)
};
export const PROP_NAMES = Object.keys(PROPS).filter((k) => PROPS[k].size);
/** Which props block walking when a town spec places them (UAT #15): hand-sized things and wire on a wall top don't. */
export const PROP_SOLID = { wine_glass: false, rifle: false, pistol: false, cell_key: false, frying_pan: false, poison_vial: false, firecracker: false, soup_pot: false, barbed_wire: false };

// --- shapes in the prop frame, as plain triangle soups: { pos: number[] } (normals computed per face) ---------------
function box(sx, sy, sz, x, y, z) {
  const a = sx / 2, b = sy / 2, c = sz / 2, p = [];
  const v = [[-a, -b, -c], [a, -b, -c], [a, b, -c], [-a, b, -c], [-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c]];
  const f = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]];
  for (const [i, j, k, l] of f) for (const n of [i, j, k, i, k, l]) p.push(v[n][0] + x, v[n][1] + y, v[n][2] + z);
  return p;
}
/** a frustum along y from y to y + h (r0 bottom, r1 top), capped; axis 'x' lays it along +x from x instead */
function cyl(r0, r1, h, x, y, z, seg = PROPS.seg, axis = 'y') {
  const p = [], ring = (r, yy) => Array.from({ length: seg }, (_, i) => [Math.cos((i / seg) * 2 * PI) * r, yy, -Math.sin((i / seg) * 2 * PI) * r]);
  const lo = ring(r0, 0), hi = ring(r1, h);
  const put = (q) => (axis === 'x' ? p.push(q[1] + x, q[0] + y, q[2] + z) : p.push(q[0] + x, q[1] + y, q[2] + z));
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    for (const q of [lo[i], lo[j], hi[j], lo[i], hi[j], hi[i]]) put(q);
    if (r1 > 0) for (const q of [[0, h, 0], hi[i], hi[j]]) put(q);
    if (r0 > 0) for (const q of [[0, 0, 0], lo[j], lo[i]]) put(q);
  }
  if (axis === 'x') for (let i = 0; i < p.length; i += 9) { const t = p.slice(i + 3, i + 6); p.splice(i + 3, 3, ...p.slice(i + 6, i + 9)); p.splice(i + 6, 3, ...t); } // keep winding outward
  return p;
}
/** a lumpy low-poly blob (octahedron split once), radii rx, ry, rz */
function blob(rx, ry, rz, x, y, z) {
  const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  const n = (a) => { const l = Math.hypot(...a); return a.map((c) => c / l); }, mid = (a, b) => n([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  const p = [];
  for (const [i, j, k] of F) {
    const a = V[i], b = V[j], c = V[k], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) for (const q of t) p.push(q[0] * rx + x, q[1] * ry + y, q[2] * rz + z);
  }
  return p;
}

// --- each prop: { slot: [triangle soups] }, inside its PROPS size box (x, z centred; y from 0) --------------------------
const SHAPES = {
  stash_crate([w, h, d]) {
    const bands = [0.15, 0.85].map((f) => box(w, 0.06, d, 0, h * f, 0));
    return { wood: [box(w - 0.04, h, d - 0.04, 0, h / 2, 0)], band: [...bands, box(0.06, h - 0.02, d, 0, h / 2, 0)] };
  },
  closet([w, h, d]) {
    return {
      wood: [box(w, h - 0.08, d - 0.02, 0, (h - 0.08) / 2, -0.01)],
      trim: [box(w, 0.08, d, 0, h - 0.04, 0), box(0.02, h - 0.3, 0.02, 0, (h - 0.08) / 2, d / 2 - 0.01)],
      brass: [box(0.03, 0.12, 0.02, -0.06, h * 0.5, d / 2 - 0.01), box(0.03, 0.12, 0.02, 0.06, h * 0.5, d / 2 - 0.01)],
    };
  },
  bushes([w, h, d]) {
    const r = w / 4;
    return {
      leaf: [blob(r, h * 0.42, d * 0.42, -w / 4, h * 0.42, 0), blob(r, h * 0.38, d * 0.4, w / 4, h * 0.38, d * 0.05)],
      leaf2: [blob(r * 1.1, h / 2, d / 2 * 0.98, 0, h / 2, -d * 0.0)],
    };
  },
  soup_pot([w, h, d]) {
    const r = d / 2 - 0.01, hb = h - 0.04;
    return {
      metal: [cyl(r * 0.95, r, hb, 0, 0, 0, 10), cyl(0.012, 0.012, 0.025, 0, hb, 0, 6), box(w, 0.02, 0.03, 0, hb * 0.8, 0)],
      soup: [cyl(r * 0.96, r * 0.96, 0.01, 0, hb - 0.03, 0, 10)],
    };
  },
  wine_glass([w, h]) {
    const r = w / 2;
    return { glass: [cyl(r, r, 0.006, 0, 0, 0), cyl(0.004, 0.004, h * 0.45, 0, 0.006, 0, 4), cyl(r * 0.4, r, h * 0.55 - 0.006, 0, h * 0.45 + 0.006, 0)], wine: [cyl(r * 0.45, r * 0.75, h * 0.22, 0, h * 0.47, 0)] };
  },
  rifle([w, h, d]) {
    // barrel along +x, stock at -x
    return {
      wood: [box(w * 0.32, h * 0.8, d * 0.9, -w * 0.34, h * 0.4, 0), box(w * 0.4, h * 0.35, d * 0.8, w * 0.02, h * 0.55, 0)],
      metal: [cyl(0.011, 0.011, w * 0.5, 0, h * 0.75, 0, 6, 'x'), box(0.08, 0.04, d * 0.6, -w * 0.12, h * 0.7, 0), box(0.04, 0.05, 0.01, -w * 0.12, h * 0.25, 0)],
    };
  },
  pistol([w, h, d]) {
    return { metal: [box(w, h * 0.35, d * 0.8, 0, h * 0.78, 0), box(0.04, 0.025, 0.006, -w * 0.05, h * 0.42, 0)], wood: [box(w * 0.25, h * 0.65, d, -w * 0.32, h * 0.33, 0)] };
  },
  cell_key([w, h, d]) {
    const s = h; // flat: a ring of 6 bars, a shaft, two bits
    const ring = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * PI, rr = d / 2 - 0.006; return box(0.012, s, 0.012, -w / 2 + d / 2 + Math.cos(a) * rr, s / 2, Math.sin(a) * rr); });
    return { brass: [...ring, box(w - d, s, 0.008, d / 2, s / 2, 0), box(0.012, s, 0.018, w / 2 - 0.01, s / 2, 0.012), box(0.012, s, 0.014, w / 2 - 0.03, s / 2, 0.01)] };
  },
  frying_pan([w, h, d]) {
    const r = d / 2;
    return { metal: [cyl(r * 0.85, r, h, -w / 2 + r, 0, 0, 12), box(w - d, 0.02, 0.03, w / 2 - (w - d) / 2, h * 0.7, 0)] };
  },
  poison_vial([w, h]) {
    const r = w / 2;
    return { glass: [cyl(r, r, h * 0.7, 0, 0, 0, 8), cyl(r, r * 0.45, h * 0.12, 0, h * 0.7, 0, 8)], cork: [cyl(r * 0.5, r * 0.55, h * 0.18, 0, h * 0.82, 0, 6)] };
  },
  firecracker([w, h]) {
    const r = w / 2;
    return { paper: [cyl(r, r, h * 0.8, 0, 0, 0, 8)], fuse: [cyl(0.003, 0.003, h * 0.2, 0.004, h * 0.8, 0, 4)] };
  },
  // --- the occupied town ---
  sandbag_wall([w, h, d]) {
    const P = PROPS.sandbag_wall, rh = h / P.rows, bw = w / P.perRow, out = { sack: [], sack2: [] };
    for (let r = 0; r < P.rows; r++) {
      const n = P.perRow - (r % 2), x0 = -w / 2 + bw / 2 + (r % 2) * bw / 2;
      for (let i = 0; i < n; i++) (((i + r) % 2) ? out.sack2 : out.sack).push(blob(bw / 2 - 0.01, rh / 2, d / 2 - 0.02 * (r % 2), x0 + i * bw, rh / 2 + r * rh, 0));
    }
    return out;
  },
  checkpoint_barrier([w, h, d]) {
    const P = PROPS.checkpoint_barrier, t = P.pole, post = 0.16, y = h - t, len = w - post, seg = len / P.stripes, out = { wood: [], paint: [], stripe: [] };
    out.wood.push(box(post, h, post, -w / 2 + post / 2, h / 2, 0), box(post * 0.8, h * 0.9, post * 0.8, w / 2 - post * 0.4, h * 0.45, 0)); // hinge post, rest post
    out.wood.push(box(0.3, 0.22, d, -w / 2 + 0.15, y - 0.18, 0)); // the counterweight at the hinge
    for (let i = 0; i < P.stripes; i++) (i % 2 ? out.stripe : out.paint).push(box(seg, t, t, -w / 2 + post + seg * (i + 0.5), y + t / 2 - 0.0, 0));
    return out;
  },
  sentry_box([w, h, d]) {
    const P = PROPS.sentry_box, t = P.wall, body = h - 0.3, side = (w - P.door) / 2;
    return {
      wood: [box(w, body, t, 0, body / 2, -d / 2 + t / 2), box(t, body, d, -w / 2 + t / 2, body / 2, 0), box(t, body, d, w / 2 - t / 2, body / 2, 0),
        box(side, body, t, -w / 2 + side / 2, body / 2, d / 2 - t / 2), box(side, body, t, w / 2 - side / 2, body / 2, d / 2 - t / 2)],
      trim: [box(w, 0.08, d, 0, 0.04, 0), box(w, 0.08, t, 0, body - 0.04, d / 2 - t / 2), box(w * 0.5, 0.06, t * 1.4, 0, body * 0.62, -d / 2 + t * 0.7)],
      roof: [box(w, 0.06, d, 0, body + 0.03, 0), cyl(Math.min(w, d) / 2, 0, 0.24, 0, body + 0.06, 0, 4)],
    };
  },
  flagpole([w, h]) {
    const P = PROPS.flagpole, r = P.pole, [fw, fh] = P.flag, top = h - 0.12, x0 = -w / 2 + 0.15; // the base is 0.3 m square
    return {
      pole: [cyl(r * 1.2, r * 0.7, top, x0, 0, 0, 8), box(0.3, 0.12, 0.3, x0, 0.06, 0), cyl(r * 1.4, 0, 0.12, x0, top, 0, 6)], // base, pole, finial
      flag: [box(fw, fh / 2, 0.02, x0 + r + fw / 2, top - fh / 4, 0)],
      flag2: [box(fw, fh / 2, 0.02, x0 + r + fw / 2, top - fh * 3 / 4, 0)],
    };
  },
  barbed_wire([w, h, d]) {
    const P = PROPS.barbed_wire, out = { metal: [] }, post = 0.035;
    for (const x of [-w / 2 + post / 2, w / 2 - post / 2]) out.metal.push(box(post, h, post, x, h / 2, 0), box(post, 0.03, d, x, h - 0.015, 0));
    for (let s = 0; s < P.strands; s++) {
      const y = h * (0.35 + 0.6 * s / Math.max(1, P.strands - 1)) - 0.02, z = (s - (P.strands - 1) / 2) * (d - 0.06) / Math.max(1, P.strands - 1); // barbs reach 2.5 cm either side
      out.metal.push(cyl(0.004, 0.004, w, -w / 2, y, z, 3, 'x'));
      for (let b = 0; b < P.barbs; b++) out.metal.push(box(0.01, 0.05, 0.05, -w / 2 + (b + 0.5) * w / P.barbs, y, z));
    }
    return out;
  },
};

// --- shared caches ---------------------------------------------------------------------------------------------------
const geos = new Map(); // `${name}|${slot}` -> { geo, refs }
const mats = new Map(); // `${slot}|${hex}` -> { mat, refs }
let live = 0;
export const propStats = () => ({ geometries: geos.size, materials: mats.size, live });

function geometry(THREE, name, slot, soups) {
  const key = `${name}|${slot}`;
  let e = geos.get(key);
  if (!e) {
    const pos = new Float32Array(soups.flat());
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); g.computeBoundingBox();
    g.name = `prop_${name}_${slot}`;
    geos.set(key, (e = { geo: g, refs: 0 }));
  }
  e.refs++; return e.geo;
}
function material(THREE, slot, hex) {
  const key = `${slot}|${hex}`;
  let e = mats.get(key);
  if (!e) {
    const glass = slot === 'glass', metal = slot === 'metal' || slot === 'brass';
    const m = new THREE.MeshStandardMaterial({
      color: hex, roughness: glass ? PROPS.glass.roughness : metal ? PROPS.metal.roughness : PROPS.roughness, metalness: metal ? PROPS.metal.metalness : 0,
      transparent: glass, opacity: glass ? PROPS.glass.opacity : 1, flatShading: true,
    });
    mats.set(key, (e = { mat: m, refs: 0 }));
  }
  e.refs++; return e.mat;
}

/** Build one prop (see the header). Throws on an unknown name. */
export function buildProp(THREE, name, opts = {}) {
  const P = PROPS[name];
  if (!P?.size || !SHAPES[name]) throw new Error(`unknown prop: ${name} (one of ${PROP_NAMES.join(', ')})`);
  const [w, h, d] = P.size, cols = { ...P.colors, ...(opts.colors || {}) }, parts = SHAPES[name](P.size);
  const group = new THREE.Group(); group.name = `prop_${name}`;
  for (const [slot, soups] of Object.entries(parts)) {
    const m = new THREE.Mesh(geometry(THREE, name, slot, soups), material(THREE, slot, cols[slot]));
    m.name = `prop_${name}_${slot}`; m.castShadow = slot !== 'glass'; m.receiveShadow = true;
    m.userData.propKey = [`${name}|${slot}`, `${slot}|${cols[slot]}`];
    group.add(m);
  }
  group.userData.prop = { name, footprint: { w, d, h } };
  live++;
  return group;
}

/** Release a prop built by buildProp; shared geometry and materials go with the last user. Safe to call twice. */
export function disposeProp(group) {
  if (!group?.userData?.prop || group.userData.propDisposed) return;
  group.userData.propDisposed = true; live--;
  for (const m of group.children) {
    const [gk, mk] = m.userData.propKey || [];
    const g = geos.get(gk); if (g && --g.refs <= 0) { g.geo.dispose(); geos.delete(gk); }
    const t = mats.get(mk); if (t && --t.refs <= 0) { t.mat.dispose(); mats.delete(mk); }
  }
}

export { box as propBox }; // a box as a triangle soup, for other kit builders (fireplace.js)

export const props = { PROPS, names: PROP_NAMES, build: buildProp, dispose: disposeProp, stats: propStats };

/** The props as town object kinds (content.js registerObjectKinds): footprint, height, solid, and a builder. */
export function propObjectKinds() {
  return Object.fromEntries(PROP_NAMES.map((n) => {
    const [w, h, d] = PROPS[n].size;
    return [n, { footprint: [w, d], height: h, solid: PROP_SOLID[n] ?? true, build: (THREE) => buildProp(THREE, n), dispose: disposeProp }];
  }));
}
