// Design Studio: a form generated from the spec schema (src/specs.js), a live preview built by the game's own
// generator (src/buildings.js). Saving writes the spec JSON, never a mesh. No inline styles: colours that come from
// data go into a constructed stylesheet.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SCHEMAS, KINDS, COLOR_TOKENS, fieldsOf, getPath, setPath, withDefaults, newSpec, validate, migrate, colorHex } from '../src/specs.js';
import { buildBuilding, BUILDING } from '../src/buildings.js';
import { buildTown } from '../src/towns.js';
import { createTownEditor } from './studio_town.js';
import { buildField } from '../src/fields.js';
import { buildStadium } from '../src/stadiums.js';
import { useKit } from '../src/content.js';
import { footballKit } from '../kits/football/index.js';
import { soccerKit } from '../kits/soccer/index.js';
import { kit1924 } from '../kits/1924/index.js';
import { releaseScene } from '../src/budget.js';
import { CONTENT } from '../src/content.js';

// the engine starts empty: the 1924 kit (buildings, towns), then the sports kits (field styles and presets)
useKit(kit1924); useKit(footballKit); useKit(soccerKit);

// settings for this page
const CFG = {
  presets: null, // preset folders (each with index.json and <name>.json); null = the registered kits' (CONTENT.presets)
  history_max: 100,
  commit_ms: 350, // edits within this long merge into one undo step
  seg_max: 4, // enums with up to this many options show as buttons, more as a select
  sky: { light: 0xc9d3d8, dark: 0x2a3036 },
  ground: 0x7d8a6a, street: 0x4a4a48, walk: 0xa9a49a,
  sun: { color: 0xfff1da, intensity: 2.4, dir: [0.55, 1, 0.75] }, hemi: { sky: 0xf2f0ea, ground: 0x5d5648, intensity: 1.1 },
  shadows: { phone: 1024, desktop: 2048 },
  camera: { fov: 40, angle: 0.62, lift: 0.24, margin: 1.2 }, // angle: off the door side's normal, toward the front
  refit: { grow: 1.15, shrink: 0.6 }, // reframe the camera when the building's size changes past these ratios
  spin_speed: 0.25, // rad/s when Turn is on
  textures: true, // simple drawn wall textures (brick courses, clapboard lines) in place of flat colour
  sign_font: 'bold 120px ui-serif, Georgia, "Times New Roman", serif',
  open_groups: ['shape', 'facade'], // groups open on first visit
  store_key: 'design_studio_v1',
  field: {
    camera: { side: -1, height: 0.5, back: 0.78, fov: 40 }, // a high sideline view from side A: share of the field's length
    logo: { ring: '#f4f4ef', fill: '#3a4048', ink: '#f4f4ef', text: 'LOGO' }, // a stand-in for the game's logo
    open_groups: ['size', 'turf'],
  },
  town: {
    view: 'map', // 'map' (2D edit) or '3d' on first visit
    rebuild_ms: 180, // 3D rebuilds wait this long after the last edit
    camera: { angle: 0.6, lift: 0.85, margin: 0.8 }, // over the south-east corner, looking down at the whole town
    lod_step: 6, // m the orbit target moves before near/far buildings are re-picked
    open_groups: ['grid'],
  },
};

const $ = (id) => document.getElementById(id);
const store = { get() { try { return JSON.parse(localStorage.getItem(CFG.store_key)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(CFG.store_key, JSON.stringify({ ...store.get(), ...v })); } catch { /* private mode */ } } };
const sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
for (const [t, hex] of Object.entries(COLOR_TOKENS)) sheet.insertRule(`.sw-${t} { background: ${hex}; }`);
// ---------------------------------------------------------------------------------------------------------------
// State and history

const state = { kind: 'building', spec: null, history: [], future: [], last: null, timer: 0, preset: '' };
function setSpec(spec, { commit = true, reform = false } = {}) {
  state.spec = spec;
  if (reform) renderForm(); else syncForm();
  if (state.kind === 'town' && townEd) townEd.refresh();
  schedulePreview(); renderStatus(); renderJson();
  if (commit) scheduleCommit();
}
function scheduleCommit(now = false) {
  clearTimeout(state.timer);
  const doIt = () => { const s = JSON.stringify(state.spec); if (s === state.last) return; if (state.last != null) { state.history.push(state.last); if (state.history.length > CFG.history_max) state.history.shift(); } state.future = []; state.last = s; renderUndo(); };
  if (now) doIt(); else state.timer = setTimeout(doIt, CFG.commit_ms);
}
function resetHistory() { clearTimeout(state.timer); state.history = []; state.future = []; state.last = JSON.stringify(state.spec); renderUndo(); }
function undo() { scheduleCommit(true); if (!state.history.length) return; state.future.push(state.last); state.last = state.history.pop(); setSpec(JSON.parse(state.last), { commit: false, reform: true }); renderUndo(); }
function redo() { if (!state.future.length) return; state.history.push(state.last); state.last = state.future.pop(); setSpec(JSON.parse(state.last), { commit: false, reform: true }); renderUndo(); }
function renderUndo() { $('undo').disabled = !state.history.length && JSON.stringify(state.spec) === state.last; $('redo').disabled = !state.future.length; }

// ---------------------------------------------------------------------------------------------------------------
// Form, generated from the schema

const inputs = new Map(); // path -> { field, row, set(value), err }
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter((k) => k != null)); return e; };
const idOf = (path) => `f_${path.replace(/\./g, '__')}`;
const optLabel = (f, o) => f.option_labels?.[o] || o.replace(/_/g, ' ');

