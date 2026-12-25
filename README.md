# 3d_engine

**Start here:** [docs/CATALOG.md](docs/CATALOG.md) (I need X → use Y: everything the engine has, and what it doesn't yet) and [docs/START_A_GAME.md](docs/START_A_GAME.md) (vendor it, the minimum scene, tests and the phone budget). Build missing 3D pieces here, not in a game.

The reusable 3D layer for J's games: everything a person-scale 3D world needs that isn't specific to one game.
world_builder (Boomtown 1924) is the first game on it.

The engine holds mechanisms; a game or era supplies its content (vehicle kinds, interior kinds and their furniture, furniture verbs, colours, presets) as a **kit** of plain data. The engine starts empty: a game registers the kits it wants with `useKit` (the 1924 kit in `kits/1924/` included; see Kits below).

| Module | What it does |
| --- | --- |
| `src/content.js` | The content registries a kit fills: `useKit(kit)`, `registerVehicleKinds`, `registerInteriorKinds`, `defineFurnitureVerbs`, `registerColorTokens`, `registerPalettes`, `patchSchema`, `registerPresets`, `registerFurnitureRecipes`, `registerFurnitureTextures`, `clearContent()`. Starts empty: no kit is applied until the game calls `useKit`. |
| `src/core.js` | The same as `index.js`, kept so games that imported it keep working. |
| `kits/1924/` | The 1924 kit: vehicle kinds (car, truck, horse cart), interior kinds and their layouts (shop, diner, bar, office with bank / city hall / precinct / newspaper, home, church, workshop) and `interiorFor` words, furniture verbs (sit, use counter, lie down), colour tokens and palettes, schema patches (seed, colour defaults, period hats) and the building and town presets (`presets/`). Plain data plus small layout functions; imports nothing from `src/`. |
| `src/budget.js` | Device budgets (phone vs desktop), texture capping, freeing decoded pictures after upload, releasing a scene. Keeps iPhones under WebKit's memory limits. |
| `src/look.js` | The finished-frame look: AO, bloom, output, colour grade with vignette, SMAA. The scene is drawn into an MSAA target (`BUDGETS.msaa`: 4 desktop, 2 phone) so hair's alpha-to-coverage works under post. |
| `src/scene_pass.js` | `ScenePass`: the composer's MSAA scene draw, with optional still-frame accumulation (sub-pixel-jittered frames averaged while nothing moves; `LOOK.still`). On in the close-up lab, opt-in for portraits (`PORTRAIT.still`, `opts.still`). |
| `src/camera.js` | Camera rig: `behind` (raised chase), `vehicle` (the chase further back and higher, for driving or riding), `pov` (their eyes), `explore` (bodiless). Keeps the player's angle; optional wall clamp. |
| `src/dollhouse_camera.js` | The dollhouse camera for building and watching a lot: `createDollhouseRig(cfg)` orbits a focus on the ground (pan with the finger, rotate, tilt and zoom limits, bounds, follow, easing, `state` for saves), wall-cutaway aware (`setWalls('up')` keeps it above `DOLLHOUSE.wallsUp.pitch` to look over walls; `rig.eye` feeds `lotWallCuts`); `createDollhouseGestures` (one finger or left mouse pans, right/middle mouse rotates and tilts, two fingers pinch, twist and pan; tap and long press), `bindPointer(el, gestures, { tap, long })` and `dollhouseKeys`. Pure maths apart from `bindPointer`; same drag / pinch / update surface as `createRig`. |
| `src/free_look.js` | A free look laid over any camera's shot: `freeLookHands(element, { enabled, onChange, skip, onTap })` reads a drag (turn and tilt), a pinch or the wheel (zoom), a double tap (reset) and keys, and `look.shot(shot)` orbits the shot's own look point, so the rig still follows its subject. Home hands the shot back untouched. The maths is pure (`freeLookShot`, `freeLookDrag`, `freeLookTurn`, `freeLookZoom`, `freeLookWheel`; limits in `FREE_LOOK`). Tests: tests/free_look.test.mjs. |
| `src/broadcast.js` | Broadcast cameras for a field game (pure maths, no three.js): `createBroadcast({ variant, field, stadium })` and `update({ focus, keep, zoom, dir, aspect }, dt)` -> `{ pos, look, fov }`. Variants `sideline` (a rail on a platform in the stands, dolly and zoom lens), `endzone`, `behind` (all-22 / skycam: the field runs up the screen) and `auto` (behind in portrait, sideline in landscape). Dead zone, critically damped springs, fov eased in log space; the moving cameras dolly back when the lens is at its widest. |
| `src/stick.js` | A floating analog stick for touch: `createStick()` (start / move / end in px, `value()` shaped by a dead zone and a response curve, `view()` to draw it) and `stickToWorld(value, cameraYaw)` (a camera-relative ground direction and a speed factor). Pure, no DOM. |
| `src/pick.js` | Taps to meaning: a person (column pick), or a spot on the ground. |
| `src/nav.js` | Tap-to-go movement with Walk / Run / Stop, crowd avoidance (no walking through each other), bounds. Agents have a height `y` and a `level` (both default 0); bounds can be per level. Neighbours come from a spatial hash (`NAV_GRID`), so a crowd costs about n per step, with results bit-for-bit those of checking every pair. Direct steering for a stick: `steer(agent, dirX, dirZ, speed01)` each frame, through the same avoidance and bounds. `ghost: true` agents (a bodiless explorer) pass through everything and nobody steers round them. Pure, deterministic per step. |
| `src/vehicles.js` | Arcade driving (kinematic bicycle model) for the kinds a kit registers (`VEHICLES.kinds`; the 1924 kit has cars, trucks and horse carts with period speeds). Tap-to-drive or manual input, stops for people and vehicles ahead, never enters building rects, traffic on road polylines that keeps right and queues, board / alight with doors, wheel spin and steer for animation. Building rects are boxed and gridded once per array (`prepareObstacles`, cached, re-checked each step so edits are seen). Pure, deterministic. |
| `src/ladders.js` | Climbing between levels: up a ladder onto a roof (new level and bounds) and back down, with a climb phase for animation. Pure, deterministic. |
| `src/verbs.js` | Things with verbs: people (look, follow, talk), doors (go in, knock), ladders (climb), vehicles (drive, ride, get out), stairs (go up), plus the furniture verbs a kit defines (1924: sit, use counter, lie down). Menu entries carry `data` (the seat and door, the climb direction). Games add their own. |
| `src/interiors.js` | Procedural rooms: `buildInterior(kind, spec, materials, rng, opts?)` makes a room of a registered kind (the 1924 kit: shop, diner, bar, office, home, church, workshop) from simple geometry: the engine builds the shell, windows, stairs, lights and spots, and the kind's layout places furniture with the engine's pieces (`TOOLKIT`), with walkable bounds, the door, named spots for people and a few lights. Deterministic per seed; the game passes its materials. |
| `src/specs.js` | The design format: every design is a plain-JSON spec `{ kind, id, version, name, ...fields }` (building, town, character, outfit). Schemas as plain objects (type, range or choices, default, label), `validate()` with plain-word errors, `withDefaults()`, `migrate()`. No three.js, so a server can check player saves. |
| `src/buildings.js` | `buildBuilding(spec, materials, seed)`: a building from a spec (footprint, floors, flat/gable/hip roof, bays and window styles, storefront, cornice, awning, sign, door side and bay, wall material, interior). Real window openings, merged per material, instanced windows, phone triangle budget. Returns the group, footprint, door, sign anchor and the matching `buildInterior` call. |
| `src/town_plan.js` | The pure side of a town (no three.js, no DOM): `planTown(spec)` gives footprints, doors, walkable rects, a road graph and the town's issues; `autoFace(spec)` turns buildings to their nearest road; `paintCells` / `eraseCells` / `whatIsAt` / `freshId` are the editor's edits. A server can check a player's town with it. |
| `src/towns.js` | `buildTown(spec, materials, seed, { device, library })`: roads, sidewalks, open lots (park, market, plaza, yard, water) and buildings from `buildBuilding`, one instanced template per distinct building, distant or over-budget buildings as boxes, a whole-town phone triangle cap. Returns the group, the plan, stats, sign anchors and `update(focus)` for LOD. |
| `src/field_plan.js` | The pure side of a sports field (no three.js): `planField(spec)` gives the field of play, goal lines, every painted shape (lines, ticks, rings, end-zone fills), numbers and arrows, end-zone words and the logo slot in metres; `fieldPoint` / `fieldUnits` convert yards (or metres) on the field to the world. The markings come from a style a kit registers (`registerFieldStyles`); the core has only `plain`. |
| `src/fields.js` | `buildField(spec, { device, renderer, logo })`: the turf is one quad whose shader paints every line analytically (crisp at any distance, no shimmer), procedural natural grass with view-dependent mowing stripes or checker, or artificial turf, wear between the hashes; numbers from one glyph atlas, end-zone words and the game's logo as decals. Phone texture budget from budget.js. |
| `src/stadium_plan.js` | The pure side of a stadium: `planStadium(spec, fieldPlan)` sizes a bowl of stands round a field (tiers, rake, overhangs; closed bowl, U-shape or side stands), counts the seats, and places light towers or a roof ring, video boards, benches and goals. |
| `src/stadiums.js` | `buildStadium(spec, { field, device })`: stands, suites and ribbon boards, a shader crowd (one quad per row piece; per-seat fans in team colours with idle motion and `cheer()`), towers or a canopy with lamps, video boards showing canvases the game draws, benches, goals. `lightVenue(scene, renderer, 'day' | 'golden' | 'overcast' | 'studio' | 'night', plan)`: sky or night sky as the environment, sun or floodlights, exposure and look.js settings; `studio` is a flat background color with one white key light and no environment map. `{ stands: false }` builds no bowl (only the goals) and keeps the full plan for the cameras. |
| `kits/football/` | The football kit: the `gridiron` field style (yard lines, ticks, hashes, numbers with arrows, try line, end zones, team areas), field presets (`pro_field`, `college_field`, `pro_turf`), stadium presets (`pro_bowl`, `pro_canopy`, `college_u_shape`, `high_school`) and `playFraming` (J's camera rule: runs tight on the carrier, passes wide on the route tree until the throw, then the ball). |
| `kits/soccer/` | The soccer kit: the `association` field style (circles, boxes, arcs), a `pitch` preset and an `arena` stadium: the same modules, other data. |
| `tools/venue_preview.html` | Preview of fields from the kits' presets through look.js, from fixed broadcast-like cameras (see Fields below). |
| `src/gear.js` | Gear over a rigged body: a garment is a field (inside >= 0), an offset and shader coordinates; `garmentShell` builds its skinned shell (hems clipped exactly, the body's bone weights), `coverBody` drops skin it hides, `garmentMaterial` paints a whole outfit in one draw (slot colours, stripes, prints from a `textAtlas`), `paintedShellMaterial` paints a rigid shell (stripes, decals), `attachToBone` hangs it on a bone. Budgets and detail distances in `GEAR`. |
| `src/figures.js` | Crowds of dressed people: `loadFigureAssets` (a rigged body with detail levels and a sparse morph set), `makeFigure(assets, { spec, skin, outfit, team })` shapes it by a character spec, dresses it in a kit's outfit and switches detail by distance (`update(eye)`). Geometry is shared per body spec and outfit shape, materials per team. `lazyLevels: true` builds a detail level only when it is first shown (`setLevel(k)`; `setLevel(k, { build: false })` won't build mid-play; `onGround` reports the ground changing); `gearLevel` builds one level's gear on its own. |
| `src/gltf.js` | glTF from bytes with three's core classes only (`parseGltf(bytes, { read, base })`): the subset the engine's own assets use (nodes, skins, quantized meshes, animations). No request code: `readFigureAssets` and `readMotionLibrary` use it, so an offline build bundles no loader. `src/asset_urls.js` holds the only URL loading (FileLoader, TextureLoader, GLTFLoader), used by the `load...` defaults. |
| `src/faces.js` | Faces from seeds (pure): `faceSpec(seed, { age, build })` gives a plausible, unique face as a character spec (editable with the same sliders), `faceKey`, `faceDistance`. See Faces below. |
| `src/portrait.js` | Broadcast headshots to a canvas: `createPortraitStudio`, `renderPortrait`, `portraitKey`. |
| `src/face_render.js` | The face bake (`bakeFace`, `faceParts`); re-exports the face modules: `face_config.js` (FACE_RENDER settings), `face_shared.js` (tones, melanin, shared GLSL), `face_skin.js`, `face_eyes.js`, `face_brows.js`, `face_hair.js`. A face on a figure: the skin's face layers (tone shift, blush, make-up, nail polish), eye colour, iris size and whites, hair and beards as fur shells, strand cards and follicles (volume, lift, wave, fringe, tips), locs as tubes (`makeFigure(assets, { face })` uses it). |
| `src/creature_parts.js` | Horns (tapered, curved, ridged; styles in `FACES.hornsStyles`) on the Head bone and a tapering, curling tail on the Hips, from a face's `horns`, `horn_size`, `tail`, `tail_curl` and colours (`CREATURE` config). |
| `kits/football/` (players) | Football players: the uniform spec (`validateUniform`), body types as character specs (`bodySpec('lineman')`), the outfit (jersey over shoulder pads, numbers, nameplate, pants, socks, cleats, gloves), the helmet and the officials' cap, and the player body (MakeHuman CC0, `assets/players/`). See Football players below. |
| `src/tailored.js`, `kits/1924/uniforms.js` | Uniforms: `tailoredOutfit(cut, { colors, rank })` dresses a figure in a tunic (shirt or skirted jacket in serge, gabardine or drill; turndown, open or standing collar, as cloth with pockets and boards), trousers (straight, slim or bloused into boots, optional side stripe), belt, gloves, shoes or boots and a peaked or soft cap, with rank insignia (shoulder boards, chevrons, cuff rings, collar leaves, sash, cords, breast star). Every colour comes from five slots (primary, secondary, accent, metal, leather), so any cut takes any palette. The 1924 kit holds four cuts, six palettes and thirteen ranks. See Uniforms below. |
| `tools/studio.html` | The design studio: a form generated from the schema, a live preview from the same generator, presets, undo/redo, load and save spec JSON (see Studio below). The Town kind adds a 2D map editor (`tools/studio_town.js`, see Town designer below). |
| `tools/closeup_lab.html` | The close-up lab: every character control (Design), the motion inspector with leg reads, flags, X-ray and garment masks (Inspect), live skin tuning for the whole body with a colour map of its regions (Skin), and photo framings (85/100 mm lenses, eye and cheek macros), light rigs, tone mapping, supersampling, a reference-photo compare and a polygon-outline check (Look), and head measurements against published face norms (Measure; three fitted heads under Looks). Its state is the URL, so a view is a link. Pure parts in `tools/lab_state.js` and `tools/lab_inspect_math.js`. |
| `src/colour_card.js`, `src/tone.js`, `tools/colour_check.mjs` | Colour checking: a virtual ColorChecker Classic (24 patches, X-Rite's published Lab) plus three ISSA skin patches, drawn in the lab with `card=1`; the lab's default `neutral` tone curve (Khronos PBR Neutral's highlight roll-off, three's CustomToneMapping) and each rig's metered exposure (`LAB.lights[rig].exp`); `node tools/colour_check.mjs [--rigs neutral,studio] [--looks all] [--save]` renders headlessly and prints each patch's ΔE2000 and the cheek's Lab (`--save` writes `data/colour_check.json`, which `tests/colour_pipeline.test.mjs` checks). |
| `tools/gpumem.js` | Counts WebGL texture/buffer bytes and live 2D canvas memory in a page, for memory budget tests. |
| `tools/phone_assets.py` | Makes the pre-scaled phone copy of a glTF/texture asset folder. |
| `src/furniture.js` | Procedural furniture from the recipes a kit registers: `buildFurniture(id, { color, device, shape, ceilingHeight })` -> a group with its origin at the footprint's north-west corner, front +z (cached prototypes, clones share geometry and materials; phone and desktop triangle budgets in `FURNITURE.quality`); `furnitureTransform(footprint, x, z, rot)` puts it on its tiles; `ghostOf` for placement previews. With `src/furniture_parts.js` (the modelling toolkit a recipe gets: rounded boxes, cushions with puff, legs, lathes, tubes, extrusions, bent boxes, light anchors; parts merge per material), `src/furniture_materials.js` (cached PBR kinds from wood to chrome, glass and velvet, with canvas textures: grain, weave, leather, brushed metal, marble, tiles, rugs; kits add pictures) and `src/furniture_state.js` (`furnitureState(obj, { on, dirty, broken, fire, water, unmade })`, `animateFurniture(t, camera)` with a nearest-lamps light budget). Game-agnostic: no names, prices or needs. |
| `kits/modern/` | The modern kit: a hundred contemporary furniture recipes keyed by id (`SHAPES`: kind, mount, footprint, height, swatches, light; `GROUPS`: seating, surfaces and beds, kitchen and bath, tech and lighting, decor, doors, windows and stairs), picture textures (art, chessboard, clock face, aquarium), furniture verbs by kind (sit, sleep, cook, watch, switch on/off, ...) and the `modern` palette. Imports nothing from `src/` or three: recipes get three's classes from the toolkit (`FURNITURE_THREE`). |
| `tools/furniture_preview.html` | The furniture showroom: every recipe of the modern kit in a grid, with states, night and phone budgets (see Preview below). |
| `src/lot.js` | Lots you build on, pure and game-agnostic (no three.js, no DOM, no prices until configured): a 1 m grid; walls straight or at 45 degrees between grid points, split at junctions and merged when collinear; doors and windows on walls (`LOT.openings`); floors per tile; rooms by flood fill (diagonal walls close rooms exactly; kinds from `roomRules`); two levels with straight stairs and a stairwell; a roof plan (gable, hip or flat, wings run into the main roof); `canPlace` for furniture (floor, rug, wall, surface and ceiling layers, doorways kept clear); a 0.5 m walk grid and A* without corner cutting, routed across levels (`createNav`); `editCost` / `lotValue` from the prices a game configures. Every edit returns a new lot (undo = keep the old one) and throws `LotError(reason)` when it can't be done; each has a `check*()` twin. `configureLot(settings)` sets costs, prices, finish ids and room rules; `useCatalog(catalog)` the furniture the rules read. Modules: `lot_config`, `lot_geom`, `lot_model`, `lot_rooms`, `lot_place`, `lot_walk`, `lot_roof`, `lot_value`, `lot_cutaway`. |
| `src/lot_cutaway.js` | Walls Up / Cutaway / Down for lot walls (pure): `lotWallCuts(walls, wallSides, cam, mode)` drops a wall when the camera faces it and a room lies beyond; `nextWallMode`, `wallModeOf`, `easeTo` and `WALLS` (skirt height, ease rate), ported from world_builder's walls.js. |
| `src/lot_view.js` | `createLotView(lot, { materials, device })` -> `{ group, setWalls, setLevel, update(camera, dt), rebuild(lot), pickWall(raycaster), showRoof, meshes(kind), dispose }`: lawn, floors, thick walls with real openings and their own finish on each side, baseboards, plinth, casings, sills, doors (slab, glass, double) and windows (mullions, transoms), stairs with rails, upstairs slabs, roofs with fascia and soffits, fences and planting. A level's walls are merged per material; Cutaway / Down lower them by clamping vertex heights, eased (after world_builder's room_cut.js): nothing is rebuilt. |
| `src/lot_materials.js` | `createLotMaterials({ device, finishes })`: the material library `createLotView` takes. Wall and floor finishes by id from a kit's data (paint with a plaster relief, wallpaper, brick, siding, tile, panelling, planks, slate, carpet, concrete, pavers, lawn), roofs by colour, the lawn, trims. Seeded canvas textures with normal maps, no image files or requests; plain colours without a DOM. |
| `kits/modern/finishes.js` | The modern kit's wall and floor finishes for lots (`WALL_FINISHES`, `FLOOR_FINISHES`, `FINISHES`: id, name, swatch colour, kind and look) and `LOT_SETTINGS` (allowed ids, default finishes): `configureLot(modernKit.lot.settings)`, `createLotMaterials({ finishes: modernKit.lot.finishes })`. No prices. |
| `tools/lot_preview.html` | A sample two-storey house built with the lot edits, drawn by `createLotView` with the modern kit's finishes and furniture, walls up / cutaway / down and both floors (see Preview below). |
| `tools/interiors_preview.html` | Preview of every interior kind with plain colours and an orbit camera (see Preview below). |

Rules live in a game's own engine (world_builder's mold); this repo stages them in 3D. A verb the player picks becomes the game's own action.

## Kits (content)
A kit is a plain object; every slice is optional:
```js
export const spaceKit = {
  name: 'space',
  vehicles: { rover: { maxSpeed: 6, reverse: 2, accel: 2, brake: 4, coast: 0.5, wheelbase: 2, maxSteer: 0.6, turnRadius: 4, steerRate: 1.5,
                       length: 3, width: 2, wheelRadius: 0.4, latAcc: 3, seatsAt: [{ side: 'left', fwd: 0 }, { side: 'right', fwd: 0 }] } },
  interiors: {
    kinds: { lab: { tris: 25000, windowSides: ['left'], variants: [],
      layout(kit, region, room, spec, T) {          // T = TOOLKIT: box, cyl, merge, counter, shelf, table, chair, stool, bench, fits, footprint, fwd, tint
        T.counter(kit, 0, region.z0 + 0.6, 0, 3);
        kit.solid('console', 2, region.z0 + 0.4, 0, 0.8, 0.6, 1.2);           // furniture with a kind: defaultVerbs() offers its verbs
        kit.spot('scientist', 'research', { x: 2, y: 0, z: region.z0 + 1.2 }, Math.PI);
      } } },
    rules: [{ words: ['science'], kind: 'lab' }], fallback: 'lab', verbs: ['research'],   // interiorFor() and INTERIOR.verbs
  },
  furnitureVerbs: { console: [{ id: 'operate', label: 'Operate', range: 1.2 }] },
  furniture: { recipes: { crate: { kind: 'crate', mount: 'floor', footprint: [1, 1], height: 0.6, colors: ['#8a5a3b'],     // buildFurniture('crate')
                         build(k, shape, color) { k.box(k.m('wood', color), 0.9, 0.6, 0.9); } } },
               textures: { poster: { paint(T, size, arg) { const c = T.canvas(size, size); /* draw */ return c; } } } },
  colors: { tokens: { hull: '#8a8f99' }, palettes: { goods: [0x8a8f99] } },
  schema: { building: { 'roof.color': { default: 'hull' } }, '*': { seed: { default: 2187 } } },   // field patches per spec kind
  presets: { url: new URL('./presets/', import.meta.url).href },                                 // folder with index.json
};
```
The engine starts with no content; register the kits a game uses, once, before building anything:
```js
import { useKit } from './vendor/3d_engine/index.js';
import { kit1924 } from './vendor/3d_engine/kits/1924/index.js';
useKit(kit1924);                  // world_builder: the 1924 vehicles, interiors, verbs, colours, presets
useKit(spaceKit);                 // or one slice: registerVehicleKinds({ rover }), registerInteriorKinds({ lab }), defineFurnitureVerbs(...), registerColorTokens(...)
useKit(modernKit);                // kits stack: later kits add to and override earlier ones, name by name
```
The registries are shared by every module; `clearContent()` empties them.

Per-call options use content without registering it: `buildInterior(kind, spec, materials, rng, { kinds })`, `defaultVerbs({ furniture })`, `interiorFor(place, { rules, fallback })`, and `makeVehicle(opts, cfg)` with your own `{ ...VEHICLES, kinds }`.
`VEHICLES.kinds`, `INTERIOR.kinds`, `INTERIOR.tris`, `INTERIOR.verbs` and `COLOR_TOKENS` are the live registries; `SCHEMAS` is rebuilt on every change. `tests/kits.test.mjs` fails if any file in `src/` names the 1924 era or imports from `kits/`.

## Use it in a game
```
node scripts/vendor.mjs ../my_game            # copies src/ to ../my_game/vendor/3d_engine/ and kits/ to its kits/, with VERSION.json (--kits=a,b: only those)
node scripts/check_vendor.mjs ../my_game      # exit 1 if the copy drifted from VERSION.json's sha256 manifest
```
Every file, kits included, gets a sha256 in VERSION.json. Vendoring runs only from a clean `main` (`--allow-branch` / `--allow-dirty` override, and VERSION.json records it). The copy carries `check_vendor.mjs`, so a game's tests can guard it without this repo:
```js
import { checkVendor } from '../vendor/3d_engine/check_vendor.mjs';
test('engine copy untouched', () => assert.deepEqual(checkVendor(new URL('../vendor/3d_engine/', import.meta.url)).problems, []));
```
```js
import { createRig, makeAgent, goTo, step, defaultVerbs, pickGround } from './vendor/3d_engine/index.js';
```
The game depends on `three` 0.160.0 (exact pin).

### Only the kits a game uses
By default every kit in `kits/` is copied (so a game re-vendors unchanged). To copy only some, name them in the game's `package.json`, or pass `--kits=` (the flag wins; `--kits=all` copies all):
```json
{ "3d_engine": { "kits": ["soccer"] } }
```
```
node scripts/vendor.mjs ../my_game --kits=soccer
```
Only the kits named are copied (src/ loads none itself). An unknown name is refused with the list of kits. VERSION.json records `kits` (copied) and `kitsLeftOut`, and `check_vendor` checks that every `kits/<name>/` folder is one of them. A left-out kit keeps only stub modules with the same exports (no assets): importing one throws `3d_engine: kit 'football' was not vendored into this game ...` with the line to add, instead of a missing-file error.

### Auto camera

`src/auto_cam.js` (pure; from tomb_run's AUTO_CAM_CFG): `roadAxes(plan)` turns planTown's road tiles into one
centreline per street and its crossings; `createAutoCam()` follows the street the hero moves along (ease 0.45 s), returns 2 s after the
last `touch`, scales the camera distance up with speed (x1 walking, x1.45 sprinting), snaps 90° to the side street on a
quick `swipe` at a crossroads (a slow drag lingers) and blends toward a focus point the game passes each frame.
Settings: `AUTO_CAM`.

### Camera views

Named presets, an Adjust layer and three saved Custom views (src/camera_views.js, pure; src/camera_views_ui.js, the
browser side). Ported from football_game (camera_adjust.ts, custom_views.ts and their client screens; the decisions
are in its docs/decisions/camera.md). The game supplies its presets, the subject's label and its id:

```js
const C = cameraViewsConfig({ id: 'undercover', presets: { close: 'Close', far: 'Far' }, subjectLabel: 'Agent' });
let views = loadCustomViews(localStorage, C);           // key 3d-engine.camera-views.undercover.v1; broken = empty
const pos = overrideCamera(presetPos, presetLook, viewAdjust(pickedView(views), C), C); // zoom, then height
camera.projectionMatrix.elements[9] += subjectProjectionShift(adjust.subjectPct, C);   // subject % up the screen
injectCameraAdjustCss(document);
const ui = mountCameraAdjust(hud, { views: () => views, save: (i, a) => { views = saveCustomView(views, i, { preset, yawDeg, ...a }, C); saveCustomViews(localStorage, views, C); }, done: () => ui.close(), change: applyLive }, C);
```

Fixed ranges (Undercover #20, football's model): `cameraViewsConfig({ ..., ranges: { zoom: [0.5, 2.5], heightM: [-1.5, 12],
subjectPct: [20, 80, 33] } })` makes the game's numbers the sliders' whole travel; `adjustRanges(C)` returns them. Zoom
multiplies the chosen camera's distance and height adds metres, so the ranges hold whichever camera the player starts
from.

Adjust (`CAM_ADJUST`): zoom 0.1-3x the preset's distance, height -30..150 m, subject 0-100 % (default 33); the zoom
and height sliders show the first third of their range, a saved value is held to the full range. The full-screen
mode: zoom on the left, subject and height on the right, each value printed above its slider, Done and
"Save to / Overwrite Custom 1-3" at the bottom, "Saved to Custom N" after a save; it stops taps reaching the game and
puts `cam-adjust-on` on the HUD root while open. Stored views are read back defensively (`parseCustomViews`): another
version or shape is nothing saved, a broken slot is empty, a turn is held within `maxYawDeg`, a pick of an empty slot
is dropped. `nextView` cycles the presets then each used slot; `openingView(stored, preset, square)` ignores the pick
for a guided run. Presentation only. Tests: tests/camera_views.test.mjs.

### Move stick
```js
import { createStick, stickToWorld, steer, STICK, NAV } from './vendor/3d_engine/index.js';
const stick = createStick();          // settings in STICK: radius (px), deadZone, curve, follow
// pointerdown on the stick's side: stick.start(x, y); pointermove: stick.move(x, y); pointerup: stick.end()
// every frame, before step():
const v = stick.value();               // {x, y, mag, active}: x right, y up
if (v.active) {
  const d = stickToWorld(v, cameraYaw);  // cameraYaw: the heading the camera looks along
  steer(me, d.x, d.z, d.speed);          // NAV.steer: walkAt (0.6 = walking pace), 1 = running, accel, release
}
// no steer() call this step = ease to a stand over NAV.steer.release seconds; clipFor(me) says walk or run by speed
rig.hold(me.heading - headingBefore);  // keep the camera's world angle while the body turns (yaw is heading-relative)
const { bx, by, kx, ky, active } = stick.view();   // draw the base and the knob
explorer.ghost = true;                 // through walls, people and bounds; the crowd ignores it
```


### Flick pad
`src/flick_pad.js` (pure, from Undercover and football_game): `controlSpots(w, h, PAD_LAYOUT, side)` gives the stick,
the pad and a camera button spot (above the pad); `'stickLeft'` mirrors all three and is saved per device with
`saveControlsSide(storage, side, controlsSideKey(gameId))`. A game passes its arms to `padArms`; `armTargets` picks
what each arm would do from the game's offered actions, `armWords` the word drawn inside each arm that can act, and
`classifyFlick` reads a touch (four ways; eight and out-and-back with `gesture` options). Details: docs/CATALOG.md.
`src/pad_draw.js` draws them on a 2D canvas: `drawPad(ctx, spots.pad, { arms, ready, words, lit, word })` and
`drawStick(ctx, spots.stick, knob)` (glass, arm words inside the arms that can act, the fired arm's streak).
`src/control_places.js` lets the player move them: `resolvePlaces(saved, w, h, follow, side)` and `dropControl(...)`
keep each inside the safe area, apart, stored per orientation as screen fractions.

### Vehicles
```js
import { makeVehicle, driveTo, driveInput, stepVehicles, makeTraffic, board, alight, wheelSpin, steerAngle } from './vendor/3d_engine/index.js';
const car = makeVehicle({ x: 0, z: 0, heading: 0, kind: 'car' });      // a registered kind (1924 kit: 'car' | 'truck' | 'cart'); settings in VEHICLES.kinds
board(car, me, true);                // me: a nav agent (marked seated, hide its mesh) or an id; -> {seat, side, role}
rig.setMode('vehicle');              // camera follows the car: rig.update(car, dt)
driveTo(car, 40, 12);                // tap to drive; or driveInput(car, throttle, steer) each frame (-1..1, steer +1 = right)
const traffic = makeTraffic([{ points: [[0, 0], [0, 200]] }]);   // two-way road: a lane each side, kept right
traffic.add(makeVehicle({ kind: 'truck' }), 0, 30);               // lane 0, 30 m along
// every frame:
traffic.update(vehicles);
stepVehicles(vehicles, dt, { bounds, obstacles: buildingRects, agents: people });   // returns cars that arrived
mesh.position.set(car.x, car.y, car.z); mesh.rotation.y = car.heading;
wheel.rotation.x = wheelSpin(car, dt); frontPivot.rotation.y = steerAngle(car);
const out = alight(car, me, { obstacles: buildingRects });   // -> {x, z, heading, side}: beside the door (the other door if blocked)
```

### Ladders
```js
import { makeLadder, climb, stepClimbers, climbPhase } from './vendor/3d_engine/index.js';
const roof = { level: 1, minX: 0, maxX: 8, minZ: 2.4, maxZ: 10, y: 6 };
const ladder = makeLadder({ x: 4, z: 2, base: 0, top: 6, facing: 0, topBounds: roof });
climb(me, ladder);                   // from the foot: up; from the roof (me.level === 1): down
// every frame, alongside step(agents, dt, [street, roof]) which leaves climbers alone:
stepClimbers(agents, dt);
const p = climbPhase(me);            // {dir, stage: 'mount' | 'climb' | 'off', t, height, rung} or null
``` Never edit the vendored copy; change it here and re-vendor.

### Interiors
```js
import { buildInterior, interiorFor } from './vendor/3d_engine/index.js';
const { kind, variant } = interiorFor({ props: ['food'] });            // -> 'diner'
const room = buildInterior(kind, { w: 8, d: 10, h: 3.4, variant, palette: [0xc0392b, 0x2e86c1] },
                           { wall, floor, ceiling, trim, wood, metal, fabric, glass, goods, lamp }, placeSeed);
