// Town designer: a top-down editor on a 2D canvas for 'town' specs, plus its side panel (brush, selected lot,
// place). Pure edits come from src/town_plan.js; this file only turns taps into those edits and draws the plan.
// studio.js owns the spec, undo/redo, the 3D preview and save/load; it hands this module the hooks below.
import { TOWN_OPTIONS, colorHex } from '../src/specs.js';
import { planTown, autoFace, paintCells, eraseCells, whatIsAt, freshId, rasterPolyline } from '../src/town_plan.js';
import { BUILDING } from '../src/buildings.js';
import { TOWN } from '../src/towns.js';

/** Settings for the 2D editor. Colours are CSS strings; sizes are CSS px unless noted. */
export const TOWN_EDITOR = {
  cell_px: { min: 6, max: 96, fit_margin: 0.96 }, // zoom range (px per cell) and how much of the map a fit fills
  fit_insets: { top: 60, bottom: 64, side: 8 }, // px kept clear for the Map/3D toggle and the tool strip when fitting
  tap_slop: 8, // px a finger can move and still count as a tap
  tools: [
    { id: 'road', label: 'Road', hint: 'Drag to paint road cells.' },
    { id: 'walk', label: 'Walk', hint: 'Drag to paint sidewalk cells.' },
    { id: 'lot', label: 'Lot', hint: 'Drag a rectangle to make a lot, then pick what goes on it.' },
    { id: 'erase', label: 'Erase', hint: 'Drag to erase road and sidewalk; a lot you touch is removed.' },
    { id: 'pick', label: 'Pick', hint: 'Tap a lot to edit it; drag a picked lot to move it, or drag elsewhere to move the map. Pinch with two fingers to zoom.' },
  ],
  default_tool: 'pick',
  labels_from_px: 26, // show lot names when a cell is at least this big
  pulse_ms: 2600,
  colors: {
    grid: 'rgba(0,0,0,0.10)', grid_dark: 'rgba(255,255,255,0.07)',
    lot_edge: 'rgba(0,0,0,0.45)', selected: '#c08a2d', issue: '#d23b2b', issue_fill: 'rgba(210,59,43,0.22)',
    door: '#f2c94c', front: 'rgba(255,255,255,0.9)', label: '#1b1a19', label_bg: 'rgba(250,247,241,0.88)', draft: 'rgba(192,138,45,0.35)',
  },
  font: '600 12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  facing_labels: { north: 'N', east: 'E', south: 'S', west: 'W' },
  use_labels: { building: 'Building', park: 'Park', market: 'Market', plaza: 'Plaza', yard: 'Yard', water: 'Water' },
};

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const tileColor = (slot) => hex(TOWN.colors[slot] ?? 0x999999);

/**
 * hooks: { getSpec(), setSpec(spec, { commit }), commit(), library(): { [id]: building spec }, presets(): [{ id, label }],
 *          onView(mode) } ; dom: { canvas, tools, panel, el }
 */
