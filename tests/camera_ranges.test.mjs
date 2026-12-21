// #20 (Undercover UAT 0.0.06): Adjust values are offsets from the chosen camera, and the game supplies fixed ranges in
// its config (football's model). The ranges never change with the starting camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../src/camera_views.js';

// Undercover's defaults (queue 0.0.06): zoom 0.5–2.5x, height −1.5 to +12 m, player 20–80% (default ~33%)
const UC = V.cameraViewsConfig({ id: 'undercover', presets: { shoulder: 'Shoulder', raised: 'Raised', overhead: 'Overhead' }, subjectLabel: 'Player', ranges: { zoom: [0.5, 2.5], heightM: [-1.5, 12], subjectPct: [20, 80, 33] } });

test("the game's ranges are the sliders' whole travel", () => {
  const r = V.adjustRanges(UC);
  assert.deepEqual([r.zoom.min, r.zoom.max], [0.5, 2.5]);
  assert.deepEqual([r.heightM.min, r.heightM.max], [-1.5, 12]);
  assert.deepEqual([r.subjectPct.min, r.subjectPct.max, r.subjectPct.default], [20, 80, 33]);
  assert.deepEqual(V.adjustDefault(UC), { zoom: 1, heightM: 0, subjectPct: 33 });
});

test('ranges never change with the starting camera (any preset, any saved custom view)', () => {
  const base = JSON.stringify(V.adjustRanges(UC));
  let views = V.emptyCustomViews(UC);
  views = V.saveCustomView(views, 0, { preset: 'overhead', yawDeg: 20, zoom: 2.2, heightM: 9 }, UC);
  for (const preset of Object.keys(UC.presets)) {
    for (const stored of [V.emptyCustomViews(UC), views]) {
      const open = V.openingView(stored, preset);
      assert.equal(JSON.stringify(V.adjustRanges(UC)), base, `${preset}/${open.preset}`);
      // the opening view's own adjust stays inside the same fixed ranges
      const a = V.viewAdjust(V.pickedView(open.views), UC);
      assert.ok(a.zoom >= 0.5 && a.zoom <= 2.5 && a.heightM >= -1.5 && a.heightM <= 12);
    }
  }
});

test('adjustments are offsets from the chosen camera: the same zoom and height move each preset by its own distance', () => {
  const look = { x: 0, y: 1.5, z: 0 };
  const shots = { shoulder: { x: 0, y: 3.4, z: 3.2 }, overhead: { x: 0, y: 23.5, z: 2 } };
  for (const pos of Object.values(shots)) {
    const d0 = Math.hypot(pos.x - look.x, pos.y - look.y, pos.z - look.z);
    const out = V.overrideCamera(pos, look, { zoom: 2.5, heightM: 0, subjectPct: 33 }, UC);
    assert.ok(Math.abs(Math.hypot(out.x - look.x, out.y - look.y, out.z - look.z) - 2.5 * d0) < 1e-9);
    const up = V.overrideCamera(pos, look, { zoom: 1, heightM: 12, subjectPct: 33 }, UC);
    assert.ok(Math.abs(up.y - (pos.y + 12)) < 1e-9 && up.x === pos.x && up.z === pos.z);
    // past the game's range is held to it, whichever preset
    const over = V.overrideCamera(pos, look, { zoom: 9, heightM: 99, subjectPct: 33 }, UC);
    assert.ok(Math.abs(over.y - (look.y + (pos.y - look.y) * 2.5 + 12)) < 1e-9);
  }
});

test('a saved value outside the range is held to it; football defaults are unchanged without ranges', () => {
  const v = V.parseCustomView({ preset: 'raised', yawDeg: 0, zoom: 7, heightM: -40, subjectPct: 95 }, UC);
  assert.deepEqual([v.zoom, v.heightM, v.subjectPct], [2.5, -1.5, 80]);
  const F = V.cameraViewsConfig({ id: 'football' });
  assert.equal(F.adjust.sliderFraction, 1 / 3);
  assert.deepEqual(V.adjustRanges(F).zoom, V.sliderRange(V.CAM_ADJUST.zoom));
  assert.throws(() => V.cameraRanges({ zoom: [2, 1] }));
  assert.throws(() => V.cameraRanges({ heightM: [0] }));
  assert.equal(V.cameraRanges({ subjectPct: [20, 80, 99] }).subject.default, 80);
});
