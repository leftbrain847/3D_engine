// Asset lab item: dust motes in a 3 x 2 x 3 m box, and embers over a glowing bowl and over a lava patch, in a dark
// room corner. Views: close (~2 m), tomb's game distance (8 m, 35 degrees down), the lava close up, and the close view
// later (t = 9 s) to show the drift and the fades.
import { motesEmitter, updateMotes, disposeMotes } from '../../src/motes.js';

export const LAB_MOTES = {
  room: { floor: 8, wallZ: -2, wallH: 4, floorColour: '#2b241e', wallColour: '#1e1915' },
  bowl: { at: [-1.1, 0, -0.9], radius: 0.22, height: 0.22, colour: '#3a2a1c', glow: '#ff6a1a' },
  lava: { at: [1.1, 0, 0.9], size: 1.0, colour: '#ff5a14' },
  emberVolume: { radius: 0.25, height: 1.2 }, // over the bowl
  lavaVolume: { radius: 0.3, height: 1.0 }, // over the lava
  seeds: { dust: 3, bowl: 7, lava: 11 },
  game: { dist: 8, pitchDeg: 35 },
  close: { pos: [0.9, 1.3, 1.5], target: [-0.4, 1.0, -0.4] }, // about 2.3 m away
  lavaClose: { pos: [2.2, 0.9, 2.6], target: [1.1, 0.3, 0.9] },
  laterT: 9, // s
};

export function build({ THREE, scene, renderer }) {
  const L = LAB_MOTES, R = L.room;
  const made = [];
  const add = (obj) => { scene.add(obj); made.push(obj); return obj; };

  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(R.floor, R.floor), new THREE.MeshStandardMaterial({ color: R.floorColour, roughness: 0.95 })));
  floor.rotation.x = -Math.PI / 2;
  const wall = add(new THREE.Mesh(new THREE.PlaneGeometry(R.floor, R.wallH), new THREE.MeshStandardMaterial({ color: R.wallColour, roughness: 0.9 })));
  wall.position.set(0, R.wallH / 2, R.wallZ);

  const bowl = add(new THREE.Mesh(new THREE.CylinderGeometry(L.bowl.radius, L.bowl.radius * 0.65, L.bowl.height, 14),
    new THREE.MeshStandardMaterial({ color: L.bowl.colour, emissive: L.bowl.glow, emissiveIntensity: 0.9 })));
  bowl.position.set(L.bowl.at[0], L.bowl.height / 2, L.bowl.at[2]);

  const lava = add(new THREE.Mesh(new THREE.PlaneGeometry(L.lava.size, L.lava.size), new THREE.MeshBasicMaterial({ color: L.lava.colour })));
  lava.rotation.x = -Math.PI / 2; lava.position.set(L.lava.at[0], 0.01, L.lava.at[2]);

  // emitters are the module's to free (disposeMotes below); the lab only frees its own meshes
  scene.add(motesEmitter('dust', { seed: L.seeds.dust }));
  const bowlEmbers = motesEmitter('embers', { seed: L.seeds.bowl, volume: L.emberVolume });
  bowlEmbers.position.set(L.bowl.at[0], L.bowl.height, L.bowl.at[2]); scene.add(bowlEmbers);
  const lavaEmbers = motesEmitter('embers', { seed: L.seeds.lava, volume: L.lavaVolume });
  lavaEmbers.position.set(L.lava.at[0], 0.02, L.lava.at[2]); scene.add(lavaEmbers);

  const a = L.game.pitchDeg * Math.PI / 180, gd = L.game.dist;
  return {
    update(t) { updateMotes(t, renderer); },
    views: [
      { name: 'close 2m', pos: L.close.pos, target: L.close.target },
      { name: 'game 8m', pos: [0, Math.sin(a) * gd, Math.cos(a) * gd], target: [0, 0.9, 0] },
      { name: 'lava close', pos: L.lavaClose.pos, target: L.lavaClose.target },
      { name: 'close later', pos: L.close.pos, target: L.close.target, t: L.laterT },
    ],
    dispose() {
      disposeMotes(); // the emitters, once
      for (const o of made) { o.geometry?.dispose(); o.material?.dispose(); scene.remove(o); }
    },
  };
}
