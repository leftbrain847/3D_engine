// 1920s service arms, close enough to look at down the sights: a bolt-action rifle (long hold) and a semi-automatic
// service pistol (hand hold). No maker's name or model. Imports nothing: the game passes THREE. The muzzle points along
// +z, up is +y, the grip is where the right palm closes. userData.gun: { kind, hold, grip, fore, muzzle, sight, label }.
//
//   const g = firearms.build(THREE, 'rifle');   // THREE.Group: 2 meshes (wood, steel), shared geometry and materials
export const FIREARMS = {
  colors: { wood: '#5b3820', steel: '#2b2d31', wear: '#6b6f76' },
  rifle: { hold: 'long', label: 'Rifle', grip: [0, 0, 0], fore: [0, 0.01, 0.36], muzzle: [0, 0.062, 0.78], sight: [0, 0.105, 0.0] },
  pistol: { hold: 'hand', label: 'Pistol', grip: [0, 0, 0], fore: [0, 0, 0], muzzle: [0, 0.078, 0.165], sight: [0, 0.1, -0.02] },
  seg: 10,
};
const cache = new Map();

/** Merge plain geometries (position, normal) without three's addons. */
function merge(THREE, list) {
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let at = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, at); nor.set(g.attributes.normal.array, at); at += g.attributes.position.array.length; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.computeBoundingSphere(); return out;
}
/** A side profile ([z, y] points) given a width along x, its edges rounded by `bevel`. */
function slab(THREE, pts, width, bevel = 0.004) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); g.deleteAttribute('uv'); return g; // the shape's x runs along +z
}
function shapes(THREE, seg) {
  const tube = (r0, r1, z0, z1, y, x = 0) => { const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); g.deleteAttribute('uv'); return g; };
  const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(x, y, z); g.deleteAttribute('uv'); return g; };
  return {
    rifle: {
      wood: [slab(THREE, [[-0.36, 0.045], [-0.36, -0.085], [-0.2, -0.055], [-0.06, -0.035], [-0.02, -0.03], [0.05, 0.005], [0.2, 0.0], [0.62, 0.018], [0.64, 0.045], [0.6, 0.052], [0.1, 0.05], [0.0, 0.045], [-0.08, 0.025], [-0.16, 0.04]], 0.044, 0.009)],
      steel: [tube(0.0125, 0.009, 0.08, 0.78, 0.062), tube(0.016, 0.016, -0.05, 0.12, 0.06), tube(0.0075, 0.0075, -0.08, -0.05, 0.062), // barrel, receiver, bolt
        box(0.05, 0.009, 0.009, -0.034, 0.05, -0.03), (() => { const g = new THREE.SphereGeometry(0.0105, 8, 6); g.translate(-0.06, 0.044, -0.03); g.deleteAttribute('uv'); return g; })(), // bolt handle (his right)
        slab(THREE, [[-0.015, -0.02], [0.055, 0.0], [0.05, -0.042], [0.04, -0.047], [-0.005, -0.045]], 0.007, 0.002), // trigger guard
        box(0.006, 0.02, 0.006, 0, 0.078, 0.755), box(0.012, 0.016, 0.03, 0, 0.08, 0.16), box(0.048, 0.05, 0.014, 0, 0.032, 0.43), box(0.046, 0.132, 0.006, 0, -0.02, -0.366)], // sights, band, butt plate
    },
    pistol: {
      wood: [slab(THREE, [[-0.045, -0.075], [0.0, -0.08], [0.022, 0.028], [-0.022, 0.03]], 0.032, 0.004)],
      steel: [slab(THREE, [[-0.045, 0.058], [-0.035, 0.098], [0.155, 0.098], [0.158, 0.06], [0.05, 0.056], [0.04, 0.034], [-0.035, 0.036]], 0.026, 0.003), tube(0.007, 0.007, 0.15, 0.166, 0.078),
        slab(THREE, [[0.02, 0.036], [0.066, 0.054], [0.064, 0.016], [0.052, 0.008], [0.02, 0.012]], 0.007, 0.002), box(0.004, 0.008, 0.008, 0, 0.103, 0.145), box(0.014, 0.008, 0.007, 0, 0.103, -0.028), box(0.01, 0.018, 0.012, 0, 0.086, -0.046, 0.5)],
    },
  };
}
export function buildFirearm(THREE, kind, opts = {}) {
  const G = FIREARMS[kind]; if (!G?.hold) throw new Error(`unknown firearm: ${kind}`);
  if (!cache.has(kind)) {
    const S = shapes(THREE, FIREARMS.seg)[kind]; cache.set(kind, { wood: merge(THREE, S.wood), steel: merge(THREE, S.steel) });
  }
  const col = { ...FIREARMS.colors, ...(opts.colors || {}) }, geo = cache.get(kind), group = new THREE.Group(); group.name = `gun_${kind}`;
  const mat = (slot) => { const k = `m|${slot}|${col[slot]}`; if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: col[slot], roughness: slot === 'wood' ? 0.55 : 0.38, metalness: slot === 'wood' ? 0 : 0.75 })); return cache.get(k); };
  for (const slot of ['wood', 'steel']) { const m = new THREE.Mesh(geo[slot], mat(slot)); m.name = `${kind}_${slot}`; m.castShadow = true; group.add(m); }
  group.userData.gun = { kind, ...G }; return group;
}
export const firearms = { FIREARMS, build: buildFirearm };