function renderForm() {
  const form = $('form'); form.replaceChildren(); inputs.clear();
  const schema = SCHEMAS[state.kind], open = store.get().open || [...CFG.open_groups, ...CFG.town.open_groups, ...CFG.field.open_groups];
  for (const g of schema.groups) {
    const det = el('details', { class: 'group', id: `g_${g.id}` }); det.open = open.includes(g.id);
    det.addEventListener('toggle', () => { const cur = new Set(store.get().open || [...CFG.open_groups, ...CFG.town.open_groups, ...CFG.field.open_groups]); det.open ? cur.add(g.id) : cur.delete(g.id); store.set({ open: [...cur] }); });
    const body = el('div', { class: 'group-body' });
    for (const f of g.fields) body.append(fieldRow({ ...f, group: g.id }));
    det.append(el('summary', {}, g.label), body); form.append(det);
  }
  syncForm();
}

function fieldRow(f) {
  const id = idOf(f.path), row = el('div', { class: 'field' }), err = el('div', { class: 'err', hidden: true });
  const change = (v, final = false) => { setSpec(setPath(state.spec, f.path, v)); if (final) scheduleCommit(); };
  let set;
  if (f.type === 'number' || f.type === 'int') {
    const range = el('input', { type: 'range', min: f.min, max: f.max, step: f.step, 'aria-label': f.label });
    const box = el('input', { type: 'number', id, min: f.min, max: f.max, step: f.step, inputMode: f.type === 'int' ? 'numeric' : 'decimal' });
    range.addEventListener('input', () => { box.value = range.value; change(+range.value); });
    box.addEventListener('input', () => { if (box.value !== '' && Number.isFinite(+box.value)) { range.value = box.value; change(+box.value); } });
    box.addEventListener('change', () => { if (box.value === '' || !Number.isFinite(+box.value)) box.value = getPath(state.spec, f.path); });
    row.append(el('div', { class: 'head' }, el('label', { htmlFor: id }, f.label)), el('div', { class: 'num-row' }, range, box, el('span', { class: 'unit' }, f.unit || '')));
    set = (v) => { if (document.activeElement !== box) box.value = v; range.value = v; };
  } else if (f.type === 'enum' && f.options.length <= CFG.seg_max) {
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': f.label });
    const btns = f.options.map((o) => { const b = el('button', { type: 'button', 'aria-pressed': 'false' }, optLabel(f, o)); b.addEventListener('click', () => change(o, true)); seg.append(b); return [o, b]; });
    row.append(el('div', { class: 'head' }, el('span', { class: 'label' }, f.label)), seg);
    set = (v) => { for (const [o, b] of btns) b.setAttribute('aria-pressed', String(o === v)); };
  } else if (f.type === 'enum') {
    const sel = el('select', { id }); for (const o of f.options) sel.append(new Option(optLabel(f, o), o));
    sel.addEventListener('change', () => change(sel.value, true));
    row.append(el('label', { htmlFor: id }, f.label), sel);
    set = (v) => { sel.value = v; };
  } else if (f.type === 'bool') {
    const cb = el('input', { type: 'checkbox', id, role: 'switch' });
    cb.addEventListener('change', () => change(cb.checked, true));
    row.append(el('div', { class: 'toggle' }, el('label', { htmlFor: id }, f.label), cb));
    set = (v) => { cb.checked = !!v; };
  } else if (f.type === 'color') {
    const wrap = el('div', { class: 'swatches', role: 'group', 'aria-label': f.label }), value = el('span', { class: 'value' });
    const btns = Object.keys(COLOR_TOKENS).map((t) => { const b = el('button', { type: 'button', class: `sw sw-${t}`, title: t, 'aria-label': t, 'aria-pressed': 'false' }); b.addEventListener('click', () => change(t, true)); wrap.append(b); return [t, b]; });
    const picker = el('input', { type: 'color', class: 'custom-color', title: 'Custom colour', 'aria-label': `${f.label}: custom colour` });
    picker.addEventListener('input', () => change(picker.value)); picker.addEventListener('change', () => scheduleCommit());
    wrap.append(picker);
    row.append(el('div', { class: 'head' }, el('span', { class: 'label' }, f.label), value), wrap);
    set = (v) => { for (const [t, b] of btns) b.setAttribute('aria-pressed', String(t === v)); const hex = colorHex(v); if (hex) picker.value = hex; value.textContent = COLOR_TOKENS[v] ? v : (hex || String(v)); };
  } else {
    const inp = el('input', { type: 'text', id, maxLength: f.max_length * 2, spellcheck: false, autocapitalize: f.pattern ? 'none' : 'sentences' });
    inp.addEventListener('input', () => change(inp.value)); inp.addEventListener('change', () => scheduleCommit());
    row.append(el('label', { htmlFor: id }, f.label), inp);
    set = (v) => { if (document.activeElement !== inp) inp.value = v ?? ''; };
  }
  if (f.help) row.append(el('div', { class: 'help' }, f.help));
  row.append(err);
  inputs.set(f.path, { field: f, row, set, err });
  return row;
}
function syncForm() { for (const [path, it] of inputs) it.set(getPath(state.spec, path)); }

