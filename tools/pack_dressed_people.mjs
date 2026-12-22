#!/usr/bin/env node
// Packs world_builder's Boomtown cast (public/street/people: MakeHuman CC0 bodies and clothes on the engine's own
// cmu_mb rig) for phones: one skinned mesh, one texture atlas and one draw call a person, plus loose hair pieces for the
// engine's own bodies. Skin that clothes cover is dropped, every part is simplified to a triangle budget, and the clips
// stay behind (the engine's motion library drives these people by bone name).
//   PACK_MODULES=<dir with node_modules> node tools/pack_dressed_people.mjs <world_builder checkout>
// The packing tools (@gltf-transform/core, @gltf-transform/extensions, meshoptimizer, sharp) are not dependencies of this
// repo: they come from PACK_MODULES. Output: kits/people_1924/assets/<name>.glb, <name>.webp, hair_<style>.glb, .webp.
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';

export const PACK = {
  people: ['broker', 'dandy', 'clerk', 'henry', 'jake', 'otis', 'walter', 'hattie', 'daisy', 'clara'],
  hair: { crop: 'henry', bob: 'mae', bun: 'ruth', capped: 'dandy' }, // style -> whose hair (dandy's was cut to go under a hat; the others are whole)
  atlas: 1024, quality: 78,
  // part -> its square in the atlas [x, y, size] and its triangle budget
  parts: { body: [0, 0, 512, 2600], suit: [512, 0, 512, 2200], shirt: [0, 512, 256, 700], hair: [256, 512, 256, 800], hat: [512, 512, 256, 500], shoes: [768, 512, 256, 500], eyes: [0, 768, 128, 172], brows: [128, 768, 128, 120] },
  keepRings: 2, // rings of covered skin kept past a collar or cuff
  hairTris: 1100, hairTex: 256, error: 0.03,
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'kits/people_1924/assets');
const src = resolve(process.argv[2] ?? '../leftbrain847/world_builder');
const req = createRequire(join(resolve(process.env.PACK_MODULES ?? '.'), 'x.js'));
const { NodeIO, Document } = req('@gltf-transform/core'), { ALL_EXTENSIONS, KHRMeshQuantization } = req('@gltf-transform/extensions');
const { MeshoptSimplifier } = req('meshoptimizer'), sharp = req('sharp');
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
mkdirSync(out, { recursive: true });

const arr = (prim, sem) => { const a = prim.getAttribute(sem); if (!a) return null; const n = a.getCount(), k = a.getElementSize(), o = new Float32Array(n * k), e = []; for (let i = 0; i < n; i++) { a.getElement(i, e); for (let j = 0; j < k; j++) o[i * k + j] = e[j]; } return o; };

/** A named part as plain arrays in rest metres, or null. */
function part(doc, name) {
  const node = doc.getRoot().listNodes().find((n) => n.getName() === name && n.getMesh()); if (!node) return null;
  const prim = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix();
  const pos = arr(prim, 'POSITION'), nor = arr(prim, 'NORMAL'), uv = arr(prim, 'TEXCOORD_0'), j = arr(prim, 'JOINTS_0'), w = arr(prim, 'WEIGHTS_0'), sh = arr(prim, '_SHRINK');
  // a quantized skinned mesh carries its dequantizing matrix in the inverse binds; bind space: jointWorld * inverseBind * p at rest
  const skin = node.getSkin(), J = skin.listJoints(), ib = skin.getInverseBindMatrices(), e = [], B = J.map((jn, i) => { ib.getElement(i, e); return mul(jn.getWorldMatrix(), e.slice()); });
  void m;
  for (let i = 0; i < pos.length / 3; i++) { const M = B[j[i * 4]]; const p = xf(M, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1), q = xf(M, nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], 0), l = Math.hypot(...q) || 1; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[k]; nor[i * 3 + k] = q[k] / l; } }
  const mat = prim.getMaterial(), tex = mat.getBaseColorTexture();
  return { name, pos, nor, uv, j, w, sh, idx: Uint32Array.from(prim.getIndices().getArray()), tex: tex?.getImage(), tint: mat.getBaseColorFactor(), joints: J };
}
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
const xf = (m, x, y, z, w) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w);

