// The shared gallery: a scrolling list of small pictures; tap one to see it full size, turn it with a finger, pinch to
// zoom. Only the opened item is live 3D, in one WebGL context made on the first tap. Any lane's list works:
//
//   export const items = [{ id: 'iron_range', name: 'Cast iron range', group: 'Kitchen',
//     tris: 4899, size: '1.41 x 2.22 x 0.86 m', variantOf?: 'Other item', note?: 'People can: cook',
//     build: async (ctx) => ({ object, update?(dt, t), dispose?(), focus?: [x, y, z], radius?: m, az?, el?, sway?, clear?,
//                              info?: 'text', tools?: [tool] }) }];
//   ctx = { THREE, renderer, scene, camera, phone }. build runs when the item is opened (load the near level there) and
//   dispose when it closes. Tools under the picture: { label, press(on) } a toggle, { options: [names], pick(i), value }.
//   clips: an object with update(dt) gets Pause and Slow buttons when it sets `plays: true`.
// Page and pictures: node tools/gallery/build.mjs --list tools/gallery/lists/<name>.js --title "..." --out <dir>.
// window.__viewer: ids(), shot(id, { az, el, zoom | dist: metres, t }), close(), for build.mjs and review pictures.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const VIEWER = {
  fov: 32, dpr: 2, floor: 0x9da18e, back: 0xcfd3c1, fill: 1.12, el: 12, az: 28, zoom: [0.6, 14], spin: 14, // degrees a second until touched
  sun: { color: 0xfff0d8, power: 3.2, from: [2.5, 4.5, 3.5], shadow: 2048 }, env: 0.8, exposure: 1, slow: 0.25,
};
const $ = (id) => document.getElementById(id), rad = THREE.MathUtils.degToRad;

let V = null; // the one renderer and its scene
function view() {
  if (V) return V;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, VIEWER.dpr)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = VIEWER.exposure; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; $('canvas').append(renderer.domElement);
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.background = new THREE.Color(VIEWER.back); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.03).texture; pm.dispose();
  const camera = new THREE.PerspectiveCamera(VIEWER.fov, 1, 0.01, 400), S = VIEWER.sun, sun = new THREE.DirectionalLight(S.color, S.power); sun.castShadow = true; sun.shadow.mapSize.set(S.shadow, S.shadow); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.012; scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: VIEWER.floor, roughness: 1 })); floor.receiveShadow = true; scene.add(floor); scene.fog = new THREE.Fog(VIEWER.back, 10, 40);
  return (V = { renderer, scene, camera, sun, floor });
}

