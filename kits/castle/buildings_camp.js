// The camp: the round felt yurt, a soldier's tent (ridge or bell, by seed), the captain's striped pavilion.
import { BUILDINGS, STEP, small, between, beam, rubble, flagPole, barrel } from './buildings_parts.js';

const TAU = Math.PI * 2, C = BUILDINGS, FRONT = Math.PI / 2;
const polar = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

export function yurt(p, { damage }) {
  const R = 3.6, H = 2.15, EAVE = 3.95, far = p.level > 1, sides = far ? 8 : p.level ? 14 : 28, poles = p.level ? 8 : 18;
  p.step(STEP.base);
  if (far) p.drum('dark', 0, -C.deep, 0, [[R + 0.2, 0], [R + 0.2, C.deep + 0.12]], { seg: sides });
  else p.drum('dark', 0, -C.deep, 0, [[R + 0.3, 0], [R + 0.3, C.deep + 0.08], [R + 0.18, C.deep + 0.18], [0, C.deep + 0.18]], { seg: sides });
  // the wooden frame: lattice posts inside the felt, seen at the door and wherever the felt is gone
  if (p.near || !far && damage > 1) { p.step(STEP.frame); for (let i = 0; i < poles; i++) { const a = (i + 0.5) / poles * TAU; beam(p, 'wood', polar(R - 0.14, a, 0.1), polar(R - 0.14, a, damage > 1 ? between(p, 0.7, H) : H), 0.06, { k: damage > 1 ? C.charred * 1.6 : 1 }); } }
  p.step(STEP.walls);
  const wall = (a0, a1, h, seg, k) => {
    p.drum('hide', 0, 0.15, 0, far ? [[R, 0], [R, h]] : [[R, 0], [R + 0.04, h * 0.5], [R, h]], { a0, a1, seg, k: far ? [k * 0.75, k] : [k * 0.72, k, k] });
    if (damage > 1) p.drum('hide', 0, 0.15, 0, [[R - 0.08, h], [R - 0.08, 0]], { a0, a1, seg, k: 0.4 });
    if (!far) for (const [y, t] of [[0.42, 0.17], [1.5, 0.3]]) if (y + t < h) p.drum('flag', 0, 0.15 + y, 0, [[R + 0.075, 0], [R + 0.075, t]], { a0, a1, seg });
  };
  if (damage < 2) wall(0, TAU, H - 0.15, sides, 1);
  else for (let i = 0; i < (far ? 5 : 10); i++) { const n = far ? 5 : 10, a0 = i / n * TAU; wall(a0, a0 + TAU / n, between(p, 0.4, 1.9), far ? 2 : p.level ? 2 : 3, i % 3 ? 0.85 : 0.45); }
  if (far && damage < 2) p.drum('flag', 0, 1.5, 0, [[R + 0.08, 0], [R + 0.08, 0.32]], { seg: sides });
  // the roof: a low swelling cone from the eave to the crown ring, on poles
  const prof = [[R + 0.35, H - 0.12], [R * 0.82, 2.75], [R * 0.5, 3.45], [0.85, EAVE]], rAt = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) return prof[i - 1][0] + (prof[i][0] - prof[i - 1][0]) * (y - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1]); return prof.at(-1)[0]; };
  if (!far) {
    p.step(STEP.rafters);
    for (let i = 0; i < poles; i++) { const a = (i + 0.5) / poles * TAU; if (damage > 1 && i % 3 === 0) continue;
      const end = damage > 1 ? polar(between(p, 1, 2.6), a + 0.3, between(p, 0.3, 1.6)) : polar(0.8, a, EAVE - 0.08);
      beam(p, 'wood', polar(R - 0.05, a, damage > 1 ? between(p, 1, 2) : H - 0.1), end, 0.055, { k: damage > 1 ? C.charred : 0.9 }); }
  }
  p.step(STEP.roof);
  if (damage === 0) p.drum('hide', 0, 0, 0, far ? [prof[0], prof[2], prof[3]] : prof, { seg: sides, k: far ? [0.8, 1, 1] : [0.76, 0.95, 1, 0.92] });
  else if (damage === 1) {
    const n = far ? 5 : 10, gap = [Math.floor(n * 0.2), Math.floor(n * 0.65)];
    for (let i = 0; i < n; i++) { const a0 = i / n * TAU, o = { a0, a1: a0 + TAU / n, seg: far ? 2 : p.level ? 2 : 3 }, holed = gap.includes(i), burnt = gap.some((g) => Math.abs(i - g) === 1);
      p.drum('hide', 0, 0, 0, holed ? prof.slice(0, 2) : far ? [prof[0], prof[2], prof[3]] : prof, { ...o, k: burnt ? 0.45 : 0.95 });
      if (!far) p.drum('void', 0, -0.07, 0, prof.slice().reverse(), { ...o, k: 1 }); }
  } else for (let i = 0; i < 2; i++) p.drum('hide', 0, 0.2 - prof[0][1], 0, prof.slice(0, 2), { a0: i * 2.6 + 3.4, a1: i * 2.6 + 4.3, seg: 2, k: C.scorch * 1.5 });
  p.step(STEP.trim);
  if (damage < 2) {
    // crown ring, its little cap, and the ropes that hold the felt down
    p.drum('wood', 0, EAVE - 0.08, 0, far ? [[0.95, 0], [0.7, 0.3]] : [[0.95, 0], [0.95, 0.3], [0.7, 0.3], [0.7, 0.05]], { seg: far ? 6 : p.level ? 10 : 14 });
    if (!far) {
      p.drum('hide', 0, EAVE + 0.22, 0, [[0.72, 0], [0.02, 0.42]], { seg: 12, k: 0.82 });
      for (const y of p.near ? [2.55, 3.25] : []) p.drum('wood', 0, y, 0, [[rAt(y) + 0.05, 0], [rAt(y + 0.07) + 0.05, 0.07]], { seg: sides, k: 0.75 });
      for (let i = 0; i < poles; i++) { const a = (i + 0.5) / poles * TAU; if (damage && i % 4 === 1) continue; beam(p, 'wood', polar(R + 0.5, a, H - 0.17), polar(R * 0.84, a, 2.78), 0.05); }
    }
    // the door: a timber frame proud of the felt and a bright curtain
    const z = R + 0.05;
    if (!far) { for (const s of [-1, 1]) p.block('wood', s * 0.82, 0.1, z, 0.22, 2.35, 0.36, { b: 0.04, k: [0.65, 1] }); p.block('wood', 0, 2.4, z + 0.04, 2.05, 0.24, 0.45, { b: 0.04 }).block('planks', 0, -0.2, z + 0.2, 1.6, 0.34, 0.45, small()).block('void', 0, 0.14, z - 0.02, 1.44, 2.26, 0.12, small()); }
    p.sheet('flag', (u, v) => [(u - 0.5) * 1.42 + (damage ? (1 - v) * 0.1 : 0), 2.4 - (1 - v) * (damage ? 1.5 : 2.14), z + (far ? 0.12 : 0.13 + Math.sin(u * TAU * 2) * 0.045 * (1 - v))], { nu: p.level ? 4 : 10, nv: 2, w: 1.42, h: 2.2, one: true });
    // felt bolster round the eave
    if (!far) p.drum('hide', 0, H - 0.16, 0, [[R + 0.36, 0], [R + 0.2, 0.16]], { seg: sides, k: 0.7 });
  } else { p.drum('rubble', 0, 0.19, 0, [[R - 0.12, 0], [0, 0.04]], { seg: sides, k: 0.4 }); rubble(p, 1.4, 1.9, 1.4); rubble(p, -1.4, -0.8, 1.5, 7); }
  if (p.near && damage < 2) barrel(p, -1.9, 0, R - 0.35, 0.36, 0.85);
  const flag = flagPole(p, -2.6, 0, -2.75, 6.7, { damage, size: 1.1 });
  return { door: [0, 0, R + 0.6], smoke: damage < 2 ? [0, EAVE + 0.7, 0] : [0, 0.6, 0], flag };
}