/** Drop skin that clothes cover (its _SHRINK is above 0), keeping a few rings past the edge, and sink what stays. */
function cover(p) {
  if (!p.sh) return;
  const n = p.pos.length / 3, hid = new Float32Array(n); for (let i = 0; i < n; i++) hid[i] = Math.max(p.sh[i * 4], p.sh[i * 4 + 1], p.sh[i * 4 + 2]);
  const key = new Map(), weld = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((a) => Math.round(p.pos[i * 3 + a] * 1e4)).join(); if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
  let show = new Uint8Array(n); for (let i = 0; i < n; i++) if (hid[i] <= 0) show[weld[i]] = 1;
  for (let r = 0; r < PACK.keepRings; r++) { const nx = show.slice(); for (let t = 0; t < p.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => weld[p.idx[t + k]]); if (show[a] || show[b] || show[c]) nx[a] = nx[b] = nx[c] = 1; } show = nx; }
  const keep = []; for (let t = 0; t < p.idx.length; t += 3) if ([0, 1, 2].every((k) => show[weld[p.idx[t + k]]])) keep.push(p.idx[t], p.idx[t + 1], p.idx[t + 2]);
  p.idx = Uint32Array.from(keep);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) p.pos[i * 3 + k] -= p.nor[i * 3 + k] * hid[i] * 0.04;
}
function simplify(p, tris) {
  const want = Math.min(p.idx.length, tris * 3);
  const at = new Float32Array((p.pos.length / 3) * 5); for (let i = 0; i < p.pos.length / 3; i++) { at.set(p.nor.subarray(i * 3, i * 3 + 3), i * 5); at.set(p.uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
  let [ix] = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, at, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, want, PACK.error, []);
  if (ix.length > want * 1.25) [ix] = MeshoptSimplifier.simplifySloppy ? [MeshoptSimplifier.simplify(p.idx, p.pos, 3, want, 0.2, [])[0]] : [ix];
  p.idx = ix;
}
/** Keep only used vertices. */
function compact(p) {
  const map = new Map(), idx = []; for (const i of p.idx) { if (!map.has(i)) map.set(i, map.size); idx.push(map.get(i)); }
  const take = (a, k) => { const o = new Float32Array(map.size * k); for (const [i, n] of map) o.set(a.subarray(i * k, i * k + k), n * k); return o; };
  return { ...p, idx: Uint32Array.from(idx), pos: take(p.pos, 3), nor: take(p.nor, 3), uv: take(p.uv, 2), j: take(p.j, 4), w: take(p.w, 4) };
}
const q8 = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127);

