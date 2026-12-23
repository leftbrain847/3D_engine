// The gallery's list of motions: every gait, style of walking and act, played by a dressed person who can be turned while
// he moves, with a body and an outfit to choose. Hands open on their own item, with a menu of grips.
import * as THREE from 'three';
import { loadFigureAssets, makeFigure, teamCache } from '../../../src/figures.js';
import { loadMotionLibrary, createMotion } from '../../../src/motion.js';
import { footballKit, footballMotionTable } from '../../../kits/football/index.js';
import { withGaits, GAITS } from '../../../src/gaits.js';
import { withGaitStyles, GAIT_STYLES } from '../../../src/gait_styles.js';
import { actLoader } from '../../../src/acts.js';
import { addHands, GRIP_NAMES } from '../../../src/hands.js';
import { ALL_ACTS, GALLERY, galleryOutfit } from '../../motion_sets.js';
import { actStage, holdThings } from '../../motion_props.js';
import { loadMount } from '../../mounts.js';
import { pairAt, ACT_PAIRS } from '../../../src/acts_pair.js';
import { withMoves, climbName, MOVES } from '../../../src/moves.js';
import { crowdFace } from '../../../src/crowd_skin.js';
import { readClothes } from '../../../src/garments.js';
import { readUrl } from '../../../src/asset_urls.js';
import { outfits as sewn } from '../../../kits/1924/outfits.js';
import { SCORES } from './motion_scores.js';

const words = (s) => s.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()), BODIES = Object.keys(GALLERY.bodies), OUTFITS = GALLERY.outfits;
const note = (id) => (SCORES[id] ? `Reviewer's score: ${SCORES[id]} of 5` : 'Not scored yet');
let kit = null; const ready = () => (kit ??= (async () => {
  const assets = await loadFigureAssets(footballKit.figures), base = await loadMotionLibrary(footballKit.motions.gltf, footballMotionTable(await (await fetch(footballKit.motions.meta)).json()));
  return { assets, clothes: await readClothes(assets, { path: sewn.clothes, read: readUrl }), load: actLoader(withGaitStyles(withGaits(base, assets.skeleton), assets.skeleton), assets.skeleton, ALL_ACTS) };
})());

/** Half-metre tiles that run back under someone who walks. */
let tiles = null; function tileMap() { if (tiles) return tiles; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#a3a48f'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#8f917d'; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32); return (tiles = c); }
function ground() { const t = new THREE.CanvasTexture(tileMap()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.position.y = 0.002; m.receiveShadow = true; return m; }
const free = (o) => o.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); for (const m of [x.material].flat()) if (m.map) m.map.dispose(); } });

/** Everyone has his own face, hair and skin from the shared range (src/crowd_skin.js), always the same one for a motion. */
const HAIR = ['side_part', 'slick', 'crew', 'textured', 'buzz', 'curly_top']; // cuts a man of 1924 could have
const faceOf = (id) => { for (let k = 0; ; k++) { const f = crowdFace(`${id} ${k}`); if (HAIR.includes(f.choices.hair) || k > 40) return f; } };

/** The gallery's outfits that have sewn clothes (kits/1924/outfits.js); any other is the older, tailored one. */
const SEWN = { chef: 'chef', waiter: 'waiter', casual: 'hero', prisoner: 'prisoner', fatigues: 'mechanic', officer: 'lieutenant', field: 'private' };
async function clothe(name) { const { clothes } = await ready(), id = SEWN[name], set = sewn.sets[id]; if (!set) return galleryOutfit(name); await clothes.load(set.wear); return clothes.outfit({ key: id, ...set }); }

