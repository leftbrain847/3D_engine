// Asset lab item: the front office (office kit), one view per named light. &hour=16.5 for any other hour, &hour=now for the clock.
// &tv=1 hangs the television with a made-up picture.
// The office brings its own scene and camera, so each frame is drawn here and put behind the lab's empty one.
import { buildStadium } from '../../src/stadiums.js';
import { buildField } from '../../src/fields.js';
import { createOffice, OFFICE, drawTvStill } from '../../kits/office/index.js';
import { hourFor, hourOf } from '../../kits/skyline/index.js';
import { footballKit } from '../../kits/football/index.js';
import { useKit } from '../../src/index.js';

export async function build({ scene, camera, renderer, device }) {
  useKit(footballKit); const fieldSpec = await (await fetch('../kits/football/presets/pro_field.json')).json(), asked = new URLSearchParams(location.search).get('hour'), names = ['dusk', 'day', 'golden', 'night', 'dawn', 'morning'];
  renderer.toneMappingExposure = 1; renderer.setPixelRatio(Math.min(devicePixelRatio, OFFICE.dpr[device])); renderer.setSize(innerWidth, innerHeight); scene.fog = null; scene.background = null; const office = createOffice({ engine: { buildStadium, buildField }, renderer, device, fieldSpec, passes: +new URLSearchParams(location.search).get('passes') || undefined }); let now = null, size = '';
  const pic = new URLSearchParams(location.search).get('tv') ? document.createElement('canvas') : null; if (pic) { pic.width = 768; pic.height = 432; drawTvStill(pic); office.hangTv(); office.tvPicture(pic); }
  const lean = (e) => office.lean((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); addEventListener('pointermove', lean);
  const draw = renderer.render.bind(renderer); renderer.render = (s, c) => draw(s === scene ? office.scene : s, s === scene ? office.camera : c);
  return { views: names.map((name) => ({ name, pos: OFFICE.eye, target: [0, 1.7, -1], t: 0 })), office,
    update(t, dt) { const i = Math.max(0, names.findIndex((_, k) => document.querySelector(`button[data-v="${k}"]`)?.classList.contains('on'))), hour = asked === 'now' ? hourOf(new Date()) : asked ? +asked : hourFor(names[i]), s = `${innerWidth}x${innerHeight}`; if (s !== size) { size = s; office.resize(innerWidth, innerHeight); } if (office.setTime(hour, now === null) || now === null) { now = hour; office.finish(); } if (pic) { drawTvStill(pic, t); office.tvFrame(); } office.update(dt); },
    dispose() { removeEventListener('pointermove', lean); renderer.render = draw; office.dispose(); } };
}