// ---------------------------------------------------------------------------------------------------------------
// Validation panel

function renderStatus() {
  const { ok, errors } = validate(state.spec, { library }), box = $('status');
  for (const it of inputs.values()) { it.row.classList.remove('bad'); it.err.hidden = true; }
  for (const g of document.querySelectorAll('.group')) g.classList.remove('has-bad');
  if (ok) { box.className = 'status ok'; box.textContent = 'Valid spec. Save writes exactly what the preview shows.'; townEd?.clearHighlight(); return; }
  box.className = 'status bad'; box.replaceChildren(el('strong', {}, `${errors.length} thing${errors.length === 1 ? '' : 's'} to fix`));
  const ul = el('ul');
  for (const e of errors) {
    const it = inputs.get(e.path), li = el('li');
    if (!it && state.kind === 'town' && (e.cells?.length || e.lot)) {
      const go = el('button', { type: 'button' }, 'Show'); go.addEventListener('click', () => { setTownView('map'); townEd.highlight(e); $('view').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
      li.append(go);
    } else if (it) {
      it.row.classList.add('bad'); it.err.hidden = false; it.err.textContent = e.message;
      $(`g_${it.field.group}`)?.classList.add('has-bad');
      const go = el('button', { type: 'button' }, it.field.label); go.addEventListener('click', () => { const g = $(`g_${it.field.group}`); g.open = true; it.row.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      li.append(go);
    }
    li.append(e.message); ul.append(li);
  }
  box.append(ul);
}
function renderJson() { $('json').value = JSON.stringify(state.spec, null, 2); }

// ---------------------------------------------------------------------------------------------------------------
// Preview

const view = $('view');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const phone = matchMedia('(max-width: 820px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 2 : 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
view.prepend(renderer.domElement);
const dark = matchMedia('(prefers-color-scheme: dark)');
const scene = new THREE.Scene();
const setSky = () => { scene.background = new THREE.Color(dark.matches ? CFG.sky.dark : CFG.sky.light); };
setSky(); dark.addEventListener?.('change', setSky);
scene.add(new THREE.HemisphereLight(CFG.hemi.sky, CFG.hemi.ground, CFG.hemi.intensity));
const sun = new THREE.DirectionalLight(CFG.sun.color, CFG.sun.intensity); sun.castShadow = true;
sun.shadow.mapSize.setScalar(phone ? CFG.shadows.phone : CFG.shadows.desktop); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(CFG.camera.fov, 1, 0.1, 1500);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 3; controls.maxDistance = 600;

// ground: grass, a street in front, a sidewalk around the lot
const ground = new THREE.Group(); scene.add(ground);
const flat = (w, d, color, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 1 })); m.position.y = y; m.receiveShadow = true; return m; };
function layGround(w, d) {
  ground.traverse((o) => o.geometry?.dispose?.()); ground.clear();
  ground.add(flat(400, 400, CFG.ground, -0.02));
  const walk = flat(w + 6, d + 6, CFG.walk, 0.0); ground.add(walk);
  const street = flat(400, 10, CFG.street, 0.005); street.position.z = d / 2 + 3 + 5; ground.add(street);
}

// simple drawn textures for the wall tokens (1 texture = 1 m: buildings.js gives walls metre UVs)
function wallTexture(token) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const base = '#' + BUILDING.colors[token].toString(16).padStart(6, '0'); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const line = (y0, x0, x1, col, w = 2) => { x.fillStyle = col; x.fillRect(x0, y0, x1 - x0, w); };
  if (token === 'brick') { const ch = 256 / 13, cw = 256 / 4; x.fillStyle = '#d8cbb8'; for (let r = 0; r < 13; r++) { line(Math.round(r * ch), 0, 256, '#cdbfa8'); for (let k = 0; k <= 4; k++) { const xx = Math.round(k * cw + (r % 2 ? cw / 2 : 0)) % 256; x.fillRect(xx, Math.round(r * ch), 2, Math.ceil(ch)); } } }
  if (token === 'stone') { const ch = 256 / 3, cw = 256 / 2; for (let r = 0; r < 3; r++) { line(Math.round(r * ch), 0, 256, '#8a8476', 3); for (let k = 0; k <= 2; k++) x.fillRect(Math.round(k * cw + (r % 2 ? cw / 2 : 0)) % 256, Math.round(r * ch), 3, Math.ceil(ch)); } }
  if (token === 'clapboard') for (let r = 0; r < 6; r++) { const y = Math.round((r + 1) * 256 / 6) - 6; x.fillStyle = '#b9b2a2'; x.fillRect(0, y, 256, 5); x.fillStyle = '#e8e2d4'; x.fillRect(0, y - 40, 256, 3); }
  if (token === 'stucco') for (let i = 0; i < 900; i++) { const v = (i * 7919) % 65536 / 65536, u = (i * 104729) % 65536 / 65536; x.fillStyle = i % 2 ? '#c9b894' : '#e3d4b2'; x.fillRect(u * 256, v * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const materials = {};
if (CFG.textures) for (const tok of ['brick', 'stone', 'clapboard', 'stucco']) materials[tok] = new THREE.MeshStandardMaterial({ map: wallTexture(tok), roughness: 0.9 });

function signMesh(a) {
  const ratio = a.w / a.h, cw = 1024, ch = Math.max(64, Math.round(cw / ratio));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
  x.fillStyle = '#' + a.board.toString(16).padStart(6, '0'); x.fillRect(0, 0, cw, ch);
  x.fillStyle = '#' + a.color.toString(16).padStart(6, '0'); x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = Math.floor(ch * 0.62); x.font = CFG.sign_font.replace('120px', `${size}px`);
  while (x.measureText(a.text).width > cw * 0.9 && size > 8) { size -= 4; x.font = CFG.sign_font.replace('120px', `${size}px`); }
  x.fillText(a.text, cw / 2, ch / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w * 0.98, a.h * 0.9), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  m.position.set(a.x, a.y, a.z); m.rotation.y = a.heading; m.name = 'sign_text';
  return m;
}

let built = null, signObj = null, raf = 0, lastSize = '', fitRadius = 0;
function schedulePreview() {
  if (state.kind === 'town') { townDirty = true; if (townView !== '3d') return; clearTimeout(townTimer); townTimer = setTimeout(rebuild, CFG.town.rebuild_ms); return; }
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; rebuild(); });
}
function clearPreview() {
  if (built) { scene.remove(built.group); built.dispose(); built = null; } // the builder frees geometries and InstancedMesh buffers
  if (signObj) { scene.remove(signObj); releaseScene(signObj); signObj = null; }
  if (town) { scene.remove(town.group); town.dispose(); town = null; }
  if (field) { scene.remove(field.group); field.dispose(); field = null; }
  if (stadium) { scene.remove(stadium.group); stadium.dispose(); stadium = null; }
  for (const m of townSigns) { scene.remove(m); releaseScene(m); } townSigns = [];
}
function rebuild() {
  if (state.kind === 'town') return rebuildTown();
  if (state.kind === 'field') return rebuildField();
  if (state.kind === 'stadium') return rebuildStadium();
  if (state.kind !== 'building') return;
  if (town) clearPreview();
  ground.visible = true;
  if (built) { scene.remove(built.group); built.dispose(); }
  if (signObj) { scene.remove(signObj); releaseScene(signObj); signObj = null; }
  built = buildBuilding(state.spec, materials, null, { device: phone ? 'phone' : 'desktop' });
  scene.add(built.group);
  if (built.signAnchor.shown) { signObj = signMesh(built.signAnchor); scene.add(signObj); }
  const { w, d } = built.footprint, size = `${w}x${d}x${built.footprint.height.toFixed(1)}`;
  if (size !== lastSize) { layGround(w, d); placeSun(w, d, built.footprint.height); }
  const rad = Math.hypot(w, d, built.footprint.height); // refit when the building outgrows (or shrinks well inside) the view
  if (!lastSize || rad > fitRadius * CFG.refit.grow || rad < fitRadius * CFG.refit.shrink) fit();
  lastSize = size;
  const st = built.stats;
  $('name').textContent = state.spec.name || state.spec.id;
  $('tris').textContent = `${st.tris.toLocaleString()} / ${st.budget.toLocaleString()} tris (${st.device})${st.detail < BUILDING.detail_levels - 1 ? ` · detail ${st.detail}` : ''}`;
  $('tris').classList.toggle('over', st.over);
}
// a field: the same buildField a game calls, with a stand-in logo
let field = null, fieldFitted = '';
function logoStandIn() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), L = CFG.field.logo;
  x.fillStyle = L.ring; x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill(); x.fillStyle = L.fill; x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.fill();
  x.fillStyle = L.ink; x.font = 'bold 64px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L.text, 128, 132);
  return c;
}
function rebuildField() {
  clearPreview(); ground.visible = false;
  field = buildField(state.spec, { device: phone ? 'phone' : 'desktop', renderer, logo: logoStandIn() });
  scene.add(field.group);
  const T = field.plan.turf, size = `${T.maxX - T.minX}x${T.maxZ - T.minZ}`;
  if (size !== fieldFitted) { const r = Math.max(T.maxX - T.minX, T.maxZ - T.minZ) / 2; placeSun(r, r, 10); fieldFitted = size; fit(); }
  const st = field.stats;
  $('name').textContent = state.spec.name || state.spec.id;
  $('tris').textContent = `${st.tris} tris · ${st.draws} draws · ${(st.texture_bytes / 1048576).toFixed(1)} MB (${st.device})`;
  $('tris').title = 'Lines, ticks and end zones are painted by the turf shader; numbers, words and the logo are decals.';
  $('tris').classList.toggle('over', st.over);
}
// a stadium: the same buildStadium a game calls, round the field preset its spec names (or a pro field)
let stadium = null, stadiumSeq = 0;
const fieldSpecs = {};
async function fieldSpecFor(id) {
  const name = id || 'pro_field';
  if (!fieldSpecs[name]) { const url = await presetUrl('field', name); fieldSpecs[name] = url ? await (await fetch(`${url}${name}.json`)).json() : newSpec('field'); }
  return fieldSpecs[name];
}
async function rebuildStadium() {
  const seq = ++stadiumSeq, fspec = await fieldSpecFor(state.spec.field);
  if (seq !== stadiumSeq || state.kind !== 'stadium') return;
  clearPreview(); ground.visible = false;
  field = buildField(fspec, { device: phone ? 'phone' : 'desktop', renderer, logo: logoStandIn() }); scene.add(field.group);
  stadium = buildStadium(state.spec, { field: field.plan, device: phone ? 'phone' : 'desktop', renderer }); scene.add(stadium.group);
  const size = `${stadium.plan.back}:${field.plan.turf.maxZ}`;
  if (size !== fieldFitted) { const r = field.plan.turf.maxZ + stadium.plan.back; placeSun(r, r, stadium.plan.height); fieldFitted = size; fit(); }
  const st = stadium.stats;
  $('name').textContent = state.spec.name || state.spec.id;
  $('tris').textContent = `${st.capacity.toLocaleString()} seats · ${(st.tris + field.stats.tris).toLocaleString()} / ${st.budget.toLocaleString()} tris (${st.device})`;
  $('tris').classList.toggle('over', st.over);
}
// the town: the same buildTown a game calls; signs drawn here (the engine has no DOM)
let town = null, townSigns = [], townDirty = true, townTimer = 0, townView = CFG.town.view, townFitted = false, lodAt = null;
function rebuildTown() {
  clearPreview(); townDirty = false; ground.visible = false;
  town = buildTown(state.spec, materials, null, { device: phone ? 'phone' : 'desktop', library });
  scene.add(town.group);
  for (const a of town.signs) { const m = signMesh(a); townSigns.push(m); scene.add(m); }
  const P = town.plan, size = `${P.size.x}x${P.size.z}`;
  if (size !== lastSize) { const r = Math.hypot(P.size.x, P.size.z) / 2; placeSun(r, r, 12, P.center); lastSize = size; townFitted = false; }
  if (!townFitted) { fit(); townFitted = true; }
  lodAt = null; townStats();
}
function townStats() {
  if (!town) return;
  const st = town.stats;
  $('name').textContent = state.spec.name || state.spec.id;
  $('tris').textContent = `${st.tris.toLocaleString()} / ${st.budget.toLocaleString()} tris · ${st.buildings} bldgs${st.boxed ? `, ${st.boxed} boxed` : ''}`;
  $('tris').title = `${st.device} budget; ${st.templates} distinct buildings, instanced`;
  $('tris').classList.toggle('over', st.over);
}
function setTownView(v) {
  townView = v; store.set({ town_view: v });
  $('mode_2d').setAttribute('aria-pressed', String(v === 'map')); $('mode_3d').setAttribute('aria-pressed', String(v === '3d'));
  const map = v === 'map' && state.kind === 'town';
  $('map').hidden = !map; $('map_tools').hidden = !map; renderer.domElement.hidden = map; $('spin').hidden = state.kind === 'town';
  if (map) { townEd.resize(); $('tris').textContent = 'Map: 1 cell = ' + state.spec.grid.cell + ' m'; $('name').textContent = state.spec.name || state.spec.id; }
  else if (state.kind === 'town') { if (townDirty || !town) rebuildTown(); else townStats(); resize(); }
}
function placeSun(w, d, h, c = { x: 0, z: 0 }) {
  const r = Math.max(w, d, h) * 0.9 + 6, [x, y, z] = CFG.sun.dir;
  sun.position.set(c.x + x * r * 1.5, y * r * 1.5, c.z + z * r * 1.5); sun.target.position.set(c.x, 0, c.z);
  const cam = sun.shadow.camera; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0.5; cam.far = r * 4; cam.updateProjectionMatrix();
}
function fit() {
  if (state.kind === 'stadium') {
    if (!stadium) return;
    const r = field.plan.turf.maxZ + stadium.plan.back;
    controls.target.set(0, 0, 0); camera.position.set(-r * 0.9, r * 0.75, -r * 0.55); controls.update(); return;
  }
  if (state.kind === 'field') {
    if (!field) return;
    const T = field.plan.turf, C = CFG.field.camera, len = T.maxZ - T.minZ;
    controls.target.set(0, 0, 0);
    camera.position.set(C.side * len * C.back, len * C.height, -len * 0.08); controls.update(); return;
  }
  if (state.kind === 'town') {
    if (townView === 'map') { townEd.fit(); return; }
    if (!town) return;
    const P = town.plan, C = CFG.town.camera, r = Math.hypot(P.size.x, P.size.z) / 2;
    const dist = (r * C.margin * 2) / Math.sin((CFG.camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect * 1.1) / 2;
    controls.target.set(P.center.x, 0, P.center.z);
    camera.position.set(P.center.x + Math.sin(C.angle) * dist, dist * C.lift, P.center.z + Math.cos(C.angle) * dist);
    controls.update(); return;
  }
  if (!built) return;
  const { w, d, height } = built.footprint, C = CFG.camera, r = Math.hypot(w, d, height) / 2; fitRadius = r * 2;
  const dist = (r * C.margin) / Math.sin((C.fov * Math.PI) / 360) / Math.min(1, camera.aspect * 1.1);
  // look at the front and the door's side: a door on the left turns the view to the front-left corner
  const side = built.door.side, a = side === 'left' ? -C.angle : side === 'back' ? Math.PI - C.angle : side === 'right' ? Math.PI / 2 - C.angle : C.angle;
  controls.target.set(0, height * 0.42, 0);
  camera.position.set(Math.sin(a) * dist, height * 0.42 + dist * C.lift, Math.cos(a) * dist);
  controls.update();
}
function resize() {
  const { clientWidth: w, clientHeight: h } = view; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  townEd?.resize();
}
new ResizeObserver(() => { resize(); }).observe(view);
let spinning = false, lastT = performance.now();
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
  if (spinning && built) { built.group.rotation.y += CFG.spin_speed * dt; if (signObj) { signObj.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), CFG.spin_speed * dt); signObj.rotation.y += CFG.spin_speed * dt; } }
  controls.update();
  if (town && (!lodAt || lodAt.distanceTo(controls.target) > CFG.town.lod_step)) { lodAt = controls.target.clone(); town.update({ x: lodAt.x, z: lodAt.z }); townStats(); }
  if (state.kind === 'town' && townView === 'map') return;
  renderer.render(scene, camera);
});