/** One person doing one thing. o: { action, speed, act, grips: true for the hands' item } */
async function player(o) {
  const { assets, load } = await ready(), a = o.act, root = new THREE.Group(), floor = ground(), stage = a ? actStage(a) : null; root.add(floor); if (stage) root.add(stage); const mount = a?.mount ? await loadMount(a.mount, a.side) : null, sway = new THREE.Vector3(), at2 = [new THREE.Vector3(), new THREE.Vector3()], pace = a?.mount ? a.pace?.[0] ?? 7 : 0; if (mount) root.add(mount.object);
  if (a?.move && !load.lib.clips[a.name]) { const x = withMoves(load.lib, assets.skeleton); Object.assign(load.lib.clips, x.clips); Object.assign(load.lib.table.clips, x.table.clips); for (const [n, v] of Object.entries(x.table.actions)) load.lib.table.actions[n] ??= v; }
  if (a) { load.need(a.name); for (const x of ALL_ACTS) if (a.next?.startsWith(x.name) || x.name === 'attention' || x.name === 'seated') load.need(x.name); }
  let body = 'average', outfit = a?.outfit ?? o.outfit ?? (a?.group === 'Kitchen' ? 'chef' : 'casual'), grip = 'relaxed', fig, m, things, z = 0, t = 0, phase = 'in';
  // the man he inspects, facing him, or searches from behind
  let man = null; if (a?.prop === 'post') { load.need('attention'); load.need('be_searched'); const x = makeFigure(assets, { spec: { kind: 'character', values: {} }, face: faceOf(`${a.name} man`), outfit: await clothe(a.name === 'search_man' ? 'prisoner' : 'field'), team: teamCache(), device: 'phone', level: 0 }); addHands(x); x.root.position.set(0, x.ground, a.name === 'search_man' ? 0.62 : 0.6); x.root.rotation.y = a.name === 'search_man' ? 0 : Math.PI; root.add(x.root); man = { fig: x, m: createMotion(x, load.lib, { facing: false }) }; }
  const begin = () => { m?.dispose?.(); m = createMotion(fig, load.lib, { facing: false }); t = 0; phase = 'in'; };
  let wearing = null, asked = 0; const dress = async () => { const mine = ++asked, w = await clothe(outfit); if (mine !== asked) return; wearing = w; if (fig) { things?.dispose(); root.remove(fig.root); m?.dispose?.(); m = null; fig.dispose?.(); } fig = makeFigure(assets, { spec: { kind: 'character', values: { ...GALLERY.bodies[body] } }, face: faceOf(a?.name ?? o.action), outfit: wearing, team: teamCache(), device: 'phone', level: 0 }); addHands(fig); root.add(fig.root); things = holdThings(fig, a ?? o.holds); begin(); };
  await dress();
  const loops = a && !a.once ? Math.max(1, Math.round(5 / a.seconds)) * a.seconds : 0, clip = (n) => (load.lib.table.clips[n] ?? load.lib.table.clips[`${n}_in`]).duration;
  const update = (dt) => {
    t += dt; let action = o.action, at = t;
    if (a?.once) { const d = clip(a.name); if (t > d + 0.9) begin(); action = a.name; at = Math.min(t, d); }
    else if (a) { const i = clip(a.name), out = clip(`${a.name}_out`); if (t < i + loops) { action = a.name; at = t; } else { if (phase !== 'out') { phase = 'out'; } action = `${a.name}_out`; at = t - i - loops; if (t > i + loops + out + 0.6) { begin(); action = a.name; at = 0; } } }
    // an act that ends elsewhere stays there until it starts again; then the game would move the root
    if (!(a?.once && a.goes && at >= clip(a.name))) { m.setAction(action, { speed: o.speed ?? 0, heading: 0 }); z += (o.speed ?? 0) * dt; if (mount) { mount.update(dt, pace); mount.seat(sway); fig.root.position.copy(sway); floor.material.map.offset.y -= pace * dt; } else fig.root.position.set(0, fig.ground, z); m.update(dt); }
    root.position.z = -z; floor.position.z = Math.round(z); if (o.grips) for (const s of ['left', 'right']) fig.hands.grip(s, grip, { fade: 0.2 }); if (o.holds) for (const s of ['left', 'right']) fig.hands.grip(s, o.holds.grips[s], { fade: 0.2 });
    if (man) { man.m.setAction(a.name === 'search_man' ? 'be_searched_loop' : 'attention_loop', {}); man.m.update(dt); man.fig.stepCloth?.(dt); }
    fig.stepCloth?.(dt); root.updateMatrixWorld(true); if (mount && a.grips.left === 'handle') { ['left', 'right'].forEach((s, i) => { const h = fig.hands.hold(s, 'handle'); fig.hands.bone(s).localToWorld(at2[i].copy(h.position)); }); mount.hold(at2); } const now = m.state.entries.at(-1)?.name; things.update(now, at); if (stage) stage.userData.follow?.(fig, t, a.once ? a.name : t < clip(a.name) ? a.name : `${a.name}_loop`);
  };
  if (a?.treads || a?.rungs || a?.stage) floor.visible = false; root.position.y = a?.stage ?? (a?.treads ? 0.72 : mount?.lift ?? 0); if (mount) floor.position.y = 0.004 - mount.lift; 
  const lift = root.position.y, focus = mount ? [0, a.mount === 'saddle' ? 1.25 : 1.1, a.mount === 'cart' ? 0.9 : 0] : o.grips ? [-0.3, 1.36, 0.42] : a?.goes ? [0, 0.9 + lift + a.goes[1] / 2, a.goes[0] / 2] : [0, 0.92 + lift, a?.table ? 0.25 : 0];
  let tris = 0; root.traverse((x) => { if (x.isSkinnedMesh && x.visible) tris += (x.geometry.index?.count ?? x.geometry.attributes.position.count) / 3; });
  return { object: root, plays: true, update, focus, radius: mount ? { saddle: 1.75, cart: 2.6, car: 2.1, truck: 2.3 }[a.mount] : o.grips ? 0.24 : a?.goes ? 1.15 + Math.abs(a.goes[1]) / 2 : 1.12, az: mount ? 58 : a?.view != null ? (a.view * 180) / Math.PI : o.grips ? 60 : 32, el: 8, shotAt: o.shotAt ?? (a ? (a.once ? clip(a.name) * 0.45 : clip(a.name) + a.seconds * 0.4) : 1.3), info: `Person: ${Math.round(tris).toLocaleString('en-US')} triangles`,
    tools: [...(o.grips ? [{ label: 'Grip', options: GRIP_NAMES.map(words), value: 0, pick: (i) => { grip = GRIP_NAMES[i]; } }] : []), { label: 'Outfit', options: OUTFITS.map(words), value: OUTFITS.indexOf(outfit), pick: (i) => { outfit = OUTFITS[i]; dress(); } }, { label: 'Body', options: BODIES.map(words), value: 0, pick: (i) => { body = BODIES[i]; dress(); } }],
    dispose() { asked++; man?.m.dispose?.(); man?.fig.dispose?.(); things?.dispose(); mount?.dispose(); m?.dispose?.(); fig.dispose?.(); free(floor); if (stage) stage.traverse((x) => x.geometry?.dispose?.()); } };
}

