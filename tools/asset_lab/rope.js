// Lab item: both whip anchors over a dark pit, and a hero-hand stand-in swinging under one of them on the rope.
import * as THREE from 'three';
import { WHIP_ROPE, whipAnchor, setAnchorHighlight, whipRope, updateWhipRope, disposeWhipRopes } from '../../src/whip_rope.js';

export const LAB_ROPE = {
  height: 3.2, // m, tomb's MOVES.whip.height: anchor over the pit floor
  anchorAt: { ring_corbel: [-1.6, 3.2, 0], post: [1.6, 3.2, 0] }, // catch points
  pit: { w: 4.6, d: 2.6, thickness: 0.1, color: 0x07060a }, // black pit floor (y = 0)
  swing: { anchor: 'ring_corbel', radius: 2.4, arc: 0.9, period: 2.2, handDrop: 0.0 }, // pendulum: hand hangs this far under the anchor
  times: [0.35, 1.1], // s, the two swing moments
  gameCam: [0.5, 4.6, 9.2], gameTarget: [0, 2.2, 0],
  closeCam: [-2.5, 3.6, 1.4], closeTarget: [-1.6, 3.2, 0],
  tension: { slack: 2.2 }, // sag multiplier at the ends of the arc (1 at the low point)
  anchorYaw: { ring_corbel: Math.PI / 4, post: 0 }, // the hand swings along x; pi/2 would put the ring axis exactly along it, pi/4 keeps the ring readable from the game camera
  bothCam: [0, 3.4, 6.2], bothTarget: [0, 3.0, 0],
  handSize: 0.1, handSegs: [10, 8], handColor: 0xd9a77a, handRoughness: 0.8,
};

export function build({ scene }) {
  const L = LAB_ROPE, made = [];
  const add = (o) => { scene.add(o); made.push(o); return o; };
  const pit = add(new THREE.Mesh(new THREE.BoxGeometry(L.pit.w, L.pit.thickness, L.pit.d), new THREE.MeshBasicMaterial({ color: L.pit.color })));
  pit.position.y = -L.pit.thickness / 2;
  const anchors = {};
  for (const k of Object.keys(L.anchorAt)) { anchors[k] = add(whipAnchor(k, { highlight: k === L.swing.anchor ? 1 : 0, yaw: L.anchorYaw[k] })); anchors[k].position.set(...L.anchorAt[k]); }
  const rope = add(whipRope());
  const hand = add(new THREE.Mesh(new THREE.SphereGeometry(L.handSize, ...L.handSegs), new THREE.MeshStandardMaterial({ color: L.handColor, roughness: L.handRoughness })));
  const A = L.anchorAt[L.swing.anchor], from = { x: 0, y: 0, z: 0 }, to = { x: A[0], y: A[1], z: A[2] };
  const S = L.swing;
  return {
    update(t) {
      const th = Math.sin((t / S.period) * Math.PI * 2) * S.arc; // angle off vertical, about z
      hand.position.set(A[0] + Math.sin(th) * S.radius, A[1] - Math.cos(th) * S.radius + S.handDrop, A[2]);
      from.x = hand.position.x; from.y = hand.position.y; from.z = hand.position.z;
      const ends = Math.abs(Math.sin(th)) / Math.sin(S.arc); // 0 at the low point, 1 at the arc's ends
      updateWhipRope(rope, from, to, { sag: 1 + (L.tension.slack - 1) * ends * ends }); // slack as the swing runs out
    },
    views: [
      { name: 'close on the anchor', pos: L.closeCam, target: L.closeTarget, t: L.times[0] },
      { name: 'both anchors, 6 m', pos: L.bothCam, target: L.bothTarget, t: L.times[0] },
      { name: 'game distance 8 m mid-swing', pos: L.gameCam, target: L.gameTarget, t: L.times[0] },
      { name: 'game distance, second swing time', pos: L.gameCam, target: L.gameTarget, t: L.times[1] },
    ],
    dispose() { for (const o of made) { scene.remove(o); o.geometry?.dispose?.(); if (o.material?.dispose && !o.userData?.ironMaterial) o.material.dispose(); } disposeWhipRopes(); },
  };
}