// ---------------------------------------------------------------------------------------------------------------
// Presets, load, save

// every preset folder's index merged: { kind: [{ name, url }] }; a later folder's name replaces an earlier one's
let presetIdx = null;
function presetIndex() {
  return presetIdx ||= (async () => {
    const out = {};
    for (const url of CFG.presets || CONTENT.presets) {
      try {
        const idx = await (await fetch(`${url}index.json`)).json();
        for (const [kind, names] of Object.entries(idx)) if (Array.isArray(names)) for (const name of names) {
          const list = out[kind] ||= [], i = list.findIndex((p) => p.name === name);
          if (i >= 0) list[i] = { name, url }; else list.push({ name, url });
        }
      } catch { /* a folder that doesn't load is skipped */ }
    }
    return out;
  })();
}
const presetUrl = async (kind, name) => (await presetIndex())[kind]?.find((p) => p.name === name)?.url;
async function loadPresetList() {
  const sel = $('preset'); sel.replaceChildren(new Option('Preset…', ''));
  for (const { name: n } of (await presetIndex())[state.kind] || []) sel.append(new Option(n.replace(/_/g, ' '), n));
}
async function loadPreset(name) {
  if (!name) return;
  try {
    const url = await presetUrl(state.kind, name); if (!url) throw new Error('not in any preset folder');
    let spec = await (await fetch(`${url}${name}.json`)).json();
    if (spec.kind === 'town') spec = embedLibrary(spec);
    state.preset = name; lastSize = ''; townFitted = false; setSpec(withDefaults(migrate(spec)), { reform: true }); resetHistory(); store.set({ [`preset_${state.kind}`]: name });
    if (state.kind === 'town') townEd.refresh({ refit: true });
  } catch (e) { showMessage(`Couldn't load the ${name} preset: ${e.message}`); }
}
// building presets by spec id: town lots can refer to them; a town keeps a copy of each one it uses (self-contained saves)
const library = {}, presetList = [];
async function loadLibrary() {
  try {
    const list = (await presetIndex()).building || [], order = list.map((p) => p.name);
    await Promise.all(list.map(async ({ name: n, url }) => { const s = await (await fetch(`${url}${n}.json`)).json(); library[s.id] = s; presetList.push({ id: s.id, label: s.name || n, file: n }); }));
    presetList.sort((a, b) => (order.indexOf(a.file) - order.indexOf(b.file)));
  } catch { /* no library: lots can still use the town's own buildings */ }
}
function embedLibrary(spec) {
  const buildings = { ...(spec.buildings || {}) };
  for (const l of spec.lots || []) if (typeof l?.building === 'string' && !buildings[l.building] && library[l.building]) buildings[l.building] = library[l.building];
  return { ...spec, buildings };
}
function showMessage(msg) { const box = $('status'); box.className = 'status bad'; box.textContent = msg; }

