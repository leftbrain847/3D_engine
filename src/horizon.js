// The far edge of a flat town: rings of low hills round it, so the ground ends in a skyline instead of a line. One mesh,
// vertex colours, no texture; it takes the scene's fog and light, so it goes blue by day and dark at dusk with the rest.
//
//   scene.add(createHorizon({ center: { x: 50, z: 80 }, rings: [{ r: 260, h: 26 }, { r: 380, h: 60 }] }).mesh);
import * as THREE from 'three';

export const HORIZON = { center: { x: 0, z: 0 }, segments: 96, rings: [{ r: 230, h: 14, foot: '#8a7350', top: '#7f7a52' }, { r: 330, h: 40, foot: '#7c7059', top: '#6f7468' }, { r: 460, h: 86, foot: '#77787a', top: '#8b919a' }], depth: 60, seed: 7 };

/** Ridge height 0..1 at an angle: a few sines that close on themselves, so the ring has no seam. Pure. */
export function ridge(a, seed = 1) { let v = 0, amp = 0.5; for (const k of [3, 5, 9, 17, 31]) { v += amp * Math.sin(k * a + seed * k * 1.7); amp *= 0.62; } return Math.max(0.08, Math.min(1, 0.5 + v * 0.52)); }

export function createHorizon(opts = {}) {
  const C = { ...HORIZON, ...opts }, pos = [], col = [], idx = [], foot = new THREE.Color(), top = new THREE.Color();
  C.rings.forEach((R, k) => {
    const base = pos.length / 3; foot.set(R.foot ?? HORIZON.rings[k % 3].foot); top.set(R.top ?? HORIZON.rings[k % 3].top);
    for (let i = 0; i <= C.segments; i++) { const a = (i / C.segments) * Math.PI * 2, y = R.h * ridge(a, C.seed + k * 3), ca = Math.cos(a), sa = Math.sin(a);
      for (const [r, h, c] of [[R.r, -1, foot], [R.r + C.depth * 0.45, y * 0.55, foot], [R.r + C.depth, y, top]]) { pos.push(C.center.x + ca * r, h, C.center.z + sa * r); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < C.segments; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true })); mesh.name = 'horizon'; mesh.frustumCulled = false;
  return { mesh, dispose() { mesh.removeFromParent(); g.dispose(); mesh.material.dispose(); } };
}
