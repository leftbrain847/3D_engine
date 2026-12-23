// Pictures of the siege kit with no web server: node tools/beast_shot.mjs <views.json> <out folder>
// views.json: { "name": { items, cam, look, fov, span, w, h } } (see tools/beast_lab.js). A third argument opens another bench:
// any page with window.ready and window.shot(view) -> { url, info } (tools/beast_fx_lab.html).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), HOST = 'http://lab.local', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const [views, out, pageName = 'tools/beast_lab.html'] = process.argv.slice(2); if (!views || !out) { console.error('usage: node tools/beast_shot.mjs <views.json> <out folder> [page]'); process.exit(1); } mkdirSync(out, { recursive: true });
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage(); let bad = 0;
page.on('pageerror', (e) => { bad++; console.error(String(e.stack).slice(0, 900)); }); page.on('console', (m) => { if (m.type() === 'error' || /shader|warn/i.test(m.text()) && !/GPU stall|GL Driver/.test(m.text())) console.error(m.text().slice(0, 1500)); });
await page.route(`${HOST}/**`, (r) => { const f = ROOT + decodeURIComponent(new URL(r.request().url()).pathname); if (!f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' }); });
await page.goto(`${HOST}/${pageName}`); await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const [n, v] of Object.entries(JSON.parse(readFileSync(views, 'utf8')))) { const { url, info } = await page.evaluate((q) => window.shot(q), v); writeFileSync(join(out, `${n}.jpg`), Buffer.from(url.split(',')[1], 'base64')); console.log(n, JSON.stringify(info)); }
await browser.close(); process.exit(bad ? 1 : 0);
