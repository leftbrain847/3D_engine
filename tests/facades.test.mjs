import test from 'node:test';
import assert from 'node:assert/strict';
import { shapePen } from '../src/shape_pen.js';
import { dressFacade, FACADE } from '../kits/street_1924/facades.js';

const built = (w, d, height, x = 0) => ({ footprint: { w, d, height }, door: { x, width: 1.4 } });
test('facades: every kind of wall, small and large, stays near its walls, clear of the door, inside the budget', () => {
  for (const wall of [...Object.keys(FACADE.styles), 'something_new']) for (const [w, d, floors, ground] of [[9.4, 4.4, 2, 4], [6.9, 9.4, 2, 5], [16.9, 19.4, 1, 7], [16.9, 11.9, 3, 5]]) {
    const p = shapePen(5), r = dressFacade(p, built(w, d, ground + (floors - 1) * 3.2 + 0.68), { wall, floors, ground_height: ground, floor_height: 3.2 }); assert.ok(r.windows > 0); assert.ok(p.triangles < 26000, `${wall} ${w}x${d} ${p.triangles}`); assert.deepEqual(Object.keys(p.S).sort(), ['glass', 'solid']);
    const P = p.S.solid.p; for (let i = 0; i < P.length; i += 3) { assert.ok(Math.abs(P[i]) < w / 2 + 0.75 && Math.abs(P[i + 2]) < d / 2 + 0.75 && P[i + 1] > -0.05, `${P[i]} ${P[i + 1]} ${P[i + 2]}`); assert.ok(!(P[i + 2] > d / 2 + 0.02 && Math.abs(P[i]) < 0.7 && P[i + 1] < 2.35), 'something hangs in the doorway'); }
  }
});
test('facades: the same seed dresses a building the same way; a side can be left bare', () => { const go = (o) => { const p = shapePen(5); dressFacade(p, built(9.4, 6.9, 7.88), { wall: 'brick', floors: 2 }, o); return p; }; assert.deepEqual(go().S.solid.p.slice(0, 600), go().S.solid.p.slice(0, 600)); assert.ok(go({ skip: new Set(['back']) }).triangles < go().triangles); });
