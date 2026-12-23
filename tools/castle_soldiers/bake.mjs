// node tools/castle_soldiers/bake.mjs -> assets/army.json + assets/army.bin, what a game loads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { bakeArmy } from './army.mjs';

const t = Date.now(), dir = new URL('../../kits/castle/soldiers/assets/', import.meta.url);
const { json, bin, meshes } = await bakeArmy();
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('army.json', dir), `${JSON.stringify(json)}\n`);
writeFileSync(new URL('army.bin', dir), bin);
for (const [k, l] of Object.entries(meshes)) console.log(k, 'triangles', l.map((m) => m.tris.length).join(' / '), 'verts', l.map((m) => m.verts.length).join(' / '));
console.log('frames', json.frames, 'bin', bin.byteLength, 'bytes', ((Date.now() - t) / 1000).toFixed(1), 's');
