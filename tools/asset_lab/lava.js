// Asset lab item: a 4 x 2 m lava pool (src/liquid.js preset 'lava') set in a stone floor, so the edge glow reads
// against the floor. Views: close, tomb's game distance (~8 m, ~35 degrees down), top-down, and the close view later.
import { liquidSurface, updateLiquids, disposeLiquids } from '../../src/liquid.js';

export const LAVA_LAB = {
  pool: { len: 4, wid: 2, seed: 3 },
  floor: { size: 14, tex: 256, tile: 2, color: '#8a7a68', roughness: 0.9, flags: 4, mortar: '#3a322a', seed: 11 },
  game: { dist: 8, pitchDeg: 35 },
  laterT: 9, // the close view again this many seconds later, to show the movement
};

function stoneTexture(THREE, F) {
  const c = document.createElement('canvas'); c.width = c.height = F.tex; const x = c.getContext('2d');
  let s = F.seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = F.mortar; x.fillRect(0, 0, F.tex, F.tex);
  const k = F.tex / F.flags;
  for (let j = 0; j < F.flags; j++) for (let i = 0; i < F.flags; i++) {
    const l = 150 + r() * 70 | 0; x.fillStyle = `rgb(${l},${l * 0.95 | 0},${l * 0.88 | 0})`;
    x.fillRect(i * k + 2, j * k + 2, k - 4, k - 4);
    for (let n = 0; n < 40; n++) { const g = r() * 40 - 20 | 0; x.fillStyle = `rgba(${g > 0 ? 255 : 0},${g > 0 ? 255 : 0},${g > 0 ? 255 : 0},0.06)`; x.fillRect(i * k + 2 + r() * (k - 8), j * k + 2 + r() * (k - 8), 2 + r() * 6, 2 + r() * 6); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(F.size / F.tile, F.size / F.tile);
  'colorSpace' in t ? (t.colorSpace = THREE.SRGBColorSpace) : (t.encoding = THREE.sRGBEncoding);
  return t;
}

export function build({ THREE, scene, renderer }) {
  const L = LAVA_LAB, F = L.floor;
  const map = stoneTexture(THREE, F);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(F.size, F.size), new THREE.MeshStandardMaterial({ color: F.color, roughness: F.roughness, map }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const pool = liquidSurface('lava', { ...L.pool, renderer }); scene.add(pool);
  const a = L.game.pitchDeg * Math.PI / 180, gd = L.game.dist;
  const close = { name: 'close 1.5m', pos: [0.6, 0.9, 1.4], target: [0.3, 0, 0] };
  return {
    update: (t) => updateLiquids(t),
    views: [
      close,
      { name: 'game 8m', pos: [0, Math.sin(a) * gd, Math.cos(a) * gd], target: [0, 0, 0] },
      { name: 'top-down', pos: [0, 5.5, 0.001], target: [0, 0, 0] },
      { ...close, name: 'close later', t: 1.5 + L.laterT },
    ],
    dispose() { disposeLiquids(); floor.geometry.dispose(); floor.material.dispose(); map.dispose(); },
  };
}
