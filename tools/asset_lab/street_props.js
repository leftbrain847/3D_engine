// Asset lab item: the street kit's Poly Haven props (kits/street_1924/props.js) in a row on a brick street, each on its
// measured footprint (outlined), loaded the way a game loads them (loadStreetProp, phone copies on a phone budget).
import { STREET_PROPS, loadStreetProp, streetMaterial } from '../../kits/street_1924/index.js';
import { gltfUrl, textureUrl } from '../../src/asset_urls.js';

export const LAB_STREET_PROPS = { gap: 0.6, floor: { w: 22, d: 6, surface: 'brick_pavement_02', tile: 2 }, sun: { color: 0xfff1dd, intensity: 2.2, pos: [4, 8, 6] } };

export async function build({ THREE, scene, device }) {
  const L = LAB_STREET_PROPS, own = [], phone = device === 'phone';
  const floorMat = await streetMaterial(THREE, L.floor.surface, { texture: textureUrl, phone, repeat: [L.floor.w / L.floor.tile, L.floor.d / L.floor.tile] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.w, L.floor.d), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity); sun.position.set(...L.sun.pos); scene.add(sun);
  own.push(floor, sun);
  const names = Object.keys(STREET_PROPS.props), props = await Promise.all(names.map((n) => loadStreetProp(THREE, n, { gltf: gltfUrl, phone })));
  const width = props.reduce((s, p) => s + p.userData.prop.footprint.w + L.gap, -L.gap);
  let x = -width / 2;
  for (const p of props) {
    const f = p.userData.prop.footprint; p.position.set(x + f.w / 2, 0, 0); scene.add(p); own.push(p);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(f.w, f.d)), new THREE.LineBasicMaterial({ color: p.userData.prop.solid ? 0xff5533 : 0x33aaff }));
    edge.rotation.x = -Math.PI / 2; edge.position.set(x + f.w / 2, 0.01, 0); scene.add(edge); own.push(edge);
    x += f.w + L.gap;
  }
  const at = (i) => props[i].position;
  return {
    views: [
      { name: 'all', pos: [0, 8, 21], target: [0, 0.8, 0] },
      { name: 'left half', pos: [at(3).x, 2.2, 5], target: [at(3).x, 0.6, 0] },
      { name: 'right half', pos: [at(10).x, 2.4, 5.5], target: [at(10).x, 0.9, 0] },
    ],
    dispose() { for (const o of own) { scene.remove(o); o.traverse?.((m) => { m.geometry?.dispose(); if (m.material) for (const mat of [].concat(m.material)) { for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) mat[k]?.dispose(); mat.dispose(); } }); } },
  };
}
