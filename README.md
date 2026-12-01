# 3d_engine

The reusable 3D layer for J's games: everything a person-scale 3D world needs that isn't specific to one game.
world_builder (Boomtown 1924) is the first game on it.

| Module | What it does |
| --- | --- |
| `src/budget.js` | Device budgets (phone vs desktop), texture capping, freeing decoded pictures after upload, releasing a scene. Keeps iPhones under WebKit's memory limits. |
| `src/look.js` | The finished-frame look: AO, bloom, output, colour grade with vignette, SMAA. |
| `src/camera.js` | Camera rig: `behind` (raised chase), `vehicle` (the chase further back and higher, for driving or riding), `pov` (their eyes), `explore` (bodiless). Keeps the player's angle; optional wall clamp. |
| `src/pick.js` | Taps to meaning: a person (column pick), or a spot on the ground. |
| `src/nav.js` | Tap-to-go movement with Walk / Run / Stop, crowd avoidance (no walking through each other), bounds. Agents have a height `y` and a `level` (both default 0); bounds can be per level. Pure, deterministic per step. |
| `src/vehicles.js` | Arcade driving (kinematic bicycle model): cars, trucks, horse carts with 1920s speeds. Tap-to-drive or manual input, stops for people and vehicles ahead, never enters building rects, traffic on road polylines that keeps right and queues, board / alight with doors, wheel spin and steer for animation. Pure, deterministic. |
| `src/ladders.js` | Climbing between levels: up a ladder onto a roof (new level and bounds) and back down, with a climb phase for animation. Pure, deterministic. |
| `src/verbs.js` | Things with verbs: people (look, follow, talk), doors (go in, knock), ladders (climb), vehicles (drive, ride, get out), furniture (sit, use counter, lie down, go up). Menu entries carry `data` (the seat and door, the climb direction). Games add their own. |
| `src/interiors.js` | Procedural room kits: `buildInterior(kind, spec, materials, rng)` makes a shop, diner, bar, office (bank, city hall, precinct, newspaper), home, church or workshop from simple geometry, with walkable bounds, the door, named spots for people and a few lights. Deterministic per seed; the game passes its materials. |
| `src/specs.js` | The design format: every design is a plain-JSON spec `{ kind, id, version, name, ...fields }` (building, town, character, outfit). Schemas as plain objects (type, range or choices, default, label), `validate()` with plain-word errors, `withDefaults()`, `migrate()`. No three.js, so a server can check player saves. |
| `src/buildings.js` | `buildBuilding(spec, materials, seed)`: a 1920s building from a spec (footprint, floors, flat/gable/hip roof, bays and window styles, storefront, cornice, awning, sign, door side and bay, wall material, interior). Real window openings, merged per material, instanced windows, phone triangle budget. Returns the group, footprint, door, sign anchor and the matching `buildInterior` call. |
| `tools/studio.html` | The design studio: a form generated from the schema, a live preview from the same generator, presets, undo/redo, load and save spec JSON (see Studio below). |
| `tools/gpumem.js` | Counts WebGL texture/buffer bytes and live 2D canvas memory in a page, for memory budget tests. |
| `tools/phone_assets.py` | Makes the pre-scaled phone copy of a glTF/texture asset folder. |
| `tools/interiors_preview.html` | Preview of every interior kind with plain colours and an orbit camera (see Preview below). |

Rules live in a game's own engine (world_builder's mold); this repo stages them in 3D. A verb the player picks becomes the game's own action.

## Use it in a game
```
node scripts/vendor.mjs ../my_game            # copies src/ to ../my_game/vendor/3d_engine/ with VERSION.json
```
```js
import { createRig, makeAgent, goTo, step, defaultVerbs, pickGround } from './vendor/3d_engine/index.js';
```
The game depends on `three` 0.160.0 (exact pin).

