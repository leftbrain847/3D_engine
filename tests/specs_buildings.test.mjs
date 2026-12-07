import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useKit } from '../src/content.js';
import { kit1924 } from '../kits/1924/index.js';

useKit(kit1924); // the engine starts empty; these tests use the 1924 kit's content
import { readFileSync } from 'node:fs';
import {
  SCHEMAS, KINDS, fieldsOf, validate, withDefaults, migrate, newSpec, clampToSchema, getPath, setPath, resolveColor, COLOR_TOKENS,
} from '../src/specs.js';
import { buildBuilding, interiorLink, BUILDING } from '../src/buildings.js';
import { buildInterior, INTERIOR } from '../src/interiors.js';

const dir = new URL('../kits/1924/presets/', import.meta.url);
const PRESETS = JSON.parse(readFileSync(new URL('index.json', dir))).building;
const preset = (n) => JSON.parse(readFileSync(new URL(`${n}.json`, dir)));
const posHash = (group) => {
  let h = 0, n = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) { h = (h * 31 + Math.round(a[i] * 1000)) | 0; n++; }
    if (o.isInstancedMesh) { const m = o.instanceMatrix.array; for (let i = 0; i < m.length; i++) h = (h * 31 + Math.round(m[i] * 1000)) | 0; if (o.instanceColor) for (const c of o.instanceColor.array) h = (h * 31 + Math.round(c * 1000)) | 0; }
  });
  return `${h}:${n}`;
};
const errorsAt = (spec, path) => validate(spec).errors.filter((e) => e.path === path);

test('every schema field has a default that passes its own check', () => {
  for (const kind of KINDS) {
    const s = SCHEMAS[kind];
    assert.ok(Number.isInteger(s.version) && s.version >= 1, kind);
    assert.ok(['ready', 'stub'].includes(s.status) && s.phase >= 1, kind);
    for (const f of fieldsOf(kind)) {
      assert.ok(f.default !== undefined, `${kind}.${f.path} has a default`);
      assert.ok(f.label && f.type, `${kind}.${f.path} has a label and type`);
      if (f.type === 'number' || f.type === 'int') assert.ok(f.min <= f.default && f.default <= f.max, `${kind}.${f.path} default in range`);
      if (f.type === 'enum') assert.ok(f.options.includes(f.default), `${kind}.${f.path} default is an option`);
    }
    const spec = withDefaults({ kind });
    assert.deepEqual(validate(spec), { ok: true, errors: [] }, `${kind} defaults validate`);
  }
});

test('the building schema covers the full format; interior kinds match interiors.js', () => {
  const paths = fieldsOf('building').map((f) => f.path);
  for (const p of ['footprint.w', 'footprint.d', 'floors', 'floor_height', 'roof.shape', 'facade.bays', 'facade.window_style', 'facade.storefront', 'facade.cornice',
    'facade.awning.color', 'facade.sign.text', 'facade.door_side', 'facade.door_bay', 'wall', 'trim', 'interior.kind']) assert.ok(paths.includes(p), p);
  assert.deepEqual(fieldsOf('building').find((f) => f.path === 'roof.shape').options, ['flat', 'gable', 'hip']);
  assert.deepEqual(fieldsOf('building').find((f) => f.path === 'wall').options, ['brick', 'stone', 'clapboard', 'stucco']);
  assert.deepEqual(fieldsOf('building').find((f) => f.path === 'interior.kind').options.slice(1), INTERIOR.kinds);
});

test('every preset validates and builds without a DOM', () => {
  assert.equal(typeof document, 'undefined');
  assert.ok(PRESETS.length >= 5);
  for (const n of PRESETS) {
    const s = preset(n), v = validate(s);
    assert.deepEqual(v.errors, [], n);
    const b = buildBuilding(s, {}, null, { device: 'phone' });
    assert.ok(b.group.children.length >= 5, n);
    assert.ok(b.stats.windows > 0, n);
    assert.ok(b.footprint.height > s.ground_height, n);
    assert.equal(b.group.getObjectByName('walls')?.isMesh, true, n);
  }
});

