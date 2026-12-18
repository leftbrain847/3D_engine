// The asset lab: loads tools/asset_lab/<item>.js, frames its views, runs it live with a frame-time meter, or renders a
// fixed moment for stills. An item module exports
//   build(ctx) -> { update(t, dt), views: [{ name, pos: [x,y,z], target: [x,y,z], t? }], dispose() }   (build may be async)
// ctx = { THREE, scene, camera, renderer, device: 'phone'|'desktop', budget (src/budget.js BUDGETS entry), look }.
// update(t, dt) is called once per frame with t rising from 0; a still at time t steps it from 0 to t at 1/60 s, so
// stateful items (particles) show the right moment. dispose() must free everything build made (the shot script calls it).
// look ('tomb' by default, or ?look=engine) sets the renderer and light rig: see ASSET_LAB.looks. No post-processing:
// the renderer draws straight to the screen, as a game on a phone would.
// window.__assetLab: ready(), setView(i), renderAt(t), bench() -> stats, dispose(), views(), info().
import * as THREE from 'three';
import { BUDGETS, PHONE } from '../src/budget.js';
import { ASSET_LAB, itemKeys, parseLabQuery, frameStats, stillSteps } from './asset_lab_math.js';

const S = parseLabQuery(location.search);
const device = S.device === 'auto' ? (PHONE ? 'phone' : 'desktop') : S.device;
const budget = BUDGETS[device], L = ASSET_LAB.looks[S.look];
if (new URLSearchParams(location.search).get('ui') === 'clear') document.body.classList.add('clear');
THREE.ColorManagement.enabled = L.colorManagement; // before any colour is made (the item loads after this)

const renderer = new THREE.WebGLRenderer({ antialias: L.antialias === 'always' || device !== 'phone', powerPreference: 'high-performance', preserveDrawingBuffer: S.t !== null });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, L.dprMax ?? budget.dpr));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = L.output === 'srgb' ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
renderer.toneMapping = L.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
renderer.useLegacyLights = L.legacyLights;
document.getElementById('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(ASSET_LAB.bg);
if (L.fog) scene.fog = new THREE.Fog(L.fog.color, L.fog.near, L.fog.far);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 200);
scene.add(new THREE.AmbientLight(...L.ambient));
const key = new THREE.PointLight(...L.key); key.position.set(...ASSET_LAB.keyPos); scene.add(key);
if (L.fill) { const fill = new THREE.DirectionalLight(...L.fill); fill.position.set(...ASSET_LAB.fillPos); scene.add(fill); }

const stats = document.getElementById('stats');
const mod = await import(`./asset_lab/${S.item}.js`);
const item = await mod.build({ THREE, scene, camera, renderer, device, budget, look: S.look });
const views = item.views?.length ? item.views : [{ name: 'default', pos: [2, 1.5, 2], target: [0, 0, 0] }];
let view = Math.min(S.view, views.length - 1);
function setView(i) {
  view = Math.max(0, Math.min(views.length - 1, i));
  const v = views[view]; camera.position.set(...v.pos); camera.lookAt(...v.target);
  for (const b of bar.querySelectorAll('button[data-v]')) b.classList.toggle('on', +b.dataset.v === view);
}

const bar = document.getElementById('bar');
for (const k of itemKeys()) { const a = document.createElement('a'); a.href = `?item=${k}&device=${S.device}`; a.textContent = ASSET_LAB.items[k].title; if (k === S.item) a.className = 'on'; bar.appendChild(a); }
views.forEach((v, i) => { const b = document.createElement('button'); b.textContent = v.name; b.dataset.v = i; b.onclick = () => setView(i); bar.appendChild(b); });
const benchBtn = document.createElement('button'); benchBtn.textContent = 'measure frame time'; benchBtn.onclick = () => bench(); bar.appendChild(benchBtn);
setView(view);

addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (!running) renderer.render(scene, camera); });

const info = () => `${ASSET_LAB.items[S.item].title} · ${S.look} look · ${device} budget · dpr ${renderer.getPixelRatio().toFixed(2)} · ${renderer.info.render.calls} draws · ${renderer.info.render.triangles} tris`;
let simT = 0;
// render the moment t: step update() from where it is (or from 0 if t is earlier) to t, then draw
function renderAt(t) { const from = t >= simT ? simT : 0; for (const [ti, dt] of stillSteps(t - from)) if (dt > 0 || ti === 0) item.update?.(from + ti, dt); simT = t; renderer.render(scene, camera); }

let running = S.t === null, t0 = performance.now(), last = t0, ready = false, shown = 0;
const times = []; let benchDone = null, benchWant = 0;
function bench() { times.length = 0; benchWant = ASSET_LAB.bench.warmup + ASSET_LAB.bench.frames; stats.textContent = 'measuring...'; return new Promise((res) => { benchDone = res; }); }
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000), ms = now - last; last = now;
  item.update?.((now - t0) / 1000, dt);
  renderer.render(scene, camera);
  if (benchWant > 0) {
    times.push(ms);
    if (times.length >= benchWant) {
      const st = frameStats(times.slice(ASSET_LAB.bench.warmup)); benchWant = 0;
      stats.textContent = `${info()}\nframe time p50 ${st.p50.toFixed(1)} ms · p95 ${st.p95.toFixed(1)} ms · worst ${st.max.toFixed(1)} ms · ${st.fps.toFixed(0)} fps (${st.verdict}; frames are capped by the display, and iOS Low Power Mode caps them at 30)`;
      benchDone?.(st); benchDone = null;
    }
  } else if (!ready || ++shown % 30 === 0) stats.textContent = info();
  ready = true;
  if (running) requestAnimationFrame(loop);
}
if (running) requestAnimationFrame(loop);
else { renderAt(S.t); stats.textContent = info(); ready = true; }
if (S.bench && running) bench();

window.__assetLab = { ready: () => ready, setView, renderAt, bench, views: () => views.map((v) => ({ name: v.name, t: v.t ?? null })), info, stop: () => { running = false; }, dispose: () => { running = false; item.dispose?.(); return { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; } };
