// Asset lab item: reuse for 1924 (queue 0.0.06): a lantern flame, a cigar ember with its smoke, chimney smoke, and wine
// and soup spilled on a floor; all made with the existing flame, motes and liquid modules.
import { flame, updateFlames, disposeFlames } from '../../src/flame.js';
import { motesEmitter, updateMotes, disposeMotes } from '../../src/motes.js';
import { liquidSurface, updateLiquids, disposeLiquids } from '../../src/liquid.js';

export const LAB_REUSE = { floor: { size: 8, color: 0x5a4030 } };

export function build({ THREE, scene, camera, renderer }) {
  const L = LAB_REUSE, own = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.size, L.floor.size), new THREE.MeshStandardMaterial({ color: L.floor.color, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor); own.push(floor);
  const lantern = flame('lantern', { seed: 2 }); lantern.position.set(-1.2, 1.2, 0); scene.add(lantern);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a2420 })); post.position.set(-1.2, 0.6, 0); scene.add(post); own.push(post);
  const ember = flame('ember', { seed: 3 }); ember.position.set(0, 1.1, 0); scene.add(ember);
  const cigarSmoke = motesEmitter('smoke', { seed: 1, volume: { radius: 0.06, height: 0.9 } }); cigarSmoke.position.set(0, 1.12, 0); scene.add(cigarSmoke);
  const chimney = motesEmitter('smoke', { seed: 5 }); chimney.position.set(1.4, 0.4, -0.6); scene.add(chimney);
  const wine = liquidSurface('wine', { len: 0.5, wid: 0.35, seed: 1, renderer }); wine.position.set(-0.4, 0, 0.9); scene.add(wine);
  const soup = liquidSurface('soup', { len: 0.7, wid: 0.45, seed: 2, renderer }); soup.position.set(0.6, 0, 0.9); scene.add(soup);
  return {
    update(t, dt) { updateFlames(t, dt, renderer); updateMotes(t, renderer); updateLiquids(t); },
    views: [{ name: 'all', pos: [0, 2.2, 3.4], target: [0, 0.7, 0], t: 3 }, { name: 'cigar ember and smoke', pos: [0.35, 1.3, 0.6], target: [0, 1.25, 0], t: 3 }],
    dispose() { disposeFlames(); disposeMotes(); disposeLiquids(); for (const o of own) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } },
  };
}
