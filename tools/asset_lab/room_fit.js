// Asset lab item: a 1924 room framed for the screen by roomCameraFit (src/room_camera.js), with its walk grid drawn on
// the floor (blocked cells red, open green) and a route from the door to a spot. ?item=room_fit, shot with --phone.
import { useKit, buildInterior, roomCameraFit, townFindPath, INTERIOR } from '../../src/index.js';
import { kit1924 } from '../../kits/1924/index.js';

export const LAB_ROOM_FIT = { kind: 'dining', spec: { w: 8, d: 10, h: 3.4, fireplace: true }, seed: 7, open: 0x3a9a4a, blocked: 0xb03a2a, route: 0xffe08a };

export function build({ THREE, scene, camera }) {
  const L = LAB_ROOM_FIT; useKit(kit1924);
  const room = buildInterior(L.kind, { ...L.spec, device: 'phone' }, {}, L.seed); scene.add(room.group);
  const fit = roomCameraFit(room.size, { aspect: camera.aspect, fovDeg: camera.fov });
  for (const n of ['ceiling', `wall_${fit.nearWall}`]) { const m = room.group.getObjectByName(n); if (m) m.visible = false; } // a cutaway
  const G = room.walk.grid, pts = { open: [], blocked: [] };
  for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) (G.blocked[j * G.w + i] ? pts.blocked : pts.open).push(G.x0 + (i + 0.5) * G.cell, 0.02, G.z0 + (j + 0.5) * G.cell);
  const own = [];
  for (const [k, c] of [['open', L.open], ['blocked', L.blocked]]) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts[k], 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: c, size: 0.07 })); scene.add(p); own.push(p);
  }
  const spot = room.spots.find((s) => !s.raised), path = townFindPath(G, room.walk.door.outside, spot);
  if (path) { const geo = new THREE.BufferGeometry().setFromPoints(path.map((p) => new THREE.Vector3(p.x, 0.05, p.z))); const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: L.route })); scene.add(line); own.push(line); }
  return {
    views: [{ name: 'fit to this screen', pos: [fit.pos.x, fit.pos.y, fit.pos.z], target: [fit.look.x, fit.look.y, fit.look.z] }],
    dispose() { room.dispose(); scene.remove(room.group); for (const o of own) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } },
  };
}
