// The base kit's gallery: one item on a turntable at true scale beside a 1.75 m figure, its three detail levels, moving
// parts, size in bytes, triangles and draws. ?item=, ?phone=1 (phone textures), ?clear=1 (no panels, for stills).
// window.__gallery: ready(), show(name), still({ az, el, fit | distance, lod, figure, light, parts }) for scripts/base_gallery_shot.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBaseKit, BASE_ITEMS, BASE_SETS } from '../kits/base_1920s/index.js';
import { gltfMeshopt, textureBitmap } from '../src/packed_assets.js';
import { PHONE } from '../src/budget.js';

const GALLERY = { fov: 34, spin: 0.35, floor: 0x8d8676, back: 0x77736b, figure: 1.75, el: 14, fill: 1.12,
  lights: { // sun colour, strength, from; environment strength; exposure
    day: { sun: 0xfff1da, power: 3.4, from: [3, 5, 4], env: 0.75, exposure: 1 },
    evening: { sun: 0xffb36b, power: 2.6, from: [5, 2.2, 3], env: 0.35, exposure: 1.05 },
    lamp: { sun: 0xffc88a, power: 1.5, from: [1, 5, 2], env: 0.22, exposure: 1.1 },
  } };
const Q = new URLSearchParams(location.search), phone = Q.has('phone') ? Q.get('phone') === '1' : PHONE; if (Q.get('clear')) document.body.classList.add('clear');
const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!Q.get('clear') });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(GALLERY.back); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(renderer), 0.03).texture; scene.environment = env;
const camera = new THREE.PerspectiveCamera(GALLERY.fov, innerWidth / innerHeight, 0.01, 200);
const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.01; sun.shadow.bias = -0.0002; scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: GALLERY.floor, roughness: 0.95 })); floor.receiveShadow = true; scene.add(floor);
const man = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.12, 0.45], [0.17, 0.9], [0.15, 1.1], [0.21, 1.38], [0.17, 1.46], [0.055, 1.5], [0.055, 1.54], [0.09, 1.6], [0.09, 1.68], [0.05, 1.74], [0, 1.75]].map(([r, y]) => new THREE.Vector2(r, y)), 20), new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 1 })); man.scale.z = 0.6; man.castShadow = true; scene.add(man);
let S = null; // light in use
function light(name) { const L = GALLERY.lights[S = name]; sun.color.set(L.sun); sun.intensity = L.power; renderer.toneMappingExposure = L.exposure; scene.traverse((o) => { if (o.isMesh && o.material.envMapIntensity !== undefined && !o.material.transparent) o.material.envMapIntensity = L.env; }); }

