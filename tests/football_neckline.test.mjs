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
