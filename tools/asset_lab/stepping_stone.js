// Asset lab item: a row of five stepping stones over a dark pit at tomb-like spacing, one of them crumbling.
// The outline overlay (LAB.outline) draws the exact 0.7 x 0.7 collision rectangle at the slab's y: lab only, not part of the asset.
import { STEPPING_STONE, steppingStone, disposeSteppingStones } from '../../src/stepping_stone.js';

export const LAB = {
  hop: 1.2,                                   // centre to centre, metres (tomb's hop)
  y: [0, 0.12, 0.05, 0.2, 0.1],               // slab tops: small height steps
  crumbleIndex: 3,
  outline: true,                              // thin outline of each slab's exact footprint (toggle)
  outlineColor: 0x39ff88,
  outlineLift: 0.004,
  hero: true,                                 // a 0.3 m pair of "feet" on stone 1 to judge the landing cue
  heroColor: 0xd9b36a,
  light: { color: 0xffd9a8, intensity: 1.1, pos: [1.5, 5, 4] }, // the row is wider than the lab's own key light reaches
  pit: { y: -4, size: 14, color: 0x07060a },
  gameView: { dist: 8, downDeg: 35 },
};

export function build({ THREE, scene }) {
  const n = LAB.y.length, x0 = -LAB.hop * (n - 1) / 2, own = [];
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(LAB.pit.size, LAB.pit.size), new THREE.MeshBasicMaterial({ color: LAB.pit.color }));
  own.push(pit.geometry, pit.material); pit.rotation.x = -Math.PI / 2; pit.position.y = LAB.pit.y; scene.add(pit);
  const sun = new THREE.DirectionalLight(LAB.light.color, LAB.light.intensity); sun.position.set(...LAB.light.pos); scene.add(sun); own.push({ dispose: () => scene.remove(sun) });
  const slabs = [];
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * LAB.hop, h = STEPPING_STONE.footprint / 2;
    const slab = { x0: cx - h, x1: cx + h, z0: -h, z1: h, y: LAB.y[i] };
    slabs.push(slab);
    scene.add(steppingStone(slab, { seed: i + 1, crumble: i === LAB.crumbleIndex }));
    if (LAB.outline) {
      const y = slab.y + LAB.outlineLift, pts = [[slab.x0, slab.z0], [slab.x1, slab.z0], [slab.x1, slab.z1], [slab.x0, slab.z1]].map(([x, z]) => new THREE.Vector3(x, y, z));
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: LAB.outlineColor }));
      own.push(line.geometry, line.material); scene.add(line);
    }
  }
  if (LAB.hero) {
    const s = slabs[1], foot = new THREE.MeshStandardMaterial({ color: LAB.heroColor, roughness: 0.7 });
    const g = new THREE.BoxGeometry(0.12, 0.08, 0.26); own.push(g, foot);
    for (const dx of [-0.1, 0.1]) { const f = new THREE.Mesh(g, foot); f.position.set((s.x0 + s.x1) / 2 + dx, s.y + 0.04, 0); scene.add(f); }
  }
  const rad = LAB.gameView.downDeg * Math.PI / 180, D = LAB.gameView.dist;
  return {
    views: [
      { name: 'close', pos: [slabs[2].x0 - 0.4, 1.0, 1.7], target: [(slabs[2].x0 + slabs[3].x1) / 2 - 0.2, 0.0, 0] },
      { name: 'game distance', pos: [0, D * Math.sin(rad), D * Math.cos(rad)], target: [0, 0, 0] },
      { name: 'top down', pos: [0, 6.6, 0.001], target: [0, 0, 0] },
    ],
    update() {},
    dispose() { disposeSteppingStones(); own.forEach((o) => o.dispose()); },
  };
}