/** Guy rope to a peg. */
function guy(p, from, x, z) { beam(p, 'hide', from, [x, 0.08, z], 0.018, { k: 0.6 }); if (p.near) beam(p, 'wood', [x * 1.02, -0.1, z * 1.02], [x * 0.98, 0.3, z * 0.98], 0.04); }

export function tent(p, o) { return o.seed % 2 ? bell(p, o) : ridge(p, o); }

function ridge(p, { damage }) {
  const W = 1.35, D = between(p, 1.35, 1.6), H = between(p, 2.75, 3), far = p.level > 1;
  p.step(STEP.base); p.block('dark', 0, -C.deep, 0, W * 2 - 0.2, C.deep + 0.06, D * 2 - 0.1, small());
  p.step(STEP.frame);
  if (!far) { for (const s of [-1, 1]) beam(p, 'wood', [0, 0, s * D], [0, damage > 1 && s > 0 ? 1.1 : H + 0.35, s * D], 0.06); if (damage < 2) beam(p, 'wood', [0, H, -D], [0, H, D], 0.05); else beam(p, 'wood', [-1, 0.2, -1], [0.6, 1.2, 1.2], 0.05, { k: C.charred }); }
  const sag = damage > 1 ? 0.35 : 1;
  const side = (s, u0, u1, v0, v1, k) => p.sheet('hide', (u, v) => { const q = u0 + (u1 - u0) * u, w = v0 + (v1 - v0) * v; return [s * W * (1 - w) * (1 + 0.05 * Math.sin(w * 3.14)), 0.05 + w * H * sag - 0.09 * Math.sin(q * 3.14) * w, s * (q - 0.5) * D * -2]; }, { nu: far ? 1 : 3, nv: far ? 1 : 2, w: D * 2 * (u1 - u0), h: 3.3 * (v1 - v0), vary: k });
  p.step(STEP.walls); for (const s of [-1, 1]) if (damage < 2 || s < 0) side(s, 0, 1, 0, 0.34, 0.04);
  p.step(STEP.roof); for (const s of [-1, 1]) if (damage === 1 && s > 0) { side(s, 0, 0.35, 0.34, 1, 0.45); side(s, 0.65, 1, 0.34, 1, 0.06); side(s, 0.35, 0.65, 0.72, 1, 0.5); } else if (damage > 1 && s > 0) p.sheet('hide', (u, v) => [0.2 + u * W * 1.25, 0.12 + 0.16 * Math.abs(Math.sin(u * 9 + v * 5)), (v - 0.5) * D * 2], { nu: far ? 1 : 4, nv: far ? 1 : 4, w: 2.4, h: D * 2, vary: 0.3 }); else side(s, 0, 1, 0.34, 1, damage > 1 ? 0.5 : 0.06);
  if (damage < 2) {
    p.step(STEP.walls); p.at(0, 0, -D + 0.02, Math.PI, () => p.sheet('hide', (u, v) => [(u - 0.5) * W * 2 * (1 - v * 0.99), 0.05 + v * H, 0], { nu: 1, nv: 1, w: 3.6, h: H, vary: 0.15 }));
    p.sheet('void', (u, v) => [(u - 0.5) * W * 1.9 * (1 - v * 0.99), 0.05 + v * H * 0.95, D - 0.25], { nu: 1, nv: 1, one: true });
    p.step(STEP.trim);
    // the flaps: one hangs shut, the other is tied back
    p.sheet('hide', (u, v) => [-W * (1 - v) * (1 - u), 0.05 + v * H, D], { nu: 1, nv: 1, w: 1.8, h: H });
    p.sheet('hide', (u, v) => [W * (1 - v) * (1 - u * 0.45) + u * W * 0.1 * (1 - v), 0.05 + v * H, D + u * 0.55 * (1 - v)], { nu: far ? 1 : 3, nv: far ? 1 : 2, w: 1.6, h: H });
    p.sheet('flag', (u, v) => [-W * (1 - v * 0.36) * (1 - u * 0.999) * 0.999, 0.05 + v * 0.36 * H, D + 0.025], { nu: 1, nv: 1, one: true });
    if (!far) for (const s of [-1, 1]) { p.sheet('flag', (u, v) => [s * (W * (1 - 0.36 - v * 0.08) + 0.035), 0.05 + (0.36 + v * 0.08) * H, (u - 0.5) * D * 2], { nu: 1, nv: 1 }); for (const q of [-1, 1]) guy(p, [s * W * 0.55, H * 0.46, q * D * 0.95], s * 1.8, q * (D + 0.3)); guy(p, [0, H + 0.3, s * D], 0, s * (D + 0.8)); }
  } else { p.step(STEP.trim); rubble(p, 0.3, 0.8, 1.0, 6); }
  return { door: [0, 0, D + 0.5], smoke: undefined, flag: damage > 1 ? undefined : flagPole(p, 0, H + 0.3, -D, 0.75, { size: 0.8 }) };
}

