// Stills of base kit items for looking at them, with no web server (Playwright answers from the repo):
//   node scripts/base_gallery_shot.mjs --set kitchen | --items a,b [--out <dir>] [--phone] [--size 420] [--light day|evening|lamp]
// Writes <out>/<item>.png: near front, near back, 3x close, at game distance, then the middle and far detail levels at the
// distance where each takes over. Software GL: never a phone speed.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseLodDistances } from '../kits/base_1920s/index.js';

const SHOT = { host: 'http://gallery.local', size: 420, game: 6 }; // game: metres from the camera in play
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' }, out = arg('out', '/tmp/base_gallery'), size = +arg('size', SHOT.size), light = arg('light', 'day'); mkdirSync(out, { recursive: true });
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/npm-tools/node_modules/')('playwright'); }
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: size, height: size } }); let failed = false;
page.on('pageerror', (e) => { failed = true; console.log('error', String(e).slice(0, 400)); }); page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.log(m.text().slice(0, 400)); } });
await page.route(`${SHOT.host}/**`, (r) => { const f = join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!f.startsWith(ROOT) || !existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' }); });
const items = arg('items')?.split(','), first = items?.[0]; await page.goto(`${SHOT.host}/tools/base_gallery.html?clear=1&phone=${process.argv.includes('--phone') ? 1 : 0}${first ? `&item=${first}` : ''}`); await page.waitForFunction(() => window.__gallery?.ready(), null, { timeout: 120000, polling: 50 });
const meta = await page.evaluate(() => window.__gallery.items), list = items ?? Object.keys(meta).filter((n) => meta[n].set === arg('set') && !meta[n].partOf);
const sheet = await browser.newPage({ viewport: { width: size * 3, height: size * 2 } });
for (const n of list) {
  await page.evaluate((k) => window.__gallery.show(k), n); const D = baseLodDistances(meta[n].size), views = [{ az: 28, el: 14 }, { az: 205, el: 24 }, { az: -20, el: 10, zoom: 2.6 }, { az: 35, el: 16, distance: SHOT.game }, { az: 28, el: 14, lod: 1, distance: D[1] }, { az: 28, el: 14, lod: 2, distance: D[2] }], shots = [];
  for (const v of views) { const info = await page.evaluate((o) => window.__gallery.still(o), { ...v, light }); shots.push(`data:image/png;base64,${(await page.screenshot()).toString('base64')}`); if (v === views[0]) console.log(n, JSON.stringify(info)); }
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,${size}px)">${shots.map((s) => `<img src="${s}" style="display:block">`).join('')}`); await sheet.screenshot({ path: join(out, `${n}.png`) });
}
await browser.close(); if (failed) process.exit(1);