scene.add(room.group);                       // walls: wall_front/back/left/right, ceiling: hide them for a cutaway
step(agents, dt, room.bounds[0]);            // walkable floor for nav
room.door;                                   // { x, z, heading, inside, outside }: the entrance, from inside
room.dispose();                              // frees its geometries, InstancedMesh buffers, lights and its own fallback grey (never your materials)
room.spots;                                  // [{ name, verb, x, y, z, heading, seat? }] verb: serve sit stand work pray sleep drink shop
room.furniture;                              // [{ kind, box, top, seat? }] kinds like chair/stool/pew/counter/bed have verbs in defaultVerbs()
room.lights;                                 // fixtures; only `INTERIOR.budget[device].lights` carry a real PointLight
room.walk;                                   // interior_walk.js: { floor, door (gap, outside), walls, solids, grid } for townFindPath / collideCircle
roomCameraFit(room.size, { aspect });        // room_camera.js: a camera that fits the room on a portrait or landscape phone
```
The 1924 kit's kinds: shop, diner, bar, office (bank, city_hall, precinct, newspaper), home, church, workshop, tribunal,
jail_cell, kitchen, dining, balcony.
Room frame: floor at y = 0, centred on the origin, entrance in the +z (facade) wall. `spec.floors > 1` adds stairs. Knobs (sizes, clearances, triangle and light budgets per device and kind) live in `INTERIOR`. A spot is an approach point on the floor, reachable from the door; `seat` is where the body goes. Stage spots in a bar are `raised` (on the stage, not reachable by walking).

### 1924 props
```js
import { buildProp, disposeProp, PROPS } from './vendor/3d_engine/kits/1924/props.js';   // or kit1924.props.build
const pot = buildProp(THREE, 'soup_pot');   // stash_crate closet bushes soup_pot wine_glass rifle pistol cell_key frying_pan poison_vial firecracker (and the occupied-town pieces below)
pot.userData.prop.footprint;                // { w, d, h } metres, from PROPS.soup_pot.size; origin on the floor, front +z
disposeProp(pot);                           // shared geometry and materials go with the last copy
```
Occupied-town pieces (UAT #12): `sandbag_wall checkpoint_barrier sentry_box flagpole barbed_wire` (a 2 m run for wall tops).
Sizes, colours (1924 colour tokens) and the per-prop budget (`PROPS.budget`: 3 draws, 400 triangles) live in `PROPS`.

Fireplace (kits/1924/fireplace.js): `buildFireplace(THREE, flames, { h })` with `flames` = `import * as flames from 'src/flame.js'`
gives `{ group, flame, light, footprint, dispose }`: chimney breast, hearth, mantel, a fire and one flickering room light
(`updateFlames` drives it). `buildInterior('kitchen' | 'dining', { fireplace: true })` records a `fireplace` furniture
piece; put `group` at its `x, z` turned by its `heading`. Sizes and colours live in `FIREPLACE`.

### Buildings
```js
import { buildBuilding, validate, withDefaults } from './vendor/3d_engine/index.js';
const spec = await (await fetch('designs/first_national_bank.json')).json();   // a spec saved by the studio
const { ok, errors } = validate(spec);                // [{ path: 'facade.bays', message: '12 bays don't fit on a 6 m front ...' }]
const b = buildBuilding(spec, { brick, stone, clapboard, stucco, glass, door, roof, trim: (hex) => tintedTrim(hex) }, lotSeed);
b.group.position.set(lot.x, 0, lot.z); b.group.rotation.y = lot.heading; scene.add(b.group);
b.footprint;     // { w, d, height, rect } (local; an obstacle for nav and vehicles)
b.door;          // { side, bay, x, z, heading (faces out), width, height, outside, inside }: a 'door' thing for verbs
b.signAnchor;    // { x, y, z, heading, w, h, text, color, board, shown }: draw the lettering there (the engine has no DOM)
b.interior;      // { kind, spec, rotation } -> buildInterior(kind, spec, materials, seed), group turned by rotation
b.dispose();     // frees its geometries and InstancedMesh buffers (materials are yours or the shared plain cache)
b.stats;         // { tris, draws, budget, device, detail, over, windows }
```
Frame: footprint centred on the origin, ground at y = 0, the street front on +z. Materials are keyed by token; a slot that carries a spec colour (roof, trim, awning, awning_stripe, sign) can be a function `(hex) => Material`; anything missing is a plain colour shared between buildings. Windows are real holes with reveals and set-back panes, so an interior can show through later. Over the device's triangle budget (`BUILDING.budget`) a building drops detail: mullions, brackets and lintels first, then frames, sills and arches. Knobs (window styles, storefront, cornice, awning, sign, budgets) live in `BUILDING`; the numbers the validator shares live in `BUILDING_LIMITS` (specs.js).

### Characters

A character is a base model plus a spec of slider values, colours and choices; `src/character_controls.js` holds the
default set (MakeHuman's CC0 targets as two-sided sliders from -3 to 3, so the ends go past human; bone proportions;
hair, brow and clothing params; colours for every material slot), `src/characters.js` applies it. Nothing in either is
tied to one game: a game passes its own control list wherever it wants a different set.

```js
import { newSpec, applyCharacter, randomCharacter, controlGroups, setTint } from './vendor/3d_engine/index.js';
const spec = newSpec('character', { 'values.height': 1.5, 'values.b_head': 2.2, 'colors.skin': '#3a6fd8' });
const report = applyCharacter(root, spec, { materials: { skin: [bodyMat] }, joints }); // { influences, baked, bones, lift, colors }
```

- **Shapes**: `morphWeights(spec)` gives target weights. `applyCharacter` sets `morphTargetInfluences` on meshes that
  carry the targets, and bakes geometries that carry `userData.sparseMorphs` ({ rest, targets: Map(name -> { idx, d })})
  on the CPU (`bakeMorphs`, `bakeGeometry`): no GPU morph textures, so a hundred targets cost nothing per frame.
- **Bones**: `boneShapes(spec)` gives { length, girth, size } per bone; `shapeBones` folds them into the skeleton's
  inverse binds (only that bone's vertices scale, about its own joint) and moves the children's joints, so clips that
  only rotate bones play unchanged. `size` carries down the branch (a big hand has big fingers). `joints` moves joints
  at rest (from a morph build). It returns `lift`, how far the feet rose, for the game's root motion. `resetBones` undoes it.
- **Colours**: `tintable(material)` / `setTint(material, {...})` add a shader tint: recolour keeping the texture's
  detail (`color`, `mix`), a second colour for patterns (stripes, pinstripe, checks, plaid, dots; scale and angle), hue,
  saturation and lightness shifts, a colour gradient along height (hair tips), freckles and age spots, a radial
  inner/outer recolour (an iris) and up to 16 soft model-space decals (blush, eye makeup, lips, nails).
- **Specs**: the `character` and `outfit` schemas (version 2) are built from the controls, so `validate`, `clampToSchema`
  and the studio form cover every slider. `clampCharacter`, `characterDiff` (what a save needs), `characterValues`.
- **Randomise**: `randomCharacter(rand, { wildness, groups, from, options })` with a seeded rand: wildness 0 stays near
  ordinary, 1 reaches the slider ends.
- **Without three.js**: `src/character_spec.js` holds the spec functions alone (defaults, clamping, diffs, weights,
  bone shapes, randomise), for a UI, a server or a 2D game that must not carry three.js.

## Football players
```js
import { loadFigureAssets, makeFigure, teamCache } from './vendor/3d_engine/index.js';
import { footballKit, footballOutfit, bodySpec, POSITION_BODY, validateUniform } from './vendor/3d_engine/kits/football/index.js';
const assets = await loadFigureAssets(footballKit.figures);         // body.gltf (+ morph set), skin tones
const home = teamCache();                                             // one atlas and outfit material per team
const roster = [{ pos: 'T', number: 72, name: 'Okafor', skin: 'dark' }, { pos: 'QB', number: 7, name: 'Reyes', skin: 'light' }];
validateUniform(uniform);                                             // { ok, errors: [{ path, message }] } in plain words
for (const p of roster) {
  const fig = makeFigure(assets, { spec: bodySpec(POSITION_BODY[p.pos]), skin: p.skin, team: home, names: roster.map((r) => r.name),
                                   outfit: footballOutfit(uniform, { number: p.number, name: p.name }), device: 'phone' });
  fig.root.position.set(x, fig.ground, z); scene.add(fig.root);       // ground: the soles' studs on y = 0
  // every frame (or when the camera moves): fig.update(camera.position)  -> detail level 0 near, 1 mid, 2 far
}
```
- **Offline / no request code**: a game that bundles its files and must ship no request code (an app store build
  checked for `fetch(`) calls `readFigureAssets({ body: 'players/body.gltf', read, skins: { dark: bytes }, normal: bytes })`
  instead: `read(path) => ArrayBuffer` supplies the .gltf, .bin and morph set; skins and the normal map may be bytes,
  a Blob, an ImageBitmap or image, a data: URL, a `THREE.Texture` or a path through `read` (decoded with
  `createImageBitmap`, or `decode(bytes, mime)`); `gltf` (already parsed) or `parse(bytes, { read, base })` (e.g.
  three's GLTFLoader) replace the built-in parser. Likewise `readMotionLibrary(path, table, { read })`, or
  `motionLibrary(parsedGltf, table)`. Neither reaches `src/asset_urls.js`, so a bundler drops three's FileLoader and
  GLTFLoader (checked: an esbuild or Vite bundle of makeFigure + createMotion over these has no `fetch(` or
  `XMLHttpRequest`; three core itself still holds the XHTML namespace string and a forum link in a warning).
  `loadFigureAssets` / `loadMotionLibrary` are unchanged for URL callers. Outfit hooks get `KIT_THREE` (a named list
  of three classes) as `T.THREE`, not the whole namespace, which would pin all of three.
- **Uniform** (plain JSON, agreed with the team editor): `helmet { shell, facemask, finish: matte|gloss|metallic, mask:
  2bar|3bar|cage, stripe { style: none|single|double|triple|tiger, colors[] }, decal { kind: none|letters|star|bolt|stripe|number,
  text, color, placement: sides|sides_back } }`, `jersey { body, sleeve, yoke, collar, pattern: solid|vstripes,
  sleeveStripes { count, colors[] }, number { fill, outline, font: block|sans|serif, onSleeves, onHelmet }, nameplate { show, color } }`,
  `pants { color, stripe { style, colors[] } }`, `socks { color, stripe }`, `cleats`, `gloves` (null: bare hands),
  `undershirt` (null: bare arms), `visor` (null|clear|smoke|mirror), `headwear` (helmet|cap|none), `cap` and `pads`
  (false: no shoulder pads, for officials). `mask`, `pattern`, `headwear`, `cap` and `pads` extend the agreed shape. Per player: `number` (0-99), `name`, body type and skin tone.
- **Body types** are character specs over the engine's own controls (`BODY_TYPES`: lineman, big, back, skill, qb,
  kicker, official; `POSITION_BODY` maps positions). The body ships a morph set for weight, muscle, height, belly,
  shoulders, neck, upper arms, thighs and waist; bone controls (`b_*`) work as on any body. The gear is built over the
  shaped body, so it fits every build.
- **Every morph slider (designers)**: `footballKit.morphSets.full` (`body.morphs_full.json/.bin`, about 1.9 MB) holds
  every other target the character controls name (age, gender, proportions, torso, arms, hands, legs, feet, the animal
  heads and ears). Pass it as `morphs: { extra: [footballKit.morphSets.full] }` to `loadFigureAssets` /
  `readFigureAssets` (merged by `mergeMorphSets`, src/gear.js); the close-up lab does. Games need not load it: the
  game's own `body.morphs.*` is unchanged and `tests/morph_sets.test.mjs` holds it under its budget.
- **A player's own body**: `bodyOf({ heightIn, weightLb, position })` -> `{ type, spec, scale, bmi }`. The position
  picks the type; height is the figure's overall `scale` (on the type's typical height), weight for that height (BMI)
  moves the build (weight, shoulders, neck, arms, thighs, waist, trunk and limb girth; past `softFrom` the belly). A
  typical player, or no measures, is exactly `bodySpec(type)` at scale 1. Scale the figure's parent by `scale`, divide
  motion speeds by it (feet stay planted), and pass `{ scale: { a, b } }` to `pairedContact` (the pair's offset, a
  clip's travel and the rest spot scale with the bodies). Clamps and steps in `BODY_MEASURES` (scale 0.6-1.4; values
  snap so a field shares a few bakes).
- **Budget**: three detail levels (phone: full body within 6 m, 40 % to 20 m, 6 % beyond; `GEAR.budget`), one
  draw for the body, one for all the cloth, three or four for the helmet. A full field (22 players and 7 officials)
  with 3 players near, 11 mid and 15 far is about 305k triangles and 140 draws; `tests/football_gear.test.mjs` holds it
  under the phone budget (360k, 150 draws).
- **Assets**: `tools/football/players.py` rebuilds `kits/football/assets/players/` from MPFB2 data (CC0) and six
  CC0 MakeHuman community targets (sha256-pinned) in headless Blender; credits and licences in `kits/football/CREDITS.md`.

### Crowds
`createCrowd(people, { device, levelTris })` (src/crowd.js) loads ~20-25 uniformed people on a phone without a freeze:
each person is `{ make(level) -> makeFigure(assets, { lazyLevels: true, level, ... }), standIn, position }`.
`crowd.preload(camera?)` returns `{ step() -> progress, done }`: call `step()` a frame under a loading screen (it builds
for `CROWD.preloadMs` a tick). Then `crowd.update(camera)` a frame picks each person's level by screen size (near, mid,
far, stand-in; `screenShare`, `wantedLevel`) under one triangle budget (`pickCrowdLevels`, `CROWD.trisBudget`) and
builds missing levels within `CROWD.buildMs` (one build always runs); a person keeps his level, or the stand-in
(`standInGeometry()`, ~60 triangles, share one per crowd), until his new one is built. Every knob is in `CROWD`.


`crowdSkin(seed)` (src/crowd_skin.js) gives each person a tan shade from one shared range (`CROWD_SKIN`), by seed only,
worn as `makeFigure(..., { skin: s.skin, skinTint: s.tint })`; `crowdFace(seed)` makes a close-up face from the same profile.
### Locomotion
`withLocomotion(lib, figure.skeleton)` (src/locomotion.js) turns the football motion library into a walking set for
anyone, in street clothes or uniform: `stand` (relaxed, soft knees; `idle` plays it too), `walk`, `jog`, `run`,
`sprint`, `move` (walk 1.3 → jog 3.2 → run 4.6 → sprint 8 m/s, blended by `params.speed`) and `backpedal`. The captured
walk, jog and run hunch the shoulders about 5 cm; this set settles the clavicles toward the stand (`LOCOMOTION.shrug`
keeps a quarter of their motion). Planted feet keep a soft knee in every game (`MOTION.plant.minKnee`, 8°): the leg no
longer snaps straight while the body runs on over a planted foot. Football games that want the athletic idle and the raw
captures just don't call it.

### Street moves
`withMoves(lib, figure.skeleton)` (src/moves.js) adds moves built from the clips the engine already has, for anyone:
`vault` (the hurdle, over walls up to `MOVES.vaultMax`), `crouch` and `crouch_walk` (the drive gait under a hunched
two-point stance), `slide_cover` (feet first, rising into a crouch), `drag_back` (the takedown drag, speed-matched: its
feet now step back), `hit_stumble`/`hit_stumble_l`, `hit_fall_back`/`_forward`/`_left`/`_right` (lying after, then
`rise_front`/`rise_back`). `hitReaction(from, on, { hard })` picks the reaction from where the hit came from. Adds the
locomotion and takedown sets when the library doesn't have them. Walls: `wallMove(height)` picks `vault` or a climb;
`wallClimb(height)` gives the baked climb (`climb_140` .. `climb_260`: reach, hang, pull, over, stand on top) and where
to move the root when it ends.

### Takedowns
`withTakedowns(lib, figure.skeleton)` (src/takedowns.js) adds a takedown set to a motion library, baked at runtime
(nothing to download); the library's own clips and actions are kept. `takedown(attacker, victim)` -> `{ kind, a, b }`:
play `a.action` on the attacker placed at `a` (x, z, heading) and `b.action` on the victim where he stands; from
behind he goes down forward, from the front over backwards, arms free. `pairPlace('drag', victim)` and
`pairPlace('carry', carrier)` place the held pairs (`drag`/`dragged`, `carry`/`carried`, looping). Short once-clips:
`change_outfit`, `hide_body`, `untie` (each returns to `idle`). Knobs in `TAKEDOWNS`, pairs in `TAKEDOWN_PAIRS`.

### Outfit swaps
`fig.setOutfit(next, { team })` dresses a figure in another outfit at runtime, on the same skeleton: a 1924 uniform
(`tailoredOutfit(uniforms.cuts.field, { colors, rank })`), staff, casual, `underwearOutfit()` to strip to underwear, or
`null` for the bare body. Pass one `team` cache per outfit to share its atlas and material between figures. A face's
hair shell keeps the headwear choice it was built with.

### Uniforms
```js
import { tailoredOutfit } from './vendor/3d_engine/index.js';
import { kit1924 } from './vendor/3d_engine/kits/1924/index.js';
const U = kit1924.uniforms, cut = U.cuts.officer;                  // cadet | officer | general | field
const outfit = tailoredOutfit(cut, { colors: U.palettes.feldgrau, rank: U.ranks.colonel });
const fig = makeFigure(assets, { spec, outfit, team: teamCache() }); // one team per cut + palette + rank (its atlas holds the marks)
```
- **Cuts** are data: `{ tunic, collar, collarColor?, trousers, stripe?, feet, cap, gloves, belt, pockets, buttons, cloth }`.
  The garments are the casual shirt, jeans and shoes (`src/casual_outfit.js`, now `casualGarments(settings)`) run with
  `TAILORED`'s settings, plus cloth shells over the tunic that bend with it: the collar standing off the neck (turndown
  with its leaf, standing, or an open coat's collar and rolled lapels over a shirt collar and tie), shoulder boards, patch
  pockets with flaps, a sash, the belt, gloves and boot shafts. Trousers are straight, slim (tapered) or bloused.
  Every shell stays its lift outside the tunic's finished surface (the shirt's curtain and smoothing move the tunic off
  the skin over the sternum and under a bust). The sash is a satin slab as thick as a shoulder board, squared at its
  edges, resting on the lapels, pockets and belt; no pocket, lapel or button is built under it.
  A cut with `sash: false` (the general's) wears no sash at any rank; the rest of the rank's marks are kept.
- **Cloth** (`TAILORED.cloth`): serge, gabardine or drill set the fit (a jacket stands off the body, its belt draws it in),
  the shading and real ripples in the cloth's shape (drill, the field cloth, the most).
- **Caps** are one mesh on the head, built over each figure's own head (`outfit.fitsHead`): the band follows the head's
  section at the brow like a waistband, the crown clears the skull, and the heights scale with the head. Drawn in the
  same wool shader (badge print, braid bands). Buttons are metal pieces on the chest (near detail).
- **Ranks**: enlisted wear chevrons; officers stars on shoulder boards, cuff rings and cap braid; generals gold boards,
  big stars and oak leaves; marshal, generalissimo and president-general add batons, a sun badge, cords, a sash and a
  breast star. A palette never changes the gear key; a rank changes it only by its sash (a garment). A dressed figure
  costs 5 draws.
- **Known simplifications**: a jacket's skirt ends above the crotch (the shirt hull can't hang between the legs); the
  uniform cloth doesn't swing (no cloth sim), so the pockets and boards stay on the tunic.
- In the lab: `tools/closeup_lab.html?cam=front&outfit=general&pal=white&rank=president` (`pal`, `rank`: `cut` for the cut's own).

#### Restaurant staff
`kit1924.staff` (`kits/1924/staff.js`) dresses the kitchen and the dining room with the same `tailoredOutfit` (no rank):
`tailoredOutfit(staff.cuts.chef, { colors: staff.palettes.kitchen })`. Each side has a dressed tier and a plain one
(`staff.sides`): the chef (toque, white double-breasted jacket with cloth buttons, neckerchief, checked trousers, long
apron) over a kitchen hand in an all-white button-down shirt and trousers; the waiter (short white jacket, bow tie,
gold buttons, black trousers, long apron) over a runner in all black. Cut fields for work dress: `cap: 'toque'`,
`cloth: 'cotton'`, `boards: false`, `breast: 'double'`, `buttonColor`, `check` (checked trousers), `apron`, `bowTie`,
`kerchief`. The apron is a hanging panel (`gear.js panelShell`) that spans the legs, wraps the hips and moves with
the skin behind it. In the lab: `outfit=chef`, `kitchen_hand`, `waiter` or `runner`.

### Faces
```js
import { faceSpec, faceKey } from './vendor/3d_engine/index.js';
const face = faceSpec(seed, { age: 27, build: 'lineman' });          // same seed, same face; a character spec
const fig = makeFigure(assets, { spec: bodySpec('lineman'), face, outfit, team });   // the face, under the helmet in game
```
- **What a face is**: ancestry profiles in a league mix (`FACES.profiles`, `FACES.mix`) set the head's blend of
  MakeHuman's face targets, skin tone and undertone, hair texture and colour, eye colour and freckle odds; shared factors
  then each slider's own noise shape the head, brows, eyes, nose, mouth and ears; build and age move them; hair (18
  styles), facial hair (8), brows and marks follow. Every number is in `FACES`; bump `FACES.version` when a draw changes.
- **Editable**: a face is a character spec over the engine's controls; the studio's sliders tweak it like any other.
- **Unique**: `tests/faces.test.mjs` draws 2,000 faces and checks the closest pair stays far apart (`faceDistance`).
- **Cost**: the face spec is about 0.3 ms; a face on a figure bakes one full body (about 6 ms) and builds its hair
  (about 7 ms); gear stays shared per body type.
- **Portraits**:
  ```js
  import { createPortraitStudio, portraitKey } from './vendor/3d_engine/index.js';
  import { footballPortraitOutfit, bodySpec } from './vendor/3d_engine/kits/football/index.js';
  const studio = createPortraitStudio(assets, { outfit: footballPortraitOutfit, bodySpec });   // once: one WebGL context
  const canvas = studio.render(face, { size: 'card', scale: 2, helmet: false, team: { primary, secondary }, uniform, number, body: 'lineman' });
  cache.put(portraitKey(face, opts), canvas);       // the key changes with the face, the options and both versions
  ```
  On SwiftShader (headless Chromium, no GPU) a 96 px thumbnail at 2x takes about 0.38 s in a batch (0.2 s building the
  figure, the rest drawing and reading back); a GPU is far faster. Keep one studio per session and cache by key.
  Preview: `tools/face_grid.html?n=48&size=thumb&helmet=mix`.

### Football motion
```js
import { loadMotionLibrary, createMotion, setAction } from './vendor/3d_engine/index.js';
import { footballKit, footballMotionTable } from './vendor/3d_engine/kits/football/index.js';
const meta = await (await fetch(footballKit.motions.meta)).json();
const lib = await loadMotionLibrary(footballKit.motions.gltf, footballMotionTable(meta));   // once
const player = createMotion(fig, lib);                                                     // per figure (src/figures.js)
// every frame, from the sim:
setAction(player, 'run', { speed: sim.speed, heading: sim.heading });  // locomotion: walk/jog/sprint mixed by speed, feet locked to it
setAction(player, 'catch', { target: [0, 1.6, 0.5] });                 // body space (m): the hands reach the ball
const { events } = player.update(dt);                                  // [{ action, event: 'release' | 'secure' | 'end' }]
fig.root.position.set(sim.x, fig.ground, sim.z);                       // the game moves the body; facing follows heading
// planted feet hold while it does and the body leans into turns (MOTION.plant, MOTION.lean): see below
```
Actions (`FOOTBALL_ACTIONS`, labels in `FOOTBALL_ACTION_LABELS`): idle; stances stance2, stance3, stance_qb_center,
stance_qb_gun; run (walk, jog, run and sprint mixed by speed), jog, sprint, burst, backpedal, qb_drop, shuffle_left/right;
carry and the carrier's moves juke, spin, cut, stiff_arm, protect, truck, hurdle, slide, each move both ways (juke breaks
left and juke_r right, spin turns right and spin_l left, stiff_arm uses the right arm and stiff_arm_l the left: the
mirrored ones carry the ball in the right arm, `FOOTBALL_BALL_HAND` says which hand each action holds it in); throw (`release` event),
handoff (`exchange`), handoff_take; catch (at the ball), catch_high, catch_low, catch_over; block, block_engage,
block_drive, pass_set, pass_rush, rush_swim, rush_rip (and rush_rip_l, the left arm), bull_rush; tackle_wrap, tackle_dive, fall, down, down_back,
get_up, get_up_back, celebrate; stumble and stumble_l (off to his right, to his left). One-shots hold their last frame or hand over to `next`; upper-body moves (stiff_arm,
catch_over, rush_swim, tackle_wrap, ...) ride on the run's legs. The state machine (`src/motion_state.js`) is pure, so a
server can step it.

**Planted feet and lean** (presentation only; `MOTION.plant`, `MOTION.lean`; decisions in the pure
`src/motion_layers.js`): a foot is down while its clip's contact windows say so (measured at the bake into
motions.json; the height of the toe decides for clips without them), and a toe that lands stays where it landed in world space while the game moves the body (two-bone
leg IK, the foot keeping its animated rotation so the heel still rolls up), blending in and out, letting go on lift-off,
when dragged past `maxSlip` (the game moved the body further than the clip stepped: pass the real `speed`) or on a
teleport; no toe goes below the lowest the clips put it. The body leans into turns (`atan(speed x turn rate / g)`,
capped at about 22 degrees) and forward with acceleration, pivoting at the ground. Off per figure
(`createMotion(fig, lib, { plant: false, lean: false })`, or later `player.layers.plant = false`) and by detail level
(`MOTION.plant.maxLevel` 1, `MOTION.lean.maxLevel` 2, read from `fig.level`). Cost per figure per frame (node, one
desktop core, running a circle): mixer 0.055 ms, lean +0.004 ms, planting +0.025 ms, so 22 players about 1.8 ms
(`SHOW_COST=1 node --test tests/motion_layers.test.mjs` prints it); budget a phone at 3-5 times
that. Preview: `tools/football_preview.html?view=path&path=circle|cut|zigzag` (`&layers=0` to compare; footprints mark
planted toes).

**Where the clips come from**: walk, jog, run, the shuffles, cut, juke, fall and both get-ups are CMU motion capture
(mocap.cs.cmu.edu), retargeted bone for bone onto the rig by `tools/football/capture.py` (loops cut strike to strike so
they blend in phase, travel taken out and measured as the clip's speed, planted feet locked by IK, grounded) and staged
in `tools/football/capture/`; `python3 tools/football/players.py fetch-motions` then `motions` rebuilds the stage
(trials and ranges: `kits/football/CREDITS.md`). The rest is written here: `kits/football/motion/keys.js` (poses keyed
by hand as joint angles and body-space targets) and `kits/football/motion/gait.js` (gait cycles generated from the
ground speed: the sprint over the captured run, burst, backpedal, QB drop, block steps, pass set), posed on the rig with
IK by `src/motion_author.js`. `node tools/football/motions.mjs` bakes both into `assets/players/motions.gltf`; commit
the three files. The heaviest and the newest clips keep fewer keys
(`tools/football/clips.mjs`) so the file fits its phone budget. `tests/football_authored_motion.test.mjs` checks joint limits, knees and elbows, closed loops, planted
feet at sim speeds, captured clips' sources and measured speeds, the throw's release, lying poses on the turf, and that
the committed files are exactly a fresh bake.

**Contact** (`kits/football/contact.js`, pure): two players play matching halves of one collision, placed against each
other so the hit lands. The game calls it when its sim says they meet:
```js
import { pairedContact, placeAt, restAt, fallAction } from './vendor/3d_engine/kits/football/index.js';
const pc = pairedContact('tackle', tackler, carrier, { speed: sim.carrierSpeed, meta }); // tackler, carrier: { x, z, heading }
// 'tackle' picks head-on, from his left, his right or behind by where the tackler is (or { angle }); { dive: true }: shoestring
// 'truck' (a = the defender), 'broken' (the carrier stumbles and runs on), 'block' ({ winner: 'a' | 'b' } for the shove;
// { drive: true } a drives b back, both moving; { shed: 'l' | 'r' } b throws a off to b's left or right and runs past;
// { pancake: true } a puts b on his back and finishes on top)
setAction(tacklerMotion, pc.a.action); setAction(carrierMotion, pc.b.action);   // a after pc.a.delay s, b after pc.b.delay s
// a tackle fired with the tackler short of his place: he lunges, running at pc.lead.mps for pc.lead.s (CONTACT.lunge; pass
// { lungeMps } for his own speed) before his clip, so his steps cover the gap; with no gap the pair is as before
// each frame, t s since it began: the roots slide into place over CONTACT.warp, then skid on with the carrier's momentum
const at = placeAt(pc, t, { a: tacklerSimSpot, b: carrierSimSpot });             // { a: { x, z, heading }, b: ... }
// when he gets up: restAt(pc, 'a', meta) -> root under his hips and 'down' | 'down_back'
fallAction(angle);   // a hit with no partner clip: fall_back, fall_right, fall_left, fall_forward (away from the hit)
```
More ways down (`motion/contact_tackles.js`): `{ hit: true }` is the big hit (knocked off his feet, back or across; from
behind it stays the plain tackle). `pairedContact('drag', holder, carrier, { meta })` loops a tackler hanging on while the
carrier drives on, from any side; your game moves the carrier, `dragAt(pc, carrierRoot)` is the holder's root on him, and both clips play at rate = his speed / `DRAG_SPEED`. A second man: `joinContact(pc, him,
{ meta })` rides the carrier down with the first, clear of both (null: no clip on that side); `pileContact(pc, him, { meta,
at })` lands across the carrier once he is down. Both give `{ action, delay, from, duration, contactAt, place(t),
rest() }`: he runs until `delay`, then plays `action` from `from` s in, at `place(t)`. Null: he can't be there in time.

The pairs (`kits/football/motion/contact.js` `CONTACT_PAIRS`): tackle_front (form tackle, the carrier driven onto his
back), tackle_side_l / tackle_side_r (he goes down away from the hit), tackle_behind (dragged down forward),
tackle_dive (a shoestring dive trips him), truck (the defender driven back onto his seat and his back), broken (a
stumble that recovers; he moves along the stumble's own travel), block (locked up, hands on the breastplate), block_shove, block_drive (a loop; `placeAt` moves both along the
blocker's facing at 1.2 m/s), block_shed_l / block_shed_r and block_pancake (`motion/contact_blocks.js`). The tacklers' grabbing hands are solved against
the carrier's clip at bake time (`src/motion_author.js` `pairedClip`, on the body's surface) and the tackler is moved
out of the carrier's body (`src/motion_contact_check.js` `clearedClip`), which also measures how far the bodies pass
into each other, and `tests/football_contact.test.mjs` holds the bounds. Preview a pair:
`tools/football_preview.html?view=pair&pair=tackle_side_l` (`__seekPair(name, t)` poses one moment).

## Specs (the design format)
Everything is generated from a description. A designer edits the description; saving writes the spec, never a mesh, so a game can keep player designs inside its world save and rebuild them anywhere.
```json
{ "kind": "building", "id": "route_diner", "version": 1, "name": "Route Diner", "seed": 1927,
  "footprint": { "w": 10, "d": 12 }, "floors": 1, "ground_height": 4.2, "floor_height": 3.2,
  "wall": "stucco", "trim": "red",
  "roof": { "shape": "flat", "pitch": 30, "ridge": "across", "parapet": 0.5, "overhang": 0, "color": "tar" },
  "facade": { "bays": 4, "side_bays": 3, "back_windows": false, "window_style": "sash", "storefront": true, "cornice": "simple",
              "door_side": "front", "door_bay": 2, "door_width": 1.1,
              "awning": { "on": true, "color": "red", "stripe": "white", "depth": 1.3 },
              "sign": { "text": "EAT", "color": "red", "board": "cream" } },
  "interior": { "kind": "diner", "variant": "none" } }
```
- **Fields.** `SCHEMAS[kind].groups[].fields[]`, each `{ path, type, label, default, min, max, step, unit, options, option_labels, max_length, pattern, help }`; `type` is number, int, enum, bool, color or text. The studio's form is generated from these, so a new field shows up in the designer as soon as it's in the schema. `fieldsOf(kind)` flattens them.
- **Building fields.** About: `id`, `name`, `seed`, `notes`. Shape: `footprint.w`, `footprint.d`, `floors`, `ground_height`, `floor_height`. Walls: `wall` (brick, stone, clapboard, stucco), `trim`. Roof: `roof.shape` (flat, gable, hip), `roof.pitch`, `roof.ridge` (across, along), `roof.parapet`, `roof.overhang`, `roof.color`. Facade: `facade.bays`, `facade.side_bays`, `facade.back_windows`, `facade.window_style` (sash, arched, paired, tall, industrial), `facade.storefront`, `facade.cornice` (none, simple, bracketed). Door: `facade.door_side`, `facade.door_bay` (from 1, left to right as you face that side), `facade.door_width`. Awning: `facade.awning.on`, `.color`, `.stripe`, `.depth`. Sign: `facade.sign.text`, `.color`, `.board`. Inside: `interior.kind` (none or an interiors.js kind), `interior.variant` (office variants).
- **Colours** are a token from `COLOR_TOKENS` (registered by a kit; the 1924 kit has `"oxblood"`, `"cream"`, ...) or a hex code (`"#6e1f1f"`). The core's own colour defaults are hex; the 1924 kit patches them to its tokens (`patchSchema`). The interior kind and variant choices follow the registered interior kinds.
- **Checking.** `validate(spec)` -> `{ ok, errors: [{ path, message }] }`: types, ranges, unknown settings (with a "did you mean"), and combinations that can't be built (too many bays for the width, a door bay that isn't there, a storefront on a low ground floor). Missing fields are fine: `withDefaults(spec)` fills them. `buildBuilding` never throws on a bad spec; it clamps into range, so the preview keeps working while the errors show.
- **Versions.** Each kind has `SCHEMAS[kind].version`. To change a format, bump it and push a step onto `MIGRATIONS[kind]` (version n to n + 1); `migrate(spec)` runs the steps. Unversioned specs are version 0. `extra: {}` holds a game's own data, and keys starting with `$` (like `"$comment"`) are ignored.
- **Phases.** Building (phase 1) and town (phase 2, below) have generators. The other kinds have their main fields stubbed so saves can start; they validate, but no generator reads them yet:
  - **Character (phase 3):** `body.height`, `build`, `age`, `skin`, `hair_style`, `hair_color`, and `outfit` (an outfit spec id). Next: a body generator and a character tab.
  - **Outfit (phase 4):** hat, top, bottom and shoe styles and colours, plus `shrink_mask`. Characters keep full bodies and clothes carry per-outfit shrink masks (the body parts a garment covers shrink under it so they don't poke through); see world_builder `tools/street/README` when it lands. Next: garment meshes and an outfit tab previewed on a character.

### Towns
```json
{ "kind": "town", "version": 2, "id": "main_street", "name": "Main Street", "seed": 1924,
  "grid": { "cell": 3, "w": 24, "h": 16 },
  "street": { "surface": "brick", "walk_surface": "plank", "curb": 0.15, "ground": "grass" },
  "roads": [ { "id": "main_st", "surface": "brick", "width": 2, "points": [[0, 7], [23, 7]] },
             { "id": "lane", "surface": "dirt", "cells": [[5, 9], [5, 10]] } ],
  "sidewalks": [ { "id": "north_walk", "surface": "plank", "cells": [[0, 6], [1, 6]] } ],
  "lots": [ { "id": "bank_lot", "x": 0, "z": 0, "w": 4, "d": 6, "use": "building", "building": "first_national_bank", "facing": "south", "setback": 0 },
            { "id": "green_lot", "x": 17, "z": 0, "w": 7, "d": 6, "use": "park" } ],
  "places": [ { "id": "bank", "name": "First National Bank", "lot": "bank_lot", "tags": ["money", "work"] } ],
  "buildings": { "general_store": { "kind": "building", "id": "general_store" } } }
```
- **Grid.** Everything snaps to cells: `grid.cell` metres, `grid.w` by `grid.h` cells. Cell (x, z) spans x·cell to (x+1)·cell; +x is east, +z is south, the origin is the north-west corner.
- **Roads** are a cell run (`cells`) or a polyline in cells (`points`, `width` cells wide; diagonals stay 4-connected), surface dirt, cobble or brick. **Sidewalks** are cell runs, surface plank, concrete or brick. Sidewalks and lots sit one `street.curb` above the road.
- **Lots** are rects of cells holding a building or an open use (park, market, plaza, yard, water). `building` is an id (from the town's `buildings`, then `opts.library`) or an inline spec. `facing` is where the building's front looks (south, east, north, west); it sits centred across the lot, `setback` metres in from that edge. Lots that share a building id share one instanced template.
- **Places** are named lots with tags; the game maps them to its sim places. `plan.places[i].door` is where people go in.
- **Checks** (`validate(spec, { library })`, plain words, each with `cells` and/or `lot` so an editor can point at it): lots overlapping roads, sidewalks or each other; anything off the grid; a building that doesn't fit its lot (with the lot size it needs); a door that doesn't open onto a road or sidewalk; a place nobody can reach on foot from the main road; road pieces not joined to the main road; unknown building ids, bad uses, duplicate ids; and every building spec's own checks.
- **Version 2.** The phase-1 stub (`layout.*`) migrates to an empty grid about the same size, its old numbers kept in `extra.layout_v1`.

```js
import { buildTown, planTown, autoFace, validate } from './vendor/3d_engine/index.js';
const library = { first_national_bank: bankSpec };               // building specs lots refer to by id
const plan = planTown(spec, { library });                        // pure data, no three.js
plan.footprints;  // [{ lot, minX, maxX, minZ, maxZ }]  obstacles for nav and vehicles
plan.doors;       // [{ lot, place, x, z, heading, outside: {x, z}, cell, onto: 'road' | 'sidewalk' | null }]
plan.walkable;    // [{ minX, maxX, minZ, maxZ, y, kind }]  roads, sidewalks, open lots, the yard round each building
plan.graph;       // { nodes: [{ id, x, z, cell }], edges: [[a, b, metres]] }  road cells; straight runs collapsed
plan.issues;      // what validate() reports
const town = buildTown(spec, materials, seed, { device: 'phone', library });
scene.add(town.group);
town.update({ x: camera.position.x, z: camera.position.z });   // when the camera moves: near buildings full, far ones boxes
                  // shown instances are packed first and im.count set, so hidden ones cost no GPU work; redone only once the
                  // focus moves TOWN.lod.refocus m (update(focus, true) forces it)
town.dispose();   // frees its geometries and InstancedMesh buffers
town.stats;       // { tris, full_tris, budget, device, buildings, templates, detailed, boxed, draws, over }
town.signs;       // sign anchors in town space: draw the lettering there
```
- **Walls** (optional `walls: [{ id?, kind: 'perimeter' | 'retaining', points: [[x, z], ...], height, gates: [{ at: [x, z], width }] }]`): the wall runs through its points' cell centres; `height` and gate `width` are metres (`TOWN_OPTIONS.wall_height`, `gate_width`), a gate's `at` must be a cell on the wall. Checks: kind, points, height, gates on the wall, off the grid, through a building lot. `plan.walls` (only when the spec has walls, so older plans are unchanged) gives each wall's segments cut at its gates; the walk grid blocks them except at gates, and `buildTown` draws them as boxes, one merged mesh per kind. Thickness and default heights live in `TOWN_PLAN.wall`.
- **Boomtown** (`kits/1924/presets/boomtown.json`): a walled 1924 oil-boom town: main street through a perimeter wall with a gate at each end, a retaining wall on the north edge, bank, saloon, hotel, jail, church, diner, two tenements, a market, a square and a stable yard.
- **Objects** (optional `objects: [{ id?, kind, at: [x, z] (m), heading }]`): props and parked vehicles, any kind a kit registers (`registerObjectKinds`; a registered vehicle kind works too). Checks: unknown kind, off the town, inside a building. `plan.objects` (only when the spec has objects). `buildTown` builds those whose kind has `build(THREE)`.
- **Solids** (`src/town_dress.js`, pure): open-lot dressing (trees round their trunks, stalls, monument, fences) comes from the plan's lots and seed (`townDressing`), and `townSolids(plan)` lists everything solid; the walk grid blocks each by its own footprint, and `blockSolids(grid, solids)` adds more at run time. Solid vs decoration is per type (`TOWN_DRESS.solid`, each object kind's `solid`).
- **Walk grid** (`src/town_walk.js`, pure): `townWalkGrid(plan, opts?)` gives `{ cell, w, h, blocked: Uint8Array }` at `TOWN_WALK.res` m from the plan's walkable rects, with footprints blocked and each door open a little way in; `townFindPath(grid, {x, z}, {x, z})` is an A* route on it (`[{x, z}]`, corners only) or `null` when there is no way. Ported from world_builder's town plan.

Knobs live in `TOWN` (colours, the per-device `budget: { tris, lod_distance }`, `lod.refocus`, park, market, plaza, yard and water dressing) and `TOWN_PLAN`; the choices lists in `TOWN_OPTIONS` (specs.js).

### Fields
```json
{ "kind": "field", "version": 1, "id": "pro_field", "name": "Pro field", "seed": 7,
  "size": { "unit": "yd", "length": 100, "width": 53.33, "end_zone": 10, "surround": 14, "surround_ends": 8 },
  "markings": { "style": "gridiron" },
  "lines": { "color": "#f4f4ef", "width": 0.111, "boundary": 2, "every": 5, "ticks": true, "tick_length": 0.667, "conversion": 2 },
  "hashes": { "width": 6.17, "length": 0.667 },
  "numbers": { "on": true, "every": 10, "height": 2, "inset": 10, "arrows": true, "color": "#f4f4ef", "font": "serif" },
  "end_zone": { "fill": true, "color_a": "#14305e", "color_b": "#8c1d24", "text_a": "HOME", "text_b": "VISITORS", "text_color": "#f4f4ef", "text_height": 4 },
  "team_area": { "on": true, "from": 32, "depth": 6, "gap": 1, "color": "#f2c230" },
  "logo": { "on": true, "size": 9, "turn": "0" },
  "turf": { "kind": "grass", "pattern": "stripes", "stripe_every": 5, "strength": 0.55, "color": "#41603a", "wear": 0.15 } }
```
```js
import { useKit, buildField, planField, fieldPoint } from './vendor/3d_engine/index.js';
import { footballKit } from './vendor/3d_engine/kits/football/index.js';
useKit(footballKit);                                   // the gridiron style and the presets
const field = buildField(spec, { device: 'phone', renderer, logo: myLogoCanvas });
scene.add(field.group);
field.setLogo(otherCanvas);                            // swap the midfield logo (null hides it)
const ball = fieldPoint(field.plan, 25, -3.08);        // the 25-yard line from goal A, on the left hash: { x, y, z } in metres
field.plan.goals;                                      // [zA, zB]: the goal lines
```
- **Frame.** Metres, origin at the centre, the long axis on z (goal line A at -z), x across (side A at -x), ground at y = 0. Spec lengths are in field units (`size.unit`: yd or m).
- **Fields.** Size (unit, length, width, end zone depth, turf beyond the sidelines and ends), lines (style, colour, width, boundary band, a line every, ticks, try line, hash row spacing: pro 6.17 yd, college 13.33, high school 17.78), numbers (every, height, inset, arrows, lettering), end zones (paint, colours, words), team areas (from which line, depth, gap, colour), logo (size, turn), turf (natural or artificial, stripes / checker / none, stripe width, strength, colour, wear).
- **Styles.** A style is `{ label, layout(spec, P, G) }` that paints with the toolkit P in field units (`rect`, `repeat`, `frame`, `ring`, `fill`, `glyph`, `text`, `logo`, `issue`; see field_plan.js). Soccer is the `association` style plus a metric spec: no fork.
- **Look.** Lines are evaluated per pixel in the turf shader and filtered over the pixel's footprint, so a 4-inch line far away fades to its true share of a pixel instead of shimmering, and stays sharp up close. Grass is drawn on a canvas at load (no downloads: Poly Haven and ambientCG aren't reachable from the build sandbox, and procedural keeps the size down), tiled every `FIELD.tile` m with mipmaps and anisotropy, broken up by noise at two scales; natural grass stripes lighten or darken with the view the way mown blades do. Knobs live in `FIELD`.
- **Budget.** Phone: 512 px grass (`BUDGETS.phone.pbr`), a 1024 px glyph atlas, about 4 MB of textures and 5 draws for a whole pro field.
- **Checks.** Hash rows wider than the field, numbers crossing the sideline or the hash marks, end-zone words without an end zone or taller than it, a logo bigger than the field, team areas past midfield or off the turf, an unknown style.

### Stadiums
```js
import { buildStadium, lightVenue, makeComposer } from './vendor/3d_engine/index.js';
const stadium = buildStadium(stadiumSpec, { field: field.plan, device: 'phone' });   // sized round the field plan
scene.add(stadium.group);
const light = lightVenue(scene, renderer, stadiumSpec.light.time, stadium.plan);     // 'day' | 'golden' | 'overcast' | 'night' | 'studio'
// a board-game look: buildStadium(spec, { field: field.plan, stands: false }) and lightVenue(scene, renderer, { ...VENUE_LIGHT.studio, background: 0x1b1d21 })
const composer = makeComposer(renderer, scene, camera, w, h, { ao: false }, light.look);
stadium.update(dt);               // every frame: crowd motion
stadium.cheer(1);                 // a big play: on their feet, arms up (eases back when you set 0)
const b = stadium.boards[0];      // { canvas, texture, w, h, end }: draw the score on b.canvas, then b.texture.needsUpdate = true
stadium.plan.capacity;            // seats
```
- **Fields.** Stands: shape (closed bowl, U-shape open at end B, sideline stands), tiers, rows per tier, row depth, rake and how much steeper each tier is, setback from the turf, corner radius, upper-tier overhang, suite level, seat width, concrete, seat and ribbon-board colours. Crowd: seats filled, home share, team colours, share wearing them, idle motion. Lights: ring or towers (count, height), roof canopy. Boards (ends, size), benches, goals (posts with a gooseneck, or a net frame; width, crossbar, uprights, depth, colour) and the time of day. Metres throughout.
- **Crowd.** One quad per row piece: the shader hashes each seat into a fan (team colour or their own clothes, skin, a slow bob and sway; standing with arms up as `cheer` rises), fans sit in blocks by team, and where a seat is smaller than a few pixels it fades to a soft band in the block's colour so a 70,000 crowd doesn't shimmer. The pro stadium preset (`pro_bowl`) is about 13,000 triangles and 15 draws on a phone (`STADIUM.budget`).
- **Checks.** Corners that cut into the field, an upper tier hanging over more than the tier below, towers below the top of the stands, a roof that would cover the field, stands taller than 90 m, a board wider than the end.

### Broadcast camera
```js
import { createBroadcast } from './vendor/3d_engine/index.js';
import { playFraming } from './vendor/3d_engine/kits/football/index.js';
const rig = createBroadcast({ variant: 'auto', field: field.plan, stadium: stadium.plan });   // 'sideline' | 'endzone' | 'behind' | 'auto'
// every frame:
const shot = rig.update({ ...playFraming(play), dir: play.dir, aspect: w / h }, dt);
camera.position.set(shot.pos.x, shot.pos.y, shot.pos.z); camera.lookAt(shot.look.x, shot.look.y, shot.look.z);
camera.fov = shot.fov; camera.updateProjectionMatrix();
rig.snap();                                         // a new play: cut instead of easing
```
- **Input.** `focus` (what the shot follows), `keep` (points that must stay in frame), `zoom` (0 wide .. 1 tight: `BROADCAST.frame` metres of ground across), `dir` (the way the play goes along z), `aspect`.
- **Portrait.** `auto` picks `behind` on a portrait phone: the downfield axis, where routes and runs happen, runs up the tall side of the screen and the field's width fits the narrow side. A sideline view in portrait shows about 25 yd of length, so a deep route leaves the frame; on a landscape screen `auto` is the classic sideline shot.
- **Smooth.** The focus has a dead zone (`BROADCAST.dead_zone`), position, look point and framing move on critically damped springs (`smoothDamp`: no overshoot, the same at 30 or 120 fps), the fov eases in log space. Knobs in `BROADCAST`.

## Studio
```
python3 -m http.server 8000      # from the repo root (after npm install)
# open http://localhost:8000/tools/studio.html          (?preset=bank|diner|tenement|church|warehouse)
```
An author tool for J (player-facing polish comes later). Pick a preset or start from defaults, change any field (sliders, choices, colour swatches, text) and the preview rebuilds with the game's own generator; the panel lists anything wrong in plain words with a button to jump to the field. Undo/redo (also Ctrl/Cmd+Z), Load reads a spec JSON file (older versions are migrated), Save downloads `<id>.json`. The triangle count against the phone or desktop budget shows on the preview. Built for the phone: the preview on top, the form below in collapsible groups with big touch targets; on a wide screen they sit side by side. Presets come from every folder a kit registers (`CONTENT.presets`; the 1924 kit's are JSON in `kits/1924/presets/`, listed in `index.json`). The page loads only its own files and three from `../node_modules`; system fonts, no inline styles. Its import map is an inline script, so a host with a strict `script-src 'self'` CSP needs the map's hash allowed.

## Town designer
```
# open http://localhost:8000/tools/studio.html?kind=town              (&preset=main_street|crossroads|boomtown, &view=3d)
```
Pick **Town** as the kind. The view shows a top-down **Map** or the **3D** preview (the game's own `buildTown`), toggled top right; on a phone it sits on top with the panel below, on a wide screen side by side.
- **Tools** (strip along the bottom of the map): **Road** and **Walk** paint cells as you drag (the surface is in the Brush panel), **Lot** drags out a new lot, **Erase** clears road and sidewalk (and removes a lot it touches), **Pick** taps a lot to edit it and drags a picked lot to move it; dragging empty ground pans. Two fingers pinch to zoom and pan with any tool (a mouse wheel zooms). Fit frames the town.
- **Lot panel:** its use, a building from the town or the presets (copied into the town so the save stands alone) or **Load building JSON** for one saved from the building designer, front facing, **Rotate**, **Auto-face**, size and nudge buttons, and a place name and tags. **Auto-face all** turns every building to its nearest road.
- **Map key:** roads and sidewalks in their surface colours, lots by use, each building's footprint with an arrow for its front and a dot for its door (red when it opens onto nothing). Cells with a problem are tinted red; **Show** beside an issue centres and outlines it and picks its lot.
- Undo/redo, Load and Save work as for buildings. Presets: `main_street` (9 lots on a brick street) and `crossroads` (14 lots where two dirt roads cross, seven cottages from one instanced spec), listed under `town` in `kits/1924/presets/index.json`.

## Wall cutaway, camera pull-in and wall collision
`src/wall_cam.js` (pure, no three.js or DOM; ported from tomb_run's `WALLCAM_CFG` / `WALL_CFG`). Walls are `{ id, x0, z0, x1, z1, cuttable?, base?, h?, half? }` in metres, as in `lot_cutaway.js`, for towns and interiors alike.
- **Cutaway.** `wallCutSet(walls, cam, subject)`: every wall line (collinear, touching pieces) that a capsule of radius `WALLCAM.cut.radius` from the subject to the camera touches drops whole; at a corner both walls drop. `wallsCrossed` lists the pieces touched directly. `wallCamTargets` gives each wall a `skirt` height or `fade` opacity (`WALLCAM.cut.mode`), `easeWalls` eases them, `wallCutHold` stops flicker.
- **Pull-in.** Walls with `cuttable: false` are never cut: `pullIn` / `pullInStep` place the camera just in front of the nearest one (snap in, glide out). `wallCamStep` runs one whole frame.
- **Collision.** `collideCircle(pos, r, walls)` pushes a body circle out to `WALL_COLLIDE.radius` from every wall (corners settle against both); `circleClear` tests it.

## Run
```
npm install
```

## Test
```
npm test
node tools/bench_nav.mjs          # ms per crowd step, 50/200/500 agents: all-pairs (v0.1) vs spatial hash
node tools/bench_vehicles.mjs     # ms per stepVehicles, 10/40 vehicles among 200 buildings: v0.1 vs prepared obstacles
node tools/football/motions.mjs   # re-bake the football motion set after changing kits/football/motion/ (--check: exit 1 if stale)
node tools/bench_bake.mjs         # ms per step of the close-up face bake, three looks, cold and warm: before the speed-up vs now
```
`tests/ref/` holds frozen v0.1 copies of nav's step and vehicles.js, and in `tests/ref/bake_v0/` the face bake's modules
from before its speed-up: the equivalence tests and the benchmarks run against them.

## Preview
```
npm install
python3 -m http.server 8000     # from the repo root (ES modules don't load from file://)
# open http://localhost:8000/tools/interiors_preview.html   (query: ?kind=bar&w=9&d=12&seed=1)
# open http://localhost:8000/tools/furniture_preview.html   (the modern kit's furniture; ?group=seating|surfaces|kitchen|tech|decor|all &item=sofa_3,bed_double &state=on,dirty,broken,fire,water,unmade &night=1 &device=phone &color=1)
# open http://localhost:8000/tools/lot_preview.html         (a sample house on a lot; ?walls=up|cutaway|down &level=0|1 &roof=gable|hip|flat &device=phone &post=0 &az=25 &el=38 &dist=32)
# open http://localhost:8000/tools/studio.html               (the design studio, see Studio above; ?kind=field&preset=pro_field, ?kind=stadium&preset=pro_bowl)
# open http://localhost:8000/tools/venue_preview.html        (?stadium=pro_bowl|pro_canopy|college_u_shape|high_school|arena|none &time=day|golden|overcast|night &view=sideline|high|end|top|low &cheer=0..1 &bcast=auto|sideline|endzone|behind &play=run|pass &t=s)
# open http://localhost:8000/tools/football_preview.html     (dressed football players; ?view=one|team|field|motions|strip|pair (&pair=tackle_front), &type=lineman, &uniform=away, &cam=back, &action=throw, view=field&bcast=behind, view=path&path=circle|cut)
# open http://localhost:8000/tools/asset_lab.html            (game assets: liquids, gems, flame, props; ?item=lava &view=0 &t=2.5 still &bench=1 &device=phone|desktop)
```
Asset lab stills and a render-cost number, headless: `node scripts/asset_lab_shot.mjs --item lava [--out dir] [--look tomb|engine] [--cost]`
(writes `<item>_<i>_<view>.png`). The lab's default look copies tomb_run's renderer (no tone mapping, linear output,
legacy lights, its fog and torch light); `?look=engine` is this repo's look. The cost is SwiftShader (software GL), a
rough guide between items and a regression catch, never a phone number; on a phone, open the lab and tap
"measure frame time" (p50/p95 over 240 frames, against the 60 fps target and 30 fps floor). Every asset in the lab is
made in this repo (procedural geometry and canvas textures) unless `ASSET_CREDITS.md` lists it.

## Deployed
- Library only (no page). Used by world_builder: https://leftbrain847.github.io/world_builder/
