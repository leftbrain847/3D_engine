// Render the close-up lab headlessly, with no local web server: Playwright answers every request from the repo.
// node .claude/skills/lab-render/render.mjs --out shot.png [--query "cam=face&outfit=none"] [--spec design.json]
//   [--set '{"orbit":30}'] [--size 640] [--time] [--frame N (pause on motion frame N)] [--ui (keep the panels)]
// Add still=off to --query for a quick single frame (the lab otherwise averages 16 frames while paused).
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const HOST = 'http://lab.local';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out', 'lab.png'), size = +arg('size', 640), query = arg('query', 'ui=clear'), specPath = arg('spec'), set = JSON.parse(arg('set', '{}'));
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
  r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' });
});
const spec = specPath ? JSON.parse(readFileSync(specPath, 'utf8')) : null;
// a spec is set before load, so the first build is that design (and --time measures loading it)
if (spec) await page.addInitScript((sp) => { globalThis.__labSpec = sp; }, spec.spec || spec);
const t0 = Date.now();
await page.goto(`${HOST}/tools/closeup_lab.html?${query}`);
const ready = () => page.waitForFunction(() => window.__lab?.ready(), null, { timeout: 180000, polling: 50 });
await ready().catch((e) => { console.error(errors.join('\n')); throw e; });
if (!process.argv.includes('--ui')) await page.evaluate(() => window.__lab.ui('clear'));
const loadMs = Date.now() - t0;
if (Object.keys(set).length) {
  await page.evaluate((st) => window.__lab.set(st), set);
  await ready();
}
if (process.argv.includes('--time')) console.log(`ready in ${loadMs} ms
load ms ${JSON.stringify(await page.evaluate(() => window.__lab.phone().load))}`);
const frameAt = arg('frame'); // --frame N: pause on motion frame N (a repeatable pose for before/after)
if (frameAt != null) await page.evaluate((f) => { window.__lab.pause(); window.__lab.frame(f); }, +frameAt);
else { await page.waitForTimeout(900); await page.evaluate(() => window.__lab.pause()); }
// the lab averages jittered frames while paused (still-frame accumulation): wait for the final frame
await page.waitForFunction(() => { const s = window.__lab.still?.(); return !s || s.done || !s.frames; }, null, { timeout: 300000, polling: 500 });
await page.screenshot({ path: out, timeout: 180000 });
console.log(errors.length ? `wrote ${out}; errors:\n${errors.slice(0, 5).join('\n')}` : `wrote ${out}`);
await browser.close();
