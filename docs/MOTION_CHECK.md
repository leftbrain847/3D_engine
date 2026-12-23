# What the motion checker found (2026-12-23, engine 0.50.0)

`src/motion_check.js` run over every clip the engine had before the gaits were rebuilt: the football set, the street
set, moves, takedowns, guns and standing loops. 88 of 97 clips had at least one fault; `node scripts/motion_report.mjs`
prints the same table for today's code.

The pattern:
- **The skin caves in at the joints, in nearly every clip.** Bone lengths never change, but the skin blend
  (linear blend skinning) pulls a bent or swung joint toward its own axis: running, the knees lose about a fifth of
  their width, the elbows and hips up to 30%; arms overhead lose over half the shoulder. This is what reads as
  "proportions change". Some of the elbow and knee number is the real fold of a bent joint.
- **Hands in the belly.** The captured walk, jog and run hold the shoulders forward and the arms turned in (seen in the
  film strips, not measured here).
- **The wall climbs are broken** from the hang on: knees fold the wrong way (-165°) and the ankles spin.
- Planted feet slide in most one-shots; quick arm moves have single-frame jumps.

**Since then:** the skin fault is fixed at its cause by `src/joint_skin.js` (every body and garment): a raised shoulder
that lost 46 to 59% of its width now loses 14 to 20%, most of it the real fold. The checker allows for that fold
(`MOTION_CHECK.fold`), so its counts today are lower than this table's.

Football's own clips are listed for completeness: they belong to football_game and are not changed here.

