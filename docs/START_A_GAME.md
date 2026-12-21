# Start a game on 3D_engine

The rule: **build it in the engine first.** Before writing any 3D piece in a game, look it up in
[`docs/CATALOG.md`](CATALOG.md). If it's there, call it. If it's missing and another game could use it (a body, a
garment, a motion, a prop, a building piece, a camera, a control, a town feature), build it in 3D_engine with a test,
add it to the catalog in the same PR, then re-vendor. New repos that skipped this kept rebuilding towns, interiors,
props and pads the engine already had.

A local piece is fine only when it is truly game-specific: the game's rules and sim, its HUD and menus, its minimap,
its scoring, its scripted day, or a one-off set dressing that no other game would want. When unsure, build it in the
engine. Never edit the vendored copy; if the engine needs a change, make it here.

## 1. Vendor it
From a clean `main` of 3D_engine (vendoring refuses a branch or uncommitted changes):
```
node scripts/vendor.mjs ../my_game --kits=1924,football     # src/ -> ../my_game/vendor/3d_engine/, kits under it, VERSION.json
node scripts/check_vendor.mjs ../my_game                     # exit 1 if the copy drifted
```
Pick the kits in the game's `package.json` instead of the flag: `{ "3d_engine": { "kits": ["1924", "football"] } }`.
The football kit holds the body and motion assets every person uses, so a game with people vendors it even if it has
no sport in it. Guard the copy in the game's tests, as football_game and undercover do:
```js
import { checkVendor } from '../vendor/3d_engine/check_vendor.mjs';
test('engine copy untouched', () => assert.deepEqual(checkVendor(new URL('../vendor/3d_engine/', import.meta.url)).problems, []));
```
The engine's `package.json` pins `three` 0.160.0. Undercover runs 0.187.0; if your game uses another version, say
so in its README and run the engine's tests you lean on against it.

## 2. Register content
The engine starts empty. Register the kits once, before building anything:
```js
import { useKit } from './vendor/3d_engine/index.js';
import { kit1924 } from './vendor/3d_engine/kits/1924/index.js';
useKit(kit1924);   // vehicles, interiors, verbs, colours, presets, uniforms, staff, props, fireplace
```
Your game's own content (a new interior kind, vehicle kind, colours) is a kit too: a plain object passed to
`useKit`. If another game could use it, put it in `kits/<name>/` here instead.

## 3. The minimum scene: town, people, camera, controls
```js
const spec = await (await fetch(kit1924.presets.url + 'boomtown.json')).json();
const plan = planTown(spec);                                         // pure: footprints, doors, walls, walkable rects
const town = buildTown(spec, materials, 1924, { device: 'phone' }); scene.add(town.group);
const grid = townWalkGrid(plan);                                      // routes on foot: townFindPath(grid, a, b)

const assets = await readFigureAssets({ body: 'players/body.gltf', read, skins: { light, medium, dark }, normal });
const lib = withTakedowns(await readMotionLibrary('players/motions.gltf', footballMotionTable(meta), { read }), assets.skeleton);
const outfit = tailoredOutfit(kit1924.uniforms.cuts.field, { colors: kit1924.uniforms.palettes.feldgrau, rank: kit1924.uniforms.ranks.private });
const guard = makeFigure(assets, { spec: faceSpec(7), outfit, team: teamCache(), skin: 'medium', device: 'phone' });
const motion = createMotion(guard, lib); scene.add(guard.root);

const me = makeAgent({ x: 10, z: 10 });
const rig = createRig(); rig.setMode('behind');
const stick = createStick();
const composer = makeComposer(renderer, scene, camera, w, h, { ao: false });

function frame(t, dt) {
  const v = stick.value();
  if (v.active) { const d = stickToWorld(v, cameraYaw); steer(me, d.x, d.z, d.speed); }
  step([me], dt, bounds);                 // cameraYaw: the heading the camera looks along
  setAction(motion, 'run', { speed: me.speed, heading: me.heading }); motion.update(dt);
  guard.root.position.set(me.x, guard.ground, me.z); guard.update(camera.position);
  rig.update(me, dt); town.update({ x: camera.position.x, z: camera.position.z });
  composer.render();
}
```
`read` returns the asset bytes (bundle them with your build so nothing is fetched; `undercover/src/render/figures3d.js`
is the worked example). For a crowd, wrap the figures in `createCrowd` (catalog: Crowds). The flick pad isn't in the
engine yet (catalog: Not in the engine yet); until it is, the stick is the engine's control.

## 4. Tests and the phone budget
- **Pure tests** (sim, plans, walk grid, specs, motion state): `node --test`, no browser. Most engine modules marked
  "pure" in the README run in Node as they are.
- **Visual checks**: render headless at 430x932 (iPhone 14 Plus portrait) and 932x430 (landscape) and put the PNG in
  the PR. In this repo: `node scripts/asset_lab_shot.mjs --item <name>` for game assets, the `lab-render` skill for
  people. Read fps from `#stats` in your page.
- **Phone budget** (iPhone 14 Plus): town 90k triangles (`TOWN.budget`), people 260k (`CROWD.trisBudget`), a prop 400
  triangles and 3 draws (`PROPS.budget`), textures capped by `BUDGETS.phone` (512 px PBR, 256 px props and people,
  dpr 1.25). Software-GL numbers are a regression guide, not a phone number; the real check is
  `tools/PHONE_CHECK.md` on the phone.
- Report fps, load time and page size in every PR that touches the page.

## 5. When the engine changes
Re-vendor (step 1), run the game's tests, and note the engine version from `VERSION.json` in the PR. A game never
patches `vendor/3d_engine`; `check_vendor` fails if it does.
