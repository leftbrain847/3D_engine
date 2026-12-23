# Street kit (street_1924): credits and licences

Everything here is CC0 and free to ship in a public repo. Moved from world_builder `public/street/` (2026-12-21),
where `tools/street/` downloaded it; phone copies made by `tools/phone_assets.py` (models' textures at 256 px in
`textures/s/` with a `.s.gltf`, surfaces at 512 px in `s/`).

## Poly Haven (CC0), https://polyhaven.com
- Models (`assets/models/`): wooden_barrels_01 (barrel, barrel_b), barrel_03 (drum), barrel_stove, wooden_crate_01 (crate),
  wooden_crate_02 (crate_long), hand_truck, ladder_sectioned_01 (ladder), folding_wooden_stool (stool),
  painted_wooden_bench (bench), street_lamp_01 (street_lamp), metal_trash_can (trash_can, trash_can_rusty),
  water_manhole_cover (manhole_cover)
- Surfaces (`assets/tex/`): brick_pavement_02, concrete_floor_02, brushed_concrete, red_brick_03, brick_wall_001,
  painted_plaster_wall, distressed_painted_planks, blue_painted_planks, worn_planks, old_planks_02, dirt, rusty_metal_02
- Sky (`assets/hdri/sky.hdr`): kloofendal_48d_partly_cloudy_puresky (HDRI, downloaded at 2k, shipped at 1k)

## Quaternius (CC0), https://quaternius.com
- Horse (`assets/animals/horse/`): the Horse from the "Ultimate Animated Animals" pack, CC0 1.0 per the pack's License.txt;
  clips Walk and Idle kept, trimmed and quantized by world_builder's tools/street/horse.py. No textures, so its phone
  copy `horse.s.gltf` is the same file. The trot is made at load from the walk (`horse.js` `shiftClip`).

## The detailed horse (`assets/animals/fine_horse/`)
Body, skeleton, clips, hair, harness and saddle made here (`tools/horse`). The head is Poly Haven's CC0 `horse_head` sculpture,
its clean half mirrored and joined to our body; surfaces inside the tack sheet are Poly Haven CC0 (`tools/base_1920s/fetch.py`).

## Made here
- The car, truck and horse cart meshes (`vehicles3d.js`) and the horse's harness and saddle (`horse.js`): procedural
  primitives, moved from world_builder web/street_vehicles.js and web/street_truck.js.

Not moved: the trash bag (queue 0.0.06: no trash bag), cardboard box and fire hydrant (not on the list).
