// The bodies clothes are cut on: node tools/clothes/dump_body.mjs -> tools/clothes/.drape_cache/body.json (read by build.py).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadFigureAssets, bodyFor } from '../../src/figures.js';
import { footballKit } from '../../kits/football/index.js';
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const a = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
const specs = { base:{}, heavy:{weight:1.2}, thin:{weight:-1}, short_f:{height:-1,gender:0}, tall:{height:1} };
const out = { bones: a.skeleton.bones.map(b=>b.name), parent: a.skeleton.bones.map(b=>b.parent?.isBone?b.parent.name:null), bodies:{} };
for (const [n,values] of Object.entries(specs)) { const b = bodyFor(a,{kind:'character',values}); const o={joints:Object.fromEntries(Object.entries(b.joints).map(([k,v])=>[k,v.toArray()])),meshes:{}};
 for (const m of ['body','body_lod1','body_lod2']) { const g=b.geos[m], si=g.attributes.skinIndex, sw=g.attributes.skinWeight, N=si.count, I=[],W=[]; for(let i=0;i<N;i++){I.push([si.getX(i),si.getY(i),si.getZ(i),si.getW(i)]);W.push([sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)]);}
  o.meshes[m]={pos:Array.from(g.attributes.position.array),idx:Array.from(g.index.array),...(n==='base'?{si:I.flat(),sw:W.flat()}:{})}; }
 out.bodies[n]=o; }
const dir = new URL('.drape_cache/', import.meta.url); await mkdir(dir, { recursive: true }); await writeFile(new URL('body.json', dir),JSON.stringify(out));