test('invalid specs give useful errors in plain words', () => {
  assert.match(validate(null).errors[0].message, /JSON object/);
  assert.match(validate({}).errors[0].message, /no kind/);
  assert.match(validate({ kind: 'spaceship' }).errors[0].message, /isn't one the engine knows/);
  const base = newSpec('building');
  assert.match(errorsAt({ ...base, floors: 12 }, 'floors')[0].message, /Floors is 12, but it must be between 1 and 8/);
  assert.match(errorsAt({ ...base, floors: 2.5 }, 'floors')[0].message, /whole number/);
  assert.match(errorsAt({ ...base, floors: 'two' }, 'floors')[0].message, /should be a number/);
  assert.match(errorsAt(setPath(base, 'roof.shape', 'dome'), 'roof.shape')[0].message, /isn't one of the choices: flat, gable, hip/);
  assert.match(errorsAt({ ...base, trim: 'blurple' }, 'trim')[0].message, /colour name .* hex code/);
  assert.match(errorsAt({ ...base, id: 'Corner Bank' }, 'id')[0].message, /lowercase letters/);
  assert.match(errorsAt(setPath(base, 'facade.windw_style', 'sash'), 'facade.windw_style')[0].message, /Did you mean "facade.window_style"/);
  assert.match(errorsAt({ ...base, version: 9 }, 'version')[0].message, /newer version/);
  // combinations that can't be built
  assert.match(errorsAt(setPath(setPath(base, 'footprint.w', 6), 'facade.bays', 12), 'facade.bays')[0].message, /don't fit on a 6 m front.*at most 4 bays/);
  assert.match(errorsAt(setPath(base, 'facade.door_bay', 5), 'facade.door_bay')[0].message, /only has 3 bays\. Pick a bay from 1 to 3/);
  const side = setPath(setPath(base, 'facade.door_side', 'left'), 'facade.door_bay', 2);
  assert.match(errorsAt(side, 'facade.door_bay')[0].message, /no window bays, so the door goes in the middle/);
  assert.match(errorsAt(setPath(base, 'facade.door_width', 2.6), 'facade.door_width')[0].message, /doesn't fit in a 2\.67 m bay/);
  assert.match(errorsAt({ ...base, ground_height: 3 }, 'ground_height')[0].message, /storefront needs a ground floor/);
  assert.match(errorsAt(setPath(base, 'interior.variant', 'bank'), 'interior.variant')[0].message, /only applies to an office/);
  // stubs validate too
  assert.match(validate({ kind: 'outfit', choices: { suit_pattern: 'tartan' } }).errors[0].message, /Outfit pattern is "tartan"/);
  // errors never stop a build: out-of-range values are clamped
  const b = buildBuilding({ ...base, floors: 40, footprint: { w: -3, d: 12 } }, {}, 1, { device: 'phone' });
  assert.equal(b.spec.floors, 8); assert.equal(b.footprint.w, 4);
});

test('withDefaults fills, migrate brings old saves up, paths copy', () => {
  const s = withDefaults({ kind: 'building', floors: 4, roof: { shape: 'hip' } });
  assert.equal(s.floors, 4); assert.equal(s.roof.shape, 'hip'); assert.equal(s.roof.pitch, 30); assert.equal(s.version, SCHEMAS.building.version);
  const old = { kind: 'building', id: 'old_one', floors: 2 }; // unversioned draft = version 0
  const m = migrate(old);
  assert.equal(m.version, SCHEMAS.building.version); assert.equal(old.version, undefined, 'migrate does not mutate');
  assert.equal(migrate({ kind: 'building', version: 99 }).version, 99, 'newer saves come back unchanged');
  const t = setPath(s, 'facade.awning.on', false);
  assert.equal(getPath(t, 'facade.awning.on'), false); assert.equal(s.facade.awning.on, true); assert.equal(t.roof, s.roof);
  assert.equal(clampToSchema({ kind: 'building', floors: 0 }).floors, 1);
  assert.equal(resolveColor('oxblood'), parseInt(COLOR_TOKENS.oxblood.slice(1), 16)); assert.equal(resolveColor('#00ff00'), 0x00ff00); assert.equal(resolveColor('nope'), null);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s, 'a spec is plain JSON');
});

test('same spec and seed give the same geometry; another seed changes only the details', () => {
  for (const n of PRESETS) {
    const s = preset(n);
    const a = buildBuilding(s, {}, 7, { device: 'phone' }), b = buildBuilding(s, {}, 7, { device: 'phone' });
    assert.equal(posHash(a.group), posHash(b.group), n);
    assert.deepEqual(a.door, b.door); assert.deepEqual(a.signAnchor, b.signAnchor);
    const c = buildBuilding(s, {}, 8, { device: 'phone' });
    assert.equal(c.stats.tris, a.stats.tris, `${n}: seed changes tints, not shape`);
  }
  const s = preset('tenement');
  assert.notEqual(posHash(buildBuilding(s, {}, 7).group), posHash(buildBuilding(s, {}, 8).group), 'seed varies pane tints');
  assert.equal(posHash(buildBuilding(s, {}, null).group), posHash(buildBuilding(s, {}, s.seed).group), 'default seed is spec.seed');
});

test('the door is on the facade of its side, with a real opening in the wall', () => {
  const T = BUILDING.wall_t;
  const cases = PRESETS.map(preset);
  for (const side of ['front', 'right', 'back', 'left']) cases.push(newSpec('building', { 'facade.door_side': side, 'facade.side_bays': 3, 'facade.back_windows': true, 'facade.door_bay': 2, 'footprint.d': 14 }));
  for (const s of cases) {
    const b = buildBuilding(s, {}, 3, { device: 'phone' }), { w, d } = b.footprint, dr = b.door;
    const label = `${s.id} ${dr.side}`;
    const onPlane = { front: Math.abs(dr.z - d / 2), back: Math.abs(dr.z + d / 2), right: Math.abs(dr.x - w / 2), left: Math.abs(dr.x + w / 2) }[dr.side];
    assert.ok(onPlane < 1e-9, `${label} on its wall plane`);
    const along = dr.side === 'front' || dr.side === 'back' ? dr.x : dr.z, half = (dr.side === 'front' || dr.side === 'back' ? w : d - 2 * T) / 2;
    assert.ok(Math.abs(along) + dr.width / 2 < half, `${label} within the wall`);
    // outside is out, inside is in, heading faces out
    const inRect = (p) => Math.abs(p.x) < w / 2 && Math.abs(p.z) < d / 2;
    assert.ok(!inRect(dr.outside) && inRect(dr.inside), label);
    assert.ok(Math.abs(Math.sin(dr.heading) - Math.sign(dr.outside.x - dr.x)) < 1e-9 || Math.abs(Math.cos(dr.heading) - Math.sign(dr.outside.z - dr.z)) < 1e-9, `${label} heading faces out`);
    // no wall faces inside the door gap
    const pos = b.group.getObjectByName('walls').geometry.attributes.position; let blocked = 0;
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const u = dr.side === 'front' || dr.side === 'back' ? cx - dr.x : cz - dr.z, k = { front: cz - d / 2, back: -cz - d / 2, right: cx - w / 2, left: -cx - w / 2 }[dr.side];
      if (Math.abs(u) < dr.width / 2 - 0.02 && cy > 0.02 && cy < dr.height - 0.02 && k > -T + 0.01 && k < -0.01) blocked++;
    }
    assert.equal(blocked, 0, `${label} door gap is open`);
  }
});

test('window openings are real holes: wall faces stop at the opening, panes sit inside it', () => {
  const s = newSpec('building', { 'facade.storefront': false, 'facade.awning.on': false, floors: 2 });
  const b = buildBuilding(s, {}, 1, { device: 'desktop' }), d = s.footprint.d, T = BUILDING.wall_t;
  const panes = b.group.children.filter((o) => o.isInstancedMesh && o.name.endsWith('_glass'));
  assert.ok(panes.length && panes.reduce((n, o) => n + o.count, 0) === b.stats.windows);
  // the first front window on the upper floor: its centre is open wall
  const pos = b.group.getObjectByName('walls').geometry.attributes.position, bayW = s.footprint.w / s.facade.bays, u = -s.footprint.w / 2 + bayW / 2, y = s.ground_height + 0.85 + 0.8;
  let hits = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const xs = [0, 1, 2].map((j) => pos.getX(i + j)), ys = [0, 1, 2].map((j) => pos.getY(i + j)), zs = [0, 1, 2].map((j) => pos.getZ(i + j));
    if (Math.max(...zs) < d / 2 - T - 0.01) continue; // only the front wall
    if (Math.min(...zs) > d / 2 - 1e-6 || Math.max(...zs) < d / 2 - T + 1e-6) { if (Math.min(...xs) < u - 0.1 && Math.max(...xs) > u + 0.1 && Math.min(...ys) < y && Math.max(...ys) > y) hits++; }
  }
  assert.equal(hits, 0, 'no wall face covers the window centre');
  const m = new (panes[0].matrixWorld.constructor)(); panes[0].getMatrixAt(0, m);
  assert.ok(Math.abs(m.elements[14] - d / 2) < 1e-6, 'window instances sit on the outer wall face');
  panes[0].geometry.computeBoundingBox();
  const bb = panes[0].geometry.boundingBox; // local: +z out of the wall, so the pane is inside the wall's thickness
  assert.ok(bb.max.z < 0 && bb.min.z > -T, 'pane set back inside the opening');
});

test('triangle budget per building on phones, dropping detail when it must', () => {
  for (const n of PRESETS) {
    const b = buildBuilding(preset(n), {}, 1, { device: 'phone' });
    assert.ok(b.stats.tris <= BUILDING.budget.phone.tris, `${n}: ${b.stats.tris}`);
    assert.equal(b.stats.over, false);
  }
  for (const style of ['sash', 'arched', 'paired', 'tall', 'industrial']) for (const shape of ['flat', 'gable', 'hip']) {
    const big = newSpec('building', { 'footprint.w': 30, 'footprint.d': 40, floors: 8, 'facade.bays': 12, 'facade.side_bays': 12, 'facade.back_windows': true, 'facade.cornice': 'bracketed', 'facade.window_style': style, 'roof.shape': shape });
    assert.ok(validate(big).ok, style);
    const b = buildBuilding(big, {}, 1, { device: 'phone' });
    assert.ok(b.stats.tris <= BUILDING.budget.phone.tris, `${style}/${shape}: ${b.stats.tris} tris at detail ${b.stats.detail}`);
  }
  const full = buildBuilding(preset('bank'), {}, 1, { device: 'desktop' });
  assert.equal(full.stats.detail, BUILDING.detail_levels - 1, 'small buildings keep full detail');
});

test('materials: game materials by token, tint functions, plain-colour fallback shared between buildings', async () => {
  const THREE = await import('three');
  const brick = new THREE.MeshStandardMaterial({ name: 'game_brick' }); const tinted = [];
  const b = buildBuilding(preset('tenement'), { brick, trim: (hex) => { tinted.push(hex); return new THREE.MeshStandardMaterial({ color: hex }); } }, 1);
  assert.equal(b.group.getObjectByName('walls').material, brick);
  assert.ok(tinted.includes(resolveColor('cream')));
  const a1 = buildBuilding(preset('diner'), {}, 1), a2 = buildBuilding(preset('diner'), {}, 2);
  assert.equal(a1.group.getObjectByName('walls').material, a2.group.getObjectByName('walls').material);
  assert.equal(a1.group.getObjectByName('b_awning').material.color.getHex(), resolveColor('red'));
});

test('sign anchor and interior link', () => {
  const diner = buildBuilding(preset('diner'), {}, 1);
  assert.equal(diner.signAnchor.text, 'EAT'); assert.equal(diner.signAnchor.side, 'front'); assert.ok(diner.signAnchor.shown);
  assert.ok(Math.abs(diner.signAnchor.z - (diner.footprint.d / 2 + 0.105)) < 1e-9, 'sign face just proud of the front wall');
  assert.equal(buildBuilding(preset('church'), {}, 1).signAnchor.shown, false);
  for (const n of PRESETS) {
    const b = buildBuilding(preset(n), {}, 1), L = b.interior;
    assert.ok(L && INTERIOR.kinds.includes(L.kind), n);
    const room = buildInterior(L.kind, { ...L.spec, device: 'phone' }, {}, 1);
    // turn the room's door into building space: it should sit just inside the building's door
    const c = Math.cos(L.rotation), s = Math.sin(L.rotation), x = room.door.x * c + room.door.z * s, z = -room.door.x * s + room.door.z * c;
    assert.ok(Math.hypot(x - b.door.x, z - b.door.z) < BUILDING.wall_t * 2 + 0.3, `${n}: room door ${x.toFixed(2)},${z.toFixed(2)} vs ${b.door.x.toFixed(2)},${b.door.z.toFixed(2)}`);
  }
  assert.equal(interiorLink(newSpec('building', { 'interior.kind': 'none' }), { side: 'front', x: 0, z: 0 }), null);
});
