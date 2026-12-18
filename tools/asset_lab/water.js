// Asset lab item: the liquid system's 'water' preset (src/liquid.js) in a dark stone floor. A 2.4 x 2.4 m pool on the
// flat floor (tomb_run's decor water square), a 6 x 3 m flooded strip sunk into a basin with a submerged step and a
// stone breaking the surface (so the transparency reads), and a lava pool of the same size beside the water pool, to
// show both presets as one system. Every liquid group sits at the surrounding floor's y (liquid.js contract).
import { liquidSurface, updateLiquids, disposeLiquids } from '../../src/liquid.js';
import { LAVA_LAB, stoneTexture } from './lava.js';

export const WATER_LAB = {
  pool: { len: 2.4, wid: 2.4, seed: 2, at: [-2.4, 1.4] }, // x, z of the centre
  lavaPool: { len: 2.4, wid: 2.4, seed: 3, at: [-2.4, -1.8] }, // side by side with the water pool
  strip: { len: 6, wid: 3, seed: 5, at: [2.6, 0.9] },
  basin: { depth: 0.35 }, // the strip's basin floor, below the floor
  step: { len: 1.2, top: -0.1 }, // a submerged step across the strip's -x end
  rock: { size: [0.7, 0.42, 0.6], at: [3.4, 1.4], yaw: 0.5 }, // a stone breaking the surface (bottom on the basin floor)
  floor: { ...LAVA_LAB.floor, size: 18 },
  game: { dist: 8, pitchDeg: 35, target: [0.6, 0, 0.6] },
  laterT: 9, // the close view again this many seconds later, to show the movement
};

export function build({ THREE, scene, renderer }) {
  const L = WATER_LAB, F = L.floor, own = [];
  const map = stoneTexture(THREE, F); map.repeat.set(1, 1); // uvs below are world metres / tile
  const stone = new THREE.MeshStandardMaterial({ color: F.color, roughness: F.roughness, map }); own.push(map, stone);
  const uvWorld = (g, a, b) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, a(p, i) / F.tile, b(p, i) / F.tile); return g; };
  const add = (g) => { const m = new THREE.Mesh(g, stone); scene.add(m); own.push(g, { dispose: () => scene.remove(m) }); return m; };
  // horizontal slab x0..x1 by z0..z1 at y
  const flat = (x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); add(uvWorld(g, (p, i) => p.getX(i), (p, i) => p.getZ(i))); };
  const S = L.strip, sx0 = S.at[0] - S.len / 2, sx1 = S.at[0] + S.len / 2, sz0 = S.at[1] - S.wid / 2, sz1 = S.at[1] + S.wid / 2, h = F.size / 2, d = -L.basin.depth;
  // floor with the basin's hole
  flat(-h, sx0, -h, h, 0); flat(sx1, h, -h, h, 0); flat(sx0, sx1, -h, sz0, 0); flat(sx0, sx1, sz1, h, 0);
  flat(sx0, sx1, sz0, sz1, d); // basin floor
  // basin walls, facing inwards
  const wall = (len, x, z, rotY) => { const g = new THREE.PlaneGeometry(len, -d); g.rotateY(rotY); g.translate(x, d / 2, z); add(uvWorld(g, (p, i) => p.getX(i) + p.getZ(i), (p, i) => p.getY(i))); };
  wall(S.len, S.at[0], sz0, 0); wall(S.len, S.at[0], sz1, Math.PI); wall(S.wid, sx0, S.at[1], Math.PI / 2); wall(S.wid, sx1, S.at[1], -Math.PI / 2);
  // the submerged step and the rock
  const box = (sx, sy, sz, x, y, z, yaw = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateY(yaw); g.translate(x, y, z); return add(uvWorld(g, (p, i) => p.getX(i) + p.getY(i), (p, i) => p.getZ(i) + p.getY(i))); };
  box(L.step.len, L.step.top - d, S.wid, sx0 + L.step.len / 2, (L.step.top + d) / 2, S.at[1]);
  const R = L.rock; box(R.size[0], R.size[1] - d, R.size[2], R.at[0], (R.size[1] + d) / 2, R.at[1], R.yaw);
  // the liquids: every group at the floor's y (0); the surface adds its own lift
  const place = (preset, P) => { const g = liquidSurface(preset, { len: P.len, wid: P.wid, seed: P.seed, renderer }); g.position.set(P.at[0], 0, P.at[1]); scene.add(g); };
  place('water', L.pool); place('water', S); place('lava', L.lavaPool);
  const a = L.game.pitchDeg * Math.PI / 180, gd = L.game.dist, gt = L.game.target, P = L.pool.at;
  const close = { name: 'pool close 1.5m', pos: [P[0] + 0.7, 1.0, P[1] + 1.4], target: [P[0], 0, P[1]] };
  return {
    update: (t) => updateLiquids(t),
    views: [
      close,
      { name: 'game 8m', pos: [gt[0], Math.sin(a) * gd, gt[2] + Math.cos(a) * gd], target: gt },
      { name: 'grazing', pos: [S.at[0] - 4.2, 0.45, S.at[1] + 2.6], target: [S.at[0] + 0.8, 0, S.at[1] - 0.4] },
      { name: 'strip step and rock', pos: [S.at[0] - 1.6, 1.6, S.at[1] + 3.0], target: [S.at[0] + 0.2, -0.15, S.at[1]] },
      { name: 'side by side lava', pos: [P[0] + 4.2, 2.6, (P[1] + L.lavaPool.at[1]) / 2 + 0.4], target: [P[0], 0, (P[1] + L.lavaPool.at[1]) / 2] },
      { ...close, name: 'pool close later', t: 1.5 + L.laterT },
    ],
    dispose() { disposeLiquids(); for (const o of own) o.dispose(); },
  };
}