function bell(p, { damage }) {
  const R = between(p, 1.75, 1.95), far = p.level > 1, sides = far ? 7 : p.level ? 10 : 16, TOP = between(p, 3.2, 3.5), GAP = 0.34;
  p.step(STEP.base); p.drum('dark', 0, -C.deep, 0, far ? [[R, 0], [R, C.deep + 0.05]] : [[R + 0.05, 0], [R + 0.05, C.deep + 0.05], [0, C.deep + 0.05]], { seg: sides });
  p.step(STEP.frame); if (!far) beam(p, 'wood', [0, 0, 0], [damage > 1 ? 0.8 : 0, damage > 1 ? 2 : TOP + 0.1, 0], 0.07);
  // the band stops at the doorway, on the canvas's own facets so the two never fight
  const facet = TAU / sides, from = Math.ceil((FRONT + GAP * 0.7) / facet), to = Math.floor((FRONT - GAP * 0.7) / facet) + sides, open = { a0: from * facet, a1: to * facet, seg: to - from };
  if (damage < 2) {
    const round = { seg: sides };
    p.step(STEP.walls); p.drum('hide', 0, 0.05, 0, [[R, 0], [R - 0.12, 0.75]], { ...round, k: [0.75, 1] });
    p.step(STEP.roof);
    const roof = [[R + 0.08, 0.75], [R * 0.52, 1.85], [0.04, TOP]];
    if (damage === 0) p.drum('hide', 0, 0.05, 0, far ? [roof[0], roof[2]] : roof, { ...round, k: far ? [0.9, 1] : [0.9, 0.97, 1] });
    else { p.drum('hide', 0, 0.05, 0, roof, { a0: FRONT - 0.6, a1: FRONT + 2.6, seg: far ? 3 : 7, k: 0.9 }); p.drum('hide', 0, 0.05, 0, roof.slice(0, 2), { a0: FRONT + 2.6, a1: FRONT + 3.7, seg: 2, k: 0.4 }); p.drum('hide', 0, 0.05, 0, roof, { a0: FRONT + 3.7, a1: FRONT - 0.6 + TAU, seg: far ? 3 : 6, k: 0.5 }); }
    p.step(STEP.trim);
    if (!far) p.drum('flag', 0, 0.7, 0, [[R + 0.13, 0], [R + 0.08, 0.2]], open);
    // the doorway: dark, following the canvas and closing to a point, with a flap tied back on each side
    const out = (y) => (y < 0.87 ? R + 0.15 : R + 0.15 - (y - 0.86) / 1.05 * (R * 0.48 + 0.08));
    // (a knot at the eave, so the canvas never pokes through)
    const at = (q, v) => { const y = v < 0.5 ? 0.06 + v * 1.6 : 0.86 + (v - 0.5) * 2.1; return polar(out(y), FRONT - q * GAP * (1 - v * 0.96), y); };
    p.sheet('void', (u, v) => at(u * 2 - 1, v), { nu: far ? 1 : 4, nv: 2, one: true });
    if (!far) for (const s of [-1, 1]) p.sheet('hide', (u, v) => { const [x, y, z] = at(s * (1 + u * 0.85 * (1 - v)), v); return [x * (1 + 0.07 * u), y, z * (1 + 0.07 * u)]; }, { nu: 2, nv: 2, w: 0.6, h: 1.9, vary: 0.14 });
    if (!far) for (let i = 0; i < 6; i++) { const a = FRONT + (i + 0.5) / 6 * TAU; guy(p, polar(R * 0.62, a, 1.65), Math.cos(a) * 2.35, Math.sin(a) * 2.35); }
  } else { p.step(STEP.roof); p.drum('hide', 0, 0, 0, [[R, 0], [R * 0.75, 0.7], [0.3, 0.35]], { a0: 1, a1: 5, seg: far ? 4 : 9, k: 0.45 }); rubble(p, 0.5, 0.6, 1.0, 6); }
  return { door: [0, 0, R + 0.3], smoke: undefined, flag: damage > 1 ? undefined : flagPole(p, 0, TOP - 0.1, 0, 0.75, { size: 0.8 }) };
}