/** Write parts as one GLB: float positions, byte normals (4 wide), 16-bit uvs, byte joints and weights, on a copy of the rig. */
async function write(file, parts, rig) {
  const d = new Document(), buf = d.createBuffer(); d.createExtension(KHRMeshQuantization).setRequired(true);
  let nv = 0, ni = 0; for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 3), uv = new Uint16Array(nv * 2), J = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let v = 0, t = 0;
  for (const p of parts) {
    const n = p.pos.length / 3; pos.set(p.pos, v * 3);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) nor[(v + i) * 3 + k] = q8(p.nor[i * 3 + k]);
      for (let k = 0; k < 2; k++) uv[(v + i) * 2 + k] = Math.round(p.uv[i * 2 + k] * 65535);
      let s = 0, best = 0; for (let k = 0; k < 4; k++) { const w = Math.round(p.w[i * 4 + k] * 255); W[(v + i) * 4 + k] = w; J[(v + i) * 4 + k] = p.j[i * 4 + k]; s += w; if (w > W[(v + i) * 4 + best]) best = k; }
      W[(v + i) * 4 + best] += 255 - s;
    }
    for (let i = 0; i < p.idx.length; i++) idx[t + i] = p.idx[i] + v; v += n; t += p.idx.length;
  }
  const A = (a, type, norm = false) => d.createAccessor().setArray(a).setType(type).setNormalized(norm).setBuffer(buf);
  const prim = d.createPrimitive().setIndices(A(idx, 'SCALAR')).setAttribute('POSITION', A(pos, 'VEC3')).setAttribute('NORMAL', A(nor, 'VEC3', true)).setAttribute('TEXCOORD_0', A(uv, 'VEC2', true)).setAttribute('JOINTS_0', A(J, 'VEC4')).setAttribute('WEIGHTS_0', A(W, 'VEC4', true));
  // the rig at rest, joint order as the source's; inverse binds are the inverses of the joints' rest matrices
  const nodes = new Map(rig.map((n) => [n, d.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale())]));
  const scene = d.createScene('scene'), skin = d.createSkin('skin'), ib = new Float32Array(rig.length * 16);
  for (const n of rig) { const pr = n.getParentNode(); if (pr && nodes.has(pr)) nodes.get(pr).addChild(nodes.get(n)); else scene.addChild(nodes.get(n)); }
  rig.forEach((n, i) => { skin.addJoint(nodes.get(n)); ib.set(invert(nodes.get(n).getWorldMatrix()), i * 16); });
  skin.setInverseBindMatrices(A(ib, 'MAT4'));
  scene.addChild(d.createNode('person').setMesh(d.createMesh('person').addPrimitive(prim)).setSkin(skin));
  const bin = await io.writeBinary(d); writeFileSync(file, bin); return { tris: ni / 3, verts: nv, kb: Math.round(bin.length / 1024) };
}
function invert(m) { const inv = new Array(16), a = m; const s0 = a[0] * a[5] - a[1] * a[4], s1 = a[0] * a[6] - a[2] * a[4], s2 = a[0] * a[7] - a[3] * a[4], s3 = a[1] * a[6] - a[2] * a[5], s4 = a[1] * a[7] - a[3] * a[5], s5 = a[2] * a[7] - a[3] * a[6], c5 = a[10] * a[15] - a[11] * a[14], c4 = a[9] * a[15] - a[11] * a[13], c3 = a[9] * a[14] - a[10] * a[13], c2 = a[8] * a[15] - a[11] * a[12], c1 = a[8] * a[14] - a[10] * a[12], c0 = a[8] * a[13] - a[9] * a[12], det = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
  inv[0] = (a[5] * c5 - a[6] * c4 + a[7] * c3) * det; inv[1] = (-a[1] * c5 + a[2] * c4 - a[3] * c3) * det; inv[2] = (a[13] * s5 - a[14] * s4 + a[15] * s3) * det; inv[3] = (-a[9] * s5 + a[10] * s4 - a[11] * s3) * det;
  inv[4] = (-a[4] * c5 + a[6] * c2 - a[7] * c1) * det; inv[5] = (a[0] * c5 - a[2] * c2 + a[3] * c1) * det; inv[6] = (-a[12] * s5 + a[14] * s2 - a[15] * s1) * det; inv[7] = (a[8] * s5 - a[10] * s2 + a[11] * s1) * det;
  inv[8] = (a[4] * c4 - a[5] * c2 + a[7] * c0) * det; inv[9] = (-a[0] * c4 + a[1] * c2 - a[3] * c0) * det; inv[10] = (a[12] * s4 - a[13] * s2 + a[15] * s0) * det; inv[11] = (-a[8] * s4 + a[9] * s2 - a[11] * s0) * det;
  inv[12] = (-a[4] * c3 + a[5] * c1 - a[6] * c0) * det; inv[13] = (a[0] * c3 - a[1] * c1 + a[2] * c0) * det; inv[14] = (-a[12] * s3 + a[13] * s1 - a[14] * s0) * det; inv[15] = (a[8] * s3 - a[9] * s1 + a[10] * s0) * det; return inv; }
/** Fold uvs into 0..1 (garments whose map repeats): returns how many triangles crossed a tile edge (their uvs clamp). */
function foldUv(p) {
  let far = 0; for (let t = 0; t < p.idx.length; t += 3) { const c = [0, 1].map((k) => Math.floor((p.uv[p.idx[t] * 2 + k] + p.uv[p.idx[t + 1] * 2 + k] + p.uv[p.idx[t + 2] * 2 + k]) / 3)); if (c[0] || c[1]) far++; }
  for (let i = 0; i < p.uv.length; i++) { const u = p.uv[i]; if (u < 0 || u > 1) p.uv[i] = far ? u - Math.floor(u) : Math.min(1, Math.max(0, u)); } return far;
}

