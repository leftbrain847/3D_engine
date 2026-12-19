// The pants' seat: the back stands off the glutes and spans the cleft (OUTFIT.pants.seat), so the cloth reads as
// trousers, not paint. Built with and without the seat ease: the seat moves back, the cleft more, the front not at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, gearLevel } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodySpec, OUTFIT } from '../kits/football/index.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

/** Pants vertices in the seat window (|x| bands, below the hips, behind the hips): the deepest z per band. */
async function seat(withSeat) {
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false }); // own cache per build
  const keep = OUTFIT.pants.seat;
  if (!withSeat) OUTFIT.pants.seat = { ...keep, ease: 0, cleft: 0, smooth: 0 };
  try {
    const { gear } = gearLevel(assets, bodySpec('lineman'), footballOutfit(DEFAULT_UNIFORM, { number: 7 }), 'body');
    const P = gear.attributes.position, slot = gear.attributes.gslot.array;
    let hy = -Infinity; for (let k = 0; k < P.count; k++) if (slot[k] === OUTFIT.slots.pants) hy = Math.max(hy, P.getY(k));
    const y0 = hy - OUTFIT.pants.waistAboveHip; // the hip joint's height, near enough
    const out = { cleft: Infinity, cheek: Infinity, front: -Infinity };
    for (let k = 0; k < P.count; k++) {
      if (slot[k] !== OUTFIT.slots.pants) continue;
      const x = Math.abs(P.getX(k)), y = P.getY(k), z = P.getZ(k);
      if (y > y0 - 0.16 && y < y0 - 0.06) {
        if (x < 0.012) { out.cleft = Math.min(out.cleft, z); out.front = Math.max(out.front, z); }
        else if (x > 0.06 && x < 0.1) out.cheek = Math.min(out.cheek, z);
      }
    }
    return out;
  } finally { OUTFIT.pants.seat = keep; }
}

test('pants seat: the back stands off the glutes and spans the cleft; the front stays put', async () => {
  const off = await seat(false), on = await seat(true);
  const cheek = off.cheek - on.cheek, cleft = off.cleft - on.cleft, front = Math.abs(on.front - off.front);
  assert.ok(cheek > OUTFIT.pants.seat.ease * 0.5, `seat moved back ${(cheek * 100).toFixed(2)} cm`);
  assert.ok(cleft > cheek, `cleft spanned ${(cleft * 100).toFixed(2)} cm vs seat ${(cheek * 100).toFixed(2)} cm`);
  assert.ok(front < 0.002, `front moved ${(front * 100).toFixed(2)} cm`);
});