| clip | skin thinner by (worst side) | other faults |
| --- | --- | --- |
| sprint | shoulder 19%, elbow 22%, hip 22%, knee 27% | toe 1.3 cm under the floor (frame 1); RightLeg frame 23 jumps 17.3°; loop seam steps 17.8° |
| burst | shoulder 20%, elbow 20%, hip 24%, knee 25% | toe 1.7 cm under the floor (frame 9); right foot slides 0.29 m/s (frame 24); LeftLeg frame 15 turns 1417°/s; RightLeg frame 16 jumps 28.9° |
| backpedal | elbow 18%, hip 26%, knee 15% | - |
| qb_drop | elbow 20%, hip 15%, knee 13% | left foot slides 0.29 m/s (frame 10); right foot slides 0.27 m/s (frame 26); RightLeg frame 32 jumps 21.0° |
| block | shoulder 17%, elbow 16%, hip 22%, knee 14% | - |
| drive | shoulder 23%, hip 37%, knee 17% | RightLeg frame 18 jumps 14.4°; loop seam steps 11.1° |
| pass_set | elbow 21%, hip 21%, knee 13% | - |
| idle | - | - |
| stance2 | hip 23%, knee 15% | left foot slides 0.69 m/s (frame 6); right foot slides 1.39 m/s (frame 4) |
| stance3 | shoulder 28%, elbow 31%, hip 46%, knee 22% | left foot slides 0.78 m/s (frame 4); right foot slides 1.28 m/s (frame 4) |
| stance_qb_center | shoulder 13%, hip 19%, knee 12% | left foot slides 0.41 m/s (frame 8); right foot slides 0.43 m/s (frame 8) |
| stance_qb_gun | elbow 13% | left foot slides 0.32 m/s (frame 4); right foot slides 0.38 m/s (frame 12) |
| throw | shoulder 32%, elbow 34%, hip 13%, knee 16% | toe 1.5 cm under the floor (frame 38); RightForeArm frame 7 turns 2786°/s; RightArm frame 8 jumps 54.6° |
| handoff | elbow 31%, hip 13% | left foot slides 0.69 m/s (frame 55); right foot slides 2.19 m/s (frame 5); elbow bends 28..153°; LeftForeArm frame 41 turns 2752°/s; LeftForeArm frame 42 jumps 44.5° |
| catch | shoulder 17%, elbow 33%, knee 24% | left foot slides 1.55 m/s (frame 7) |
| catch_high | shoulder 46%, elbow 37%, knee 24% | toe 1.9 cm under the floor (frame 36); left foot slides 1.41 m/s (frame 4); RightForeArm frame 28 turns 1905°/s; RightForeArm frame 28 jumps 31.3° |
| catch_low | shoulder 24%, elbow 35%, hip 32%, knee 24% | left foot slides 1.93 m/s (frame 6); right foot slides 0.71 m/s (frame 51); LeftForeArm frame 26 turns 1824°/s; LeftForeArm frame 26 jumps 30.0° |
| catch_over | shoulder 39%, elbow 32%, knee 24% | RightArm frame 34 turns 2004°/s; RightArm frame 36 jumps 26.4° |
| handoff_take | shoulder 45%, elbow 41%, knee 24% | elbow bends 76..153°; LeftArm frame 8 turns 4626°/s; LeftArm frame 8 jumps 81.6° |
| spin | shoulder 17%, elbow 49%, hip 12%, knee 24% | left foot slides 5.41 m/s (frame 42); right foot slides 6.97 m/s (frame 42); LeftForeArm frame 22 turns 3212°/s; LeftArm frame 12 jumps 47.2° |
| stiff_arm | shoulder 20%, elbow 31%, knee 24% | RightForeArm frame 14 jumps 12.3° |
| protect | shoulder 12%, elbow 33%, knee 24% | - |
| truck | shoulder 19%, elbow 41%, hip 35%, knee 24% | left foot slides 2.64 m/s (frame 4); LeftLeg frame 36 jumps 14.2° |
| hurdle | shoulder 21%, elbow 41%, hip 25%, knee 24% | LeftForeArm frame 34 turns 1671°/s; LeftForeArm frame 34 jumps 27.6° |
| slide | shoulder 12%, elbow 36%, hip 32%, knee 27% | toe 2.0 cm under the floor (frame 23) |
| engage | shoulder 21%, elbow 33%, hip 20%, knee 12% | left foot slides 1.51 m/s (frame 11); elbow bends 108..157°; LeftArm frame 8 jumps 12.1° |
| rush_swim | shoulder 54%, elbow 35%, knee 24% | LeftArm frame 26 jumps 25.1° |
| rush_rip | shoulder 46%, elbow 30%, knee 24% | LeftForeArm frame 26 turns 2443°/s; LeftArm frame 28 jumps 73.6° |
| wrap | shoulder 29%, elbow 25%, knee 24% | LeftForeArm frame 2 jumps 13.3° |
| dive | shoulder 51%, elbow 18%, hip 26%, knee 24% | - |
| celebrate | shoulder 52%, elbow 21%, hip 16% | left foot slides 0.28 m/s (frame 6); right foot slides 0.28 m/s (frame 6); RightArm frame 68 jumps 12.4° |
| spin_l | shoulder 17%, elbow 47%, hip 12%, knee 23% | left foot slides 6.97 m/s (frame 42); right foot slides 5.41 m/s (frame 42); RightForeArm frame 22 turns 3212°/s; RightArm frame 12 jumps 47.2° |
| stiff_arm_l | shoulder 20%, elbow 30%, knee 23% | LeftForeArm frame 14 jumps 12.3° |
| rush_rip_l | shoulder 46%, elbow 30%, knee 23% | RightForeArm frame 26 turns 2443°/s; RightArm frame 28 jumps 73.6° |
| fall_forward | shoulder 56%, elbow 45%, hip 17%, knee 24% | toe 3.0 cm under the floor (frame 20); left foot slides 3.32 m/s (frame 4); RightForeArm frame 62 turns 7444°/s; LeftForeArm frame 62 jumps 108.6° |
| fall_right | shoulder 37%, elbow 30%, hip 20%, knee 24% | toe 4.5 cm under the floor (frame 11); right foot slides 0.86 m/s (frame 11); LeftArm frame 4 jumps 12.5° |
| fall_left | shoulder 37%, elbow 29%, hip 20%, knee 23% | toe 4.5 cm under the floor (frame 11); left foot slides 0.86 m/s (frame 11); RightArm frame 4 jumps 12.5° |
| knocked_back | shoulder 21%, hip 45%, knee 25% | left foot slides 1.72 m/s (frame 7); right foot slides 2.76 m/s (frame 8) |
| tk_front | shoulder 33%, elbow 24%, hip 37%, knee 24% | toe 1.8 cm under the floor (frame 24); left foot slides 5.80 m/s (frame 3); right foot slides 9.89 m/s (frame 11); LeftForeArm frame 16 turns 2043°/s; LeftForeArm frame 18 jumps 60.6° |
| tk_side_l | shoulder 42%, elbow 22%, hip 52%, knee 24% | toe 1.5 cm under the floor (frame 25); left foot slides 6.95 m/s (frame 3); right foot slides 0.60 m/s (frame 19); LeftForeArm frame 33 turns 2525°/s; LeftForeArm frame 28 jumps 78.2° |
| tk_side_r | shoulder 42%, elbow 22%, hip 52%, knee 23% | toe 1.5 cm under the floor (frame 25); left foot slides 0.60 m/s (frame 19); right foot slides 6.95 m/s (frame 3); RightForeArm frame 33 turns 2525°/s; RightForeArm frame 28 jumps 78.2° |
| tk_behind | shoulder 53%, elbow 24%, hip 31%, knee 24% | left foot slides 5.37 m/s (frame 3); right foot slides 2.56 m/s (frame 14); LeftArm frame 5 turns 1725°/s; LeftArm frame 4 jumps 23.5° |
| tk_dive | shoulder 49%, elbow 29%, hip 31%, knee 24% | left foot slides 2.32 m/s (frame 4); RightForeArm frame 34 turns 1493°/s; LeftForeArm frame 34 jumps 27.7° |
| tk_miss | shoulder 56%, elbow 45%, hip 18%, knee 24% | toe 1.9 cm under the floor (frame 21); left foot slides 4.77 m/s (frame 9); RightForeArm frame 62 turns 7444°/s; LeftForeArm frame 62 jumps 108.6° |
| block_lock | shoulder 31%, hip 27%, knee 14% | left foot slides 0.40 m/s (frame 41); right foot slides 0.36 m/s (frame 50) |
| block_shove | shoulder 46%, hip 25%, knee 14% | left foot slides 1.70 m/s (frame 28); right foot slides 0.94 m/s (frame 46); LeftForeArm frame 34 jumps 20.4° |
| block_shoved | shoulder 28%, hip 18%, knee 13% | right foot slides 2.51 m/s (frame 18) |
| walk | - | - |
| jog | shoulder 14%, elbow 19%, hip 18%, knee 18% | - |
| run | shoulder 18%, elbow 29%, hip 30%, knee 21% | toe 1.2 cm under the floor (frame 30); left foot slides 0.29 m/s (frame 8) |
| shuffle_left | elbow 16%, hip 20%, knee 17% | right foot slides 0.60 m/s (frame 2); LeftToeBase frame 12 jumps 19.5° |
| shuffle_right | elbow 15%, hip 20%, knee 17% | left foot slides 0.63 m/s (frame 2); RightToeBase frame 12 jumps 19.5° |
| cut | shoulder 18%, elbow 23%, hip 28%, knee 18% | left foot slides 3.47 m/s (frame 37); right foot slides 3.79 m/s (frame 23) |
| juke | shoulder 19%, elbow 25%, hip 26%, knee 20% | left foot slides 3.07 m/s (frame 34); right foot slides 3.32 m/s (frame 49) |
| fall | shoulder 15%, elbow 19% | Neck1 frame 33 turns 525°/s; LeftForeArm frame 28 jumps 23.8° |
| getup | shoulder 24%, elbow 22%, hip 33%, knee 27% | knee bends -2..133°; RightToeBase frame 112 jumps 14.0° |
| stumble | shoulder 19%, hip 23%, knee 15% | right foot slides 1.70 m/s (frame 41); LeftToeBase frame 83 turns 1677°/s; LeftToeBase frame 82 jumps 28.0° |
| getup_back | shoulder 31%, hip 46%, knee 28% | knee bends 40..155°; Neck1 frame 17 turns 803°/s; Neck1 frame 16 jumps 15.1° |
| juke_r | shoulder 19%, elbow 26%, hip 26%, knee 20% | left foot slides 3.32 m/s (frame 49); right foot slides 3.07 m/s (frame 34) |
| stumble_l | shoulder 19%, hip 24%, knee 15% | left foot slides 1.70 m/s (frame 41); RightToeBase frame 83 turns 1677°/s; RightToeBase frame 82 jumps 28.0° |
| loco_stand | - | - |
| loco_walk | - | - |
| loco_jog | elbow 19%, hip 18%, knee 18% | - |
| loco_run | shoulder 14%, elbow 29%, hip 30%, knee 21% | toe 1.2 cm under the floor (frame 30); left foot slides 0.29 m/s (frame 8) |
| td_fall_forward | shoulder 56%, elbow 43% | toe 7.8 cm under the floor (frame 16); LeftForeArm frame 64 turns 3527°/s; LeftForeArm frame 64 jumps 64.4° |
| td_fall_back | shoulder 25%, hip 19%, knee 20% | toe 1.8 cm under the floor (frame 37) |
| td_behind | shoulder 47%, elbow 23%, hip 25%, knee 21% | toe 4.8 cm under the floor (frame 10); LeftForeArm frame 46 jumps 14.4° |
| td_front | shoulder 22%, elbow 33%, hip 39%, knee 22% | toe 6.9 cm under the floor (frame 10); knee bends -93..111°; LeftLeg frame 9 turns 1428°/s; LeftLeg frame 8 jumps 15.5° |
| td_broken | shoulder 44%, elbow 19%, hip 15% | toe 3.7 cm under the floor (frame 13); LeftForeArm frame 8 jumps 20.2° |
| td_break_free | shoulder 18%, elbow 33% | toe 3.7 cm under the floor (frame 71); RightForeArm frame 44 jumps 18.9° |
| drag | shoulder 20%, hip 23%, knee 18% | toe 1.4 cm under the floor (frame 27); knee bends -78..95°; LeftLeg frame 45 turns 1377°/s; LeftLeg frame 44 jumps 13.2° |
| dragged | shoulder 49% | - |
| carry | elbow 18% | - |
| carried | shoulder 54%, hip 41% | - |
| change_outfit | shoulder 44%, elbow 31% | elbow bends 23..167°; LeftArm frame 26 turns 3953°/s; LeftArm frame 28 jumps 95.5° |
| hide_body | shoulder 28%, hip 34%, knee 21% | LeftForeArm frame 20 jumps 14.8° |
| untie | elbow 15%, hip 37%, knee 22% | LeftForeArm frame 76 jumps 16.9° |
| climb_140 | shoulder 28%, elbow 34%, hip 46%, knee 27% | toe 7.7 cm under the floor (frame 44); knee bends -165..178°; elbow bends 2..160°; LeftFoot frame 100 turns 4720°/s; LeftUpLeg frame 102 jumps 93.1° |
| climb_180 | shoulder 57%, elbow 36%, hip 49%, knee 28% | knee bends -165..176°; elbow bends 2..160°; LeftFoot frame 100 turns 4720°/s; LeftUpLeg frame 102 jumps 93.1° |
| climb_220 | shoulder 57%, elbow 36%, hip 49%, knee 28% | knee bends -165..176°; elbow bends 2..152°; LeftFoot frame 100 turns 4720°/s; LeftUpLeg frame 102 jumps 93.1° |
| climb_260 | shoulder 59%, elbow 36%, hip 49%, knee 28% | knee bends -165..176°; LeftFoot frame 100 turns 4720°/s; LeftUpLeg frame 102 jumps 93.1° |
| gun_long_ready | elbow 20% | - |
| gun_long_aim | shoulder 16%, elbow 26% | - |
| gun_long_fire | shoulder 16%, elbow 29% | - |
| gun_hand_ready | - | - |
| gun_hand_aim | shoulder 19%, elbow 18% | - |
| gun_hand_fire | shoulder 18%, elbow 21% | - |
| guard_ease | - | - |
| sit | elbow 15%, hip 14%, knee 17% | - |
| smoke | shoulder 13%, elbow 30% | - |
| work_counter | - | - |
| hold_tray | elbow 17% | - |
| talk | elbow 20% | - |
| salute | shoulder 24%, elbow 31% | elbow bends 23..163°; RightForeArm frame 13 turns 1322°/s; RightForeArm frame 10 jumps 13.2° |
| look_round | - | - |
| lie_out | - | - |
| hands_up | shoulder 20%, elbow 15% | - |
