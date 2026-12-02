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
`assets/players/motions.gltf` uses (subject/trial, the frames each clip takes are in `tools/football/players.py` CLIPS):
111_28 (idle), 35_03 (walk), 16_35 (jog), 143_03 (sprint), 136_03 (backpedal), 78_30 (shuffles), 69_70 (stances),
78_15 (cut), 78_20 (juke), 78_13 (spin), 79_91 (throw: "football"), 143_22 and 143_20 (catches), 81_06 (block), 82_06 (drive),
90_16 (dive), 85_15 (fall), 140_01 and 140_08 (get up), 143_06 (celebrate).
Procedural layers (`src/motion.js`): arm IK for catches, the handoff, the tucked ball, the three-point stance's hand,
the ball cocked by the ear in the throw and the hands up in blocks. Pose layers baked into the clips
(`tools/football/players.py` STANCE3, STANCE2, THROW, BLOCK, DRIVE): a stride into the throw, lowered hips, a flat back
in the stances, an upright trunk in blocks, the head up.

## Made here
Helmets, facemasks, chin straps, visors, caps (`helmet.js`), shoulder pads, jerseys, pants, socks, cleats and gloves
(shells over the body, `outfit.js` with `src/gear.js`), block numbers and the team atlases are procedural.
