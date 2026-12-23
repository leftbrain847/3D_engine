// Ground changed after the land was built (--parts land,edit): a levelled site with a gapped moat, a rampart and worn
// paths, south-east of the castle. The paths need their own array, so the land is made again with one kept here.
import { createLand } from '../../src/land.js';
import { levelSite, digRing, digLine, raiseMound, createWear } from '../../src/land_edit.js';

export default function edit(lab) {
  const { scene, ground: G } = lab, path = new Float32Array(G.n * G.n);
  lab.live.land?.land.dispose();
  const land = createLand(G, { sand: G.sand, path, seed: 3, config: { waterLevel: G.level } });
  scene.add(land.group); delete lab.live.land;
  const wear = createWear(G, { path }), x = 34, z = 70;
  wear.stamp({ points: [[4, 130], [2, 90], [-3, 60], [0, 42]], w: 4, amount: 0.75 });   // the old road to the castle

  const site = levelSite(G, { x, z, r: 26 });
  land.setHeights(site);
  const gaps = [{ angle: Math.PI, width: 6 }, { angle: Math.PI / 2, width: 4 }];
  land.setHeights(digRing(G, { x, z, r0: 13, r1: 25, floor: site.y - 3.2, slope: 0.62, gaps }));
  const arc = (r, a, b) => Array.from({ length: 13 }, (_, k) => [x + r * Math.cos(a + ((b - a) * k) / 12), z + r * Math.sin(a + ((b - a) * k) / 12)]);
  land.setHeights(raiseMound(G, { points: arc(34, -1.15, 0.6), h: 2.6, w: 12 }));
  land.setHeights(digLine(G, { points: [[x + 2, z + 38], [x + 16, z + 46], [x + 30, z + 42], [x + 42, z + 48]], w: 7, depth: 1.5 }));

  // people walking: out of the west gate, then forking; and out of the south gate
  const routes = [
    [[x, z], [x - 28, z], [x - 40, z - 10], [-3, 60]],
    [[x - 28, z], [x - 38, z + 16], [x - 62, z + 22]],
    [[x - 38, z + 16], [x - 36, z + 40]],
    [[x, z], [x, z + 29], [x - 12, z + 42], [x - 14, z + 60]],
    [[x, z + 29], [x + 20, z + 27], [x + 40, z + 14], [x + 58, z + 16]],
  ];
  const xz = new Float32Array(2);
  routes.forEach((route, r) => {
    const passes = [34, 22, 12, 26, 14][r];
    for (let pass = 0; pass < passes; pass++) {
      const off = Math.sin(pass * 12.9 + r) * 1.1;
      for (let s = 0; s + 1 < route.length; s++) {
        const [ax, az] = route[s], [bx, bz] = route[s + 1], m = Math.ceil(Math.hypot(bx - ax, bz - az));
        for (let k = 0; k < m; k++) { const t = k / m, sway = off + Math.sin((s + t) * 2.3 + r * 2) * 0.8; xz[0] = ax + (bx - ax) * t + sway; xz[1] = az + (bz - az) * t + sway; wear.walk(xz, 1, 0.5); }
      }
    }
  });
  land.setKinds();
  return { land, wear, update: ({ camera }) => land.update(camera) };
}