/** The skin map with only the skin that still shows (the rest was dropped under the clothes): everything else is its mean colour. */
async function shownSkin(p, size) {
  const { data } = await sharp(Buffer.from(p.tex)).resize(size, size, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(size * size), pad = 3;
  for (let t = 0; t < p.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => [p.uv[p.idx[t + k] * 2] * size, p.uv[p.idx[t + k] * 2 + 1] * size]), xs = v.map((q) => q[0]), ys = v.map((q) => q[1]), A = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1]);
    const L = [0, 1, 2].map((i) => Math.hypot(v[(i + 1) % 3][0] - v[i][0], v[(i + 1) % 3][1] - v[i][1]) || 1);
    for (let y = Math.max(0, Math.floor(Math.min(...ys)) - pad); y <= Math.min(size - 1, Math.max(...ys) + pad); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs)) - pad); x <= Math.min(size - 1, Math.max(...xs) + pad); x++) {
      const inside = [0, 1, 2].every((i) => { const [a, b] = [v[i], v[(i + 1) % 3]]; return (((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) * Math.sign(A || 1)) / L[i] >= -pad; }); if (inside) m[y * size + x] = 1;
    }
  }
  const s = [0, 0, 0]; let n = 0; for (let i = 0; i < m.length; i++) if (m[i]) { n++; for (let k = 0; k < 3; k++) s[k] += data[i * 3 + k]; }
  for (let i = 0; i < m.length; i++) if (!m[i]) for (let k = 0; k < 3; k++) data[i * 3 + k] = s[k] / Math.max(1, n);
  return sharp(data, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
}

const cache = new Map(), load = async (n) => { if (!cache.has(n)) cache.set(n, await io.read(join(src, `public/street/people/${n}/${n}.gltf`))); return cache.get(n); };
for (const name of PACK.people) {
  const doc = await load(name), done = [], comps = []; let rig = null; const notes = [];
  for (const [k, [ax, ay, size, tris]] of Object.entries(PACK.parts)) {
    let p = part(doc, k); if (!p) continue; rig ??= p.joints;
    cover(p); simplify(p, tris); p = compact(p); const far = foldUv(p); if (far) notes.push(`${k}: ${far} tiled`);
    if (k === 'body') p.tex = await shownSkin(p, size); // before the uvs move into the atlas
    const inset = 1.5 / PACK.atlas, s = size / PACK.atlas; for (let i = 0; i < p.uv.length / 2; i++) { p.uv[i * 2] = ax / PACK.atlas + inset + p.uv[i * 2] * (s - 2 * inset); p.uv[i * 2 + 1] = ay / PACK.atlas + inset + p.uv[i * 2 + 1] * (s - 2 * inset); }
    if (p.tex) comps.push({ input: await sharp(Buffer.from(p.tex)).resize(size, size, { fit: 'fill' }).ensureAlpha().png().toBuffer(), left: ax, top: ay });
    notes.push(`${k} ${p.idx.length / 3}`); done.push(p);
  }
  const st = await write(join(out, `${name}.glb`), done, rig);
  const img = await sharp({ create: { width: PACK.atlas, height: PACK.atlas, channels: 4, background: '#00000000' } }).composite(comps.map((c) => ({ ...c, blend: 'over' }))).webp({ quality: PACK.quality, alphaQuality: 70 }).toFile(join(out, `${name}.webp`));
  console.log(name, st, `atlas ${Math.round(img.size / 1024)} KB`, notes.join(', '));
}
for (const [style, who] of Object.entries(PACK.hair)) {
  let p = part(await load(who), 'hair'); simplify(p, PACK.hairTris); p = compact(p); foldUv(p);
  const st = await write(join(out, `hair_${style}.glb`), [p], p.joints);
  const img = await sharp(Buffer.from(p.tex)).resize(PACK.hairTex, PACK.hairTex, { fit: 'fill' }).webp({ quality: 80, alphaQuality: 80 }).toFile(join(out, `hair_${style}.webp`));
  console.log('hair', style, st, `${Math.round(img.size / 1024)} KB`);
}
