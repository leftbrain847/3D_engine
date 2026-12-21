// A glTF's bounding box in metres from its JSON alone (accessor min/max of every POSITION, through the node tree), no
// textures or buffers read. Used to size the street kit's props (kits/street_1924/props.js) and to check those sizes.
//   node tools/gltf_bounds.mjs kits/street_1924/assets/models/barrel_03/barrel_03_1k.gltf ...
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

/** { min: [x, y, z], max: [x, y, z], size: [w, h, d] } of a glTF file (default scene); nodes: a RegExp on root node names. */
export function gltfBounds(path, { nodes } = {}) {
  const g = JSON.parse(readFileSync(path, 'utf8'));
  const box = new THREE.Box3(), v = new THREE.Vector3();
  const local = (n) => {
    const m = new THREE.Matrix4();
    if (n.matrix) return m.fromArray(n.matrix);
    const t = new THREE.Vector3(...(n.translation || [0, 0, 0])), q = new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), s = new THREE.Vector3(...(n.scale || [1, 1, 1]));
    return m.compose(t, q, s);
  };
  const visit = (i, parent) => {
    const n = g.nodes[i], world = parent.clone().multiply(local(n));
    if (n.mesh != null) for (const p of g.meshes[n.mesh].primitives) {
      const a = g.accessors[p.attributes.POSITION];
      if (!a.min || !a.max) throw new Error(`${path}: POSITION accessor without min/max`);
      // dequantize normalized accessors (KHR_mesh_quantization)
      const k = a.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] || 1) : 1;
      for (let c = 0; c < 8; c++) {
        v.set(c & 1 ? a.max[0] : a.min[0], c & 2 ? a.max[1] : a.min[1], c & 4 ? a.max[2] : a.min[2]).divideScalar(k).applyMatrix4(world);
        box.expandByPoint(v);
      }
    }
    for (const c of n.children || []) visit(c, world);
  };
  const scene = g.scenes[g.scene ?? 0];
  for (const i of scene.nodes) if (!nodes || nodes.test(g.nodes[i].name || '')) visit(i, new THREE.Matrix4());
  const r = (x) => Math.round(x * 1000) / 1000;
  return { min: box.min.toArray().map(r), max: box.max.toArray().map(r), size: [r(box.max.x - box.min.x), r(box.max.y - box.min.y), r(box.max.z - box.min.z)] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const p of process.argv.slice(2)) console.log(p, JSON.stringify(gltfBounds(p)));
}
