// The jersey's tucked hem stays inside the pants: it ends inside the pants' rise with room to spare, and short of the
// glutes, where coarse detail levels' hem triangles poked out through the pants (lod2 marks on the seat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTFIT } from '../kits/football/index.js';

const TUCK = { minOverlap: 0.035, maxBelowHip: 0 }; // m: hem tucked at least this far under the waistband; never below the hip joint

test('jersey hem: tucked under the waistband, short of the glutes', () => {
  const overlap = OUTFIT.pants.waistAboveHip - OUTFIT.jersey.hemBelowHip;
  assert.ok(overlap >= TUCK.minOverlap, `tucked ${(overlap * 100).toFixed(1)} cm`);
  assert.ok(OUTFIT.jersey.hemBelowHip >= TUCK.maxBelowHip, `hem ${(OUTFIT.jersey.hemBelowHip * 100).toFixed(1)} cm from the hip joint`);
});

// The waistband hugs the jersey: at the band's top, round the sides and back, the pants stand at most `maxLip` proud
// of the jersey just above them (it was 1.6-5.6 cm, a dark lip that read as a gap between shirt and pants).
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, gearLevel } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodySpec } from '../kits/football/index.js';

const LIP = { maxLip: 0.01, bodies: ['skill', 'lineman'], sectors: 8, sides: [2, 3, 4, 5, 6] }; // sector 0 = front (the hands hang there)
const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

for (const type of LIP.bodies) {
  test(`waistband hugs the jersey (${type}, full detail)`, async () => {
    const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
    const { gear } = gearLevel(assets, bodySpec(type), footballOutfit(DEFAULT_UNIFORM, { number: 7 }), 'body');
    const P = gear.attributes.position, sl = gear.attributes.gslot.array, S = OUTFIT.slots;
    let top = -Infinity; for (let k = 0; k < P.count; k++) if (sl[k] === S.pants) top = Math.max(top, P.getY(k));
    let cx = 0, cz = 0, n = 0;
    for (let k = 0; k < P.count; k++) if (sl[k] === S.pants && P.getY(k) > top - 0.01) { cx += P.getX(k); cz += P.getZ(k); n++; }
    cx /= n; cz /= n;
    const ring = (slot, y0, y1) => {
      const r = new Array(LIP.sectors).fill(0);
      for (let k = 0; k < P.count; k++) {
        if (sl[k] !== slot || P.getY(k) <= y0 || P.getY(k) >= y1) continue;
        const dx = P.getX(k) - cx, dz = P.getZ(k) - cz, b = ((Math.round(Math.atan2(dx, dz) / (2 * Math.PI / LIP.sectors)) % LIP.sectors) + LIP.sectors) % LIP.sectors;
        r[b] = Math.max(r[b], Math.hypot(dx, dz));
      }
      return r;
    };
    const pants = ring(S.pants, top - 0.012, top + 0.001), jersey = ring(S.jersey, top - 0.005, top + 0.02);
    for (const b of LIP.sides) {
      assert.ok(jersey[b] > 0 && pants[b] > 0, `sector ${b} empty`);
      assert.ok(pants[b] - jersey[b] <= LIP.maxLip, `sector ${b}: waistband ${((pants[b] - jersey[b]) * 100).toFixed(1)} cm proud of the jersey`);
    }
  });
}
