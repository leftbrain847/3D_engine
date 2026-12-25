// The jersey's neck opening is a funnel: full width at the neck, closed a hand below it, so its edge crosses the chest
// at a slope and a dip in the chest (the cleft between the pecs, the groove down the spine) cannot cut a slit in the cloth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTFIT, footballOutfit, DEFAULT_UNIFORM } from '../kits/football/index.js';

test('the neck opening narrows to nothing below the neck', () => {
  const N = OUTFIT.jersey.neck;
  assert.ok(N.taper > 0 && N.taper <= 1 && N.scoop > 0 && N.scoop <= 1 && N.below > 0.1 && N.below < 0.2);
  const jersey = footballOutfit(DEFAULT_UNIFORM, { number: 84 }).garments.find((g) => g.edgeSeed && /jersey|top/.test(g.name));
  const neck = { x: 0, y: 1.5, z: 0 }, ctx = { j: () => neck };
  // `edgeSeed` is true within 3 cm of the opening: a point on the chest's midline 8 cm ahead of the neck (inside the
  // opening's 9.2 cm front radius) is at the opening just under the neck, and well clear of it near the funnel's bottom
  const at = (down) => jersey.edgeSeed({ x: 0, y: neck.y - down, z: 0.08 }, ctx);
  assert.equal(at(0.02), true);
  assert.equal(at(N.below - 0.01), false, 'a cylinder kept the opening this wide all the way down');
  // and it closes steadily: once clear of the opening it stays clear
  let clear = false;
  for (let d = 0; d <= N.below; d += 0.005) { const open = at(d); assert.ok(!(clear && open), `open again at ${d}`); if (!open) clear = true; }
});

test('round the back the collar runs high: the opening closes a few centimetres under the neck, not at the front\'s depth', () => {
  const N = OUTFIT.jersey.neck;
  assert.ok(N.belowBack > 0.02 && N.belowBack < N.below / 2, `belowBack ${N.belowBack}`);
  const jersey = footballOutfit(DEFAULT_UNIFORM, { number: 84 }).garments.find((g) => g.edgeSeed && /jersey|top/.test(g.name));
  const neck = { x: 0, y: 1.5, z: 0 }, ctx = { j: () => neck };
  // the same distance from the neck's axis and the same depth under it: at the opening in front, clear of it behind
  const at = (z, down) => jersey.edgeSeed({ x: 0, y: neck.y - down, z }, ctx);
  assert.equal(at(0.07, 0.06), true, 'the front is still open here');
  assert.equal(at(-0.07, 0.06), false, 'the back was as deep as the front (a V down to the nameplate)');
  assert.equal(at(-0.06, 0.005), true, 'the back is open at the neck itself');
  // and the sides sit between: the turn from front to back has no step
  let last = Infinity;
  for (let a = 0; a <= Math.PI + 1e-9; a += Math.PI / 24) {
    let depth = 0; while (depth < N.below && jersey.edgeSeed({ x: 0.07 * Math.sin(a), y: neck.y - depth, z: 0.07 * Math.cos(a) }, ctx)) depth += 0.002;
    assert.ok(depth <= last + 0.004, `deeper again at ${a.toFixed(2)} rad: ${depth} after ${last}`); last = depth;
  }
});