export function openGallery({ items, thumb = () => null, phone = matchMedia('(max-width: 820px)').matches }) {
  const byId = new Map(items.map((i) => [i.id, i])), groups = [...new Set(items.map((i) => i.group ?? 'Items'))], slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const text = (tag, s, cls) => { const e = document.createElement(tag); e.textContent = s; if (cls) e.className = cls; return e; };
  for (const g of groups) {
    const a = text('a', g); a.href = `#${slug(g)}`; $('jump').append(a); const h = text('h2', g); h.id = slug(g); const grid = document.createElement('div'); grid.className = 'grid'; $('list').append(h, grid);
    for (const it of items.filter((i) => (i.group ?? 'Items') === g)) {
      const b = document.createElement('button'), src = thumb(it.id); b.className = 'item'; b.dataset.id = it.id;
      if (src) { const im = new Image(320, 320); im.loading = 'lazy'; im.decoding = 'async'; im.alt = ''; im.src = src; b.append(im); } else b.append(text('span', '', 'none'));
      b.append(text('b', it.name), text('small', it.variantOf ? `Variant of ${it.variantOf}` : facts(it))); b.onclick = () => open(it.id); grid.append(b);
    }
  }
  let at = null, live = null, az = 0, el = 0, zoom = 1, base = 5, centre = new THREE.Vector3(), radius = 1, spin = true, paused = false, slow = false, t = 0, last = 0, token = 0, pan = new THREE.Vector3();
  function facts(it) { return [it.tris ? `${it.tris.toLocaleString('en-US')} triangles` : null, it.size].filter(Boolean).join(', '); }
  function size() { const { renderer, camera } = view(), w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); fit(); }
  function fit() { const { camera } = V, half = rad(VIEWER.fov / 2), wide = Math.atan(Math.tan(half) * camera.aspect); base = (radius * VIEWER.fill) / Math.sin(Math.min(half, wide)); }
  function place() {
    const { camera, sun, floor, scene } = V, d = base / zoom, A = rad(az), E = rad(el), c = centre;
    camera.position.set(c.x + Math.sin(A) * Math.cos(E) * d, Math.max(0.02, c.y + Math.sin(E) * d), c.z + Math.cos(A) * Math.cos(E) * d).add(pan); camera.lookAt(c.x + pan.x, c.y + pan.y, c.z + pan.z); camera.near = Math.max(0.002, (d - radius * 2) * 0.4); camera.far = d + radius * 60; camera.updateProjectionMatrix();
    const L = VIEWER.sun.from, k = radius * 2.2; sun.position.set(c.x + L[0] * k, c.y + L[1] * k, c.z + L[2] * k); sun.target.position.copy(c); const s = radius * 1.5; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: radius * 0.1, far: radius * 24 }); sun.shadow.camera.updateProjectionMatrix();
    floor.scale.setScalar(radius * 24); floor.position.set(c.x, -0.001, c.z); scene.fog.near = base + radius * 4; scene.fog.far = base + radius * 20;
  }
  function closeLive() { if (!live) return; V.scene.remove(live.object); live.dispose?.(); live = null; V.renderer.renderLists.dispose(); }
  async function open(id, still = false) {
    const it = byId.get(id), my = ++token; at = id; $('stage').hidden = false; document.body.classList.add('open'); if (!still && location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
    $('name').textContent = it.name; $('info').textContent = ''; $('tools').replaceChildren(); view(); closeLive(); $('wait').hidden = false; $('wait').textContent = 'Loading the full detail';
    let made; try { made = await it.build({ THREE, renderer: V.renderer, scene: V.scene, camera: V.camera, phone }); } catch (e) { if (my === token) $('wait').textContent = `This one did not load: ${e.message}`; console.error(e); return; }
    if (my !== token) { made.dispose?.(); return; }
    live = made; V.scene.add(live.object); live.update?.(0, 0); live.object.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(live.object, false); b.getCenter(centre); radius = live.radius ?? Math.max(0.02, b.getSize(new THREE.Vector3()).length() / 2); if (live.focus) centre.set(...live.focus);
    live.object.traverse((o) => { if (o.isMesh && o.material?.envMapIntensity !== undefined && !live.ownLight) o.material.envMapIntensity = VIEWER.env; });
    az = live.az ?? VIEWER.az; el = live.el ?? VIEWER.el; zoom = 1; pan.set(0, 0, 0); spin = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches; paused = slow = false; t = 0; size(); place();
    $('info').textContent = [facts(it), it.variantOf ? `Variant of ${it.variantOf}` : null, it.note, live.info].filter(Boolean).join('. '); tools(); $('wait').hidden = true;
    if (!still) { last = performance.now(); V.renderer.setAnimationLoop(frame); }
  }
  function tools() {
    const T = $('tools'), add = (label, on, f) => { const b = text('button', label); b.setAttribute('aria-pressed', on); b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); f(v); }; T.append(b); };
    if (live.plays) { add('Pause', false, (v) => { paused = v; }); add('Slow', false, (v) => { slow = v; }); }
    for (const q of live.tools ?? []) {
      if (q.options) { const s = document.createElement('select'); s.setAttribute('aria-label', q.label ?? 'Choose'); q.options.forEach((o, i) => s.add(new Option(o, i))); s.value = q.value ?? 0; s.onchange = () => q.pick(+s.value); T.append(s); } else add(q.label, !!q.on, q.press);
    }
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (spin) az += VIEWER.spin * dt; if (!paused) { const s = dt * (slow ? VIEWER.slow : 1); t += s; live?.update?.(s, t); } place(); V.renderer.render(V.scene, V.camera); }
  function close() { token++; at = null; V?.renderer.setAnimationLoop(null); closeLive(); $('stage').hidden = true; document.body.classList.remove('open'); history.replaceState(null, '', location.pathname + location.search); }
  const step = (k) => { const ids = items.map((i) => i.id); open(ids[(ids.indexOf(at) + k + ids.length) % ids.length]); };
  $('back').onclick = close; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
  addEventListener('keydown', (e) => { if (at === null || e.target.tagName === 'SELECT') return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  // one finger turns, two pinch and slide
  const C = $('canvas'), P = new Map(); const mid = () => { const q = [...P.values()]; return [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1])]; };
  C.onpointerdown = (e) => { spin = false; P.set(e.pointerId, [e.clientX, e.clientY]); C.setPointerCapture(e.pointerId); };
  C.onpointermove = (e) => {
    if (!P.has(e.pointerId)) return; const was = P.get(e.pointerId), two = P.size === 2 ? mid() : null; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 1) { az -= (e.clientX - was[0]) * 0.45; el = Math.max(-8, Math.min(88, el + (e.clientY - was[1]) * 0.35)); }
    if (two) { const m = mid(); zoom = Math.max(VIEWER.zoom[0], Math.min(VIEWER.zoom[1], (zoom * m[2]) / Math.max(1, two[2]))); const k = (base / zoom) * Math.tan(rad(VIEWER.fov / 2)) * 2 / innerHeight, right = new THREE.Vector3().setFromMatrixColumn(V.camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(V.camera.matrixWorld, 1); pan.addScaledVector(right, -(m[0] - two[0]) * k).addScaledVector(up, (m[1] - two[1]) * k).clampLength(0, radius * 1.2); }
  };
  C.onpointerup = C.onpointercancel = (e) => P.delete(e.pointerId); C.addEventListener('wheel', (e) => { e.preventDefault(); spin = false; zoom = Math.max(VIEWER.zoom[0], Math.min(VIEWER.zoom[1], zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
  C.ondblclick = () => { zoom = zoom > 1.5 ? 1 : 3; }; addEventListener('resize', () => { if (at !== null && live) size(); });
  document.addEventListener('visibilitychange', () => { if (at === null || !V || !live) return; last = performance.now(); V.renderer.setAnimationLoop(document.hidden ? null : frame); });
  window.__viewer = { ids: () => items.map((i) => i.id), close, async shot(id, o = {}) { await open(id, true); if (!live) return null; V.renderer.setAnimationLoop(null); for (let i = 0; i < (o.t ?? live.shotAt ?? 0) * 60; i++) live.update?.(1 / 60, i / 60); az = o.az ?? az; el = o.el ?? el; zoom = o.dist ? base / o.dist : o.zoom ?? 1; place(); V.renderer.render(V.scene, V.camera); return { calls: V.renderer.info.render.calls, triangles: V.renderer.info.render.triangles, geometries: V.renderer.info.memory.geometries, textures: V.renderer.info.memory.textures }; } };
  const first = decodeURIComponent(location.hash.slice(1)); if (byId.has(first)) open(first);
}
