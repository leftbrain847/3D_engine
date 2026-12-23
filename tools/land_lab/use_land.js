// Until src/land.js lands: the grid as one plain mesh.
export default function plain({ THREE, scene, ground: G }) {
  const g = new THREE.PlaneGeometry(G.size, G.size, G.n - 1, G.n - 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, G.h[i]); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#8b9174', roughness: 0.92 })); m.receiveShadow = m.castShadow = true; scene.add(m); return {};
}