const kit = createBaseKit(THREE, { gltf: gltfMeshopt, texture: textureBitmap, phone }), names = Object.keys(BASE_ITEMS).filter((n) => !BASE_ITEMS[n].partOf);
const stage = new THREE.Group(); scene.add(stage);
let item = null, name = null, spin = !Q.get('clear'), az = 30, el = GALLERY.el, zoom = 1, lod = -1, figure = true, ready = false;
const box = new THREE.Box3(), C = new THREE.Vector3(), Z = new THREE.Vector3();
function forceLod(k) { item.traverse((o) => { if (!o.isLOD) return; o.autoUpdate = k < 0; if (k >= 0) o.levels.forEach((l, i) => { l.object.visible = i === Math.min(k, o.levels.length - 2); }); }); }
async function show(n) {
  ready = false; name = n; await kit.load(n); if (item) stage.remove(item); item = kit.make(n); stage.add(item); lod = -1; forceLod(0); box.setFromObject(item); forceLod(-1); box.getCenter(C); box.getSize(Z); man.position.set(-Z.x / 2 - 0.45, 0, 0); light(S ?? 'day'); aim(); stats(); ready = true; return true;
}
function aim(o = {}) {
  const r = Z.length() / 2, wide = o.figure ?? figure, c = C.clone(), R = wide ? Math.max(r, 1.05) + 0.1 : r; if (wide) { c.x = (box.max.x + man.position.x - 0.25) / 2; c.y = Math.max(C.y, 0.85); }
  const d = o.distance ?? (R * GALLERY.fill) / Math.sin(THREE.MathUtils.degToRad(GALLERY.fov / 2)) / Math.min(1, camera.aspect) / (o.zoom ?? zoom), A = THREE.MathUtils.degToRad(o.az ?? az), E = THREE.MathUtils.degToRad(o.el ?? el);
  man.visible = wide; camera.position.set(c.x + Math.sin(A) * Math.cos(E) * d, Math.max(0.03, c.y + Math.sin(E) * d), c.z + Math.cos(A) * Math.cos(E) * d); camera.lookAt(c);
  const L = GALLERY.lights[S ?? 'day'].from, s = Math.max(0.15, r * 1.6), k = Math.max(1, r); sun.position.set(c.x + L[0] * k, L[1] * k, c.z + L[2] * k); sun.target.position.copy(c); Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 30 * k }); sun.shadow.camera.updateProjectionMatrix(); return d;
}
function stats() {
  const d = BASE_ITEMS[name], s = BASE_SETS[d.set], kb = (b) => `${Math.round(b / 1024)} KB`, parts = Object.values(d.parts ?? {}).map((p) => BASE_ITEMS[p.item]), t = d.tris.map((n, i) => n + parts.reduce((a, p) => a + (p.tris[i] ?? 0), 0));
  $('stats').textContent = `${d.label}: ${d.size.map((x) => x.toFixed(2)).join(' × ')} m, ${d.solid === false ? 'walk through' : 'solid'}. Triangles ${t.join(' / ')} (near / middle / far), ${1 + parts.length} draw${parts.length ? 's' : ''}. Set "${d.set}" (${s.items.length} meshes): mesh ${kb(s.bytes.mesh)}, texture sheet ${kb(phone ? s.bytes.phone : s.bytes.sheet)}.${d.spots?.length ? ` People can: ${[...new Set(d.spots.map((x) => x.verb))].join(', ')}.` : ''}`;
}
const setSel = $('set'), itemSel = $('item'), row = $('row');
for (const s of Object.keys(BASE_SETS)) setSel.add(new Option(s.replaceAll('_', ' '), s));
function fill() { itemSel.replaceChildren(...names.filter((n) => BASE_ITEMS[n].set === setSel.value).map((n) => new Option(BASE_ITEMS[n].label, n))); }
const pick = (n) => { setSel.value = BASE_ITEMS[n].set; fill(); itemSel.value = n; return show(n); };
setSel.onchange = () => { fill(); show(itemSel.value); }; itemSel.onchange = () => show(itemSel.value);
const step = (k) => pick(names[(names.indexOf(name) + k + names.length) % names.length]); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
const button = (label, on, f) => { const b = document.createElement('button'); b.textContent = label; if (on !== null) b.setAttribute('aria-pressed', on); b.onclick = () => f(b); row.append(b); return b; };
button('Turn', spin, (b) => { spin = !spin; b.setAttribute('aria-pressed', spin); }); button('Figure', true, (b) => { figure = !figure; b.setAttribute('aria-pressed', figure); });
button('Detail: auto', null, (b) => { lod = lod === 2 ? -1 : lod + 1; forceLod(lod); b.textContent = `Detail: ${['auto', 'near', 'middle', 'far'][lod + 1]}`; });
button('Light: day', null, (b) => { const k = Object.keys(GALLERY.lights); light(k[(k.indexOf(S) + 1) % k.length]); b.textContent = `Light: ${S}`; });
let drag = null; const ptr = new Map(); renderer.domElement.onpointerdown = (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; renderer.domElement.setPointerCapture(e.pointerId); };
renderer.domElement.onpointermove = (e) => { if (!ptr.has(e.pointerId)) return; const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, was = ptr.size > 1 ? gap() : 0; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (was) { zoom = Math.max(0.3, Math.min(8, (zoom * gap()) / was)); return; } az -= (e.clientX - drag[0]) * 0.4; el = Math.max(-5, Math.min(85, el + (e.clientY - drag[1]) * 0.3)); drag = [e.clientX, e.clientY]; };
renderer.domElement.onpointerup = renderer.domElement.onpointercancel = (e) => { ptr.delete(e.pointerId); drag = [...ptr.values()][0] ?? null; };
renderer.domElement.addEventListener('wheel', (e) => { zoom = Math.max(0.3, Math.min(8, zoom * Math.exp(-e.deltaY * 0.001))); }, { passive: true });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
window.__gallery = { ready: () => ready, show: pick, names: () => names, items: BASE_ITEMS,
  still(o = {}) { light(o.light ?? 'day'); forceLod(o.lod ?? 0); for (const [k, r] of Object.entries(o.parts ?? {})) item.userData.parts[k]?.rotation.set(...r); const d = aim({ figure: false, zoom: 1, ...o }); renderer.render(scene, camera); return { distance: d, draws: renderer.info.render.calls, tris: renderer.info.render.triangles }; } };
await pick(Q.get('item') ?? names[0]);
let last = performance.now(); if (!Q.get('clear')) renderer.setAnimationLoop((now) => { if (spin && !ptr.size) az += ((now - last) / 1000) * GALLERY.spin * 57.3; last = now; aim(); renderer.render(scene, camera); });