function save() {
  const s = state.spec, json = JSON.stringify(s, null, 2) + '\n';
  const a = el('a', { href: `data:application/json;charset=utf-8,${encodeURIComponent(json)}`, download: `${s.id || 'design'}.json` });
  document.body.append(a); a.click(); a.remove();
}
function loadFile(file) {
  const r = new FileReader();
  r.onload = () => {
    let spec; try { spec = JSON.parse(r.result); } catch (e) { showMessage(`${file.name} isn't valid JSON: ${e.message}`); return; }
    if (!spec || typeof spec !== 'object' || !KINDS.includes(spec.kind)) { const v = validate(spec); showMessage(`${file.name}: ${v.errors[0]?.message || 'not a design spec.'}`); return; }
    if (SCHEMAS[spec.kind].status !== 'ready') { showMessage(`${file.name} is a ${spec.kind} design; the ${spec.kind} designer comes in phase ${SCHEMAS[spec.kind].phase}.`); return; }
    const switching = spec.kind !== state.kind;
    if (switching) { setKind(spec.kind, { load: false }); }
    lastSize = ''; townFitted = false;
    scheduleCommit(true); setSpec(withDefaults(migrate(spec.kind === 'town' ? embedLibrary(spec) : spec)), { reform: true }); scheduleCommit(true);
    if (switching) resetHistory();
    if (state.kind === 'town') townEd.refresh({ refit: true });
    $('preset').value = '';
  };
  r.readAsText(file);
}

