# The base kit's pipeline

Author-time only. Nothing here runs in CI or ships in a game, and nothing it needs is in `package.json`.

1. Scratch folder: `pip install bpy` (Blender as a module), `npm i gltfpack sharp`, `pip install pillow numpy`.
2. `python3 fetch.py surfaces` and `python3 fetch.py models <names>`: CC0 surfaces and models from Poly Haven, checked by md5.
3. `items/<set>.py`: the recipes. A shape is made from `parts.py` or taken from Poly Haven (`ph_model`); materials are named there too.
4. `PH_TEX=phtex PH_MODELS=ph python3 bake.py <set> --work <dir>`: one sheet of baked maps for the set, three detail levels an item.
5. `node pack.mjs <set> --work <dir> --node <scratch>`: compressed files into `kits/base_1920s/assets/`, data into `sets/`.
6. `node scripts/base_gallery_shot.mjs --set <set> --out <dir>` and look at every picture.

An item's meta: `label`, `solid`, `tris` (near level), `density` (texels against its neighbours), `spots`
(`{ verb, at: [x, y, z], face: degrees }`, where a person stands, sits or hides; +z is the item's front), `parts` (moving
pieces, each its own entry with `partOf`), `hero` (allowed the bigger triangle budget).
