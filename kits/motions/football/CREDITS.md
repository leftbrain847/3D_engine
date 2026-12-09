# motions/football: credits and licences

Free to ship in a public repo. Rebuild the motion set with `node tools/football/motions.mjs`.

## Motion capture: CMU Graphics Lab Motion Capture Database, http://mocap.cs.cmu.edu
The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

CMU's terms (its FAQ): "The motion capture data may be copied, modified, or redistributed without permission";
commercial use is allowed. Read as BVH from github.com/una-dinosauria/cmu-mocap (commit 09a07f5), retargeted onto the
player rig and cleaned up (in place, loops closed, feet locked and grounded) by `tools/football/capture.py`, staged in
`tools/football/capture/` and baked into `assets/motions.*` by `tools/football/motions.mjs`. Trials 141_* and
143_* were captured at 60 fps (their BVH says 120) and are read at 60.

| clip | CMU trial | seconds into the take | what |
| --- | --- | --- | --- |
| `walk` | 35_01 | 1.083-2.200 (one cycle) | walk, 1.3 m/s |
| `jog` | 35_18 | 0.133-0.917 (one cycle) | run/jog, 3.16 m/s |
| `run` | 127_07 | 0.500-1.183 (one cycle) | run, 4.6 m/s |
| `shuffle_left` | 78_30 | 1.600-2.000 (one cycle) | basketball defensive slide to the left, 2.9 m/s |
| `shuffle_right` | 78_30 | 1.600-2.000 (one cycle), mirrored | the same slide, mirrored |
| `cut` | 127_11 | 0.45-1.30 | run, plant, cut about 50 degrees left |
| `juke` | 127_13 | 0.20-1.25 | run side step left |
| `fall` | 90_18 | 0.60-1.75 | rug-pull fall, down on the chest |
| `getup` | 140_01 | 1.00-4.40 | get up face down |
| `getup_back` | 140_08 | 1.20-5.60 | get up from the back |
| `stumble` | 104_13 | 0.90-2.30, mirrored | stumble walk: lurch and recover (a broken tackle); its travel kept for the root |

## Motion (made here)
The rest of `assets/motions.gltf/.bin/.json` is written in this repo: keyed poses (`motion/keys.js`: stances,
the throw, handoffs, catches, the spin, stiff-arm, truck, hurdle, slide, blocks, rush moves, tackles and the dive,
celebrating, idle) and gaits generated from the ground speed (`motion/gait.js`: sprint, burst, backpedal, QB drop, block
steps, pass set), posed with joint angles and IK on the rig by `src/motion_author.js`.
Contact (`motion/contact.js`) is keyed here too: the trucked defender, the tacklers (head-on, from either side, from behind, the shoestring
dive, the miss), the falls to the side and forward, and the blocks (locked up, the shove); every grabbing hand is solved
against the other player's clip at bake time. No CMU take has a tackle or a block in it.
Faces (`src/faces.js`, `src/face_render.js`): generated from seeds, modelled on no real person; skin layers, hair,
beards, brows and eyes are procedural.
