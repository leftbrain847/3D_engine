// 1924 fireplace: a brick chimney breast with an open firebox, a stone hearth, a wooden mantel shelf, and a real fire
// from src/flame.js with one flickering room light. No imports from src/ or three: the game passes THREE and the
// flame module (import * as flames from './vendor/3d_engine/src/flame.js').
//
//   const fp = buildFireplace(THREE, flames, { h: room.h });   // -> { group, flame, light, footprint, dispose }
//   fp.group.position.set(f.x, 0, f.z); fp.group.rotation.y = f.heading;   // at a room.furniture 'fireplace' record
//   scene.add(fp.group); // the light is a child of the group; updateFlames(t, dt, renderer) flickers both
//   fp.dispose();       // frees the masonry, the flame (shared caches counted) and the light
//
// Frame: back against the wall at z = -d/2, front +z, floor y = 0. footprint { w, d, h } in metres (d = breast + hearth). One mesh per
// colour slot (brick, stone, wood, soot), plus the flame's own draws and one PointLight (FIREPLACE.light: false for
// none). Kitchens and dining rooms reserve the spot: buildInterior('kitchen', { fireplace: true }) records a
// 'fireplace' furniture piece against a side wall; place this group there.
import { colors } from './colors.js';
import { propBox as box } from './props.js';

const C = colors.tokens;

export const FIREPLACE = {
  w: 1.6, d: 0.55, h: 2.6, // the chimney breast: width, depth off the wall, height (up to the ceiling; opts.h overrides)
  opening: { w: 0.8, h: 0.75, d: 0.4 }, // the firebox, cut into the breast's front
  hearth: { w: 1.7, d: 0.5, h: 0.06 }, // stone slab in front, part of the footprint
  mantel: { w: 1.8, d: 0.24, h: 0.07, y: 1.2 },
  colors: { brick: C.terracotta, stone: C.sand, wood: C.brown, soot: C.black },
  roughness: 0.9,
  flame: { size: 'brazier', length: 0.42, radius: 0.16, holder: false, light: false, seed: 1 }, // flame() options
  light: { offset: [0, 0.35, 0.7], intensity: 1.1, distance: 7 }, // roomLight() options; false for no light
  budget: { draws: 4, tris: 200 }, // the masonry alone, phone
};

function soupMesh(THREE, slot, soups, hex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(soups.flat()), 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: hex, roughness: FIREPLACE.roughness, flatShading: true }));
  m.name = `fireplace_${slot}`; m.castShadow = m.receiveShadow = true;
  return m;
}

/** Build a fireplace (see the header). F: { flame, roomLight, disposeFlame, disposeRoomLight } from src/flame.js. */
export function buildFireplace(THREE, F, opts = {}) {
  const P = { ...FIREPLACE, ...opts }, O = P.opening, Hh = P.hearth, M = P.mantel, cols = { ...FIREPLACE.colors, ...(opts.colors || {}) };
  const { w, h } = P, bd = P.d, d = bd + Hh.d; // breast depth, then the hearth in front: d is the whole footprint
  const back = -d / 2, front = back + bd;
  const jw = (w - O.w) / 2;
  const group = new THREE.Group(); group.name = 'fireplace';
  const parts = {
    brick: [
      box(jw, O.h, bd, -O.w / 2 - jw / 2, O.h / 2, back + bd / 2), box(jw, O.h, bd, O.w / 2 + jw / 2, O.h / 2, back + bd / 2), // jambs
      box(w, h - O.h, bd, 0, O.h + (h - O.h) / 2, back + bd / 2), // the breast above the opening, up to the ceiling
    ],
    soot: [box(O.w, O.h, bd - O.d, 0, O.h / 2, back + (bd - O.d) / 2), box(O.w, 0.02, O.d, 0, 0.01, front - O.d / 2)], // firebox back and floor
    stone: [box(Hh.w, Hh.h, Hh.d, 0, Hh.h / 2, front + Hh.d / 2)],
    wood: [box(M.w, M.h, M.d, 0, M.y + M.h / 2, front + M.d / 2 - 0.02)],
  };
  for (const [slot, soups] of Object.entries(parts)) group.add(soupMesh(THREE, slot, soups, cols[slot]));
  const fire = F.flame(P.flame.size, { ...P.flame });
  fire.position.set(0, 0.03, front - O.d / 2); fire.name = 'fireplace_fire';
  group.add(fire);
  let light = null;
  if (P.light) {
    group.updateMatrixWorld(true);
    light = F.roomLight([fire], P.light); // world position of the fire, offset into the room: fine while the group sits at the origin
    light.position.set(0, fire.position.y, fire.position.z).add(new THREE.Vector3().fromArray(P.light.offset ?? FIREPLACE.light.offset));
    light.name = 'fireplace_light'; group.add(light);
  }
  const footprint = { w: Math.max(w, Hh.w, M.w), d, h };
  group.userData.fireplace = { footprint };
  let done = false;
  const dispose = () => {
    if (done) return; done = true;
    F.disposeFlame(fire);
    if (light) F.disposeRoomLight(light);
    group.traverse((o) => { if (o.isMesh && o.name.startsWith('fireplace_')) { o.geometry.dispose(); o.material.dispose(); } });
    group.clear();
  };
  return { group, flame: fire, light, footprint, dispose };
}

/** The footprint a room reserves for a fireplace: { w, d, h } (the widest part, breast plus hearth, height). */
export const fireplaceFootprint = (h = FIREPLACE.h) => ({ w: Math.max(FIREPLACE.w, FIREPLACE.hearth.w, FIREPLACE.mantel.w), d: FIREPLACE.d + FIREPLACE.hearth.d, h });
