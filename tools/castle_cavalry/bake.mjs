// node tools/castle_cavalry/bake.mjs -> assets/cavalry.json + assets/cavalry.bin, what a game loads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { bakeCavalry } from './army.mjs';

const t = Date.now(), dir = new URL('../../kits/castle/soldiers/cavalry/assets/', import.meta.url);
const { json, bin, meshes } = await bakeCavalry();
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('cavalry.json', dir), `${JSON.stringify(json)}\n`);
writeFileSync(new URL('cavalry.bin', dir), bin);
console.log('cavalry triangles', meshes.map((m) => m.tris.length).join(' / '), 'verts', meshes.map((m) => m.verts.length).join(' / '));
console.log('bones', json.bones.length, 'frames', json.frames, 'bin', bin.byteLength, 'bytes', ((Date.now() - t) / 1000).toFixed(1), 's');
