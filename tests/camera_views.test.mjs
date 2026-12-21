// src/camera_views.js + src/camera_views_ui.js: per-game config and key, Adjust math, defensive parse of stored
// Custom views, save/overwrite/pick/cycle, and the Adjust UI (sliders, values above, Done, save buttons, "Saved to").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../src/camera_views.js';
import { mountCameraAdjust, loadCustomViews, saveCustomViews, injectCameraAdjustCss, CAMERA_ADJUST_UI } from '../src/camera_views_ui.js';
import * as engine from '../src/index.js';

const C = V.cameraViewsConfig({ id: 'town', presets: { close: 'Close', far: 'Far' }, subjectLabel: 'Hero' });

test('config: the game sets presets, subject label and a per-game storage key; defaults stay', () => {
  assert.equal(C.key, '3d-engine.camera-views.town.v1');
  assert.notEqual(V.cameraViewsConfig({ id: 'other' }).key, C.key);
  assert.deepEqual(Object.keys(C.presets), ['close', 'far']);
  assert.equal(C.subjectLabel, 'Hero');
  assert.equal(C.labels.length, 3);
  assert.equal(V.cameraViewsConfig({ adjust: { sliderFraction: 1 } }).adjust.zoom.max, V.CAM_ADJUST.zoom.max);
  assert.equal(typeof engine.overrideCamera, 'function');
  assert.equal(typeof engine.mountCameraAdjust, 'function');
});

test('adjust: defaults leave the shot unchanged; zoom scales distance to the look point, height adds y; clamped', () => {
  const pos = { x: 0, y: 10, z: -20 }, look = { x: 0, y: 0, z: 0 };
  assert.deepEqual(V.overrideCamera(pos, look, V.adjustDefault(C), C), pos);
  assert.deepEqual(V.overrideCamera(pos, look, { zoom: 0.5, heightM: 3, subjectPct: 33 }, C), { x: 0, y: 8, z: -10 });
  assert.deepEqual(V.overrideCamera(pos, look, { zoom: 99, heightM: NaN, subjectPct: 33 }, C), { x: 0, y: 30 - 30, z: -60 });
  assert.equal(V.subjectProjectionShift(50, C), 0);
  assert.equal(V.subjectProjectionShift(0, C), 1);
  assert.equal(V.subjectProjectionShift(200, C), -1);
  assert.ok(V.isDefaultAdjust(V.adjustDefault(C), C));
  const s = V.sliderRange(C.adjust.zoom, C);
  assert.ok(Math.abs(s.max - (0.1 + 2.9 / 3)) < 1e-9);
  assert.equal(V.sliderValue(C.adjust.zoom, 0, C), 0.1);
  assert.equal(V.zoomText(0.8, C), 'x0.80');
  assert.equal(V.heightText(12.5, C), '12.5 m');
  assert.equal(V.subjectText(33.4, C), '33%');
});

test('parse: broken, old or hostile values never throw; each slot checked alone; pick kept only on a used slot', () => {
  for (const bad of [null, 1, 'x', [], {}, { v: 2, slots: [] }, { v: 1, slots: 'no' }]) assert.deepEqual(V.parseCustomViews(bad, C), V.emptyCustomViews(C));
  for (const bad of [null, '', '{', 'null', '[1]', '{"v":1}']) assert.deepEqual(V.parseStoredCustomViews(bad, C), V.emptyCustomViews(C));
  const raw = { v: 1, pick: 1, slots: [{ preset: 'nope', yawDeg: 0 }, { preset: 'far', yawDeg: 999, zoom: 50, heightM: 0.26, subjectPct: 33 }, { preset: 'close', yawDeg: 'x' }] };
  const v = V.parseCustomViews(raw, C);
  assert.equal(v.slots[0], null);
  assert.deepEqual(v.slots[1], { preset: 'far', yawDeg: C.maxYawDeg, zoom: 3, heightM: 0.5 });
  assert.equal(v.slots[2], null);
  assert.equal(v.pick, 1);
  assert.equal(V.parseCustomViews({ ...raw, pick: 0 }, C).pick, null);
  assert.deepEqual(V.parseCustomView({ preset: 'close' }, C), { preset: 'close', yawDeg: 0 }); // no turn: square
  // an old save above the slider's top still loads as saved (full range is the bound)
  assert.equal(V.parseCustomView({ preset: 'close', zoom: 2.5 }, C).zoom, 2.5);
  // round trip
  assert.deepEqual(V.parseStoredCustomViews(JSON.stringify(V.storedCustomViews(v, C)), C), v);
});

