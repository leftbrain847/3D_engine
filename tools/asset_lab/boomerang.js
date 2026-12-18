// Lab item: the carved boomerang. A resting copy at t = 0 (close views), then one flying an ellipse at tomb speed.
import { BOOMERANG, boomerangMesh, updateBoomerangSpin, disposeBoomerangs } from '../../src/boomerang.js';

export const LAB_BOOMERANG = {
  spin: 22, // rad/s, tomb's throw
  speed: 19, // m/s along the arc
  height: 1.3, // m
  arc: { rx: 6, rz: 3 }, // m, ellipse around the origin
  restAt: [1.5, 1.3, 1.5], // where the resting one sits (under the lab's key light); shown only at t = 0, the flier hides then
  gameCam: [0, 4.2, 9.5], gameTarget: [0, 1.3, 2], // ~8 m from the arc's middle
  phase0: 2.3, // rad, where on the ellipse the throw starts (the near side, ~8 m from the game camera)
  times: [0.08, 0.32], // the two flight moments, s
  closeTime: 0.21, // s, when it passes the middle (the 3 m view)
};

export function build({ scene, camera }) {
  const L = LAB_BOOMERANG, rest = boomerangMesh(), fly = boomerangMesh({ scale: BOOMERANG.gameScale });
  rest.position.set(...L.restAt); fly.position.y = L.height;
  scene.add(rest, fly);
  const perim = 2 * Math.PI * Math.sqrt((L.arc.rx ** 2 + L.arc.rz ** 2) / 2); // good enough for pacing
  let phase = L.phase0;
  const R = L.restAt;
  return {
    update(t, dt) {
      if (t === 0) phase = L.phase0;
      rest.visible = t === 0; fly.visible = t > 0;
      phase += (L.speed / perim) * 2 * Math.PI * dt;
      fly.position.x = Math.sin(phase) * L.arc.rx; fly.position.z = -Math.cos(phase) * L.arc.rz;
      updateBoomerangSpin(fly, L.spin, dt);
      updateBoomerangSpin(rest, 0, dt);
    },
    views: [
      { name: 'close still 1 m', pos: [R[0] + 0.4, R[1] + 0.5, R[2] + 0.55], target: R, t: 0 },
      { name: 'painted top', pos: [R[0] + 0.02, R[1] + 0.8, R[2] + 0.14], target: R, t: 0 },
      { name: 'flight 8 m a', pos: L.gameCam, target: L.gameTarget, t: L.times[0] },
      { name: 'flight 8 m b', pos: L.gameCam, target: L.gameTarget, t: L.times[1] },
      { name: 'flight 3 m', pos: [0, 2.0, 5.4], target: [0, 1.3, 2.7], t: L.closeTime },
    ],
    dispose() { scene.remove(rest, fly); disposeBoomerangs(); },
  };
}
