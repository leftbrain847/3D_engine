# bodies/football: credits and licences

Free to ship in a public repo. Rebuild the player body with `tools/football/players.py`.

## MakeHuman (CC0), https://www.makehumancommunity.org
- `assets/body.gltf/.bin` and `body.morphs.*`: the MakeHuman base mesh, its targets (shape and the morph set),
  MakeHuman's standard rig (MPFB's `rigs/standard` file: bone names and layout only) and its weights, from the MPFB2 data (github.com/makehumancommunity/mpfb2, commit d9648f3, assets CC0),
  read as data; no MakeHuman or MPFB code runs. The morph set also carries MakeHuman's head, face, eye, nose, mouth and
  ear targets and three face blends made from its ethnic macro targets (same data, same licence). Built by `tools/football/build_player.py`, adapted from world_builder's
  `tools/street/build_human.py`.
- `assets/body.morphs_full.*` (the optional set the close-up lab loads; games need not ship it): the rest of
  the targets the character controls name, from the same MPFB2 data (torso, arm, hand, leg and foot targets; age,
  gender, proportions and breast macros as plain deltas), an elf-tip ear shape made here from MakeHuman's pointed-ear
  target, and six MakeHuman community targets, each CC0 per the community asset-pack listing
  (static.makehumancommunity.org, asset packs `animal01` and `ears01`, downloaded there as `animal01_cc0.zip` and
  `ears01_cc0.zip`):

  | target | author | pack | licence |
  | --- | --- | --- | --- |
  | `animal/culturalibre_faun_face` | culturalibre | animal01 | CC0 |
  | `animal/elvs_piggy_nose1` | Elvaerwyn | animal01 | CC0 |
  | `animal/jaldmic_donkey_head` | JALdMIC | animal01 | CC0 |
  | `animal/jaldmic_equinus_headv2` | JALdMIC | animal01 | CC0 |
  | `animal/titleknown_catgirl_ears` | titleknown | animal01 | CC0 |
  | `ears/elvs_flap_ears_1` | Elvaerwyn | ears01 | CC0 |

  The packs' own download host was not reachable from the build sandbox, so `players.py fetch` reads these six files
  from a mirror of those packs, github.com/slyedoc/bevy_make_human at commit 6d66520 (its README: assets from the
  MakeHuman community packs and MPFB2, CC0), each checked against a pinned sha256.
- `assets/skin_light.webp`, `skin_medium.webp`, `skin_dark.webp`, `skin_normal.webp`: MakeHuman system-asset
  skins (CC0; young caucasian, young asian and young african male), the 512 px copies world_builder ships in
  `public/street/people/` (walter, dandy, amos).
