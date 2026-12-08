// The mouth's inside (src/dentition.js): a dental arch of shaped teeth, gums, a tongue, darker with depth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DENTITION, buildDentition, depthShade, dentitionMesh } from '../src/dentition.js';

const B = buildDentition();
const P = (i) => [B.pos[i * 3], B.pos[i * 3 + 1], B.pos[i * 3 + 2]];

test('each set holds incisors, canines, premolars and molars, mirrored, from the middle out', () => {
  for (const lower of [false, true]) {
    const right = B.teeth.filter((t) => t.lower === lower && t.side === 1);
    assert.deepEqual(right.slice(0, 4).map((t) => t.kind), ['incisor', 'incisor', 'canine', 'premolar']);
    assert.ok(right.some((t) => t.kind === 'molar'), 'a molar at the back');
    for (const t of right) {
      const m = B.teeth.find((u) => u.lower === lower && u.side === -1 && u.index === t.index);
      assert.ok(Math.abs(m.centre[0] + t.centre[0]) < 1e-9 && Math.abs(m.centre[2] - t.centre[2]) < 1e-9, 'mirrored');
    }
    // round the arch: each tooth further out and further back than the one before
    for (let k = 1; k < right.length; k++) assert.ok(right[k].centre[0] > right[k - 1].centre[0] && right[k].centre[2] < right[k - 1].centre[2]);
  }
});

test('crown shapes: a canine comes to a point, an incisor ends in a thin flat edge, a molar is broad', () => {
  const tooth = (kind, lower = false) => B.teeth.find((t) => t.kind === kind && t.lower === lower && t.side === 1);
  const edgeSpread = (t) => { // the edge's lowest point vs its corners (upper teeth: the edge is the bottom)
    let lo = Infinity, hi = -Infinity; const R = DENTITION.ring, top = t.from + DENTITION.levels * R;
    for (let r = 0; r < R; r++) { const y = P(top + r)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return hi - lo;
  };
  assert.ok(edgeSpread(tooth('canine')) > 2 * edgeSpread(tooth('incisor')), 'the canine\'s cusp');
  const thickAt = (t, level) => { // labiolingual: the ring's labial point (a quarter round) to its lingual one
    const R = DENTITION.ring, s = t.from + level * R, a = P(s + Math.round(R / 4)), b = P(s + Math.round(3 * R / 4));
    return Math.hypot(a[0] - b[0], a[2] - b[2]);
  };
  const inc = tooth('incisor'), mol = tooth('molar');
  assert.ok(thickAt(inc, DENTITION.levels) < 0.75 * thickAt(inc, 0), 'the incisor thins to its edge');
  assert.ok(thickAt(mol, DENTITION.levels) > thickAt(inc, DENTITION.levels), 'the molar\'s crown stays broad');
});

test('the bite: upper incisors overlap the lowers in front; gums sit at the necks; the tongue lies under the lower edges, behind the teeth', () => {
  const ui = B.teeth.find((t) => t.kind === 'incisor' && !t.lower && t.index === 0), li = B.teeth.find((t) => t.kind === 'incisor' && t.lower && t.index === 0);
  let uFront = -Infinity, lFront = -Infinity, uLow = Infinity, lHigh = -Infinity;
  for (let i = ui.from; i < ui.to; i++) { uFront = Math.max(uFront, P(i)[2]); uLow = Math.min(uLow, P(i)[1]); }
  for (let i = li.from; i < li.to; i++) { lFront = Math.max(lFront, P(i)[2]); lHigh = Math.max(lHigh, P(i)[1]); }
  assert.ok(uFront > lFront, 'overjet: the upper incisor in front');
  assert.ok(lHigh > uLow, 'overbite: the edges overlap in height');
  const tongue = []; for (let i = B.tongue[0]; i < B.tongue[1]; i++) tongue.push(P(i)); assert.ok(tongue.length > 100 && tongue.every((p, k) => B.lower[B.tongue[0] + k]), 'the tongue rides the jaw');
  const tTop = Math.max(...tongue.map((p) => p[1])), tFront = Math.max(...tongue.map((p) => p[2]));
  assert.ok(tTop < DENTITION.lower.edge, 'the tongue under the lower edges'); assert.ok(tFront < lFront - 0.004, 'and behind the front teeth');
});

test('deeper is darker, and the light never quite vanishes', () => {
  const D = DENTITION;
  assert.equal(depthShade(D.arch.front), 1);
  assert.ok(depthShade(D.arch.front - 0.02) < 0.5 && depthShade(D.arch.front - 0.02) > depthShade(D.arch.front - 0.04));
  assert.equal(depthShade(0), D.depth.floor);
  const ui = B.teeth.find((t) => !t.lower && t.index === 0), um = B.teeth.find((t) => !t.lower && t.kind === 'molar');
  assert.ok(B.shade[um.from] < 0.5 * B.shade[ui.from], 'a molar in the dark, the front teeth lit');
});

test('every tooth faces outward (normals away from its centre)', () => {
  const m = dentitionMesh([0, 0, 0], { au: 'AU26', degrees: 15, hinge: [1.7, 0.045] }, ['AU12', 'AU26']);
  const N = m.geometry.attributes.normal, Q = m.geometry.attributes.position;
  for (const t of m.userData.dentition) {
    let out = 0, n = 0; const R = DENTITION.ring;
    for (let i = t.from + R; i < t.from + DENTITION.levels * R; i++) { // the sides (not the edge's cap)
      const s = t.from + Math.floor((i - t.from) / R) * R; let cx = 0, cz = 0; for (let r = 0; r < R; r++) { cx += Q.getX(s + r) / R; cz += Q.getZ(s + r) / R; }
      out += (Q.getX(i) - cx) * N.getX(i) + (Q.getZ(i) - cz) * N.getZ(i) > 0; n++;
    }
    assert.ok(out / n > 0.9, `${t.kind} ${t.lower ? 'lower' : 'upper'} ${t.index}: ${out}/${n} face out`);
  }
  assert.equal(m.material.length, 2, 'enamel and soft tissue'); assert.ok(m.geometry.attributes.fdepth, 'the shader gets the depth light');
  const open = m.geometry.morphAttributes.position[1], still = m.geometry.morphAttributes.position[0];
  let moved = 0; for (let i = 0; i < open.count; i++) moved = Math.max(moved, Math.abs(open.getY(i))); assert.ok(moved > 0.002, 'the jaw opens the lower set');
  assert.ok(still.array.every((v) => v === 0), 'other AUs leave the teeth');
});
