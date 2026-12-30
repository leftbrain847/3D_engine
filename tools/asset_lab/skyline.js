// Asset lab item: the skyline kit's view from a high window, one view per named light. Add &hour=16.5 for any other hour.
import { buildStadium } from '../../src/stadiums.js';
import { buildField } from '../../src/fields.js';
import { createSkylineView, daylightAt, hourFor } from '../../kits/skyline/index.js';
import { footballKit } from '../../kits/football/index.js';
import { useKit } from '../../src/index.js';

export async function build({ scene, camera, renderer, device }) {
  useKit(footballKit); const fieldSpec = await (await fetch('../kits/football/presets/pro_field.json')).json(), asked = new URLSearchParams(location.search).get('hour');
  const names = ['dusk', 'day', 'golden', 'night', 'dawn', 'morning'], view = createSkylineView({ engine: { buildStadium, buildField }, renderer, device, fieldSpec }), back = view.backdrop(); scene.add(back); scene.fog = null; renderer.toneMappingExposure = 1;
  const views = names.map((name) => ({ name, pos: [0, 0, 0], target: [0, -0.12, -1], t: 0 })), fit = () => { const v = Math.tan(camera.fov * Math.PI / 360), h = v * camera.aspect; view.frame({ left: -h, right: h, down: v + 0.14, up: v }); }; let now = null;
  return { views, update(t) { const i = Math.max(0, names.findIndex((_, k) => document.querySelector(`button[data-v="${k}"]`)?.classList.contains('on'))), hour = asked ? +asked : hourFor(names[i]); if (hour !== now) { now = hour; fit(); view.light(daylightAt(hour)); view.step(99); } view.update(t); }, dispose() { back.removeFromParent(); view.dispose(); } };
}
