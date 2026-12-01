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
| `tools/gpumem.js` | Counts WebGL texture/buffer bytes and live 2D canvas memory in a page, for memory budget tests. |
| `tools/phone_assets.py` | Makes the pre-scaled phone copy of a glTF/texture asset folder. |

Rules live in a game's own engine (world_builder's mold); this repo stages them in 3D. A verb the player picks becomes the game's own action.

## Use it in a game
```
node scripts/vendor.mjs ../my_game            # copies src/ to ../my_game/vendor/3d_engine/ with VERSION.json
```
```js
import { createRig, makeAgent, goTo, step, defaultVerbs, pickGround } from './vendor/3d_engine/index.js';
```
The game depends on `three` 0.160.0 (exact pin). Never edit the vendored copy; change it here and re-vendor.

## Run
```
npm install
```

## Test
```
npm test
```

## Deployed
- Library only (no page). Used by world_builder: https://leftbrain847.github.io/world_builder/
