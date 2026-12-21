// Asset lab item: the 1924 kit's occupied-town props (kits/1924/props.js): sandbag wall, checkpoint barrier, sentry box,
// flagpole with flag, and barbed wire along the top of a wall, on a dirt street.
import { buildProp, disposeProp, PROPS } from '../../kits/1924/props.js';

export const LAB_OCCUPIED = { floor: { w: 16, d: 8, color: 0x7a6650 }, wall: { w: 4, h: 2.4, d: 0.4, color: 0xb8a48a }, sun: { color: 0xfff1dd, intensity: 2.4, pos: [4, 9, 7] } };

export function build({ THREE, scene }) {
  const L = LAB_OCCUPIED, own = [], props = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.w, L.floor.d), new THREE.MeshStandardMaterial({ color: L.floor.color, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor); own.push(floor);
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity); sun.position.set(...L.sun.pos); scene.add(sun); own.push(sun);
  const put = (name, x, z, ry = 0, y = 0) => { const p = buildProp(THREE, name); p.position.set(x, y, z); p.rotation.y = ry; scene.add(p); props.push(p); return p; };
  put('sandbag_wall', -5.2, 0.5); put('checkpoint_barrier', -1.6, 1.2); put('sentry_box', 1.4, 0.2, -0.4); put('flagpole', 3.4, -1.2);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(L.wall.w, L.wall.h, L.wall.d), new THREE.MeshStandardMaterial({ color: L.wall.color, roughness: 0.9 }));
  wall.position.set(5.4, L.wall.h / 2, -1.6); scene.add(wall); own.push(wall);
  const run = PROPS.barbed_wire.size[0];
  for (let x = -L.wall.w / 2 + run / 2; x < L.wall.w / 2; x += run) put('barbed_wire', 5.4 + x, -1.6, 0, L.wall.h);
  return {
    views: [
      { name: 'all', pos: [0, 5, 12], target: [0, 1.2, 0] },
      { name: 'checkpoint', pos: [-3.2, 2.2, 5.5], target: [-2.6, 0.8, 0.6] },
      { name: 'sentry and flag', pos: [3.6, 3.4, 6], target: [2.8, 2.2, -0.4] },
      { name: 'wire on the wall', pos: [5.6, 3.6, 2.6], target: [5.4, 2.5, -1.6] },
    ],
    dispose() { for (const p of props) { scene.remove(p); disposeProp(p); } for (const o of own) { scene.remove(o); o.geometry?.dispose(); o.material?.dispose(); } },
  };
}
