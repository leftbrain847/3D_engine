// Read the close-up lab's colour card back: each patch's rendered CIELAB (D65) under each light rig, scored in CIEDE2000
// against its published value (src/colour_card.js), and the face's cheek Lab (FACE_RENDER.sites.cheek, the side facing
// the camera) against its ISSA group (data/skin_measured.json). Renders headlessly like .claude/skills/lab-render.
//   node tools/colour_check.mjs [--rigs neutral,studio] [--query "tone=agx"] [--spec designs/looks/m_office_34.json]
//     [--looks all|id,id (each stock look on the face framing; the cheeks)] [--brief] [--save (writes data/colour_check.json, the record tests/colour_pipeline.test.mjs checks)] [--set '{"body":"qb"}'] [--size 640] [--json out.json] [--shot dir] [--face '{"wrap":[0,0,0]}' (a FACE_RENDER patch, for trials)] [--append '{"src/faces.js":"code"}' (code appended to a served module, for trials)]
// The framing is head and shoulders (cam=bust) so the card is in frame. Prints one block per rig: median and worst dE, the neutral row's, every patch's Lab and dE, the cheek's Lab.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { extname, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardPatches, scoreCard, COLOUR_CARD } from '../src/colour_card.js';
import { TONE } from '../src/tone.js';
import { FACE_RENDER } from '../src/face_config.js';
import { linToLab, labToLin } from '../src/faces.js';
import { LAB } from './lab_state.js';
import { LOOKS } from '../src/looks.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'http://lab.local';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const rigs = arg('rigs', Object.keys(LAB.lights).join(',')).split(','), size = +arg('size', 640);
const query = (() => { const q = new URLSearchParams({ card: '1', still: 'off', cam: 'bust' }); for (const [k, v] of new URLSearchParams(arg('query', ''))) q.set(k, v); return q.toString(); })(), specPath = arg('spec'), set = JSON.parse(arg('set', '{}')), shots = arg('shot'), facePatch = arg('face'), appends = JSON.parse(arg('append', '{}'));
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: size, height: size } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.route(`${HOST}/**`, (r) => {
  let f = ROOT + decodeURIComponent(new URL(r.request().url()).pathname);
  if (existsSync(f) && statSync(f).isDirectory()) f += '/index.html';
  if (!f.startsWith(ROOT) || !existsSync(f)) return r.fulfill({ status: 404, body: '' });
  let body = readFileSync(f);
  for (const [file, code] of Object.entries(appends)) if (f.endsWith(`/${file}`)) body = `${body}\n;${code}`;
  if (facePatch && f.endsWith('/src/face_config.js')) body = `${body}\n;(function m(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) m(a[k], b[k]); else a[k] = b[k]; } })(FACE_RENDER, ${facePatch});`;
  r.fulfill({ status: 200, body, contentType: MIME[extname(f)] || 'application/octet-stream' });
});
await page.goto(`${HOST}/tools/closeup_lab.html?${query}`);
const ready = () => page.waitForFunction(() => window.__lab?.ready(), null, { timeout: 180000, polling: 50 });
const settle = async () => {
  await ready(); await page.waitForTimeout(500); await page.evaluate(() => window.__lab.pause());
  await page.waitForFunction(() => { const s = window.__lab.still?.(); return !s || s.done || !s.frames; }, null, { timeout: 300000, polling: 500 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
};
await ready(); await page.evaluate(() => window.__lab.ui('clear'));
if (specPath || Object.keys(set).length) {
  const spec = specPath ? JSON.parse(readFileSync(specPath, 'utf8')) : null;
  await page.evaluate(([sp, st]) => { if (Object.keys(st).length) window.__lab.set(st); if (sp) window.__lab.setSpec(sp.spec || sp); }, [spec, set]);
}

/** Mean sRGB (0..1, as linear means re-encoded per sample) of each patch's inner half and each cheek disc. */
const measure = () => page.evaluate(() => {
  const P = window.__lab.probe(), cv = document.getElementById('view'), c2 = document.createElement('canvas');
  c2.width = P.W; c2.height = P.H; const x = c2.getContext('2d'); x.drawImage(cv, 0, 0, P.W, P.H);
  const img = x.getImageData(0, 0, P.W, P.H).data, lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const mean = (cx, cy, r, disc) => {
    const s = [0, 0, 0]; let n = 0;
    for (let y = Math.round(cy - r); y <= Math.round(cy + r); y++) for (let X = Math.round(cx - r); X <= Math.round(cx + r); X++) {
      if (X < 0 || y < 0 || X >= P.W || y >= P.H || (disc && (X - cx) ** 2 + (y - cy) ** 2 > r * r)) continue;
      const i = (y * P.W + X) * 4; s[0] += lin(img[i]); s[1] += lin(img[i + 1]); s[2] += lin(img[i + 2]); n++;
    }
    return n ? s.map((v) => v / n) : null;
  };
  return { W: P.W, H: P.H, cardDirect: P.cardDirect, patches: P.patches.map((p) => ({ name: p.name, lin: mean(p.x, p.y, p.r * 0.5, false), r: p.r })), cheeks: P.cheeks.map((c) => ({ ...c, lin: mean(c.x, c.y, c.r * 0.8, true) })), spots: (P.spots || []).map((s) => ({ ...s, lin: mean(s.x, s.y, s.r, true) })) };
});

const out = {}, ps = cardPatches(), f1 = (v) => v.toFixed(1), lab3 = (c) => c.map(f1).join(' ');
const Y = (L) => { const f = (L + 16) / 116; return f ** 3 > 216 / 24389 ? f ** 3 : (116 * f - 16) / (24389 / 27); };
/** One rig: the card's scores (when it is in frame) and the cheeks. */
async function rigRead(rig, tag, verbose) {
  await page.evaluate((r) => window.__lab.set({ light: r }), rig); await settle();
  if (shots) await page.screenshot({ path: join(shots, `${tag}_${rig}.png`), timeout: 180000 });
  const m = await measure(), near = [...m.cheeks].sort((a, b) => a.dist - b.dist)[0];
  const cheeks = m.cheeks.map((c) => ({ side: c.side, lab: linToLab(c.lin), direct: m.cardDirect ? c.direct / m.cardDirect : null }));
  // the shadow: the darker of the cheeks' outer sides (the probe's side spots), whose hue tools and tests check too; the
  // nose tip and ears (the probe's spots; one far darker than the cheek is under hair and dropped)
  const sides = m.spots.filter((s) => s.lin && /^side/.test(s.name) && (!near || linToLab(s.lin)[0] > 0.4 * linToLab(near.lin)[0])).sort((a, b) => linToLab(a.lin)[0] - linToLab(b.lin)[0]);
  const far = sides.length ? { side: sides[0].name, lab: linToLab(sides[0].lin) } : null, spots = Object.fromEntries(m.spots.filter((s) => s.lin && (!near || linToLab(s.lin)[0] > 0.6 * linToLab(near.lin)[0])).map((s) => [s.name, { lab: linToLab(s.lin), at: [s.x / m.W, s.y / m.H, s.r / m.W].map((v) => Math.round(v * 1e4) / 1e4) }]));
  const o = { cheek: near && { side: near.side, lab: linToLab(near.lin), at: [near.x / m.W, near.y / m.H, near.r / m.W].map((v) => Math.round(v * 1e4) / 1e4) }, cheeks, shadow: far, spots };
  const hue = (l) => `h ${(Math.atan2(l[2], l[1]) * 180 / Math.PI).toFixed(0)}°`;
  const cheekTxt = (o.cheek ? `; near cheek (${o.cheek.side}) L*a*b* ${lab3(o.cheek.lab)} ${hue(o.cheek.lab)}` : '') + (far ? `; shadow (${far.side}) ${lab3(far.lab)} ${hue(far.lab)}` : '') + Object.entries(spots).filter(([k]) => !/^side/.test(k)).map(([k, s]) => `; ${k} ${lab3(s.lab)} ${hue(s.lab)}`).join('');
  if (m.patches.some((p) => !p.lin)) { console.log(`${tag} ${rig}: card out of frame${cheekTxt}`); return o; }
  const measured = m.patches.map((p) => ({ name: p.name, lab: linToLab(p.lin) })), sc = scoreCard(measured);
  // the exposure that would put the grey row (white excluded: it sits past the tone curve's knee) on its targets, as a
  // factor on this run's: geometric mean of want/got luminance (a grey card's metering)
  const grey = [19, 20, 21, 22, 23], meter = Math.exp(grey.reduce((s, i) => s + Math.log(Y(ps[i].reach[0]) / Y(measured[i].lab[0])), 0) / grey.length);
  // the white balance that would make the grey row neutral, as gains on this run's (luminance kept): a camera's custom white balance
  const sum = (f) => [0, 1, 2].map((c) => grey.slice(0, 4).reduce((a, i) => a + f(i)[c], 0));
  const want = sum((i) => labToLin(ps[i].reach)), got = sum((i) => labToLin(measured[i].lab)), g = want.map((w, c) => w / got[c]);
  const gy = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2], wb = g.map((x) => x / gy);
  Object.assign(o, { wb, median: sc.median, max: Math.max(...sc.dE.slice(0, 24)), neutral: sc.neutralMedian, skinMax: sc.skinMax, meter, patches: measured.map((p, i) => ({ ...p, dE: sc.dE[i] })) });
  console.log(`${tag} ${rig}: chart median dE ${f1(o.median)} (max ${f1(o.max)}), neutrals ${f1(o.neutral)}, skin max ${f1(o.skinMax)}, grey-row exposure x${meter.toFixed(3)}, white balance x[${wb.map((x) => x.toFixed(3)).join(', ')}]${cheekTxt}${cheeks.length > 1 ? `; cheeks ${cheeks.map((c) => `${c.side} ${lab3(c.lab)} (direct light x${c.direct.toFixed(2)} the card's)`).join(', ')}` : ''}`);
  if (verbose) for (const [i, p] of o.patches.entries()) console.log(`  ${p.name.padEnd(14)} got ${lab3(p.lab).padEnd(18)} want ${lab3(ps[i].reach).padEnd(18)} dE ${f1(p.dE)}`);
  return o;
}
const save = process.argv.includes('--save'), C = COLOUR_CARD.check;
async function looksRead(ids, rigList) { // each stock look as the lab's Looks sheet loads it (src/looks.js, designs/looks), on the face framing unless --query sets cam
  const res = {};
  for (const id of ids) {
    const L = LOOKS.find((l) => l.id === id), spec = JSON.parse(readFileSync(join(ROOT, 'designs/looks', `${id}.json`), 'utf8')).spec;
    const st = { body: L.body, sex: L.sex === 'female' ? 'f' : 'm', ...LAB.heads.view, outfit: 'casual', ...Object.fromEntries(new URLSearchParams(arg('query', ''))) };
    await page.evaluate(([s, sp]) => { window.__lab.set(s); window.__lab.setSpec(sp); }, [st, spec]);
    res[id] = {}; for (const rig of rigList) res[id][rig] = await rigRead(rig, id, false);
  }
  return res;
}
if (save) { // the record tests/colour_pipeline.test.mjs checks: every rig's card, the cheeks of C.looks under C.rig, and the settings they were made with
  const card = {}; for (const rig of Object.keys(LAB.lights)) card[rig] = await rigRead(rig, 'card', false);
  const looks = await looksRead(LOOKS.map((l) => l.id), [C.rig]);
  const r1 = (x) => Math.round(x * 100) / 100;
  const rec = {
    made: `node tools/colour_check.mjs --save${arg('query') ? ` --query "${arg('query')}"` : ''}`, judged: C.judged, rig: C.rig, // run with hair=off: the hair never covers the ears or the shadow side
    settings: { tone: LAB.techniques.tone.def, TONE, bias: LAB.exposure.bias, camera: Object.fromEntries(Object.entries(LAB.lights).map(([k, l]) => [k, { exp: l.exp ?? 1, wb: l.wb ?? [1, 1, 1] }])), wrap: FACE_RENDER.wrap, sss: FACE_RENDER.sss },
    card: Object.fromEntries(Object.entries(card).map(([k, o]) => [k, { median: r1(o.median), max: r1(o.max), neutral: r1(o.neutral), skinMax: r1(o.skinMax), skin: o.patches.slice(24).map((p) => p.lab.map(r1)) }])),
    cheeks: Object.fromEntries(Object.entries(looks).filter(([id]) => C.looks.includes(id)).map(([id, o]) => [id, o[C.rig].cheek.lab.map(r1)])),
    // every stock look: the lit cheek, the shadow side, the nose tip and the ears (COLOUR_CARD.check.hue)
    looks: Object.fromEntries(Object.entries(looks).map(([id, o]) => { const r = o[C.rig], L = (x) => x && x.lab.map(r1);
      return [id, { cheek: L(r.cheek), shadow: L(r.shadow), nose: L(r.spots.nose), ears: ['earL', 'earR'].map((k) => L(r.spots[k])).filter(Boolean) }]; })),
  };
  writeFileSync(join(ROOT, 'data/colour_check.json'), `${JSON.stringify(rec, null, 1)}\n`); console.log('wrote data/colour_check.json');
} else if (arg('looks')) Object.assign(out, await looksRead(arg('looks') === 'all' ? LOOKS.map((l) => l.id) : arg('looks').split(','), rigs));
else for (const rig of rigs) out[rig] = await rigRead(rig, 'card', !process.argv.includes('--brief'));
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(out, null, 1));
if (errors.length) console.log(`errors:\n${errors.slice(0, 5).join('\n')}`);
await browser.close();
