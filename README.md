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
```

## Deployed
- Library only (no page). Used by world_builder: https://leftbrain847.github.io/world_builder/
