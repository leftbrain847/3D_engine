// The football top is one piece: jersey and sleeves cut from the skin together, the pads its raised hull, the sleeves a
// part of it (own slot and coords) on a line whose vertices are copies with the same position and skin weights. So the
// shoulder can't open at any detail level or in any pose, for any body the game can make; and every body's gear builds
// in time (big bodies once sent a rounding loop spinning).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadFigureAssets, gearLevel } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodySpec, OUTFIT } from '../kits/football/index.js';
import { bodyOf } from '../kits/football/bodies.js';

const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const assetsP = loadFigureAssets({ body: footballKit.figures.body, read, textures: false });

/** The bodies to hold to this: the normal skill player and lineman, and the size extremes the game asks for (height
 *  reaches the gear only through the figure's overall scale, so these differ in the build under the gear). */
const TOP_TEST = {
  bodies: {
    skill: () => bodySpec('skill'),
    lineman: () => bodySpec('lineman'),
    '1ft_100lb': () => bodyOf({ heightIn: 12, weightLb: 100 }).spec,
    '13ft_1500lb': () => bodyOf({ heightIn: 156, weightLb: 1500 }).spec,
    '1ft_1500lb': () => bodyOf({ heightIn: 12, weightLb: 1500 }).spec,
    '13ft_100lb': () => bodyOf({ heightIn: 156, weightLb: 100 }).spec,
  },
  levels: ['body', 'body_lod2'], // lod0 (the full mesh) and lod2
  buildMs: 20000, // one body's gear at one level, cold (CI runners are slow; a spinning loop never finishes)
};

const key = (a, k) => `${a.getX(k).toFixed(6)},${a.getY(k).toFixed(6)},${a.getZ(k).toFixed(6)}`;

for (const [name, spec] of Object.entries(TOP_TEST.bodies)) {
  for (const level of TOP_TEST.levels) {
    test(`football top, ${name} at ${level}: builds in time, one piece with the sleeve line welded`, async () => {
      const assets = await assetsP;
      const t0 = performance.now();
      const { gear } = gearLevel(assets, spec(), footballOutfit(DEFAULT_UNIFORM, { number: 7 }), level);
      const ms = performance.now() - t0;
      assert.ok(ms < TOP_TEST.buildMs, `gear took ${ms.toFixed(0)} ms`);
      const P = gear.attributes.position, slot = gear.attributes.gslot.array, sw = gear.attributes.skinWeight, si = gear.attributes.skinIndex;
      const S = OUTFIT.slots;
      // the sleeve line: positions held by both a jersey vertex and a sleeve vertex
      const at = new Map();
      for (let k = 0; k < P.count; k++) if (slot[k] === S.jersey || slot[k] === S.sleeve) { const q = key(P, k); (at.get(q) || at.set(q, []).get(q)).push(k); }
      let line = 0;
      for (const ks of at.values()) {
        const j = ks.filter((k) => slot[k] === S.jersey), s = ks.filter((k) => slot[k] === S.sleeve);
        if (!j.length || !s.length) continue;
        line++;
        for (const k of s) for (let c = 0; c < 4; c++) { // the copy moves exactly with its twin in every pose
          assert.equal(si.getComponent(k, c), si.getComponent(j[0], c));
          assert.equal(sw.getComponent(k, c), sw.getComponent(j[0], c));
        }
      }
      assert.ok(line >= 20, `sleeve line vertices: ${line}`);
      // every sleeve vertex past the jersey's own vertices is a line copy: it sits exactly on a jersey twin, same normal
      const N = gear.attributes.normal; let copies = 0, unmatched = 0;
      for (const ks of at.values()) {
        const j = ks.filter((k) => slot[k] === S.jersey), s = ks.filter((k) => slot[k] === S.sleeve);
        if (!j.length || !s.length) continue;
        for (const k of s) { copies++; if (!j.some((t) => Math.abs(N.getX(t) - N.getX(k)) + Math.abs(N.getY(t) - N.getY(k)) + Math.abs(N.getZ(t) - N.getZ(k)) < 1e-5)) unmatched++; }
      }
      assert.equal(unmatched, 0, `line copies whose normal differs from their twin's: ${unmatched} of ${copies}`);
      // welded by position, no open edge runs along the line (the line is inside the piece, not an edge of it)
      const id = new Map(), w = (k) => { const q = key(P, k); if (!id.has(q)) id.set(q, id.size); return id.get(q); };
      const onLine = new Set([...at.entries()].filter(([, ks]) => ks.some((k) => slot[k] === S.jersey) && ks.some((k) => slot[k] === S.sleeve)).map(([q]) => q));
      const lineId = new Set(); const edges = new Map(), I = gear.index.array;
      for (let f = 0; f < I.length; f += 3) {
        if (slot[I[f]] !== S.jersey && slot[I[f]] !== S.sleeve) continue;
        const t = [I[f], I[f + 1], I[f + 2]];
        for (const k of t) if (onLine.has(key(P, k))) lineId.add(w(k));
        for (let c = 0; c < 3; c++) { const a = w(t[c]), b = w(t[(c + 1) % 3]), e = a < b ? `${a},${b}` : `${b},${a}`; edges.set(e, (edges.get(e) || 0) + 1); }
      }
      const openOnLine = [...edges].filter(([e, n]) => n === 1 && e.split(',').every((x) => lineId.has(+x))).length;
      assert.equal(openOnLine, 0, `open edges along the sleeve line: ${openOnLine}`);
    });
  }
}
