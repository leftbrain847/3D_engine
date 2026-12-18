// Asset lab item: one flame module, three sizes. A back wall with two torches, a brazier on the floor, and a fire jet
// in a stone block firing across a corridor on tomb's cycle (period 2.4 s, on 1.2 s, telegraph 0.5 s before).
// Views: torch close (1.2 m), brazier close, the jet mid-fire at game distance (8 m, 35 degrees down), the jet during
// its telegraph (just before it fires), and the torch close later (flicker). The torches share one roomLight.
import { flame, setFlameState, updateFlames, disposeFlames, burstCycle, roomLight, FLAME } from '../../src/flame.js';

export const LAB_FLAME = {
  room: { floor: 10, wallZ: -2.5, wallH: 4, floorColour: '#3a3026', wallColour: '#2e261f', blockColour: '#3b3128' },
  torches: [[-1.3, 2.1], [1.3, 2.1]], // x, y on the back wall
  torchOut: 0.12, // m out from the wall
  roomLightOffset: [0, 0.15, 1.2], // the torches' shared light: flame height, 1.2 m into the room
  brazier: [2.1, -1.2], // x, z on the floor
  jet: { at: [-1.5, 1.25, 1.0], block: [0.6, 2.5, 1.2], cycle: { period: 2.4, on: 1.2, lead: 0.5, phase: 0 } }, // nozzle at tomb's h.y + 1.25; tomb passes phase: hzPhase(h), t = SIM.ht
  seeds: { torches: [3, 8], brazier: 5, jet: 2 },
  game: { dist: 8, pitchDeg: 35 },
  torchClose: { dist: 1.2, side: 0.35, down: 0.15 },
  brazierClose: { pos: [2.9, 1.35, -0.1], target: [2.1, 0.85, -1.2] },
  times: { fire: 3.0, telegraph: 2.3, later: 4.37, base: 1.5 }, // s: mid-burn, 0.1 s before firing, flicker sample
};

export function build({ THREE, scene, renderer }) {
  const L = LAB_FLAME, R = L.room, made = [];
  const add = (o) => { scene.add(o); made.push(o); return o; };
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(R.floor, R.floor), lam(R.floorColour)));
  floor.rotation.x = -Math.PI / 2;
  const wall = add(new THREE.Mesh(new THREE.PlaneGeometry(R.floor, R.wallH), lam(R.wallColour)));
  wall.position.set(0, R.wallH / 2, R.wallZ);
  const J = L.jet, B = J.block;
  const block = add(new THREE.Mesh(new THREE.BoxGeometry(...B), lam(R.blockColour)));
  block.position.set(J.at[0] - B[0] / 2, B[1] / 2, J.at[2]);

  const torches = L.torches.map(([x, y], i) => { const f = flame('torch', { seed: L.seeds.torches[i] }); f.position.set(x, y, R.wallZ + L.torchOut); scene.add(f); return f; });
  scene.add(roomLight(torches, { offset: L.roomLightOffset })); // the wall's torches own no lights: one shared flickering light (tomb's recipe)
  const H = FLAME.sizes.brazier.holder;
  const braz = flame('brazier', { seed: L.seeds.brazier }); braz.position.set(L.brazier[0], H.height, L.brazier[1]); scene.add(braz);
  // tomb's jet group: jg at the nozzle, rotation.y = atan2(-dz, dx); the burst points along its +x
  const jg = new THREE.Group(); jg.position.set(...J.at); jg.rotation.y = Math.atan2(-0, 1); scene.add(jg); made.push(jg);
  const jet = flame('burst', { seed: L.seeds.jet }); jg.add(jet);
  setFlameState(jet, burstCycle(0, J.cycle), { snap: true });

  const t0 = L.torches[0], tp = [t0[0], t0[1] + 0.15, R.wallZ + L.torchOut], C = L.torchClose;
  const torchView = { pos: [tp[0] + C.side, tp[1] + C.down, tp[2] + Math.sqrt(C.dist ** 2 - C.side ** 2 - C.down ** 2)], target: tp };
  const a = L.game.pitchDeg * Math.PI / 180, gd = L.game.dist, jc = [J.at[0] + FLAME.sizes.burst.length / 2, J.at[1] - 0.6, J.at[2]];
  const game = { pos: [jc[0], jc[1] + Math.sin(a) * gd, jc[2] + Math.cos(a) * gd], target: jc };
  return {
    update(t, dt) {
      setFlameState(jet, burstCycle(t, J.cycle));
      updateFlames(t, dt, renderer);
    },
    views: [
      { name: 'torch close', ...torchView, t: L.times.base },
      { name: 'brazier close', ...L.brazierClose, t: L.times.base },
      { name: 'jet firing 8m', ...game, t: L.times.fire },
      { name: 'jet telegraph 8m', ...game, t: L.times.telegraph },
      { name: 'torch later', ...torchView, t: L.times.later },
    ],
    dispose() {
      disposeFlames();
      for (const o of made) { o.geometry?.dispose(); o.material?.dispose(); scene.remove(o); }
    },
  };
}
