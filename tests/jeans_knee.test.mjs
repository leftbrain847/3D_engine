// The jeans round the knee (casual_outfit.js CASUAL.jeans.radial): the cloth goes out from the leg's bone line, so in
// the hollow behind a heavy knee it never turns over onto itself (a stepped crease), and each leg's cloth stays on its
// own side of the body's middle, across weight x height x sex.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, gearFor, bodyFor } from '../src/figures.js';
import { footballKit } from '../kits/football/index.js';
import { casualOutfit, CASUAL } from '../src/casual_outfit.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false, morphs: { extra: [footballKit.morphSets.full] } });

// jeans triangles within `band` m of the knee whose face points in towards the leg's bone line
function turned(a, values, band = 0.1) {
  const s = { kind: 'character', values }, J = bodyFor(a, s).joints, G = gearFor(a, s, casualOutfit()).body.gear;
  const P = G.attributes.position, S = G.attributes.gslot, I = G.index, v = (i) => [P.getX(i), P.getY(i), P.getZ(i)];
  let bad = 0, n = 0, cross = 0;
  for (let t = 0; t < I.count; t += 3) {
    const [i, j, k] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (Math.round(S.getX(i)) !== CASUAL.slots.jeans) continue;
    const a0 = v(i), b0 = v(j), c0 = v(k), side = a0[0] >= 0 ? 'Left' : 'Right', knee = J[`${side}Leg`];
    if (Math.abs(a0[1] - knee.y) > band) continue; n++;
    if (Math.sign(b0[0]) !== Math.sign(a0[0]) || Math.sign(c0[0]) !== Math.sign(a0[0])) cross++;
    const u = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]], w = [c0[0] - a0[0], c0[1] - a0[1], c0[2] - a0[2]];
    const nx = u[1] * w[2] - u[2] * w[1], nz = u[0] * w[1] - u[1] * w[0];
    const ox = a0[0] - knee.x, oz = a0[2] - knee.z;
    if ((nx * ox + nz * oz) / ((Math.hypot(nx, nz) || 1) * (Math.hypot(ox, oz) || 1)) < -0.2) bad++;
  }
  return { bad, n, cross };
}

test('jeans: the cloth round the knee never turns over onto itself, and the legs stay apart (weight x height x sex)', async () => {
  const a = await assetsP;
  for (const gender of [0, 1]) for (const weight of [-0.6, 0.6, 1.2]) for (const height of [-1, 1]) {
    const r = turned(a, { gender, weight, height }), tag = `sex ${gender} weight ${weight} height ${height}`;
    assert.ok(r.n > 50, `${tag}: the knee band has cloth (${r.n})`);
    assert.equal(r.bad, 0, `${tag}: no cloth turned inward at the knee (${r.bad} of ${r.n})`);
    assert.equal(r.cross, 0, `${tag}: no knee cloth across the middle (${r.cross})`);
  }
});