export function pavilion(p, { damage }) {
  const R = 2.75, H = 2.6, TOP = 5.1, far = p.level > 1, n = far ? 8 : 16, seg = far ? 1 : p.level ? 1 : 2, door = Math.floor(n / 4);
  p.step(STEP.base); p.drum('dark', 0, -C.deep, 0, far ? [[R + 0.15, 0], [R + 0.15, C.deep + 0.1]] : [[R + 0.3, 0], [R + 0.3, C.deep + 0.1], [0, C.deep + 0.1]], { seg: n });
  p.step(STEP.frame); if (!far) { beam(p, 'wood', [0, 0, 0], [0, damage > 1 ? 2.5 : TOP, 0], 0.1); for (let i = 0; i < 8; i++) beam(p, 'wood', polar(R - 0.1, i / 8 * TAU, 0), polar(R - 0.1, i / 8 * TAU, damage > 1 ? between(p, 0.8, H) : H), 0.055); }
  const stripe = (i) => (i % 2 ? 'roof' : 'hide'), arc = (i) => ({ a0: i / n * TAU, a1: (i + 1) / n * TAU, seg });
  for (let i = 0; i < n; i++) {
    const h = damage > 1 ? between(p, 0.35, 1.7) : H, burnt = damage && (i % 5 === 1) ? 0.45 : 1;
    p.step(STEP.walls);
    if (i !== door || damage > 1) p.drum(stripe(i), 0, 0.08, 0, [[R, 0], [R - 0.05, h]], { ...arc(i), k: [0.75 * burnt, burnt] });
    if (damage > 1) { p.drum(stripe(i), 0, 0.08, 0, [[R - 0.13, h], [R - 0.13, 0]], { ...arc(i), k: 0.4 }); continue; }
    p.step(STEP.roof);
    const roof = [[R + 0.45, H - 0.02], [R * 0.55, 3.45], [0.06, TOP]];
    if (damage === 1 && (i === 2 || i === 7)) { p.drum(stripe(i), 0, 0, 0, roof.slice(0, 2), { ...arc(i), k: 0.45 }); if (!far) p.drum('void', 0, -0.08, 0, roof.slice().reverse(), arc(i)); }
    else p.drum(stripe(i), 0, 0, 0, far ? [roof[0], roof[2]] : roof, { ...arc(i), k: far ? [burnt * 0.9, burnt] : [0.9 * burnt, burnt, burnt] });
    // the scalloped valance under the eave
    if (!far && !(damage === 1 && i % 4 === 1)) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; p.sheet('flag', (u, v) => polar(R + 0.47, a0 + (a1 - a0) * u, H - 0.02 - v * (0.2 + 0.22 * Math.sin(Math.PI * u))), { nu: p.level ? 2 : 4, nv: 1, w: 1.1, h: 0.4 }); }
  }
  if (damage < 2) {
    p.step(STEP.trim);
    if (!far) {
      p.drum('void', 0, 0.1, 0, [[R - 0.5, 0], [R - 0.5, H - 0.2]], { seg: 10 });
      for (const s of [-1, 1]) { const e = polar(R + 0.02, FRONT + s * Math.PI / n, 0); beam(p, 'wood', e, [e[0], H, e[2]], 0.08); p.sheet('flag', (u, v) => [e[0] + s * u * 0.55 * (1 - v * 0.8), 0.1 + v * (H - 0.15), e[2] + 0.03 + u * 0.5 * (1 - v)], { nu: 3, nv: 3, w: 0.6, h: 2.4 }); }
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU + FRONT; guy(p, polar(R + 0.4, a, H - 0.05), Math.cos(a) * 3.2, Math.sin(a) * 3.2); }
      p.drum('flag', 0, TOP - 0.05, 0, [[0.05, 0], [0.17, 0.14], [0.02, 0.3]], { seg: 8 });
    } else p.block('flag', 0, 0.1, R - 0.02, 0.9, 2.1, 0.1);
  } else { p.drum('rubble', 0, 0.11, 0, [[R - 0.15, 0], [0, 0.04]], { seg: n, k: 0.4 }); rubble(p, 1.4, 1.8, 1.4); rubble(p, -1, -0.6, 1.3, 7); }
  const flag = damage > 1 ? flagPole(p, 0, 0, 0, 4.2, { damage }) : flagPole(p, 0, TOP, 0, 1.2, { size: 1.4 });
  return { door: [0, 0, R + 0.4], smoke: undefined, flag, smooth: ['roof'] };
}
