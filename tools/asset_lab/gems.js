// Asset lab item: tomb's six gem kinds in a row on small stone plinths, slowly turning, sparkles flashing.
import { GEM, GEM_KINDS, gemMesh, updateGems, disposeGems } from '../../src/gems.js';

export const LAB_GEMS = {
  spacing: 0.62, // m between gems
  hover: 0.26, // m from plinth top to gem centre
  spin: 0.6, // rad/s the gems turn
  plinth: { w: 0.3, h: 0.22, color: 0x6e6258, roughness: 0.9 },
  floor: { size: 12, color: 0x2a221c },
  light: { color: 0xffd9a8, intensity: 0.9, pos: [1, 4, 4] }, // the row is wider than the lab's key light reaches
  closeDist: 1.9, // m: three 0.56 m gems at 0.62 m spacing need ~1.9 m to fit a square 50 deg frame (1.2 m shows one and a half)
  gameView: { dist: 8, downDeg: 35 },
  times: [1.4, 2.0], // first moment (diamond + shard stars flash) and a later one (emerald + sapphire flash; facets have turned)
};

export function build({ THREE, scene, camera }) {
  const L = LAB_GEMS, n = GEM_KINDS.length, x0 = -L.spacing * (n - 1) / 2, own = [], gems = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.size, L.floor.size), new THREE.MeshStandardMaterial({ color: L.floor.color, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor); own.push(floor.geometry, floor.material, { dispose: () => scene.remove(floor) });
  const sun = new THREE.DirectionalLight(L.light.color, L.light.intensity); sun.position.set(...L.light.pos); scene.add(sun); own.push({ dispose: () => scene.remove(sun) });
  const pg = new THREE.BoxGeometry(L.plinth.w, L.plinth.h, L.plinth.w), pm = new THREE.MeshStandardMaterial({ color: L.plinth.color, roughness: L.plinth.roughness });
  own.push(pg, pm);
  const y = L.plinth.h + L.hover;
  GEM_KINDS.forEach((k, i) => {
    const x = x0 + i * L.spacing, p = new THREE.Mesh(pg, pm); p.position.set(x, L.plinth.h / 2, 0); scene.add(p); own.push({ dispose: () => scene.remove(p) });
    const g = gemMesh(k, { seed: i + 1 }); g.position.set(x, y, 0); g.rotation.y = i * 0.7; scene.add(g); gems.push(g);
  });
  const dIdx = GEM_KINDS.indexOf('diamond'), dx = x0 + dIdx * L.spacing, rad = L.gameView.downDeg * Math.PI / 180, D = L.gameView.dist;
  return {
    update(t) { gems.forEach((g, i) => { g.rotation.y = i * 0.7 + t * L.spin; }); updateGems(t, camera); },
    views: [
      { name: 'close 1.9 m topaz emerald sapphire', pos: [x0 + L.spacing, y + 0.3, L.closeDist], target: [x0 + L.spacing, y, 0], t: L.times[0] },
      { name: 'close 1.9 m diamond shard pearl', pos: [x0 + 4 * L.spacing, y + 0.3, L.closeDist], target: [x0 + 4 * L.spacing, y, 0], t: L.times[0] },
      { name: 'game 8 m 35 deg', pos: [0, y + D * Math.sin(rad), D * Math.cos(rad)], target: [0, y, 0], t: L.times[0] },
      { name: 'diamond macro', pos: [dx + 0.12, y + 0.45, 0.72], target: [dx, y, 0], t: L.times[0] },
      { name: 'close 1.9 m topaz emerald sapphire later', pos: [x0 + L.spacing, y + 0.3, L.closeDist], target: [x0 + L.spacing, y, 0], t: L.times[1] },
      { name: 'game 8 m later', pos: [0, y + D * Math.sin(rad), D * Math.cos(rad)], target: [0, y, 0], t: L.times[1] },
    ],
    dispose() { disposeGems(); own.forEach((o) => o.dispose()); },
  };
}