### Vehicles
```js
import { makeVehicle, driveTo, driveInput, stepVehicles, makeTraffic, board, alight, wheelSpin, steerAngle } from './vendor/3d_engine/index.js';
const car = makeVehicle({ x: 0, z: 0, heading: 0, kind: 'car' });      // 'car' | 'truck' | 'cart'; settings in VEHICLES.kinds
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
room.spots;                                  // [{ name, verb, x, y, z, heading, seat? }] verb: serve sit stand work pray sleep drink shop
room.furniture;                              // [{ kind, box, top, seat? }] kinds like chair/stool/pew/counter/bed have verbs in defaultVerbs()
room.lights;                                 // fixtures; only `INTERIOR.budget[device].lights` carry a real PointLight
```
Room frame: floor at y = 0, centred on the origin, entrance in the +z (facade) wall. `spec.floors > 1` adds stairs. Knobs (sizes, clearances, triangle and light budgets per device and kind) live in `INTERIOR`. A spot is an approach point on the floor, reachable from the door; `seat` is where the body goes. Stage spots in a bar are `raised` (on the stage, not reachable by walking).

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
b.stats;         // { tris, draws, budget, device, detail, over, windows }
```
Frame: footprint centred on the origin, ground at y = 0, the street front on +z. Materials are keyed by token; a slot that carries a spec colour (roof, trim, awning, awning_stripe, sign) can be a function `(hex) => Material`; anything missing is a plain colour shared between buildings. Windows are real holes with reveals and set-back panes, so an interior can show through later. Over the device's triangle budget (`BUILDING.budget`) a building drops detail: mullions, brackets and lintels first, then frames, sills and arches. Knobs (window styles, storefront, cornice, awning, sign, budgets) live in `BUILDING`; the numbers the validator shares live in `BUILDING_LIMITS` (specs.js).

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
- **Colours** are a token from `COLOR_TOKENS` (`"oxblood"`) or a hex code (`"#6e1f1f"`); a game can map tokens to its own palette.
- **Checking.** `validate(spec)` -> `{ ok, errors: [{ path, message }] }`: types, ranges, unknown settings (with a "did you mean"), and combinations that can't be built (too many bays for the width, a door bay that isn't there, a storefront on a low ground floor). Missing fields are fine: `withDefaults(spec)` fills them. `buildBuilding` never throws on a bad spec; it clamps into range, so the preview keeps working while the errors show.
- **Versions.** Each kind has `SCHEMAS[kind].version`. To change a format, bump it and push a step onto `MIGRATIONS[kind]` (version n to n + 1); `migrate(spec)` runs the steps. Unversioned specs are version 0. `extra: {}` holds a game's own data, and keys starting with `$` (like `"$comment"`) are ignored.
- **Phases.** Building is phase 1 (this). The other kinds have their main fields stubbed so saves can start; they validate, but no generator reads them yet:
  - **Town (phase 2):** `layout.pattern`, `blocks_x`, `blocks_z`, `block_size`, `street_width`, `era`, `density`. Next: a list of lots, each `{ building: <building spec id or inline spec>, lot, heading }`, and `buildTown(spec, library, materials)` placing `buildBuilding` results; the studio gets a town tab with a map view.
  - **Character (phase 3):** `body.height`, `build`, `age`, `skin`, `hair_style`, `hair_color`, and `outfit` (an outfit spec id). Next: a body generator and a character tab.
  - **Outfit (phase 4):** hat, top, bottom and shoe styles and colours, plus `shrink_mask`. Characters keep full bodies and clothes carry per-outfit shrink masks (the body parts a garment covers shrink under it so they don't poke through); see world_builder `tools/street/README` when it lands. Next: garment meshes and an outfit tab previewed on a character.

## Studio
```
python3 -m http.server 8000      # from the repo root (after npm install)
# open http://localhost:8000/tools/studio.html          (?preset=bank|diner|tenement|church|warehouse)
```
An author tool for J (player-facing polish comes later). Pick a preset or start from defaults, change any field (sliders, choices, colour swatches, text) and the preview rebuilds with the game's own generator; the panel lists anything wrong in plain words with a button to jump to the field. Undo/redo (also Ctrl/Cmd+Z), Load reads a spec JSON file (older versions are migrated), Save downloads `<id>.json`. The triangle count against the phone or desktop budget shows on the preview. Built for the phone: the preview on top, the form below in collapsible groups with big touch targets; on a wide screen they sit side by side. Presets are JSON in `tools/presets/` (listed in `index.json`). The page loads only its own files and three from `../node_modules`; system fonts, no inline styles. Its import map is an inline script, so a host with a strict `script-src 'self'` CSP needs the map's hash allowed.

## Run
```
npm install
```

## Test
```
npm test
```

## Preview
```
npm install
python3 -m http.server 8000     # from the repo root (ES modules don't load from file://)
# open http://localhost:8000/tools/interiors_preview.html   (query: ?kind=bar&w=9&d=12&seed=1)
# open http://localhost:8000/tools/studio.html               (the design studio, see Studio above)
```

## Deployed
- Library only (no page). Used by world_builder: https://leftbrain847.github.io/world_builder/
