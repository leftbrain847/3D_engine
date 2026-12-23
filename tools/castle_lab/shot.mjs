// Pictures of the castle kit with no web server: node tools/castle_lab/shot.mjs <set> <scene,scene|all> [--level 0,1,2] [--out dir] [--w 900 --h 700] [--tex 256]
// Writes <out>/<set>_<scene>_l<level>.jpg and prints triangles, draw calls and shaders. Write pictures outside the repo.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), HOST = 'http://lab.local', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, [, , set, which = 'all'] = process.argv, out = arg('out', '/tmp/castle_shots'); mkdirSync(out, { recursive: true });
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), w = arg('w', '900'), h = arg('h', '700'), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.error('page error:', String(e.stack).slice(0, 600))); p.on('console', (m) => { if (/error|warn/.test(m.type()) && !/GPU stall|GL Driver|favicon/.test(m.text())) console.error(m.type(), m.text().slice(0, 1200)); });
await p.route(`${HOST}/**`, (r) => { let f = ROOT + decodeURIComponent(new URL(r.request().url()).pathname); if (existsSync(f) && statSync(f).isDirectory()) f += '/index.html'; if (!f.startsWith(ROOT) || !existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' }); });
await p.goto(`${HOST}/tools/castle_lab/index.html?w=${w}&h=${h}&tex=${arg('tex', '256')}`); await p.waitForFunction(() => window.ready, null, { timeout: 120000, polling: 100 });
const names = which === 'all' ? await p.evaluate(async (s) => Object.keys((await import(`./${s}.js`)).scenes), set) : which.split(',');
for (const n of names) for (const l of arg('level', '0').split(',')) { const d = await p.evaluate(([s, k, v]) => window.shot(s, k, v), [set, n, +l]), f = `${out}/${set}_${n}_l${l}.jpg`; writeFileSync(f, Buffer.from(d.url.split(',')[1], 'base64')); console.log(f, `${d.triangles} triangles, ${d.calls} calls, ${d.programs} shaders`); }
await b.close();