/** Two people, each playing his part of a pair (src/acts_pair.js). */
async function couple(kind, outfits) {
  const { assets, load } = await ready(), P = pairAt(kind, { x: 0, z: 0, heading: 0 }), acts = ['a', 'b'].map((k) => ALL_ACTS.find((x) => x.name === P[k].action)), root = new THREE.Group(), floor = ground(); root.add(floor); for (const a of acts) if (a) load.need(a.name);
  const wear = await Promise.all(outfits.map(clothe)), make = (k, i) => { const fig = makeFigure(assets, { spec: { kind: 'character', values: i ? { weight: -0.2 } : {} }, face: faceOf(`${kind} ${i}`), outfit: wear[i], team: teamCache(), device: 'phone', level: 0 }); addHands(fig); fig.root.position.set(P[k].x, fig.ground, P[k].z); fig.root.rotation.y = P[k].heading; root.add(fig.root); return { fig, act: acts[i], action: P[k].action, x: P[k].x, z: P[k].z, things: holdThings(fig, acts[i]), m: null }; };
  const both = [make('a', 0), make('b', 1)], mid = [(P.a.x + P.b.x) / 2, 0.95, (P.a.z + P.b.z) / 2], long = P.walk ? 0 : Math.max(...acts.map((a) => a.once.at(-1)[0])); let t = 0, z = 0;
  const begin = () => { t = 0; for (const p of both) { p.m?.dispose?.(); p.m = createMotion(p.fig, load.lib, { facing: false }); if (P.walk) p.m.setAction(p.action, { speed: P.walk, phase: 0 }); } }; begin();
  const update = (dt) => { t += dt; if (long && t > long + 0.8) begin(); z += P.walk * dt; for (const p of both) { p.m.setAction(P.walk || t < p.act.once.at(-1)[0] ? p.action : 'stand', { speed: P.walk, heading: 0 }); p.fig.root.position.z = p.z + z; p.m.update(dt); p.things.update(p.m.state.entries.at(-1)?.name, t); p.fig.stepCloth?.(dt); } root.position.z = -z; floor.position.z = Math.round(z); };
  let tris = 0; root.traverse((x) => { if (x.isSkinnedMesh && x.visible) tris += (x.geometry.index?.count ?? x.geometry.attributes.position.count) / 3; });
  return { object: root, plays: true, update, focus: mid, radius: 1.15, az: P.walk ? 35 : 90, el: 6, shotAt: long ? 1.2 : 1, info: `Two people: ${Math.round(tris).toLocaleString('en-US')} triangles`, dispose() { for (const p of both) { p.things.dispose(); p.m?.dispose?.(); p.fig.dispose?.(); } free(floor); } };
}
const PAIRS = { handshake: ['Shake hands', ['casual', 'officer']], hand_over: ['Hand over an envelope', ['officer', 'casual']], help_along: ['Help a hurt man walk', ['casual', 'prisoner']], escort: ['Walk a prisoner', ['field', 'prisoner']] };

