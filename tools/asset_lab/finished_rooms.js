// Asset lab item: Undercover's five game rooms as finished scenes (kits/1924/interiors.js layouts + FINISH): tribunal,
// jail with the warden's office, kitchen, dining room and balcony, at the sizes the game uses, front wall and ceiling
// cut away; hiding spots marked with a gold disc. One view per room.
import { useKit, buildInterior } from '../../src/index.js';
import { kit1924 } from '../../kits/1924/index.js';

export const LAB_FINISHED = {
  rooms: [['tribunal', 12, 9], ['jail_cell', 10, 8], ['kitchen', 8, 6], ['dining', 10, 7], ['balcony', 6, 4.5]],
  gap: 4, h: 3.4, seed: 11, hide: 0xd4a72c,
  colors: { wall: 0xe9dcc4, floor: 0x8a6448, wood: 0x6b4a2e, trim: 0x3a2a1c, metal: 0x4a4a4a, fabric: 0x8a2a2a, glass: 0xcfe3ea, goods: 0xa3322a, ceiling: 0xefe6cf, lamp: 0xfff2cc },
};

export function build({ THREE, scene }) {
  const L = LAB_FINISHED; useKit(kit1924);
  const mats = Object.fromEntries(Object.entries(L.colors).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...(k === 'glass' ? { transparent: true, opacity: 0.4 } : {}) })]));
  const rooms = [], own = [], views = [];
  let x = 0;
  for (const [kind, w, d] of L.rooms) {
    const room = buildInterior(kind, { w, d, h: L.h, device: 'phone', fireplace: kind === 'kitchen' }, mats, L.seed);
    room.group.position.x = x + w / 2; scene.add(room.group); rooms.push(room);
    for (const n of ['ceiling', 'wall_front']) { const m = room.group.getObjectByName(n); if (m) m.visible = false; }
    for (const s of room.spots.filter((p) => p.verb === 'hide')) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: L.hide }));
      disc.position.set(x + w / 2 + s.x, 0.02, s.z); scene.add(disc); own.push(disc);
    }
    const D = Math.max(w, d) * 1.25;
    views.push({ name: kind, pos: [x + w / 2, D * 1.1, d / 2 + D * 0.55], target: [x + w / 2, 0, 0] });
    x += w + L.gap;
  }
  return {
    views,
    dispose() { for (const r of rooms) { r.dispose(); scene.remove(r.group); } for (const o of own) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } for (const m of Object.values(mats)) m.dispose(); },
  };
}