// ---------------------------------------------------------------------------------------------------------------
// Wire up

for (const k of KINDS) { const s = SCHEMAS[k]; const o = new Option(s.status === 'ready' ? s.label : `${s.label} (phase ${s.phase})`, k); o.disabled = s.status !== 'ready'; $('kind').append(o); }
$('kind').addEventListener('change', () => setKind($('kind').value));
/** Switch the designer to another kind: its presets, its form, its view. */
async function setKind(kind, { load = true } = {}) {
  clearPreview(); state.kind = kind; $('kind').value = kind; lastSize = ''; store.set({ kind });
  document.body.classList.toggle('kind-town', kind === 'town');
  $('town_panel').hidden = kind !== 'town'; $('mode').hidden = kind !== 'town';
  if (kind !== 'town') { $('map').hidden = true; $('map_tools').hidden = true; renderer.domElement.hidden = false; $('spin').hidden = kind === 'field' || kind === 'stadium'; }
  fieldFitted = '';
  if (kind === 'town' && !townEd) initTown();
  if (!load) return;
  await loadPresetList();
  const first = store.get()[`preset_${kind}`] || [...$('preset').options][1]?.value;
  if (first) { $('preset').value = first; await loadPreset(first); } else { setSpec(newSpec(kind), { reform: true }); resetHistory(); }
  if (kind === 'town') setTownView(townView);
}
let townEd = null;
function initTown() {
  townEd = createTownEditor(
    { getSpec: () => state.spec, setSpec: (sp, o) => setSpec(sp, o), commit: () => scheduleCommit(true), library: () => library, presets: () => presetList },
    { canvas: $('map'), tools: $('map_tools'), panel: $('town_panel'), el, buildingFile: $('bfile') },
  );
  new ResizeObserver(() => townEd.resize()).observe($('map'));
}
$('mode_2d').addEventListener('click', () => setTownView('map'));
$('mode_3d').addEventListener('click', () => setTownView('3d'));
$('bfile').addEventListener('change', () => {
  const f = $('bfile').files[0]; $('bfile').value = ''; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    let b; try { b = JSON.parse(r.result); } catch (e) { showMessage(`${f.name} isn't valid JSON: ${e.message}`); return; }
    if (!b || b.kind !== 'building' || typeof b.id !== 'string') { showMessage(`${f.name} isn't a building spec (it needs "kind": "building" and an id).`); return; }
    townEd.assign(b.id, migrate(b));
  };
  r.readAsText(f);
});
$('preset').addEventListener('change', () => loadPreset($('preset').value));
$('undo').addEventListener('click', undo); $('redo').addEventListener('click', redo);
$('save').addEventListener('click', save);
$('load').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => { const f = $('file').files[0]; if (f) loadFile(f); $('file').value = ''; });
$('fit').addEventListener('click', fit);
$('spin').addEventListener('click', () => { spinning = !spinning; $('spin').setAttribute('aria-pressed', String(spinning)); if (!spinning && built) { built.group.rotation.y = 0; rebuild(); } });
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('json').value); $('copy').textContent = 'Copied'; } catch { $('json').select(); } setTimeout(() => { $('copy').textContent = 'Copy JSON'; }, 1500); });
addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.target.matches('input[type=text], textarea')) return;
  if (e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  if (e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
});

