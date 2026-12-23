// Make a gallery folder ready to publish as split files, and look at it:
//   node tools/gallery/build.mjs --list tools/gallery/lists/<name>.js --title "0.0.08 PL" --out <folder outside the repo>
//     [--sum "one line under the title"] [--only a,b] [--views 0,120,240]   (views: also write <out>_shots/<id>.png to look at)
// Opens every item headlessly, saves a small picture of it, records every file the page asked for and copies exactly
// those. Fails if an item throws, a file is missing, or an item leaves something on the GPU after it closes.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { extname, resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GALLERY = { host: 'http://gallery.local', size: 640, thumb: 320, quality: 0.86, timeout: 180000 };
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };
const list = arg('list'), title = arg('title', 'Gallery'), out = arg('out'), only = arg('only')?.split(','), views = arg('views')?.split(',').map(Number);
if (!list || !out || !relative(ROOT, resolve(out)).startsWith('..')) { console.error('usage: --list <module> --out <folder outside the repo> [--title] [--sum] [--only] [--views]'); process.exit(2); }
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'thumbs'), { recursive: true }); if (views) mkdirSync(`${out}_shots`, { recursive: true });

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), template = readFileSync(join(ROOT, 'tools/gallery/page.html'), 'utf8');
const page = (thumbs, sum = '') => template.replaceAll('{{title}}', esc(title)).replaceAll('{{list}}', relative(ROOT, resolve(list))).replaceAll('{{sum}}', esc(sum)).replaceAll('{{thumbs}}', JSON.stringify(thumbs)).replaceAll('{{search}}', esc(`A gallery of 3D models: scroll the pictures, tap one to see it full size, turn it with a finger and pinch to zoom. ${sum}`));
// 'three/...' is node_modules/three, so the published folder has no node_modules in it
const onDisk = (p) => (p.startsWith('/three/') ? join(ROOT, 'node_modules', p) : join(ROOT, p));
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = createRequire('/opt/npm-tools/node_modules/')('playwright'); }
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), tab = await browser.newPage({ viewport: { width: GALLERY.size, height: GALLERY.size } }), used = new Set(); let failed = 0;
tab.on('pageerror', (e) => { failed++; console.log('page error', String(e).slice(0, 400)); }); tab.on('console', (m) => { if (m.type() === 'error') { failed++; console.log(m.text().slice(0, 400)); } });
await tab.route(`${GALLERY.host}/**`, (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname); if (p === '/') return r.fulfill({ status: 200, body: page([]), contentType: 'text/html' }); if (p === '/favicon.ico') return r.fulfill({ status: 204, body: '' });
  const f = onDisk(p); if (!f.startsWith(ROOT) || !existsSync(f)) { failed++; console.log('missing', p); return r.fulfill({ status: 404, body: '' }); }
  used.add(p); return r.fulfill({ status: 200, body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' });
});
await tab.goto(`${GALLERY.host}/`); await tab.waitForFunction(() => window.__viewer, null, { timeout: GALLERY.timeout });
await tab.addStyleTag({ content: '#bar, #foot, #wait { display: none !important; }' });
const ids = (await tab.evaluate(() => window.__viewer.ids())).filter((i) => !only || only.includes(i)), made = [];
for (const id of ids) {
  const info = await tab.evaluate((i) => window.__viewer.shot(i), id); if (!info) { failed++; console.log(`${id}: did not open`); continue; }
  const png = await tab.screenshot({ type: 'png' }), webp = await tab.evaluate(async ([b, n, q]) => { const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob()), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, n, n); return c.toDataURL('image/webp', q).split(',')[1]; }, [png.toString('base64'), GALLERY.thumb, GALLERY.quality]);
  writeFileSync(join(out, 'thumbs', `${id}.webp`), Buffer.from(webp, 'base64')); made.push(id); console.log(`${id} ${info.triangles} triangles with the floor, ${info.calls} draws, ${info.geometries} geometries and ${info.textures} textures held`);
  for (const az of views ?? []) { await tab.evaluate(([i, a]) => window.__viewer.shot(i, { az: a }), [id, az]); await tab.screenshot({ path: join(`${out}_shots`, `${id}_${az}.png`) }); }
}
await browser.close();
let bytes = 0; for (const p of used) { const to = join(out, p); mkdirSync(dirname(to), { recursive: true }); copyFileSync(onDisk(p), to); bytes += statSync(to).size; }
writeFileSync(join(out, 'index.html'), page(made, arg('sum', `${made.length} items. Tap one to see it full size.`)));
console.log(`${made.length} items, ${used.size} files, ${(bytes / 1e6).toFixed(1)} MB in ${out}${failed ? `; ${failed} problems` : ''}`); if (failed) process.exit(1);
