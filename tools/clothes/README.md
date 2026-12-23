# Clothes: cut, sewn, draped, baked

Offline tools that make the garments `src/garments.js` wears. Nothing here ships in a game.

1. `node tools/clothes/dump_body.mjs` writes the body the clothes are cut on (once, or when the body asset changes).
2. `python3 tools/clothes/build.py <garment ...>` (needs numpy, scipy, Pillow, OpenCV and gcc; `--h 0.009` for a quick look, 0.006 for the
   real thing) writes `kits/1924/clothes/`: each garment's meshes, its maps and its entry in `clothes.json`. `build.py gear` remakes only the
   hard pieces (boots, belts, caps), in seconds.

| File | What it does |
| --- | --- |
| `rig.py` | The body and the poses cloth is draped in; skins exactly as `src/joint_skin.js` does |
| `garments.py` | Sewing patterns: a shirt or tunic, trousers, breeches, an apron, a cape, a dress |
| `pattern.py`, `drape.c` | Meshes the pattern, sews it round the body and lets it hang (small-step XPBD; compiled on first use) |
| `bake.py` | From the draped cloth to a light mesh per detail level, joint shapes, and two maps |
| `hard.py` | Boots, belts, caps, boards: shapes with their detail as height, all on one shared sheet |
| `wardrobe.py` | Every garment: its pattern, cut, cloth, pockets, stitches, buttons |
| `build.py` | Runs it all; draped states are cached in `.drape_cache/` |
| `worn_from_kit.py` | Reads the finished garments back in, so `build.py gear` works in seconds on a machine without the drapes |

**How a pose becomes folds.** Each garment is draped standing, then with elbows bent, arms forward, back and out, knees bent, and
sitting. What the cloth does in each, beyond what skinning gives, is stored as an offset per point (three strongest joints each)
and as one map of folds. In the game the joints' angles (`jointDrive`) blend them in.

**If skinning changes** (`src/joint_skin.js`), change `rig.py` with it and run `build.py` again: the offsets are measured against it.

**A new garment:** add it to `wardrobe.py` (most are a pattern with other numbers), build it at `--h 0.009`, look at it standing, walking,
running and sitting, then build at the default.
