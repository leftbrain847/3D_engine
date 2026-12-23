// node tools/castle_people/bake.mjs -> kits/castle/soldiers/people/assets/people.json + people.bin, what a game loads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { bakePeople } from './people.mjs';

const t = Date.now(), dir = new URL('../../kits/castle/soldiers/people/assets/', import.meta.url);
const { json, bin, meshes } = await bakePeople();
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('people.json', dir), `${JSON.stringify(json)}\n`);
writeFileSync(new URL('people.bin', dir), bin);
for (const [k, l] of Object.entries(meshes)) console.log(k, 'triangles', l.map((m) => m.tris.length).join(' / '), 'verts', l.map((m) => m.verts.length).join(' / '));
console.log('frames', json.frames, Object.entries(json.clips).map(([n, c]) => `${n}:${c.frames}`).join(' '), 'bin', bin.byteLength, 'bytes', ((Date.now() - t) / 1000).toFixed(1), 's');
