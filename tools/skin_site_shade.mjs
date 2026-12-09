// The body's rest positions, uvs and skin-region weights, with the face shader's site masks and shade settings, as
// JSON for tools/skin_site_shade.py (which reads the texture). node tools/skin_site_shade.mjs > body.json
import { readFile } from 'node:fs/promises';
import { readFigureAssets, prepareSkinRegions } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { FACE_RENDER } from '../src/face_config.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const a = prepareSkinRegions(await readFigureAssets({ body: footballKit.figures.body, read, textures: false }));
const g = a.meshes.body.geometry;
const arr = (at) => { const o = []; for (let i = 0; i < at.count; i++) for (let k = 0; k < at.itemSize; k++) o.push([at.getX, at.getY, at.getZ, at.getW][k].call(at, i)); return o; };
process.stdout.write(JSON.stringify({
  index: g.index ? Array.from(g.index.array) : null, p: arr(g.attributes.frest), uv: arr(g.attributes.uv), A: arr(g.attributes.skRegA), B: arr(g.attributes.skRegB),
  eyeY: FACE_RENDER.at.eye[1], meanL: FACE_RENDER.meanL, shade: FACE_RENDER.shade, detailMix: FACE_RENDER.detailMix, sites: FACE_RENDER.sites, regions: FACE_RENDER.regions,
}));