test('save, overwrite, pick, describe, cycle and opening view', () => {
  let v = V.emptyCustomViews(C);
  assert.equal(V.saveButtonLabel(v, 0, C), 'Save to Custom 1');
  v = V.saveCustomView(v, 0, { preset: 'far', yawDeg: 30, zoom: 0.8, heightM: 12.5, subjectPct: 40 }, C);
  assert.equal(v.pick, 0);
  assert.equal(V.saveButtonLabel(v, 0, C), 'Overwrite Custom 1');
  assert.equal(V.describeCustomView(v.slots[0], C), 'Far · +30° · x0.80 · 12.5 m · Hero 40%');
  assert.equal(V.describeCustomView(null, C), 'Empty');
  assert.equal(V.saveCustomView(v, 5, { preset: 'far' }, C), v);
  assert.equal(V.saveCustomView(v, 1, { preset: 'bad' }, C), v);
  assert.deepEqual(V.viewAdjust(V.pickedView(v), C), { zoom: 0.8, heightM: 12.5, subjectPct: 40 });
  assert.deepEqual(V.viewAdjust(null, C), V.adjustDefault(C));
  assert.equal(V.pickCustomView(v, 2), v); // empty: cannot pick
  const std = V.pickStandardView(v);
  assert.equal(std.pick, null);
  assert.deepEqual(V.nextView('close', std, C), { kind: 'preset', preset: 'far' });
  assert.deepEqual(V.nextView('far', std, C), { kind: 'custom', slot: 0 });
  assert.deepEqual(V.nextView('far', v, C), { kind: 'preset', preset: 'close' });
  assert.deepEqual(V.openingView(v, 'close'), { preset: 'far', yawDeg: 30, views: v });
  assert.equal(V.openingView(v, 'close', true).views.pick, null);
});

test('storage: per-game key, defensive load, blocked storage ignored', () => {
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, s) => mem.set(k, s) };
  const v = V.saveCustomView(V.emptyCustomViews(C), 2, { preset: 'close', yawDeg: 0, heightM: 5 }, C);
  saveCustomViews(store, v, C);
  assert.ok(mem.has(C.key));
  assert.deepEqual(loadCustomViews(store, C), v);
  assert.deepEqual(loadCustomViews(store, V.cameraViewsConfig({ id: 'other', presets: C.presets })).slots, [null, null, null]);
  mem.set(C.key, '{broken');
  assert.deepEqual(loadCustomViews(store, C), V.emptyCustomViews(C));
  const boom = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
  assert.deepEqual(loadCustomViews(boom, C), V.emptyCustomViews(C));
  assert.doesNotThrow(() => saveCustomViews(boom, v, C));
  assert.deepEqual(loadCustomViews(null, C), V.emptyCustomViews(C));
});

// A tiny DOM, enough for the mode.
function fakeDoc() {
  const doc = { byId: {}, head: null, getElementById: (id) => doc.byId[id] || null };
  const make = (tag) => {
    const e = { tagName: tag.toUpperCase(), ownerDocument: doc, children: [], attrs: {}, listeners: {}, textContent: '', className: '', value: '',
      append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); if (c.id) doc.byId[c.id] = c; return c; },
      setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
      fire(t, ev = { stopPropagation() { ev.stopped = true; } }) { (this.listeners[t] || []).forEach((f) => f(ev)); return ev; } };
    const set = new Set();
    e.classList = { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
    return e;
  };
  doc.createElement = make;
  doc.head = make('head');
  return doc;
}
const all = (e, out = []) => { out.push(e); e.children.forEach((c) => all(c, out)); return out; };

test('UI: zoom left, subject and height right with values above, Done + save buttons, "Saved to", taps blocked', () => {
  const doc = fakeDoc(), parent = doc.createElement('div');
  let views = V.emptyCustomViews(C), doneCalls = 0, changed = null;
  const ui = mountCameraAdjust(parent, {
    views: () => views,
    save: (i, a) => { views = V.saveCustomView(views, i, { preset: 'far', yawDeg: 0, ...a }, C); },
    done: () => { doneCalls++; },
    change: (a) => { changed = a; },
  }, C);
  const nodes = all(ui.root);
  const sides = nodes.filter((n) => /ca-side/.test(n.className));
  assert.deepEqual(sides.map((s) => [s.className, s.children[0].textContent]), [['ca-side ca-left', 'Zoom'], ['ca-side ca-right', 'Height'], ['ca-side ca-subject', 'Hero']]);
  for (const s of sides) assert.deepEqual(s.children.map((c) => c.tagName), ['SPAN', 'OUTPUT', 'INPUT']); // value above slider
  assert.ok(!ui.root.classList.contains('open'));
  ui.open({ zoom: 0.8, heightM: 4, subjectPct: 50 });
  assert.ok(ui.root.classList.contains('open'));
  assert.ok(parent.classList.contains(CAMERA_ADJUST_UI.hideClass));
  assert.equal(sides[0].children[1].textContent, 'x0.80');
  const zoomIn = sides[0].children[2];
  zoomIn.value = '0.5'; zoomIn.fire('input');
  assert.equal(ui.value().zoom, 0.5);
  assert.equal(changed.zoom, 0.5);
  assert.equal(sides[0].children[1].textContent, 'x0.50');
  const buttons = nodes.filter((n) => n.tagName === 'BUTTON');
  assert.deepEqual(buttons.map((b) => b.textContent), ['Done', 'Save to Custom 1', 'Save to Custom 2', 'Save to Custom 3']);
  buttons[2].fire('click');
  assert.deepEqual(views.slots[1], { preset: 'far', yawDeg: 0, zoom: 0.5, heightM: 4, subjectPct: 50 });
  assert.equal(buttons[2].textContent, 'Overwrite Custom 2');
  assert.equal(nodes.find((n) => n.className === 'ca-status').textContent, 'Saved to Custom 2');
  assert.ok(ui.root.fire('pointerdown').stopped);
  buttons[0].fire('click');
  assert.equal(doneCalls, 1);
  ui.close();
  assert.equal(ui.value(), null);
  assert.ok(!parent.classList.contains(CAMERA_ADJUST_UI.hideClass));
  injectCameraAdjustCss(doc); injectCameraAdjustCss(doc);
  assert.equal(doc.head.children.length, 1);
});