const PACE = { stand: 0, stroll: GAITS.pace.stroll, walk: GAITS.pace.walk, brisk_walk: GAITS.pace.brisk, jog: GAITS.pace.jog, run: GAITS.pace.run, sprint: GAITS.pace.sprint };
const act = (n) => ALL_ACTS.find((a) => a.name === n), long = (a) => (a.once ? `${a.once.at(-1)[0].toFixed(1)} s` : `${a.seconds.toFixed(1)} s loop, with a way in and out`);
const item = (a) => ({ id: a.name, name: words(a.name), group: a.group, size: long(a), note: note(a.name), build: () => player({ act: a }) });
/** The wall climbs, from the street moves: a wall of each baked height, its face where the clip expects it. */
const WALLS = MOVES.climb.heights.map((h) => ({ name: climbName(h), move: true, group: 'Climbing', once: [[0, {}], [MOVES.climb.duration, {}]], goes: [MOVES.climb.face + MOVES.climb.onTop, h], grips: { left: 'relaxed', right: 'relaxed' }, blocks: [[1.8, h, 0.8, 0, h / 2, MOVES.climb.face + 0.4, 'white']], view: 2.15, outfit: 'fatigues' }));
/** How long an item takes to show itself once (s). */
export const span = (id) => { const two = ACT_PAIRS[id.replace('pair_', '')]; if (id.startsWith('pair_')) return two.walk ? 1.34 : ALL_ACTS.find((x) => x.name === two.b).once.at(-1)[0]; const a = [...ALL_ACTS, ...WALLS].find((x) => x.name === id); return !a ? 1.2 : a.once ? a.once.at(-1)[0] : (a.in ?? 0.7) + Math.max(a.seconds, 1.2); };
export const items = [
  ...Object.entries(PACE).map(([n, v]) => ({ id: `gait_${n}`, name: words(n), group: 'Walking and running', size: v ? `${v.toFixed(1)} m/s` : 'Standing', note: note(n), build: () => player({ action: v ? 'move' : 'stand', speed: v }) })),
  ...Object.entries(PAIRS).map(([k, [name, outfits]]) => ({ id: `pair_${k}`, name, group: 'Two people', size: ACT_PAIRS[k].walk ? `${ACT_PAIRS[k].walk.toFixed(1)} m/s` : `${ALL_ACTS.find((x) => x.name === ACT_PAIRS[k].b).once.at(-1)[0].toFixed(1)} s`, note: note(`pair_${k}`), build: () => couple(k, outfits) })),
  ...Object.entries(GAIT_STYLES).filter(([n]) => !Object.values(ACT_PAIRS).some((p) => p.a === n || p.b === n)).map(([n, s]) => ({ id: `style_${n}`, name: words(n), group: 'Ways of walking', size: `${s.speeds[0].toFixed(1)} m/s`, note: note(n), build: () => player({ action: n, speed: s.speeds[0], holds: n === 'tray_walk' ? act('hold_tray_up') : null, outfit: { march: 'field', stroll: 'officer', tray_walk: 'waiter', limp: 'prisoner', tired: 'prisoner' }[n] }) })),
  ...ALL_ACTS.filter((a) => a.group === 'Starts, stops and turns').map((a) => item(a)),
  { id: 'hands', name: 'Hands with 22 grips', group: 'Hands', size: '15 joints a hand', note: 'Choose a grip', build: () => player({ act: act('show_hands'), grips: true, outfit: 'casual' }) },
  ...WALLS.map((a) => ({ ...item(a), name: `Climb a ${a.goes[1]} m wall`, ...(a === WALLS[1] ? {} : { variantOf: `Climb a ${WALLS[1].goes[1]} m wall` }) })),
  ...ALL_ACTS.filter((a) => a.name !== 'show_hands' && a.group !== 'Two people' && a.group !== 'Starts, stops and turns').map((a) => item(a)),
];
