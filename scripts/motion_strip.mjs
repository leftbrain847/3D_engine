// Film strips of the motion gallery (tools/motion_gallery.html), with no local web server: Playwright answers every
// request from the repo. One row per camera, n moments across.
//   node scripts/motion_strip.mjs --out dir --action move --speed 4.6 [--n 8] [--cams side,front] [--w 200] [--h 380]
//     [--body heavy] [--outfit field] [--span 0.7] [--from 2] [--params '{"target":[0,1,0.4]}']
//   node scripts/motion_strip.mjs --out dir --jobs jobs.json      [{ action, speed, cams, ..., file }]: one page for all
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), HOST = 'http://lab.local';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, num = (k) => (arg(k) == null ? undefined : +arg(k));
const out = arg('out', '/tmp/motion_strips'); mkdirSync(out, { recursive: true });
const jobs = arg('jobs') ? JSON.parse(readFileSync(arg('jobs'), 'utf8')) : [{ action: arg('action', 'stand'), speed: num('speed'), n: num('n'), cams: arg('cams')?.split(','), w: num('w'), h: num('h'), body: arg('body'), outfit: arg('outfit'), span: num('span'), from: num('from'), params: arg('params') ? JSON.parse(arg('params')) : undefined, file: arg('file') }];
const req = createRequire(import.meta.url); let pw;
for (const at of [null, '/opt/node22/lib/node_modules/', `${process.env.HOME}/.npm-global/lib/node_modules/`, '/home/claude/.npm-global/lib/node_modules/']) { try { pw = (at ? createRequire(at) : req)('playwright'); break; } catch { /* next place */ } }
if (!pw) { console.error('playwright is not installed'); process.exit(2); }
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } }), errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 600))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
await page.route(`${HOST}/**`, (r) => { const f = ROOT + decodeURIComponent(new URL(r.request().url()).pathname); if (!f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' }); });
await page.goto(`${HOST}/tools/motion_gallery.html?strip${arg('query') ? `&${arg('query')}` : ''}`);
await page.waitForFunction(() => window.__ready, null, { timeout: 180000 }).catch((e) => { console.error(errors.join('\n')); throw e; });
for (const j of jobs) {
  const url = await page.evaluate(async (o) => { await window.__strip(o); return document.getElementById('view').toDataURL('image/jpeg', 0.92); }, j);
  const f = join(out, j.file || `${j.action}${j.speed != null ? `_${j.speed}` : ''}.jpg`); writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(`wrote ${f}`);
}
await browser.close(); if (errors.length) { console.error(errors.slice(0, 5).join('\n')); process.exit(1); }
