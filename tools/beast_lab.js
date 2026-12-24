// A bench for the siege kit: any kind, any act at any second, near, at game distance or a strip of moments. Driven by
// tools/beast_shot.mjs (headless); open tools/beast_lab.html on a server to watch it live.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBeasts } from '../src/beast_rig.js';
import * as siege from '../kits/siege/index.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 0.92;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture, SIDES = ['#2f6fde', '#d8432f'];
// the light of castle_wars docs/look (its mock/main.js)
function stage(span) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#c9ccc8'); s.fog = new THREE.Fog('#c9ccc8', 130, 360); s.environment = env;
  s.add(new THREE.HemisphereLight('#f3f6ff', '#8a8268', 1.05)); const d = new THREE.DirectionalLight('#fff3df', 2.7); d.position.set(-40, 48, 32); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 160 }); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.04; s.add(d, d.target);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b9174', roughness: 1 })); g.receiveShadow = true; s.add(g); return s;
}
/** items: [{ kind, side, x, z, y, heading, act, at, speed, dist, scale }], cam: [x, y, z], look, fov, span, w, h, level (force one). */
window.shot = ({ items, cam, look, fov = 32, span = 14, w = 900, h = 700, extra }) => {
  r.setSize(w, h, false); const s = stage(span); s.traverse((m) => { if (m.isMesh) m.material.envMapIntensity = 0.4; });
  const herd = createBeasts(siege.SIEGE_KINDS, { sides: SIDES }); herd.material.envMapIntensity = 0.64; s.add(herd.group);
  for (const i of items) { const b = herd.add(i.kind, { side: i.side ?? 0, scale: i.scale ?? 1 }); b.place(i.x ?? 0, i.y ?? 0, i.z ?? 0, i.heading ?? 0, i.speed ?? 0); b.dist = i.dist ?? 0; b.act(i.act, { at: i.at ?? 0 }); b.fadeT = b.fadeFor = 0; }
  const c = new THREE.PerspectiveCamera(fov, w / h, 0.3, 600); c.position.set(...cam); c.lookAt(...look); herd.update(0, c); extra?.(s);
  r.info.autoReset = false; r.info.reset(); r.render(s, c); const info = { calls: r.info.render.calls, triangles: r.info.render.triangles, herd: herd.triangles, levels: herd.live.map((b) => b.level) };
  const url = r.domElement.toDataURL('image/jpeg', 0.93); herd.dispose(); return { url, info };
};
window.ready = true;
