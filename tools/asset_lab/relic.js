// Asset lab item: the goal relic. The ruby relic and the idol relic in a dark room at tomb's size (r 0.85), each in its
// light shaft. Views: each close, both at game distance (12 m), the ruby's shaft from a low angle, the pickup half-way.
import { relic, updateRelics, setRelicTaken, disposeRelics } from '../../src/relic.js';
import { updateGems } from '../../src/gems.js';
import { updateMotes } from '../../src/motes.js';

export const LAB_RELIC = {
  r: 0.85, // tomb's level.ruby.r
  spacing: 5, // m between the two relics
  room: { size: 30, wall: 7, back: -5, floor: 0x2a221c, wallColor: 0x3a3028 },
  close: 1.5, // m from the prize's surface (the ruby is ~2 m tall at r 0.85: 1.5 m from its centre would show only facets)
  game: { dist: 12, up: 4.5 }, // m
  low: { dist: 6.5, y: 0.25 }, // m: shaft from a low angle
  pickupView: 0.5, // taken k in the pickup view
  pickupX: -11, // m: the half-taken ruby stands outside the game view's frame
  t: 2.2, // s: the moment of the stills
};

export function build({ THREE, scene, camera, renderer }) {
  const L = LAB_RELIC, own = [];
  const add = (m) => { scene.add(m); own.push(m.geometry, m.material, { dispose: () => scene.remove(m) }); };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.room.size, L.room.size), new THREE.MeshStandardMaterial({ color: L.room.floor, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(L.room.size, L.room.wall), new THREE.MeshStandardMaterial({ color: L.room.wallColor, roughness: 1 }));
  wall.position.set(0, L.room.wall / 2, L.room.back); add(wall);
  const ruby = relic('ruby', { r: L.r, seed: 1 }), idol = relic('idol', { r: L.r, seed: 2 });
  ruby.position.x = -L.spacing / 2; idol.position.x = L.spacing / 2; scene.add(ruby, idol);
  const rx = -L.spacing / 2, ix = L.spacing / 2, top = ruby.userData.topY;
  const rubyC = top + L.r * 1.42, idolC = top + L.r * 0.75; // prize centres (m)
  // a third ruby, out of the game view's frame, held half-taken for the pickup view
  const held = relic('ruby', { r: L.r, seed: 3 }); held.position.x = L.pickupX; scene.add(held);
  return {
    update(t, dt) { updateRelics(t, dt); setRelicTaken(held, L.pickupView); updateGems(t, camera); updateMotes(t, renderer); },
    views: [
      { name: 'ruby close 1.5 m', pos: [rx + 0.6, rubyC + 0.2, L.close + L.r * 0.8], target: [rx, rubyC - 0.45, 0], t: L.t },
      { name: 'idol close 1.5 m', pos: [ix + 0.5, idolC + 0.4, L.close + L.r * 0.3], target: [ix, idolC - 0.15, 0], t: L.t },
      { name: 'game 12 m both', pos: [0, L.game.up, L.game.dist], target: [0, top + 0.6, 0], t: L.t },
      { name: 'shaft low angle', pos: [rx + 1.2, L.low.y, L.low.dist], target: [rx, top + 1.9, 0], t: L.t },
      { name: 'pickup half way', pos: [L.pickupX + 0.8, rubyC + 0.8, 3.6], target: [L.pickupX, rubyC + 0.3, 0], t: L.t },
    ],
    dispose() { disposeRelics(); own.forEach((o) => o.dispose()); },
  };
}
