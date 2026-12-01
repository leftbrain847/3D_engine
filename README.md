# 3d_engine

The reusable 3D layer for J's games: everything a person-scale 3D world needs that isn't specific to one game.
world_builder (Boomtown 1924) is the first game on it.

| Module | What it does |
| --- | --- |
| `src/budget.js` | Device budgets (phone vs desktop), texture capping, freeing decoded pictures after upload, releasing a scene. Keeps iPhones under WebKit's memory limits. |
| `src/look.js` | The finished-frame look: AO, bloom, output, colour grade with vignette, SMAA. |
| `src/camera.js` | Camera rig: `behind` (raised chase), `pov` (their eyes), `explore` (bodiless). Keeps the player's angle; optional wall clamp. |
| `src/pick.js` | Taps to meaning: a person (column pick), or a spot on the ground. |
| `src/nav.js` | Tap-to-go movement with Walk / Run / Stop, crowd avoidance (no walking through each other), bounds. Pure, deterministic per step. |
| `src/verbs.js` | Things with verbs: people (look, follow, talk), doors (go in, knock), ladders (climb), vehicles (drive, ride). Games add their own. |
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
The game depends on `three` 0.160.0 (exact pin). Never edit the vendored copy; change it here and re-vendor.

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
