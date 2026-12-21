// Headless stills and a render-cost number for the asset lab (tools/asset_lab.html), with no local web server:
// Playwright answers every request from the repo.
//   node scripts/asset_lab_shot.mjs --item lava [--out <dir>] [--size 512 | --phone | --landscape] [--t 1.5] [--device phone] [--look tomb|engine] [--cost]
// Writes <out>/<item>_<i>_<view name>.png for every view the item declares (each at its own t, or --t).
// --cost: renders the first view SHOT.costFrames times, forcing the GPU to finish each frame, and prints the mean ms.
// That number comes from SwiftShader (software GL on this machine's CPU): use it to compare items and catch
// regressions, never as a phone number (a software rasterizer can rank items differently from a phone GPU).
// Phone frame times come from the lab's own meter on the phone. After the stills it calls the item's dispose() and
// prints what the renderer still holds. Exits 1 if the page logged an error.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHOT = { host: 'http://lab.local', size: 512, phone: [430, 932], // --phone: iPhone 14 Plus portrait, CSS px
  t: 1.5, costFrames: 60, costWarmup: 10, timeout: 120000 };
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream' };
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const item = arg('item'), out = arg('out', '/tmp/asset_lab'), size = +arg('size', SHOT.size), [vw, vh] = process.argv.includes('--phone') ? SHOT.phone : process.argv.includes('--landscape') ? [SHOT.phone[1], SHOT.phone[0]] : [size, size], tArg = arg('t'), device = arg('device', 'phone'), look = arg('look', 'tomb');
if (!item) { console.error('usage: --item <key>'); process.exit(2); }
mkdirSync(out, { recursive: true });

const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = []; let failed = false;
async function open(query) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', (e) => { failed = true; errors.push(String(e).slice(0, 300)); });
  page.on('console', (m) => { if (/GPU stall due to ReadPixels/.test(m.text())) return; /* our own --cost readback */ if (m.type() === 'error') failed = true; if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  await page.route(`${SHOT.host}/**`, (r) => {
    let f = ROOT + decodeURIComponent(new URL(r.request().url()).pathname);
    if (existsSync(f) && statSync(f).isDirectory()) f += '/index.html';
    if (!f.startsWith(ROOT) || !existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' });
  });
  await page.goto(`${SHOT.host}/tools/asset_lab.html?${query}`);
  await page.waitForFunction(() => window.__assetLab?.ready(), null, { timeout: SHOT.timeout, polling: 50 });
  return page;
}

const first = await open(`item=${item}&t=0&ui=clear&device=${device}&look=${look}`);
const views = await first.evaluate(() => window.__assetLab.views()); // [{ name, t }]
await first.close();
for (let i = 0; i < views.length; i++) {
  const t = tArg !== undefined ? +tArg : views[i].t ?? SHOT.t; // a view may carry its own moment (e.g. mid-burst)
  const page = await open(`item=${item}&view=${i}&t=${t}&ui=clear&device=${device}&look=${look}`);
  const f = join(out, `${item}_${i}_${views[i].name.replace(/\W+/g, '_')}.png`);
  await page.screenshot({ path: f }); console.log(`wrote ${f}`);
  if (i === views.length - 1) { const left = await page.evaluate(() => window.__assetLab.dispose()); console.log(`after dispose() the renderer still holds ${left.geometries} geometries, ${left.textures} textures`); }
  await page.close();
}

if (process.argv.includes('--cost')) {
  const page = await open(`item=${item}&t=0&ui=clear&device=${device}&look=${look}`);
  const ms = await page.evaluate(([n, w]) => {
    const L = window.__assetLab, gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4);
    const one = (t) => { L.renderAt(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let i = 0; i < w; i++) one(i / 60);
    const t0 = performance.now(); for (let i = 0; i < n; i++) one((w + i) / 60);
    return (performance.now() - t0) / n;
  }, [SHOT.costFrames, SHOT.costWarmup]);
  const info = await page.evaluate(() => window.__assetLab.info());
  console.log(`cost ${item}: ${ms.toFixed(2)} ms/frame in SwiftShader at ${vw}x${vh}px (${info}); not a phone number`);
  await page.close();
}
if (errors.length) console.log(`page errors/warnings:\n${[...new Set(errors)].slice(0, 8).join('\n')}`);
await browser.close();
if (failed) process.exit(1);
