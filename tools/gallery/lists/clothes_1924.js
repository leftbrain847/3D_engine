// A gallery list of every outfit in sewn clothes (kits/1924/outfits.js) on a person who can stand, walk, run and sit, on
// several bodies, and a close look at the cloth of each.
import * as THREE from 'three';
import { loadFigureAssets, makeFigure, teamCache } from '../../../src/figures.js';
import { crowdFace } from '../../../src/crowd_skin.js';
import { readClothes } from '../../../src/garments.js';
import { createMotion, readMotionLibrary, setAction } from '../../../src/motion.js';
import { withMoves } from '../../../src/moves.js';
import { withStandMoves } from '../../../src/stand_moves.js';
import { withGaits } from '../../../src/gaits.js';
import { withGaitStyles } from '../../../src/gait_styles.js';
import { readUrl, textureUrl } from '../../../src/asset_urls.js';
import { footballKit, footballMotionTable } from '../../../kits/football/index.js';
import { outfits } from '../../../kits/1924/outfits.js';

const PLAYERS = new URL('../../../kits/football/assets/players/', import.meta.url).href;
const MOVES = [['Stand', 'stand'], ['Walk', 'move', 1.35], ['Run', 'move', 4.2], ['Sit', 'sit'], ['Crouch', 'crouch'], ['Hands up', 'hands_up'], ['Salute', 'salute']];
const WOMAN = { gender: 1, muscle: -0.35, bust: 0.15, hips: 0.15, waist: -0.15 }; // as FACES.sexes.female
const BODIES = [['Average', {}], ['Heavy', { weight: 1.2 }], ['Thin', { weight: -1 }], ['Short woman', { height: -1, ...WOMAN }], ['Woman', WOMAN], ['Tall', { height: 1 }]];
const CLOSE = { chest: [[0, 1.33, 0.02], 0.27], legs: [[0, 0.3, 0.03], 0.34] };

/** A face for the outfit: soldiers and prisoners keep their hair short and their chins mostly bare. */
const SHORT = ['buzz', 'crew', 'caesar', 'fade', 'side_part'], CHIN = ['clean', 'stubble', 'mustache'];
const faceOf = (id, body) => { const woman = outfits.sets[id].body === 'woman', strict = ['Army', 'Leads'].includes(outfits.sets[id].group); for (let k = 0; ; k++) { const f = crowdFace(`clothes ${id} ${body} ${k}`, woman ? { sex: 'female' } : {}); if (woman || (SHORT.includes(f.choices.hair) && (!strict || CHIN.includes(f.choices.beard))) || k > 60) return f; } };

let base = null;
const ready = () => (base ??= (async () => {
  const assets = await loadFigureAssets({ ...footballKit.figures, morphs: { extra: [footballKit.morphSets.full] } }) /* women's bodies are in the full set */;
  const meta = JSON.parse(new TextDecoder().decode(await readUrl(`${PLAYERS}motions.json`))), k = assets.skeleton;
  const lib = withGaitStyles(withGaits(withStandMoves(withMoves(await readMotionLibrary(`${PLAYERS}motions.gltf`, footballMotionTable(meta), { read: readUrl }), k), k), k), k);
  return { assets, lib, clothes: await readClothes(assets, { path: outfits.clothes, read: readUrl }) };
})());

async function person(id, close) {
  const { assets, lib, clothes } = await ready(), set = outfits.sets[id]; await clothes.load(set.wear);
  const outfit = clothes.outfit({ key: id, ...set }), group = new THREE.Group(), draws = {}; let fig = null, motion = null, body = 0, move = close ? 0 : 1;
  const dress = () => {
    motion?.dispose(); fig?.dispose(); group.clear(); fig = makeFigure(assets, { spec: { kind: 'character', values: { ...(outfits.sets[id].body === 'woman' ? WOMAN : {}), ...BODIES[body][1] } }, face: faceOf(id, body), outfit, team: teamCache(), lazyLevels: true, level: 0 }); fig.setLevel(0); fig.root.position.y = fig.ground;
    fig.root.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); group.add(fig.root); motion = createMotion(fig, lib, { facing: false, plant: false }); act(); Object.assign(draws, fig.cost());
  };
  const act = () => { const [, a, speed] = MOVES[move]; setAction(motion, a, speed ? { speed, heading: 0 } : { heading: 0 }); };
  dress(); const [focus, radius] = close ? CLOSE[close] : [[0, 0.95, 0], 1.08];
  return {
    object: group, focus, radius, az: 24, el: 6, plays: true, shotAt: 0.9, info: `${draws.tris.toLocaleString('en-US')} triangles and ${draws.draws} draws with the body`,
    update: (dt) => { motion.update(dt); group.updateMatrixWorld(true); }, dispose() { motion.dispose(); fig.dispose(); clothes.unloadNear(set.wear); },
    tools: [{ label: 'Move', options: MOVES.map((m) => m[0]), value: move, pick: (i) => { move = i; act(); } }, { label: 'Body', options: BODIES.map((b) => b[0]), value: 0, pick: (i) => { body = i; dress(); } }],
  };
}

const name = (s) => s.label;
export const items = Object.entries(outfits.sets).flatMap(([id, s]) => [
  { id, name: name(s), group: s.group ?? 'Outfits', variantOf: s.variantOf && outfits.sets[s.variantOf].label, build: () => person(id) },
  { id: `${id}_chest`, name: `${name(s)}: chest up close`, group: 'Up close', variantOf: name(s), build: () => person(id, 'chest') },
  { id: `${id}_legs`, name: `${name(s)}: legs up close`, group: 'Up close', variantOf: name(s), build: () => person(id, 'legs') },
]);