resize();
await loadLibrary();
const qs = new URLSearchParams(location.search);
const startKind = SCHEMAS[qs.get('kind')]?.status === 'ready' ? qs.get('kind') : SCHEMAS[store.get().kind]?.status === 'ready' ? store.get().kind : 'building';
townView = ['map', '3d'].includes(qs.get('view')) ? qs.get('view') : store.get().town_view || CFG.town.view;
await setKind(startKind, { load: false });
await loadPresetList();
const first = qs.get('preset') || store.get()[`preset_${startKind}`] || store.get().preset || ''; // none named: the first preset (below)
state.spec = newSpec(startKind); renderForm();
if ([...$('preset').options].some((o) => o.value === first)) { $('preset').value = first; await loadPreset(first); }
else if ($('preset').options[1]) { $('preset').value = $('preset').options[1].value; await loadPreset($('preset').value); }
else { setSpec(state.spec, { reform: true }); resetHistory(); }
if (startKind === 'town') setTownView(townView);
if (qs.has('open')) for (const g of qs.get('open').split(',')) { const d = $(`g_${g}`); if (d) d.open = true; }
window.__studio = { state, validate, rebuild: () => rebuild(), get built() { return built; }, get town() { return town; }, get townEd() { return townEd; }, setSpec, undo, redo, setKind, setTownView };
window.__ready = true;
