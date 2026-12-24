// node tools/castle_people/preview.mjs <out dir> [sheet ...]: contact sheets of the baked townsfolk and officers, headless.
//   sheets: near face levels army town strip:<kind>:<turn>:<clip>:<clip>...
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PREVIEW = {
  playwright: '/opt/node22/lib/node_modules/',
  types: { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream' },
  wait: 120000,
};
const pw = createRequire(PREVIEW.playwright)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const [out = 'shots', ...sheets] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', String(e.stack).slice(0, 600)));
page.on('console', (m) => { if (!/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
await page.route('http://lab.local/**', (r) => {
  const f = resolve(root, `.${decodeURIComponent(new URL(r.request().url()).pathname)}`);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  return r.fulfill({ status: 200, body: readFileSync(f), contentType: PREVIEW.types[extname(f)] || 'application/octet-stream' });
});
await page.goto('http://lab.local/tools/castle_people/preview.html');
await page.waitForFunction(() => window.ready, null, { timeout: PREVIEW.wait, polling: 200 });
for (const s of sheets.length ? sheets : ['near', 'face', 'levels', 'army', 'town']) {
  const [name, ...arg] = s.split(':');
  const url = await page.evaluate(([n, a]) => window.shot(n, n === 'army' || n === 'town' ? a[0] : a), [name, arg]);
  const file = `${out}/${s.replace(/:/g, '_')}.jpg`;
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(file);
}
await browser.close();
