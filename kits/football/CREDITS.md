# kits/football: credits and licences

Everything here is free to ship in a public repo. Rebuild the player assets with `tools/football/players.py`.

## MakeHuman (CC0), https://www.makehumancommunity.org
- `assets/players/body.gltf/.bin` and `body.morphs.*`: the MakeHuman base mesh, its targets (shape and the morph set),
  the cmu_mb rig and its weights, from the MPFB2 data (github.com/makehumancommunity/mpfb2, commit d9648f3, assets CC0),
  read as data; no MakeHuman or MPFB code runs. Built by `tools/football/build_player.py`, adapted from world_builder's
  `tools/street/build_human.py`.
- `assets/players/skin_light.webp`, `skin_medium.webp`, `skin_dark.webp`, `skin_normal.webp`: MakeHuman system-asset
  skins (CC0; young caucasian, young asian and young african male), the 512 px copies world_builder ships in
  `public/street/people/` (walter, dandy, amos).

## Motion capture
Carnegie Mellon University Graphics Lab Motion Capture Database, http://mocap.cs.cmu.edu (free to use; CMU asks for this credit:
"The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.")
BVH conversion by B. Hahne (cgspeed), fetched from github.com/una-dinosauria/cmu-mocap (commit 09a07f5).

## Made here
Helmets, facemasks, chin straps, visors, caps (`helmet.js`), shoulder pads, jerseys, pants, socks, cleats and gloves
(shells over the body, `outfit.js` with `src/gear.js`), block numbers and the team atlases are procedural.
