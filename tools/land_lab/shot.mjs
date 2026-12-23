// node tools/land_lab/shot.mjs game,cliff --out /tmp/shots [--size 1400x900] [--parts land,water] [--t 2] [--tag before]
// Renders the land lab headlessly (software GL: times compare before with after, never a phone). No web server.
import { createRequire } from 'node:module'; import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs'; import { extname, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
const root = fileURLToPath(new URL('../../', import.meta.url)), a = process.argv.slice(2), opt = (k, d) => (a.includes(`--${k}`) ? a[a.indexOf(`--${k}`) + 1] : d);
const views = (a[0]?.startsWith('--') ? 'game' : a[0] || 'game').split(','), out = opt('out', '/tmp/land_lab'), [w, h] = opt('size', '1400x900').split('x'), tag = opt('tag', ''), t = +opt('t', 2); mkdirSync(out, { recursive: true });
const { chromium } = createRequire(join(execSync('npm root -g').toString().trim(), '/'))('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('ERROR', String(e.stack).slice(0, 900)); }); p.on('console', (m) => { const s = m.text(); if (/GPU stall|GL Driver/.test(s)) return; if (m.type() === 'error' || /not drawn/.test(s)) bad++; console.log(m.type(), s.slice(0, 1500)); });
await p.route('http://lab.local/**', (r) => { const f = join(root, decodeURIComponent(new URL(r.request().url()).pathname)); if (!existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }); });
await p.goto(`http://lab.local/tools/land_lab/index.html?w=${w}&h=${h}&parts=${opt('parts', 'land,water,trees')}`); await p.waitForFunction(() => window.ready, null, { timeout: 180000 });
for (const v of views) { const s = Date.now(), d = await p.evaluate(([v, t]) => window.shot(v, t), [v, t]), f = join(out, `${v}${tag && `_${tag}`}.jpg`); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log(f, Date.now() - s, 'ms', JSON.stringify(await p.evaluate(() => window.lab.info))); }
await b.close(); process.exit(bad ? 1 : 0);