export function createTownEditor(hooks, dom) {
  const C = TOWN_EDITOR, canvas = dom.canvas, ctx = canvas.getContext('2d'), el = dom.el;
  const ed = { tool: C.default_tool, selected: null, highlight: null, view: { s: 24, ox: 0, oy: 0 }, plan: null, draft: null, fitted: false, raf: 0 };
  let pulseUntil = 0;

  // ------------------------------------------------------------------------------------------------------------
  // drawing

  const spec = () => hooks.getSpec();
  const plan = () => ed.plan || (ed.plan = planTown(spec(), { library: hooks.library() }));
  const toScreen = (x, z) => [ed.view.ox + x * ed.view.s, ed.view.oy + z * ed.view.s];
  const toCell = (px, py) => [Math.floor((px - ed.view.ox) / ed.view.s), Math.floor((py - ed.view.oy) / ed.view.s)];

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    return { w, h, dpr };
  }
  function fit() {
    const { w, h } = size(), G = plan().grid, I = C.fit_insets; if (!w || !h) return;
    const aw = w - 2 * I.side, ah = h - I.top - I.bottom;
    const s = Math.max(C.cell_px.min, Math.min(C.cell_px.max, Math.min(aw / G.w, ah / G.h) * C.cell_px.fit_margin));
    ed.view = { s, ox: (w - G.w * s) / 2, oy: I.top + (ah - G.h * s) / 2 }; ed.fitted = true; draw();
  }
  function draw() { if (!ed.raf) ed.raf = requestAnimationFrame(() => { ed.raf = 0; paint(); }); }
  function paint() {
    const { w, h, dpr } = size(); if (!w || !h) return;
    if (!ed.fitted) { fit(); return; }
    const P = plan(), G = P.grid, s = ed.view.s, dark = matchMedia('(prefers-color-scheme: dark)').matches;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--view').trim() || '#c9d3d8'; ctx.fillRect(0, 0, w, h);
    const [gx, gy] = toScreen(0, 0);
    ctx.fillStyle = tileColor(`ground_${P.ground}`); ctx.fillRect(gx, gy, G.w * s, G.h * s);
    const rect = (x, z, ww, dd, color) => { const [a, b] = toScreen(x, z); ctx.fillStyle = color; ctx.fillRect(a, b, ww * s + 0.5, dd * s + 0.5); };
    for (const r of P.roads) for (const [x, z] of r.cells) if (P.tiles[z * G.w + x] === 'road') rect(x, z, 1, 1, tileColor(`road_${r.surface}`));
    for (const r of P.sidewalks) for (const [x, z] of r.cells) rect(x, z, 1, 1, tileColor(`walk_${r.surface}`));
    // lots
    const cell = G.cell, m2s = (v) => v / cell;
    for (const l of P.lots) {
      const c = l.cells, sel = ed.selected === l.id;
      rect(c.x, c.z, c.w, c.d, tileColor(l.use === 'building' ? 'lot' : l.use));
      if (l.building) {
        const b = l.building.rect, wall = BUILDING.colors[l.building.spec.wall] ?? 0x9a8f80, [a, bb] = toScreen(m2s(b.minX), m2s(b.minZ));
        ctx.fillStyle = hex(wall); ctx.fillRect(a, bb, m2s(b.maxX - b.minX) * s, m2s(b.maxZ - b.minZ) * s);
        const roof = colorHex(l.building.spec.roof.color) || '#555'; ctx.fillStyle = roof; ctx.globalAlpha = 0.55;
        const inset = Math.min(m2s(b.maxX - b.minX), m2s(b.maxZ - b.minZ)) * s * 0.12; ctx.fillRect(a + inset, bb + inset, m2s(b.maxX - b.minX) * s - 2 * inset, m2s(b.maxZ - b.minZ) * s - 2 * inset); ctx.globalAlpha = 1;
        // front arrow, door dot
        const fx = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] }[l.building.facing];
        const [cx, cz] = toScreen(m2s(l.building.x), m2s(l.building.z)), len = Math.min(m2s(b.maxX - b.minX), m2s(b.maxZ - b.minZ)) * s * 0.32;
        ctx.strokeStyle = C.colors.front; ctx.lineWidth = Math.max(2, s * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - fx[0] * len, cz - fx[1] * len); ctx.lineTo(cx + fx[0] * len, cz + fx[1] * len);
        ctx.lineTo(cx + fx[0] * len * 0.45 - fx[1] * len * 0.45, cz + fx[1] * len * 0.45 + fx[0] * len * 0.45);
        ctx.moveTo(cx + fx[0] * len, cz + fx[1] * len); ctx.lineTo(cx + fx[0] * len * 0.45 + fx[1] * len * 0.45, cz + fx[1] * len * 0.45 - fx[0] * len * 0.45); ctx.stroke();
        const d = l.building.door, [dx, dz] = toScreen(m2s(d.x), m2s(d.z));
        ctx.fillStyle = d.onto ? C.colors.door : C.colors.issue; ctx.beginPath(); ctx.arc(dx, dz, Math.max(3.5, s * 0.16), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      }
      const [a, b] = toScreen(c.x, c.z);
      ctx.lineWidth = sel ? 3 : 1; ctx.strokeStyle = sel ? C.colors.selected : C.colors.lot_edge; ctx.strokeRect(a + 0.5, b + 0.5, c.w * s - 1, c.d * s - 1);
    }
    // grid lines
    ctx.strokeStyle = dark ? C.colors.grid_dark : C.colors.grid; ctx.lineWidth = 1; ctx.beginPath();
    if (s >= 8) { for (let x = 0; x <= G.w; x++) { const [a] = toScreen(x, 0); ctx.moveTo(Math.round(a) + 0.5, gy); ctx.lineTo(Math.round(a) + 0.5, gy + G.h * s); } for (let z = 0; z <= G.h; z++) { const [, b] = toScreen(0, z); ctx.moveTo(gx, Math.round(b) + 0.5); ctx.lineTo(gx + G.w * s, Math.round(b) + 0.5); } }
    ctx.stroke();
    // issues: every issue cell lightly; the highlighted one pulses
    ctx.fillStyle = C.colors.issue_fill;
    for (const e of P.issues) for (const [x, z] of e.cells || []) rect(x, z, 1, 1, C.colors.issue_fill);
    if (ed.highlight) {
      const now = performance.now(), on = now < pulseUntil ? 0.5 + 0.5 * Math.sin(now / 110) : 1;
      ctx.strokeStyle = C.colors.issue; ctx.lineWidth = 2 + 2 * on;
      for (const [x, z] of ed.highlight.cells || []) { const [a, b] = toScreen(x, z); ctx.strokeRect(a + 1.5, b + 1.5, s - 3, s - 3); }
      const lot = ed.highlight.lot && P.lots.find((l) => l.id === ed.highlight.lot);
      if (lot) { const [a, b] = toScreen(lot.cells.x, lot.cells.z); ctx.setLineDash([6, 4]); ctx.strokeRect(a - 2, b - 2, lot.cells.w * s + 4, lot.cells.d * s + 4); ctx.setLineDash([]); }
      if (now < pulseUntil) draw();
    }
    // labels
    if (s >= C.labels_from_px) {
      ctx.font = C.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const l of P.lots) {
        const place = P.places.find((p) => p.lot === l.id), text = place?.name || (l.building ? l.building.spec.name : C.use_labels[l.use]); if (!text) continue;
        const [a, b] = toScreen(l.cells.x + l.cells.w / 2, l.cells.z + l.cells.d - 0.35), tw = ctx.measureText(text).width;
        if (tw > l.cells.w * s + s) continue;
        ctx.fillStyle = C.colors.label_bg; ctx.fillRect(a - tw / 2 - 4, b - 9, tw + 8, 18); ctx.fillStyle = C.colors.label; ctx.fillText(text, a, b + 0.5);
      }
    }
    if (ed.draft) { const d = ed.draft; rect(d.x, d.z, d.w, d.d, C.colors.draft); const [a, b] = toScreen(d.x, d.z); ctx.strokeStyle = C.colors.selected; ctx.lineWidth = 2; ctx.strokeRect(a, b, d.w * s, d.d * s); }
  }

  // ------------------------------------------------------------------------------------------------------------
  // input: one finger uses the tool, two fingers pinch and pan (a second finger cancels a stroke)

  const pts = new Map(); let gesture = null;
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const inGrid = ([x, z]) => { const G = plan().grid; return x >= 0 && z >= 0 && x < G.w && z < G.h; };
  function begin(p) {
    const c = toCell(...p), t = ed.tool, base = spec();
    gesture = { tool: t, start: p, startCell: c, last: c, base, moved: false, view: { ...ed.view } };
    if (t === 'pick') {
      const hit = whatIsAt(base, ...c);
      if (hit.kind === 'lot' && hit.id === ed.selected) { const l = base.lots[hit.index]; gesture.move = { id: l.id, dx: c[0] - l.x, dz: c[1] - l.z }; }
    }
    if (t === 'road' || t === 'walk' || t === 'erase') stroke([c]);
    if (t === 'lot') { ed.draft = rectOf(c, c); draw(); }
  }
  const rectOf = (a, b) => ({ x: Math.min(a[0], b[0]), z: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, d: Math.abs(a[1] - b[1]) + 1 });
  function stroke(cells) {
    cells = cells.filter(inGrid); if (!cells.length) return;
    const s = spec(), t = gesture.tool;
    const next = t === 'erase' ? eraseCells(s, cells) : paintCells(s, t === 'road' ? 'road' : 'sidewalk', cells, t === 'road' ? s.street.surface : s.street.walk_surface);
    if (t === 'erase' && ed.selected && !(next.lots || []).some((l) => l.id === ed.selected)) ed.selected = null;
    hooks.setSpec(next, { commit: false });
  }
  function move(p) {
    const g = gesture; if (!g) return;
    if (Math.hypot(p[0] - g.start[0], p[1] - g.start[1]) > C.tap_slop) g.moved = true;
    const c = toCell(...p);
    if (g.tool === 'pick' && !g.move) { if (g.moved) { ed.view.ox = g.view.ox + p[0] - g.start[0]; ed.view.oy = g.view.oy + p[1] - g.start[1]; draw(); } return; }
    if (c[0] === g.last[0] && c[1] === g.last[1]) return;
    if (g.tool === 'road' || g.tool === 'walk' || g.tool === 'erase') stroke(rasterPolyline([g.last, c]));
    else if (g.tool === 'lot') { ed.draft = rectOf(g.startCell, c); draw(); }
    else if (g.move) {
      const base = g.base, lots = base.lots.map((l) => (l.id === g.move.id ? { ...l, x: c[0] - g.move.dx, z: c[1] - g.move.dz } : l));
      hooks.setSpec({ ...base, lots }, { commit: false });
    }
    g.last = c;
  }
  function end(cancel = false) {
    const g = gesture; gesture = null; if (!g) return;
    if (cancel) { ed.draft = null; if (g.base !== spec()) hooks.setSpec(g.base, { commit: false }); draw(); return; }
    if (g.tool === 'lot') {
      const d = ed.draft; ed.draft = null;
      if (d && inGrid([d.x, d.z])) {
        const s = spec(), G = plan().grid, id = freshId(s, 'lot');
        const lot = { id, x: d.x, z: d.z, w: Math.min(d.w, G.w - d.x), d: Math.min(d.d, G.h - d.z), use: 'yard' };
        ed.selected = id; hooks.setSpec({ ...s, lots: [...(s.lots || []), lot] }, { commit: false });
      }
    } else if (g.tool === 'pick' && !g.moved) {
      const hit = whatIsAt(spec(), ...g.startCell); ed.selected = hit.kind === 'lot' ? hit.id : null; renderPanel(); draw();
    }
    hooks.commit();
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e));
    if (pts.size === 1) begin(pos(e));
    else if (pts.size === 2) { end(true); const [a, b] = [...pts.values()]; gesture = { pinch: true, d0: Math.hypot(a[0] - b[0], a[1] - b[1]), m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], view: { ...ed.view } }; }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, pos(e));
    if (gesture?.pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = gesture;
      zoomAt(g.view, g.m0, d / g.d0, m);
    } else if (gesture && !gesture.pinch) move(pos(e));
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
    if (gesture?.pinch) { if (!pts.size) gesture = null; return; }
    if (!pts.size) end(e.type === 'pointercancel');
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); zoomAt({ ...ed.view }, p, Math.exp(-e.deltaY * 0.0015), p); }, { passive: false });
  function zoomAt(v, anchor, k, to) {
    const s = Math.max(C.cell_px.min, Math.min(C.cell_px.max, v.s * k)), r = s / v.s;
    ed.view = { s, ox: to[0] - (anchor[0] - v.ox) * r, oy: to[1] - (anchor[1] - v.oy) * r }; draw();
  }

  // ------------------------------------------------------------------------------------------------------------
  // tools strip and side panel

  const toolBtns = C.tools.map((t) => {
    const b = el('button', { type: 'button', title: t.hint, 'aria-pressed': String(t.id === ed.tool), 'data-tool': t.id }, t.label);
    b.addEventListener('click', () => setTool(t.id)); dom.tools.append(b); return [t.id, b];
  });
  function setTool(id) { ed.tool = id; for (const [t, b] of toolBtns) b.setAttribute('aria-pressed', String(t === id)); canvas.dataset.tool = id; renderPanel(); }
  canvas.dataset.tool = ed.tool;

  const seg = (label, options, value, onPick, labels = {}) => {
    const wrap = el('div', { class: 'field' }), row = el('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const o of options) { const b = el('button', { type: 'button', 'aria-pressed': String(o === value) }, labels[o] || o.replace(/_/g, ' ')); b.addEventListener('click', () => onPick(o)); row.append(b); }
    wrap.append(el('span', { class: 'label' }, label), row); return wrap;
  };
  const edit = (fn) => { const s = spec(); const next = fn(s); if (next && next !== s) { hooks.setSpec(next, { commit: false }); hooks.commit(); } };
  const editLot = (fn) => edit((s) => ({ ...s, lots: s.lots.map((l) => (l.id === ed.selected ? fn(l) : l)) }));

  function renderPanel() {
    const P = dom.panel, s = spec(); P.replaceChildren();
    const tool = C.tools.find((t) => t.id === ed.tool);
    // brush
    const brush = el('div', { class: 'group-body town-brush' }, el('p', { class: 'hint' }, tool.hint));
    if (ed.tool === 'road') brush.append(seg('Road surface', TOWN_OPTIONS.road_surfaces, s.street.surface, (o) => edit((x) => ({ ...x, street: { ...x.street, surface: o } }))));
    if (ed.tool === 'walk') brush.append(seg('Sidewalk surface', TOWN_OPTIONS.walk_surfaces, s.street.walk_surface, (o) => edit((x) => ({ ...x, street: { ...x.street, walk_surface: o } }))));
    const all = el('button', { type: 'button' }, 'Auto-face all'); all.addEventListener('click', () => edit((x) => autoFace(x, { library: hooks.library() })));
    brush.append(el('div', { class: 'row' }, all));
    P.append(box('Brush', brush));
    // selected lot
    const lot = (s.lots || []).find((l) => l.id === ed.selected);
    if (!lot) { P.append(box('Lot', el('div', { class: 'group-body' }, el('p', { class: 'hint' }, 'No lot picked. Use Pick and tap a lot, or Lot and drag one out.')), 'lot')); return; }
    const body = el('div', { class: 'group-body' });
    const use = lot.use ?? (lot.building ? 'building' : 'yard');
    body.append(seg('Use', TOWN_OPTIONS.uses, use, (o) => editLot((l) => { const n = { ...l, use: o }; if (o !== 'building') delete n.building; return n; }), C.use_labels));
    {
      const sel = el('select', { id: 'lot_building', 'aria-label': 'Building' });
      sel.append(new Option(use === 'building' && lot.building ? '' : 'Pick a building…', ''));
      const own = Object.entries(s.buildings || {}), lib = hooks.presets().filter((p) => !(s.buildings || {})[p.id]);
      if (own.length) { const g = el('optgroup', { label: 'In this town' }); for (const [id, b] of own) g.append(new Option(b.name || id, id)); sel.append(g); }
      if (lib.length) { const g = el('optgroup', { label: 'Presets' }); for (const p of lib) g.append(new Option(p.label, p.id)); sel.append(g); }
      if (isInline(lot.building)) sel.append(new Option(`${lot.building.name || 'Inline building'} (inline)`, '__inline'));
      sel.value = use !== 'building' ? '' : isInline(lot.building) ? '__inline' : (lot.building || '');
      sel.addEventListener('change', () => { if (sel.value && sel.value !== '__inline') assign(sel.value); });
      const loadB = el('button', { type: 'button' }, 'Load building JSON…'); loadB.addEventListener('click', () => dom.buildingFile.click());
      body.append(el('div', { class: 'field' }, el('label', { htmlFor: 'lot_building' }, 'Building'), sel), el('div', { class: 'row' }, loadB));
    }
    if (use === 'building') {
      body.append(seg('Front faces', TOWN_OPTIONS.facings, lot.facing ?? 'south', (o) => editLot((l) => ({ ...l, facing: o })), { north: 'North', east: 'East', south: 'South', west: 'West' }));
      const rotate = el('button', { type: 'button' }, 'Rotate'); rotate.addEventListener('click', () => editLot((l) => { const f = TOWN_OPTIONS.facings; return { ...l, facing: f[(f.indexOf(l.facing ?? 'south') + 1) % f.length] }; }));
      const af = el('button', { type: 'button' }, 'Auto-face'); af.addEventListener('click', () => edit((x) => autoFace(x, { library: hooks.library(), lots: [lot.id] })));
      body.append(el('div', { class: 'row' }, rotate, af));
    }
    // size and position
    const step = (label, fn) => { const b = el('button', { type: 'button', 'aria-label': label, title: label }, label.split(' ')[0]); b.addEventListener('click', () => editLot(fn)); return b; };
    body.append(el('div', { class: 'field' }, el('span', { class: 'label' }, `Size ${lot.w} × ${lot.d} cells · at (${lot.x}, ${lot.z})`),
      el('div', { class: 'row steps' },
        step('W− narrower', (l) => ({ ...l, w: Math.max(1, l.w - 1) })), step('W+ wider', (l) => ({ ...l, w: l.w + 1 })),
        step('D− shallower', (l) => ({ ...l, d: Math.max(1, l.d - 1) })), step('D+ deeper', (l) => ({ ...l, d: l.d + 1 }))),
      el('div', { class: 'row steps' },
        step('← move west', (l) => ({ ...l, x: l.x - 1 })), step('↑ move north', (l) => ({ ...l, z: l.z - 1 })),
        step('↓ move south', (l) => ({ ...l, z: l.z + 1 })), step('→ move east', (l) => ({ ...l, x: l.x + 1 })))));
    // place
    const place = (s.places || []).find((p) => p.lot === lot.id);
    const name = el('input', { type: 'text', id: 'place_name', value: place?.name || '', placeholder: 'Not a place', maxLength: 64 });
    const tags = el('input', { type: 'text', id: 'place_tags', value: (place?.tags || []).join(', '), placeholder: 'food, work', autocapitalize: 'none', spellcheck: false });
    const setPlace = () => edit((x) => {
      const others = (x.places || []).filter((p) => p.lot !== lot.id), nm = name.value.trim();
      if (!nm) return { ...x, places: others };
      const tg = tags.value.split(/[\s,]+/).map((t) => t.toLowerCase().replace(/[^a-z0-9_]/g, '')).filter(Boolean).slice(0, TOWN_OPTIONS.max_tags);
      const id = place?.id || freshId(x, nm.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'place');
      return { ...x, places: [...others, { id, name: nm, lot: lot.id, tags: tg }] };
    });
    name.addEventListener('change', setPlace); tags.addEventListener('change', setPlace);
    body.append(el('div', { class: 'field' }, el('label', { htmlFor: 'place_name' }, 'Place name'), name, el('div', { class: 'help' }, 'Named lots are places: the game maps them to its own.')),
      el('div', { class: 'field' }, el('label', { htmlFor: 'place_tags' }, 'Place tags'), tags));
    const del = el('button', { type: 'button', class: 'danger' }, 'Delete lot');
    del.addEventListener('click', () => { const id = lot.id; ed.selected = null; edit((x) => ({ ...x, lots: x.lots.filter((l) => l.id !== id), places: (x.places || []).filter((p) => p.lot !== id) })); });
    body.append(el('div', { class: 'row' }, del));
    P.append(box(`Lot ${lot.id}`, body, 'lot'));
  }
  const isInline = (b) => b && typeof b === 'object';
  function box(title, body, id = 'brush') { const d = el('details', { class: 'group', id: `town_${id}` }); d.open = true; d.append(el('summary', {}, title), body); return d; }

  /** Put building `id` (from the town or the presets) on the picked lot, copy preset specs into the town, face it. */
  function assign(id, specIn = null) {
    edit((s) => {
      const lib = hooks.library(), b = specIn || (s.buildings || {})[id] || lib[id]; if (!b) return s;
      const buildings = { ...(s.buildings || {}) }; if (!buildings[id]) buildings[id] = b;
      const next = { ...s, buildings, lots: s.lots.map((l) => (l.id === ed.selected ? { ...l, use: 'building', building: id } : l)) };
      return autoFace(next, { library: lib, lots: [ed.selected] });
    });
  }

  return {
    ed, fit, draw, setTool, renderPanel, assign,
    /** The spec changed (edit, undo, load): re-plan and redraw. */
    refresh({ refit = false } = {}) {
      ed.plan = null;
      if (ed.selected && !(spec().lots || []).some((l) => l.id === ed.selected)) ed.selected = null;
      if (refit) ed.fitted = false;
      if (!gesture) renderPanel();
      draw();
    },
    get plan() { return plan(); },
    /** Show an issue: outline its cells or lot, pulse, centre it, pick its lot. */
    highlight(issue) {
      ed.highlight = issue; pulseUntil = performance.now() + C.pulse_ms;
      const P = plan(), lot = issue.lot && P.lots.find((l) => l.id === issue.lot);
      const cells = issue.cells?.length ? issue.cells : lot ? [[lot.cells.x, lot.cells.z], [lot.cells.x + lot.cells.w - 1, lot.cells.z + lot.cells.d - 1]] : [];
      if (cells.length) {
        const xs = cells.map((c) => c[0]), zs = cells.map((c) => c[1]), cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, cz = (Math.min(...zs) + Math.max(...zs) + 1) / 2, { w, h } = size();
        ed.view.ox = w / 2 - cx * ed.view.s; ed.view.oy = h / 2 - cz * ed.view.s;
      }
      if (lot) { ed.selected = lot.id; renderPanel(); }
      draw();
    },
    clearHighlight() { ed.highlight = null; draw(); },
    /** CSS px of a cell's centre on the canvas (for tests). */
    cellCenter(x, z) { const [a, b] = toScreen(x + 0.5, z + 0.5); const r = canvas.getBoundingClientRect(); return [r.left + a, r.top + b]; },
    resize() { draw(); },
  };
}

