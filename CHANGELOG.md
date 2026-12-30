# Changelog

## Unreleased

- Skyline kit (kits/skyline/): a made-up city with its stadium seen from a high window, at any hour of the day (`daylightAt`), drawn to a
  picture once per change of light.
- Office kit (kits/office/): the front office, a glass corner over that city with a column, oak floor, walnut desk and play sheets, framed for
  a phone's menu or a wide screen. Built for football_game's home screen. Both are in the asset lab (`?item=skyline`, `?item=office`).
- Office kit: a television (`office.hangTv()`, `tvPicture(canvas)`, `tvFrame()`; `OFFICE.tv`): a thin panel on a ceiling pole over the right-hand
  glass. It plays any canvas or video; the picture lights the room and shows in the glass, the floor and the desk. Off until asked for.
- Aviation kit (kits/aviation/): a toy plane with an open cockpit, working dials and moving control surfaces, an airfield, painted sky,
  clouds, balloons, rings to fly through, and a flight camera (cockpit, behind, above). Built for flight_simulator.
- Football helmet (kits/football/helmet.js): the shell has relief (`HELMET.relief`: a raised crown panel, a step along each side, a low
  flap round each ear port), bumpers at the brow and nape (`HELMET.bumpers`), clips where the mask's bars meet the shell (`HELMET.clips`),
  larger crown vents, and it is narrower (`HELMET.pad` x 0.031 -> 0.021: the shell itself, inside and out), with smaller jaw flaps.
- Football jersey back collar (kits/football/outfit.js): round the back the neck opening closes a few centimetres under the neck
  (`OUTFIT.jersey.neck.belowBack`, `backTurn`), so the collar runs high and nearly straight across the base of the neck instead of
  repeating the front's V. Down the spine the cloth is set straight back onto the pads (`OUTFIT.jersey.spine`): the furrow's two
  walls no longer cross and cut a slit in the nameplate.
- Football pants (kits/football/outfit.js): an elastic cuff (`OUTFIT.pants.cuff`): over its rise the cloth and the knee pad close down
  onto the leg, so the hem grips the calf over the sock instead of standing open and ragged off the pad.
- Football jersey neckline (kits/football/outfit.js): the neck opening is a funnel (`OUTFIT.jersey.neck.taper`, `scoop`), not a cylinder,
  so the collar is one even rounded band; the cleft between the pecs no longer cuts slivers at the throat, and the groove down the spine
  no longer cuts a slit through the nameplate.
- Football pants (kits/football/outfit.js): the cloth bridges only at the crotch (`OUTFIT.pants.bridge`), so the thighs read as two legs
  with a knee each instead of one ballooned shape; the thigh pad and seat ease are thinner, and the jersey drapes less over the pads' edge.
- Free look (src/free_look.js): the player drags to turn and tilt, pinches or scrolls to zoom, and the camera orbits whatever shot a rig
  gives, so the rig still follows its subject. Moved here from football_game's watch mode.
- Football helmet and pads (kits/football/helmet.js, outfit.js): the shell narrows below its widest line to the jaw (`below.taper`), its bottom edge slopes from the nape down to jaw flaps that reach forward beside the mouth, the face opening is cut out (widest at the eyes), and each mask bar is seated on the shell at the opening's edge (`mask.seat`) while staying wide across the face, instead of
  curling under like a ball; the mask is a bar on the brow, bars from under the eyes to the chin, a frame down each flap and uprights (it was
  a shelf at eye level); ear ports and crown vents ride the mask's draw. The shoulder pads are lower and narrower, slope from the neck to
  the shoulder's point, and leave no shelf across the chest. Same uniform spec, same draws; a full field costs about 4% more triangles.

- Football turf (kits/football/turf_fx.js): `createTurfFx()`: bits of turf, rubber, water or snow off a cut, a stride and a landing body, and the scuffs
  and dents that stay. Two draws, fixed caps, a quality dial down to off.

- Football blocks (kits/football/motion/contact_blocks.js): `pairedContact('block', a, b, { drive | shed: 'l' | 'r' | pancake })`: a drive that travels, a
  shed to either side, a pancake. Every earlier block call is unchanged.
  To keep motions.bin under its phone budget, the two get-ups and the big-hit, drag, join and pile clips keep fewer keys: up to about 2 cm
  off at a fingertip, 1.7 cm at a toe.
- Football gear builds in about half the time (kits/football/outfit.js): the garments asked for bone weights with a new list for every vertex, which
  made gear.js look the names up again each time. Same geometry, byte for byte.

- Football movement (kits/football/motion/work.js, gaze.js): clips baked at load for stopping, planting and cutting, a fast backpedal, a ready base and
  pass-protection steps; throws from a set base, the back foot and the run, pocket movement, sideline toe taps and catches turned upfield; and a gaze that turns heads and necks to the ball over any clip. The baked motions.gltf set is unchanged.
- Football quick steps (kits/football/steps.js): a foot the body has turned or slid away from picks up and steps instead of dragging; a straight run is
  drawn as before.
- Football tackles (kits/football/motion/contact_tackles.js): big hits from the front and the sides, a tackler dragged along from any side, a second
  man who rides the carrier down (`joinContact`) and one who lands on the pile (`pileContact`). Every earlier pair and call is unchanged.

- An arm in a sling (src/arm_sling.js): a cloth under the forearm tied behind the neck, on any outfit, and the arm held in it through any clip.

- A tackle that fails (src/takedowns.js): `takedown_broken`, face to face: the two wrestle, he shoves the attacker off and both stay on their
  feet. `brokenReel(progress)` says how far back the attacker has been thrown.

- Steep shots (src/shooter.js): a shot from a balcony could pass between the head and body zones and miss; it now enters through their tops.

- Inner doors (src/room_dressing.js): `dressRoom(room, { doors: [{ wall, u }] })` hangs a shut door on a wall, with the panelling stopping at its frame.

- Far stand-ins (src/lathe_lod.js): a lathe of a few hundred triangles read off a prop's own outline, and a swap by distance. The street kit's lamp
  post is 30,000 triangles; Undercover had nine of them on screen.

- Townspeople (src/dressed_person.js, stand_moves.js, kits/street_1924/people, tools/pack_dressed_people.mjs): ten of Boomtown's cast in period clothes, one
  mesh and one atlas each on the engine's rig; loose hair for the engine's own bodies; standing loops (guard at ease, sit, smoke, work a
  counter, hold a tray, talk, salute, look round, lie out, hands up).

- Rooms you walk into (src/roof_lift.js, room_dressing.js, box_uv.js, kits/1924/regime_rooms.js): a building fades up and away over the room placed
  at its door; panelling, curtains, pictures, rugs, wall lights and chandeliers on any interior; world-metre UVs for box rooms; four new 1924
  interiors (telegraph office, barracks, card room, commander's quarters). `buildInterior` also returns its `windows`.

- Evening and street dressing (src/day_light.js, light_pool.js, foliage.js, horizon.js, street_dressing.js, kits/1924/regime_dressing.js): a sky, sun and fill that go
  from late afternoon to night with stars; a fixed pool of point lights shared by every lamp and flash; leaf-card crowns and bushes; rings of
  hills past the wall; posters, drapes, lantern strings, sandbags, ammunition, a firing wall and a salute cannon that can burst.

- Stealth you can read (src/sight.js, noise.js, overhead.js, alert_stages.js, timeline_strip.js): sight cones cut by walls, a marker that
  fills then flips to an alarm, rings for how far a sound went, speech bubbles that stay on screen, calm to lockdown in stages with a
  search plan, and a thin strip of what is coming. `loadControlsSide` takes a game's own starting side.

- Guns (src/gun_moves.js, held_gun.js, shooter.js, shot_fx.js, bang.js, kits/1924/firearms.js): ready, aim and fire poses for a long
  gun and a pistol, standing or walking; a gun that follows the hands or rides the back; a tap or a sight line tested against people and
  walls; flash, tracer and puff with no new lights; shots, a cannon and a crash made in code.

- Skin close up (src/figures.js): a face with a `skinTint` went black within about a metre, because the sharpening compared the tinted colour
  with the untinted texture. It now compares the texture with itself.

- Textured town ground (UAT 2026-12-21): `buildTown(..., { uvMetres: { slot: metres } })` gives the listed ground slots world-metre UVs
  (`worldUV` in src/towns.js) so textured materials tile at a real size. Default: unchanged flat colours.

- Surface height (UAT 2026-12-21): `townSurfaceY(grid, x, z)` gives the walkable ground's height (roads 0, sidewalks, open lots and
  building floors one curb up) from the walk grid's new `level` layer, so people stop sinking into raised ground.

- Wall climb (src/moves.js, UAT #16): a keyed climb (crouch, jump for the top, hang with the feet on the face, pull,
  over, stand on top) baked per `MOVES.climb.heights`; `wallMove(height)` and `wallClimb(height)` plan it.
- Crowd skin (src/crowd_skin.js, UAT #13): `crowdSkin(seed)` draws each person's tan shade from one shared range
  (`CROWD_SKIN`), seed only; `makeFigure(..., { skinTint })` multiplies the tone texture by it (one material per shade).
  `crowdFace(seed)` gives close-up faces from the same profile.
- Street moves (src/moves.js, UAT #16): `withMoves` adds vault, crouch, crouch-walk, slide into cover, drag-back and
  hit reactions (`hitReaction`) from existing clips. The takedown `drag` clip now steps backwards (feet lift and plant,
  0.67 m/s) instead of shuffling in place.
- The hero's tee (kits/1924 fatigues, UAT #17) fits like the casual t-shirt: its ease, sleeve ease and thickness
  (`TAILORED.teeFit`), a knit's faint ripple, and the belt draws it in over 20 cm (`TAILORED.cinch.byTunic.tee`,
  `cinchFor`) so it tapers instead of standing a ridge over the belt. Shoulders stood 2.3 cm past the skin (casual 1.6),
  now 1.7; the front's standoff jumped 2.6 cm in 1 cm over the belt, now under 0.9 cm per 10 cm.
- Locomotion for anyone (src/locomotion.js, UAT #17): `withLocomotion(lib, skeleton)` adds `stand`, `walk`, `jog`, `run`,
  `sprint`, `move` (blended by speed) and `backpedal` to the football library for any figure, with the captured
  clips' hunched shoulders settled (about 5 cm higher than at rest before, within 1.5 cm after). Planted knees keep
  `MOTION.plant.minKnee` (8°) of bend in every game: from a jog up, the planted leg used to lock straight (1.7°).

## 0.50.0 (2026-12-21)

- Fatigues (kits/1924/uniforms.js): `uniforms.fatigues.fatigues` (the hero: light green t-shirt tucked into the privates' bloused
  camo trousers, belt, black boots) and `.prisoner` (the same, faded palette), tailored cuts kept apart from the service `cuts`, worn with
  `fig.setOutfit(tailoredOutfit(uniforms.fatigues.fatigues, { colors: uniforms.palettes.fatigues }))`. Tailored cuts gain
  `tunic: 'tee'`, `collar: 'crew'` and `camo: slot`; gear.js `garmentMaterial` gains a `camo` pattern. Boots now reach
  mid-calf (0.27 m) and the bloused hem tucks into them (0.24 m), for the privates' field cut too. Not yet: the
  prisoner's tears and the bandaged arm in a sling.
- Crowds (src/crowd.js, from football_game's lean-lod): `createCrowd` preloads people in ticks under a loading screen,
  then picks detail by screen size under one triangle budget and builds missing levels within a per-frame budget;
  `standInGeometry()` is the cheap far stand-in. Knobs in `CROWD` (phone: 24 people, 6 ms a frame, 260k triangles).
- Takedowns (src/takedowns.js, lifted from football's paired contact): `takedown(attacker, victim)` picks a tackle
  from behind or the front and places the attacker; the victim's fall starts from a free-armed stand (cross-fades from
  idle or walk, no ball carry). Held pairs `drag` / `dragged` and `carry` / `carried` (`pairPlace`), and short keyed
  clips `change_outfit`, `hide_body`, `untie`. `withTakedowns(lib, skeleton)` bakes them at runtime onto a motion
  library, additively (the library's own clips and actions win: football is unchanged).
- Outfit swaps at runtime: `fig.setOutfit(outfit | null, { team })` (src/figures.js) changes a figure's clothes on
  the same skeleton (a motion player keeps playing): old gear and pieces off, the body under them whole again, the
  shown level built in the new outfit (lazy figures build the rest when shown), the ground measured again.
  `underwearOutfit()` (src/underwear.js): drawers and undershirt, what a figure strips to.
- Camera views (src/camera_views.js, src/camera_views_ui.js, from football_game): named presets from the game, Adjust
  { zoom, heightM, subjectPct } from `CAM_ADJUST`, Custom 1-3 saved per game in localStorage with a defensive parse,
  and the full-screen Adjust mode (subject label from the game). See README, Camera views.
- Wall cutaway, camera pull-in and wall collision (src/wall_cam.js, from tomb_run): lines a camera-to-subject capsule
  touches drop to a skirt or fade, eased, both walls at corners; uncuttable walls pull the camera in. See README.
- Town walk grid (src/town_walk.js): `townWalkGrid(plan)` and `townFindPath(grid, from, to)`, an A* route on foot over
  planTown()'s output (doors open, footprints blocked), ported from world_builder's town plan. See README, Towns.
- 1924 props (kits/1924/props.js, `kit1924.props`): stash crate, closet, bushes, soup pot, wine glass, rifle, pistol,
  cell key, frying pan, poison vial, firecracker. `buildProp(THREE, name)` gives a low-poly group (1-3 draws, under
  400 triangles) with shared geometry and materials, a footprint from `PROPS`, and `disposeProp`.
- Town walls: an optional `walls` list in town specs (perimeter walls with gates, retaining walls), validated in plain
  words; `plan.walls` (only when present, so old specs plan byte for byte the same), blocked in the walk grid except at
  gates, drawn by buildTown as one merged box mesh per kind.
- 1924 interiors: `tribunal` (judge's bench, witness box, counsel tables, dock, rail, gallery), `jail_cell` (cells
  with bars, cot, bucket, a guard), `kitchen` (range with soup pot and frying pan, counter, table), `dining` (long table,
  chairs, wine glasses, sideboard) and `balcony` (railing, chairs, bushes in planters). Older kinds and their words are
  unchanged; the new words come after them in `interiors.rules`.
- Boomtown (kits/1924/presets/boomtown.json): a walled 1924 town preset with two gates on main street, a retaining wall,
  and saloon, hotel and jail buildings of its own beside the library's bank, church, diner and tenement.
- 1924 fireplace (kits/1924/fireplace.js, `kit1924.fireplace`): `buildFireplace(THREE, flames)` gives a brick chimney
  breast, stone hearth, wooden mantel, a fire from src/flame.js and one `roomLight`; `dispose()` frees them.
  `buildInterior('kitchen' | 'dining', { fireplace: true })` reserves a 'fireplace' furniture spot and a hearth spot.

## 0.49.0 (2026-12-21)

- Restaurant staff (kits/1924/staff.js): chef and waiter, each over a plain tier (kitchen hand in all white, runner in
  all black: button-down shirt and dress trousers, no jacket), five palettes. See README, Restaurant staff.
- Tailored work dress (src/tailored.js): toque, cotton cloth, double-breasted fronts, cloth buttons, checked trousers,
  long apron, bow tie, neckerchief, and cuts without shoulder boards. The gear key now includes the apron and boards.
- gear.js: `panelShell` (a hanging panel, for the apron) and a `check` pattern in `garmentMaterial`.
- The close-up lab offers the four staff looks and their palettes.

## 0.48.1 (2026-12-21)

- Uniforms: the general's (blue) dress uniform wears no sash. A cut field `sash: false` leaves the rank's sash off
  (`cutRank`); the rest of the rank (batons, sun badge, cords) is kept, and other cuts are unchanged.

## 0.48.0 (2026-12-20)

- Uniforms (src/tailored.js, kits/1924/uniforms.js): four 1920s cuts (cadet parade, officer service, general's dress,
  enlisted field), six palettes over five colour slots, and thirteen ranks from private to president-general with
  shoulder boards, chevrons, cuff rings, collar leaves, sash, cords and a breast star. See README, Uniforms.
  Collars, shoulder boards, patch pockets and the sash are cloth over the tunic; caps are fitted to each figure's own
  head; three cloths (serge, gabardine, drill) set each cut's fit, shading and ripples; slim trousers. The sash is a
  satin slab as thick as a shoulder board, resting on the lapels, pockets and belt.
- `casualGarments(settings)` takes its settings (default `CASUAL`, unchanged), and the jeans can be bloused
  (`CASUAL.jeans.blouse`, off by default).
- Figures: an outfit's `pieces` hook also gets the body's gear context (joints, profile, measures), for pieces placed
  on the body; with `outfit.fitsHead` a faced figure's pieces are built over its own head (not refitted); a face's head refit moves only pieces on the Head bone; `headwear: 'hat'` hides the hair shell as a
  helmet does.
- The close-up lab offers the four uniforms, with palette and rank pickers (`pal`, `rank` in the URL).

## 0.47.0 (2026-12-18)

- Lazy detail levels for figures (src/figures.js), so a game builds only the level a figure is drawn at:
  - `gearLevel(assets, spec, outfit, level)`: one level's `{ gear, bodyIndex, pins? }`, cached under its own key.
    `gearFor` now fills every level from it, so the two caches never disagree (tested value for value).
  - `fitFor(assets, spec)`: the head box rigid pieces are fitted to, cached per spec (`gearFor(...).fit` is it).
  - `makeFigure(assets, { lazyLevels: true, onGround })`: builds no gear or pieces at creation. `setLevel(k)` builds
    level k's gear, the body index under it and its pieces the first time k is shown. `ground` covers the levels built
    so far: read it once makeFigure returns; `onGround(ground)` reports later changes (a level built later can lower
    the soles ~1 mm). `update(eye, { build: false })` passes the same option.
    `setLevel(k, { build: false })` returns false and keeps the current level if k isn't built; `hasLevel(k)` says
    which levels are built. Loose cloth works once level 0 is built.
  - Without `lazyLevels` nothing changes: eager figures are byte-identical to 0.46.1 (geometry, indices, bind
    matrices, pieces, ground; checked on four body types).
  - Cost per level for one football body in Node on this machine (CPU): body ~570-720 ms, lod1 ~190-260 ms, lod2
    ~50-110 ms; a whole gearFor ~720-800 ms. A phone camera that only draws lod2 builds about a tenth of it.
- Also since 0.46.1: the asset lab (tools/asset_lab.html) and game assets for tomb_run: liquids (lava, water),
  gems, flame, boomerang, whip anchor and rope, motes and embers, stepping stones.

## 0.46.1 (2026-12-12)

- Gear for some bodies never finished: a 77 in / 320 lb guard's pants hung the build (memory grew to ~4.5 GB and the
  tab crashed). `edgeDistance` (src/gear.js) kept its distances in a Float32Array; on a shell with a zero-length edge
  (a clip cut landing exactly on a vertex) float32 rounded the stored distance up past the exact one, so the two ends
  of that edge kept improving each other forever. It now searches in float64 (every update is a strict decrease, so
  it ends) and still returns a Float32Array. tests/edge_distance.test.mjs builds that guard's gear and a three-point
  case in a worker on a 60 s clock.

## 0.46.0 (2026-12-08)

- Aged faces: loose skin and an older skin surface, for the close-up lab first.
  - Loose skin in the shape (src/skin_sag.js): fat pads swell and hollow, broad rolls, and folds that roll over the
    nose-to-mouth and jowl lines; the near face is split finer (src/face_subdiv.js, ~1-2 mm edges) so folds live in the
    geometry. Hooded lids (`SAG.hood`), thinner rolled-in lips, corners that turn down, a modiolus pad.
  - Closed lips meet (`sealLips`, expressions.js); open, smile and talk still part them. Teeth (`teethMesh`) are shaded
    dark behind closed lips.
  - Eyes in the lids' opening (src/eye_socket.js): a real-sized iris, upright eye texture, aged whites and iris, socket
    shade, caruncle and waterline.
  - Skin: colour zones, oil breakup, creases, crepe lines, stretched pores, mottling, lentigines, telangiectasia,
    per-channel soft normals, an oily second lobe with glints and peach fuzz (desktop), light through thin tissue
    (src/skin_thickness.js), seeded asymmetry, and texture matched to a photo's band energy at portrait distance.
  - Hair: thinning grey hair shows the scalp and fades in at the hairline, flyaways, softer self-shadow, edge fill.
    Brows are lying hair ribbons that grey and grow wiry with age.
- `makeFigure({ faceDetail })`: the close-up bake (finer face, tissue thickness; ~0.5 s a face) is opt-in, default off,
  so game figures keep their cost. The close-up lab turns it on.
- Close-up lab: a 'portrait' light rig (high key, cool fill, soft key specular) and an optional photo camera (grain,
  vignette, fringe, film curve; off by default).
- The close-up face bake is about 2.5-3.3x faster warm and ~1.9x cold, with the same output to the bit (tests compare
  three looks against the frozen old modules in tests/ref/bake_v0; `node tools/bench_bake.mjs` times each step). The
  face's split passes work on typed arrays (welded edges by id, no Maps or Sets); the tissue-thickness rays test
  precomputed triangles from a flat grid, and its blur walks flat cell-sorted arrays and skips vertices no glow reaches;
  the lips, sealing and ageing take the normals' change only round the triangles that moved (src/mesh_ops.js); welds hash
  the rounded positions instead of sorting them. `bakeFace(..., { timings })` reports ms per step.
- The resting mouth: no jagged dark band under the lower lip at any age (the face shader painted the lower lip's
  down-facing underside and the mentolabial fold as the mouth's lining, triangle by triangle; `mouthLining`,
  `FACE_RENDER.mouthClosed.face`), and aged lips meet behind both their fronts instead of the upper lip's edge hanging
  over the lower lip (`tuckLips`, `FACE_RENDER.lips.tuck`), which read as pursed. tests/mouth_rest.test.mjs checks
  all ten looks, with Ricketts' E-line for the white-norm ones.
- Under the eyes of older looks: a crescent bag and tear trough, no rhombus. The tear-trough and orbicularis ligaments are
  one curved arc (`ANATOMY` arc ligaments, skin_age.js `pathOf`), the bag and cheek fat bend up at their ends (`bend`),
  the drawn bag folds curve (`bend` in FACE_RENDER.folds / SAG.folds), the crease shade ignores the hollow's gentle
  concavity (`crease.floor`) and the nose's held wall fades out within 9 mm (`stillW`).
- Pores at their measured median size (~0.125 mm², Flament et al.; Lee 2022's 0.156 mm² added to
  data/skin_microrelief.json), shallower and paler (`micro.pores` depth 0.1, shade 0.1, fade [2, 5] px; guesses): fine
  texture at the mouth, barely there at face framing. Freckles are soft brown spots of ~2 and ~1 mm with no relief
  (`FACE_RENDER.freckles`); the aged telangiectasia is half as red.
- Lower lashes (`lowerLashCards`, `FACE_RENDER.lashes.lower`): rooted on the lower lid's edge (`body.userData.lids`) and
  following its skin, so they move with openLids and expressions. tests/face_lashes.test.mjs. Shader cache key face-41.

## 0.45.0 (2026-12-07)

- Close-up lab: 23 Design controls that showed "not drawn yet" now change the figure.
  - Skin hue, saturation and lightness turn `colors.skin` in OKLCh, gamut-mapped (`FACE_RENDER.tone`), across the
    whole body.
  - Blush, eye make-up (shadow, liner, wing) and nail polish are drawn in the skin layer. Nails are found on the body
    mesh: the finger tips furthest along the hand, each tip's back taken from the hand's back and settled onto its flat
    patch (`FACE_RENDER.blush`, `.makeup`, `.nails`).
  - Eyes: `iris_size` scales the iris and keeps the pupil's size; `sclera` tints the whites.
  - Hair shaping applies to shell and card styles: volume (shell thickness), lift (crown height), wave (ripples in the
    cards and the streaks), fringe (length of the front, falling over the forehead past 1), and hair tip colour along
    each strand (`FACE_RENDER.hairShape`, `.tips`). Follicle hair is unchanged.
  - Horns (nubs, goat, antelope, bull, ram; `FACES.hornsStyles`) are tapered, curved, ridged tubes on the Head bone,
    and none are drawn under a helmet. A tail grows from the Hips, tapering and curling. Both live in
    src/creature_parts.js (`CREATURE`).

## 0.44.0 (2026-12-07)

- Expressions (`src/expressions.js`): four morphs on the face (smile, angry, surprise, open) built from soft blobs
  on the rest head, plus a jaw that hinges below the lip line. `fig.setExpression(weights)` sets them on the body
  and lashes. The lip slit is marked (`fseam`) so the face shader draws it dark as the jaw opens; a dark mouth bag
  on the Head bone hides the head's inside. Lab: Look → Expression (smile, grin, angry, surprised, talking).
- Known: with the mouth wide open, the lips' inner lining shows as pink teeth-like triangles; no teeth yet.

## 0.43.0 (2026-12-07)

- Upper lashes (`FACE_RENDER.lashes`): about 100 thin curved cards per eye along the upper lid's edge, found on the
  shaped head as the skin that touches the eyeball and turns in toward it, moved just past the lid's bulge, spaced
  by length along the lid. They give the eye the dark upper line a real one has. A `lashes` mesh on the Head bone,
  near level only, in the hair's colour (× 0.5).

## 0.42.0 (2026-12-07)

Realism pass, round two (fair head against a second public-domain portrait):
- Buzz cuts on straight or wavy hair show the scalp through again: a coil widens a hair by curl² (was by curl, so a
  0.35 curl already made each hair 4.5× wide), and dense hair fills from a lower density (`follicles.fill[0]` 0.2).
- Brows: darker on fair skin (opacity 0.85, lighten 0.05) and drawn with more of the strands' light and shade.
- Pupils smaller (`eye.pupil` 0.22): portrait light.
- Hairline: the fringe's single hairs blend to their average once under a pixel (no speckle or sparkle band).
- `fStrands` takes a gap-fill share (`brow.strands[3]`).

## 0.41.0 (2026-12-07)

Realism pass against a real reference photo (a public-domain official portrait), one change at a time:
- Skin: specular at skin's F0 (`FIGURES.skin.spec` 0.7 × 0.04 ≈ 0.028), and pores under a pixel widen the highlight
  (`farRough`), so skin reads satin, not wet. The face's light wrap is warmer (`FACE_RENDER.wrap` [0.5, 0.21, 0.13]).
- Hair: waves grow from follicles too (brushed ripples on top); dense hair fills the gaps between the strands a pixel
  searches (`follicles.fill`); curly short hair clumps into lumps that catch the light (`follicles.scalp.clump`); hair
  takes away the skin's sheen (`hairSpecCut`, both F0 and F90); painted hair is matte.
- Eyes: the iris's light ring stays near the iris colour (`eye.ring`; it was turning dark brown khaki), brighter sclera,
  a smaller painted catchlight.
- Brows: a real height (`brow.height`, ~1 cm at full thickness, was ~3 mm), drawn in follicle strands, matte.

## 0.40.0 (2026-12-07)

- Cloth that moves: `src/cloth.js` (`createClothSim`, `CLOTH`) runs a small Verlet sim over a skinned garment's loose
  vertices (gravity, per-vertex pins, edge stretch limits, bone capsules sized from the skin, a max-deviation leash)
  and writes `clothOff`/`clothN`, which the gear shader applies after skinning. About 4 ms a frame for one figure.
- `src/casual_outfit.js`: a plain blue t-shirt, jeans and sneakers that cover the body without reshaping it, with pins
  on the shirt's hem and sleeves and the jeans' hems. `fig.stepCloth(dt)` steps it (near level only).
- The gear material gains a knit and denim weave (`gWv`, `gThr`); cache key `gear-outfit-3`.
- Close-up lab: Clothes → outfit "casual"; the HUD shows the cloth cost while it plays.

## 0.39.0 (2026-12-07)

- Every morph slider in the close-up lab moves the figure: the 55 controls that showed "not drawn yet" (age, gender,
  proportions, the torso, arm, hand, leg and foot shapes, bust, the faun, donkey and equine heads, pig snout, elf, cat
  and floppy ears) now have their targets in an optional second morph set, `body.morphs_full.json/.bin`
  (`footballKit.morphSets.full`, 1.82 MB .bin + 51 KB .json). The game's `body.morphs.*` is byte-for-byte unchanged.
- `readFigureAssets` / `loadFigureAssets` take `morphs.extra` (sets packed against the same body), merged by the new
  `mergeMorphSets` (src/gear.js).
- `tools/football/players.py` reads every morph control's targets from src/character_controls.js and packs them into
  the two sets; adds the age, gender, proportions and bust macro composites (world_builder's, male side), the elf-tip
  synth target, and six CC0 community targets (animal01, ears01) fetched sha256-pinned (credits in kits/football/CREDITS.md).

## 0.38.0 (2026-12-07)

- Hair from follicles (src/face_render.js `FACE_RENDER.follicles`): shaved and buzz cuts and every face's stubble are
  now strands drawn in the skin, one per follicle at real densities (~200/cm^2 scalp, ~100/cm^2 beard). Each strand
  lies along its growth direction (out from the crown; down and toward the throat on the face). Curl winds them into
  coils (coily hair mats the scalp), hair length and the stubble slider set their length, and fades shorten them down
  the sides. Up close each hair is drawn at least a pixel wide with its opacity matched; far off they blend to their
  average cover. Hair is matte over the skin's sheen and adds to the skin's bump (`skHairH` in figures.js).

## 0.37.2 (2026-12-07)

- Skin defaults (`FIGURES.skin`) set from J's close-up lab tuning: stronger, finer, sharper pores (pores 0.72, 1950
  cells/m, pits 0.88, depth 0.55 mm, pore roughness 0.07), sharpen 1.26, normal map 0.41, roughness 0.27 (was 0.52).
  The skin is shared, so every ethnicity and saved look gets it. Per-region multipliers and light-in-skin are unchanged.

## 0.37.1 (2026-12-07)

- Close-up lab: loading a head from Looks always lands on the Face framing (`LAB.heads.view`), even after a drag,
  zoom or another framing. After a drag, rebuilds (a slider, a shorter man) move the camera with the head instead of
  leaving it aimed at empty space.

## 0.37.0 (2026-12-07)

- Fix: the ethnic face blends (face_african / face_asian / face_european) no longer raise or drop the head. The
  MakeHuman composites kept the macro body-height lift (+88 / -108 / +19 mm at full weight), which the face mask turned
  into a stretched or squashed neck that sank into the collar. `levelFaceBlends` (src/figures.js, settings in
  `FIGURES.faceBlends`) subtracts that lift at load and drops the blends' joint moves; the face shape is unchanged.

## 0.36.0 (2026-12-07)

- **Lip protrusion** (`tools/head_measure.js`): each lip's distance ahead of the subnasale-to-chin line, against Legan
  and Burstone's 3 ± 1 and 2 ± 1 mm (white adults, so NAW norms only). NAW's upper lip was 10.9 mm ahead (+8 SD), the
  overbite; refitted with the lip fullness sliders.
- **Nose shape damped** (`tools/head_fit.mjs`): bridge, middle and base width, straight profile, depth, tip width,
  fullness, forward, hump and curve join the unmeasured list (they pinched AA's bridge).
- Heads: NAW 0.30, AA 0.25, KE 0.12 SD overall.

## 0.35.0 (2026-12-07)

Every landmark audited against the morph targets made for that feature (mouth corners, eye corners, nostril width,
jaw width), and the three heads refitted.

- Confirmed within 1-2 mm: mouth and eye corners, alae, gonion, nasion (the deepest point of the bridge), ears. The
  lab's markers for the far ear and jaw angle show through the head in perspective, which made them look misplaced.
- **Zygion** was landing on the ear's front vertex; it now stays 5 mm clear of the ear.
- **Stomion** is where the lips meet on the midline, not the mouth corners' height.
- **Fitter**: moves the whole nose up or down too (KE's nose height was stuck at +1 SD against its upper lip);
  every slider stays within 1.2 (a lip slider at 2 had puckered NAW's mouth), lip sliders within 0.8.
- Heads: NAW 0.31, AA 0.28, KE 0.10 SD overall; widest miss NAW's jaw-angle width at +0.97 SD (jaw width is at its limit).

## 0.34.0 (2026-12-07)

The three measured heads, corrected after a look on the phone (jaws too big, a hooked nose, an overbite, long faces,
sunken cheeks).

- **Menton fixed** (`tools/head_measure.js`): the chin point was a vertex inside the head 16-26 mm above the real
  bottom of the chin, so the fitter stretched every lower face to reach the norm. It is now the down-and-forward
  extreme of the face's midline outline, with stray inside vertices dropped.
- **Profile measured**: nose-to-lip (nasolabial) and lip-to-chin (labiomental) angles and the lower lip's height, from
  the same paper. The fitter now also moves nose tip, chin forward, underbite, mouth forward and mouth height.
- **Fitter** (`tools/head_fit.mjs`): every measurement counts in full (it was an average, so one bad measure got
  outweighed); tighter limits on chin, underbite, jaw width, mouth forward and nose tip so nothing goes inhuman;
  cheeks, brow ridge, lopsidedness and MakeHuman's whole-face blends join the damped unmeasured list (they made the
  sunken cheeks and creases).
- The three heads refitted: 0.21, 0.13 and 0.25 SD overall, every measure within 0.65 SD.

## 0.33.0 (2026-12-07)

Heads measured against real people.

- **`tools/head_measure.js`**: measures a figure's head and face in millimetres from landmarks the morph set itself
  marks (each feature's move target shifts exactly that feature): nose height, lower face, upper lip, eye corners and
  eye width, nose and mouth width, cheekbone and jaw-angle width, ear length and width. `HEAD_NORMS` holds published
  adult norms (Kenyan-face study, PMC6384287, with its North American White and African American comparison groups).
  Ear norms are unverified (search excerpts only) and are labelled so.
- **`tools/head_fit.mjs`**: fits a seeded face's proportion sliders to a norm, one slider at a time; skull, forehead
  and ear-protrusion sliders that no norm measures are damped toward the average adult so a seed can't make a cone
  skull or jug ears.
- **Three fitted heads** (`designs/heads/`): North American White, African American and Kenyan men, each within about
  0.3 SD of its norm overall, with short painted hair. In the close-up lab under Looks → Measured heads.
- **Close-up lab: Measure**: every measurement against a chosen norm, in SD, with the landmarks pinned on the face.

## 0.32.0 (2026-12-07)

Skin you can tune on the whole body, live.

- **Pores fixed to the body** (`src/figures.js` skinMaterial): pores are placed on the body's rest shape (cells per
  metre), not the texture's layout, so they no longer stretch where the texture does (forehead, scalp) and don't slide
  as the body moves. Sparse pits over a fine grain; depth in metres. They still fade out with distance, so far figures cost the same.
- **Body regions from the rig**: `prepareSkinRegions` gives every vertex its weights in head, neck, torso, arms, hands,
  legs, feet and joints (elbows, knees, wrists, knuckles, ankles: where two bones share the skin). `FIGURES.skin.regions`
  scales pores, pore size and roughness per region; `FIGURES.skinBones` and `skinJoints` say which bones are which.
- **`setSkin(material, settings)`** changes a skin's settings with no rebuild. The face's T-zone sheen and cheek
  roughness are uniforms now too (`fShineK`).
- **Close-up lab: a Skin tab**: a slider for every skin setting, per-region sliders, light-in-the-skin (wrap per colour,
  sheen), hand, elbow and knee framings, a colour map of the regions (the picked one stays coloured), and Copy as
  config to paste a tuning back into the engine.
- Fixed while building it: the pore noise used `sin` hashing, which breaks down at body-space coordinates; it now
  uses a sine-free hash, and the bump's derivatives are taken outside any branch.

## 0.31.0 (2026-12-07)

The close-up lab (`tools/closeup_lab.html`): the designer's controls and the motion inspector in one page, with
photo-style framings for judging skin, hair and cloth up close.

- **Design**: all 268 character controls, with undo/redo, dice, saved looks and the row as JSON. Controls the figure
  doesn't draw yet are marked "not drawn yet" (158 of 268 are drawn today).
- **Inspect**: every motion action, scrub and step, leg reads and flags, X-ray, skeleton, planting and lean switches,
  and per-garment visibility.
- **Look**: real-lens framings (face, eye and cheek macros, fabric), light rigs, tone mapping, supersampling, post,
  reference-photo compare, PNG export and shareable links.
- **No-polygons check**: the HUD measures the skin's on-screen outline segments; past `LAB.facets.maxPx` (3 px) the
  polygons show. Today's face close-up fails it (p90 about 31 px), which is the skin track's first target.
- **`mergeShells`** (src/gear.js) records each garment's index range in `userData.garmentRanges`.

## 0.30.0 (2026-12-07)

The engine starts empty: no kit is loaded until the game asks. Before, importing the engine applied the 1924 kit, so
every game carried Boomtown's vehicles, interiors, verbs, colours and presets.

- **Breaking**: `src/content.js` applies no kit at load; `src/defaults.js`, `DEFAULT_KIT` and `useDefaultKit()` are gone.
  A game that uses the 1924 content adds, once, before building anything:
  `import { kit1924 } from './vendor/3d_engine/kits/1924/index.js'; useKit(kit1924);`
- **`src/core.js`** is now the same as `index.js` (kept so imports of it still work).
- **Vendoring** copies only the kits a game names (no kit is forced in); without a list it still copies every kit. No
  file is rewritten in the copy.
- **Tools**: the studio and the interiors preview register the 1924 kit themselves.
- **Tests**: tests that use 1924 content register it; `tests/kits.test.mjs` checks the engine starts empty, `core.js`
  is the same engine, and no file in `src/` names the era or imports from `kits/`; `tests/vendor.test.mjs` checks the
  copy starts empty and takes a copied kit, and that only the named kits are copied.

## 0.29.0 (2026-12-06)

The tackler lunges into the hit: a tackle the game fires with the two still apart no longer slides the pair together
over the start of the hit.

- **`CONTACT.lunge`** (`kits/football/contact.js`): when the tackler (a) is short of his place in the pair, he covers the
  gap himself before his clip starts: his root runs straight to his place at one world speed (`pc.lead.mps`, the skid
  included), meeting it as the carrier's skid carries it, and the whole pair waits for him (`pc.a.delay` new,
  `pc.b.delay`, `contactAt` and `duration` move by `pc.lead.s`). The lead is the intercept at `o.lungeMps` (his own speed;
  default `mps` 6.5), held under `maxS` 0.35 s; a gap under `minGap` (5 cm) is the pair as before, exactly. Tackles only
  (`kinds`). The game plays his run at `pc.lead.mps` until `pc.a.delay`, so the gait's feet plant.
- **Tests**: `tests/football_contact.test.mjs`: gap 0 equals the pair without the lunge; 1 and 2.2 yd gaps (every side,
  the dive, carrier still or running) are covered by his own travel at one velocity equal to `lead.mps`, he is in his
  place when his clip starts, and nothing slides him after.

## 0.28.0 (2026-12-06)

The stiff-arm pushes out to the side: the arm shoots straight out from the shoulder toward the man at his side, not up
in front of him.

- **`stiff_arm`** (keyed, `kits/football/motion/keys.js`): loads the right arm at the chest, then shoves it out to his
  right and a little forward at shoulder height, elbow locked, the heel of the hand leading and the palm out; the trunk
  turns slightly into it. Before, the arm crossed in front of him to his left (a Heisman pose). `stiff_arm_l` is its
  mirror, so the left arm goes out to his left.
- **Tests**: `tests/football_contact.test.mjs` holds each stiff-arm's hand out past its shoulder to its own side, ahead
  of it and at its height.

## 0.27.0 (2026-12-06)

A studio venue: a game can drop the stands and light a field like a board game (light figures on a dark field).

- **`VENUE_LIGHT.studio`** (`src/stadiums.js`): a flat background color (`background`, 0x07080a; pass
  `{ ...VENUE_LIGHT.studio, background }` for another shade), no sky or environment map (nothing tints the field or the
  figures), a neutral white hemisphere fill and one white key light with shadows (`key`: color, intensity, elevation,
  azimuth). It makes no PMREM, so it lights a scene without WebGL. `dispose()` clears the flat background too.
- **`buildStadium(spec, { stands: false })`**: no bowl: no ground, apron, stands, crowd, roof, lights, boards or
  benches, only the goals. `plan` is still the full plan, so a broadcast rig built from it frames exactly as with the
  stands; `cheer`, `update` and `lampsOn` are no-ops, `boards` is empty, `crowdUniforms` null, `stands` false.
- **Tests**: `tests/stadiums.test.mjs` (the bare stadium's meshes, plan and no-op calls; the studio light in node).

## 0.26.0 (2026-12-05)

Every move both ways: the spin, the stiff-arm and the reactions to it get their mirrors, as the juke did.

- **`spin_l`, `stiff_arm_l`, `rush_rip_l`** (keyed, `KEYED_MIRRORS` in `kits/football/motion/index.js`, baked by
  `mirrorKeyed`): the spin turns him to his right (planted on the left foot), spin_l to his left; the stiff-arm shoots the
  right arm, stiff_arm_l the left (actions `stiff_arm_l` / `stiff_arm_l_arms` over the run); the rip uppercuts with the
  right arm, rush_rip_l with the left (a man ripping through a stiff-arm on his left side).
- **`stumble_l`** (captured, `MIRRORED_CLIPS`): the stumble staggers off to his right, stumble_l to his left (a man
  stiff-armed the other way). `mirrorClip` now mirrors a clip's recorded travel (`info.travel`) with it, and the bake
  writes a mirrored contact clip's `end` as its source's.
- **The ball in the right arm**: the mirrored carrier moves (spin_l, stiff_arm_l, stumble_l) tuck it in the right arm so
  the left arm works (`MOTION_POINTS.tuckR`, `tuckPoleR`); `FOOTBALL_BALL_HAND` gives the hand each carrying action holds
  it in, for a game that draws the ball itself.
- **Tests**: each mirror's joints are its source's reflected; the spin turns right and spin_l left, the stiff-arm's arm
  and the ball's hand, the rip's arm, the stumble's travel (`tests/football_contact.test.mjs`).

## 0.25.0 (2026-12-04)

Moves that read: a one-shot plays once however often a game asks, a move can start mid-clip, and the juke cuts both ways.

- **`src/motion_state.js`**: a game that asks every frame for a one-shot that has finished and handed over to its
  `next` keeps the next (before, the ask restarted the one-shot: a slide flipped up and down until the next play);
  `restart` still replays it, and asking for anything else first ends the hold. `requestAction(..., { from })` starts
  a one-shot that many seconds into its clip (a move cut to where its effect begins); the next starts from the top.
- **`juke_r`** (clip and action): the captured juke (plant the right foot, break left) reflected through the body's
  midplane, so a runner breaking right plays a right cut. `src/motion_author.js` `mirrorFrame(poser, frame)` reflects
  a captured frame (each bone takes its twin's world rotation, carried onto its own rest frame); `mirrorClip(def, name,
  poser)` uses it for captured clips; `MIRRORED_CLIPS` in `kits/football/motion/index.js` lists what the bake mirrors.
- **Tests**: the hold after a hand-over, restart and `from` (`tests/football_motion.test.mjs`); juke_r's joints are the
  juke's mirrored (`tests/football_contact.test.mjs`).

## 0.24.0 (2026-12-04)

Bodies from measures: a player's height and weight shape his figure.

- **`kits/football/bodies.js` `bodyOf({ heightIn, weightLb, position })`** (pure): the position's body type moved by
  his measures: `scale` (overall, heightIn over the type's typical height, clamped 0.6-1.4) and the build from BMI
  against the type's typical BMI (`BODY_MEASURES.perBmi`; past `softFrom` a softer middle), each value clamped
  (`limits`) and snapped (`step`) so close bodies share a bake. A typical player is exactly `bodySpec(type)`.
  `bodyScale`, `bmiOf`.
- **Contact** (`pairedContact(..., { scale: { a, b } })`): the pair's offset scales by the two bodies' mean scale, a
  carried body's travel and `restAt`'s hips by his own; a block's winner swap carries the scales. Default 1: as before.
- **Tests** (`tests/football_bodies.test.mjs`): typical = type, monotone in height and weight, clamped at the sandbox
  extremes, a 6'6" 330 lb tackle, 6'4" 250 lb tight end and 5'9" 180 lb corner measure apart (height, shoulder span,
  waist width and depth), extremes dress and stand on the ground, contact scaling.

## 0.23.0 (2026-12-03)

Contact: paired tackles, hit-reactive falls, trucking, a broken tackle's stumble, and linemen locked up.

- **`kits/football/contact.js`** (pure): `pairedContact(kind, a, b, { angle, speed, dive, winner, meta })` picks the
  pair (a tackle by where the tackler comes from: head-on, the carrier's left or right, behind, or a shoestring dive;
  truck; broken; block and the shove) and places both players; `placeAt` slides each from his sim spot into the pair
  over `CONTACT.warp` and skids the pile on with the carrier's momentum (`CONTACT.skid`); `restAt` puts the root under
  his hips for getting up; `fallAction(angle)` is the fall away from a hit on its own. Settings in `CONTACT`.
- **Pairs** (`kits/football/motion/contact.js` `CONTACT_PAIRS`): each a's root in b's body space, the contact time,
  and a's grabbing hands. **Captured** (CMU): stumble (104_13, mirrored, its travel kept as `travel` for the root);
  the head-on tackle's carrier plays the captured fall (90_18). **Keyed here** (no CMU take has a tackle, a block or
  a man knocked backward): knocked_back (driven back two steps, sits down hard, rolls onto his back; the feet never
  over the hips), tk_front, tk_side_l/r, tk_behind, tk_dive (low: knees down within 0.25 s of the take-off),
  tk_miss, fall_right/left, fall_forward, block_lock (a loop; one hand high, one low, heads aside), block_shove,
  block_shoved. Actions for each in `FOOTBALL_ACTIONS` (they hold their facing; one-shots hold the
  last frame).
- **`src/motion_author.js`**: `pairedClip` solves a clip's hands (or hips) onto the partner's bones at bake time, so a
  wrap closes on the carrier's thighs wherever his fall takes them; `mirrorChannels` / `mirrorKeyed` (the right-side
  tackle and fall are the left ones mirrored); `windowWeight`, `toOwnSpace`.
- **`src/motion_contact_check.js`**: the two bodies as capsules, for overlap, grab and turf checks; `clearedClip`
  moves a pair's initiator out of the other body at bake time (the deepest overlap pushes his hips out, a few passes,
  smoothed; planted feet slide with him; a grabbing hand keeps its reach while it closes; settings in `CLEAR`).
  Grabs land on the body's surface, a hand's thickness out (`grabPoint`, `AUTHOR.grip`); a grounded body is lifted out
  of the turf after IK (`AUTHOR.floor`). Worst overlap 0.128 m (was 0.189), settled 0.045 (was 0.125), under the turf
  0.055 (was 0.16).
- **Travel**: a carried body whose clip records its own travel (the stumble) moves by it (`travelAt`, `CONTACT.travelCoast`)
  instead of the skid, so its feet plant.
- **motions.json**: each contact clip's `end` (where the hips rest and which way up he lies).
- **Preview**: `football_preview.html?view=pair&pair=...` and `__seekPair(name, t)`.
- **With planted feet** (0.19.0): the contact clips get the bake's foot contact windows (they stand until they go
  down), and `__seekPlay(kind, t, { from, speed, dive })` in the preview plays a contact as a game would (a run-up,
  then `pairedContact` and `placeAt` each frame with planted feet and lean on). The preview's seek hooks stop every
  motion on a figure and put the rig back in its rest pose first (a new mixer took the pose another motion's layers left
  as its original state: hips 4 cm low, toes in the turf).
- **Size**: motions.bin 239 KB (was 177 KB), under the unchanged 320 KB budget.
- **Tests** (`tests/football_contact.test.mjs`): variants by angle, falls away from the hit, placement, warp and skid,
  rest, mirrored pairs are true mirrors, every pair's clips and actions, grabbing hands land within 5 cm and on the
  body's surface, the measured bounds on body overlap and turf, the trucked defender's feet stay under his hips, the
  dive stays low, and the stumble's feet hold when moved along its travel.

## 0.22.0 (2026-12-03)

Feet that stay planted, and a lean into turns (presentation only).

- **Planted feet** (`MOTION.plant`, `src/motion_layers.js` pure, applied in `src/motion.js`): stance from each clip's
  own contact windows (`windowContact`: the leg clips vote by weight), or, for clips without them, from the toe's
  height over its tracked ground height and its vertical speed (hysteresis); the toe locks where it landed while the
  game moves the body (two-bone leg IK, knee kept in its plane, foot rotation as animated), blends in and out, lets go
  on lift, past `maxSlip` (then waits for the next step) or on a teleport; toes never go below the lowest the clips put
  them.
- **Lean** (`MOTION.lean`): roll into turns from speed x turn rate (capped), pitch with acceleration, smoothed, about
  the ground under the body.
- Per figure (`createMotion(fig, lib, { plant, lean })`, `player.layers`) and by detail level (`maxLevel`). About
  0.03 ms per figure per frame on top of the mixer (node); `SHOW_COST=1` prints it.
- `twoBoneIK` brings its chain's matrices up to date once and reads them, instead of walking the parents for every
  position (same results, fewer matrix updates).
- **Preview**: `tools/football_preview.html?view=path&path=circle|cut|zigzag` (`&layers=0` to compare, footprints).
- **Contact windows at the bake** (`footContacts` in `src/motion_author.js`): when each toe is down in every clip that
  stands (toe low, and over the ground slower than `AUTHOR.contact.slip` in a travelling loop), stored as `contact` in
  motions.json (`NO_CONTACT` lists the lying and leaping clips that get none).
- **The run blend steps in phase**: the captured walk, jog and run were cut at the ankle's way down to a strike, so
  their stance came 0.15-0.3 of a cycle after the sprint's and a blend (6 m/s: run + sprint) mixed a planted foot with a
  swinging one (toe 3 cm into the turf, 9 planted frames on a circle). The bake now starts them the whole frames later
  that put the left mid-stance on the sprint's (`ALIGN`, `alignLoops`, `shiftLoop`).
- **Fix: the motions.gltf rig is the rest pose** (`poser.rest()` before writing): it held whichever clip baked last, so
  `restHipsY` (and every figure's hip scale) moved with the clip list: 0.897 m with the keyed set, 0.867 m once the
  captured get-up baked last (hips 7% too high, toes 4-7 cm up, a lineman's stance toe at 0.105 m). Now 0.929 m, the rig's.

## 0.21.0 (2026-12-03)

Motion capture back in the football set, where a CMU take moves better than a keyed clip.

- **`tools/football/capture.py`** (numpy, scipy): CMU BVH retargeted onto the rig read from the shipped body.gltf (MakeHuman's
  `cmu_mb` skeleton maps CMU bone for bone; each bone takes its source bone's world rotation, aligned by rest
  direction), with mirroring, facing, and clean-up: loops are whole gait cycles from left foot strike to left foot
  strike (so walk, jog, run and the authored sprint blend in phase), cross-faded closed, travel taken out and measured
  as the clip's speed, planted feet (the ball of the foot) locked to the ground by two-bone IK; one-shots have travel and
  turning taken out smoothly (the game moves the root) and are grounded by the feet, or by the lowest body surface when
  lying. Trials 141_* and 143_* were captured at 60 fps though their BVH says 120 (their walks stepped at twice a walking
  cadence); they are read at 60. Takes were picked by measuring hip speed and heading, foot strikes and head height.
- **Captured**: walk (35_01, 1.3 m/s), jog (35_18, 3.16 m/s), run (127_07, 4.6 m/s), shuffle_left / shuffle_right (a
  basketball defensive slide, 78_30, the right one mirrored, 2.9 m/s), cut (127_11), juke (127_13), fall (90_18),
  getup (140_01), getup_back (140_08). **Kept authored** (no take did it better): the sprint (8 m/s, no CMU take is that
  fast), burst, backpedal (CMU's backward walks are upright and slow), QB drop, stances, the throw, handoffs, catches,
  the spin (the CMU spins dribble a basketball), stiff-arm, truck, hurdle, slide, blocks, rush moves, wrap, the dive
  (the CMU dives are gymnastic leaps), celebrate, idle.
- **`src/motion_author.js`**: `frameClips(meta, bin)` turns staged frames into clip definitions; `poser.apply(frame)`
  (and `pose({ _frame })`) puts a captured pose on the rig; `bakeClips` takes a def's `frames`.
- **`tools/football/motions.mjs`** bakes the staged capture with the authored clips; nothing is fetched to bake.
  `players.py fetch-motions` and `players.py motions` rebuild the stage.
- **Size**: motions.bin 177 KB (was 133 KB), under the 320 KB budget (unchanged).
- **Tests**: captured clips carry their CMU trial and are credited, and each captured loop's planted toe moves at the
  clip's measured speed; every other motion test now covers the captured clips too.

## 0.20.0 (2026-12-03)

- **`src/dollhouse_camera.js`**: the dollhouse camera from life_simulator: `createDollhouseRig` (orbit round a ground
  focus with pan, rotate, tilt and zoom limits, bounds, follow, easing and a save state), `createDollhouseGestures`
  (pan, right-drag rotate and tilt, two-finger pinch / twist / pan, tap and long press), `bindPointer`, `dollhouseKeys`
  and `DOLLHOUSE` defaults. Wall-cutaway aware: `rig.setWalls(mode)` keeps the camera above the walls when they are up,
  and `rig.eye` is the camera point for `lotWallCuts`.

## 0.19.1 (2026-12-03)

- **Lots read catalog flags:** `layerOf` puts items with `ceiling: true` (or `rug: true`) on the ceiling (rug) layer, and
  `isSurface` reads an item's `isSurface` flag (true or false wins over the category), so a catalog that marks these
  with flags instead of tags places correctly. Tags `ceiling`, `rug` and `surface` and category `surfaces` still work.
  `isSurface` is now exported. Test: flagged items' layers, surfaces and placement.

## 0.19.0 (2026-12-03)

Lots: build on a plot of land, game-agnostic, upstreamed from a life-sim game's build mode.

- **`src/lot.js`** (with `lot_config`, `lot_geom`, `lot_model`, `lot_rooms`, `lot_place`, `lot_walk`, `lot_roof`,
  `lot_value`; pure, no three.js): walls straight or at 45 degrees (split at junctions, merged when collinear, openings
  re-homed), doors and windows, floors, paint per wall side or per room, rooms by flood fill over four triangles a tile,
  two levels with straight stairs, a roof plan (gable, hip, flat, wings), `canPlace` furniture rules, a 0.5 m walk grid
  with A* (no corner cutting, routes up stairs), `editCost` / `lotValue`. Edits return a new lot and throw
  `LotError(reason)`; `check*()` twins. No prices or finish ids until `configureLot()`; `useCatalog()` for furniture.
- **`src/lot_cutaway.js`**: walls Up / Cutaway / Down for free-form walls (`lotWallCuts`), with `WALLS`,
  `nextWallMode`, `wallModeOf`, `easeTo` ported from world_builder's walls.js.
- **`src/lot_view.js`**: `createLotView(lot, { materials, device })`: thick walls with real openings, two finishes per
  wall, trims, doors and windows, stairs and rails, slabs, roofs, lawn, fences, trees. Walls merged per material per
  level and lowered by eased vertex clamping (after world_builder's room_cut.js), no rebuilds; `pickWall` finds the
  wall and side.
- **`src/lot_materials.js`**: `createLotMaterials({ device, finishes })`, procedural canvas finishes with normal maps,
  no image files; plain colours in node.
- **`kits/modern/finishes.js`**: wall and floor finishes and `LOT_SETTINGS`, on `modernKit.lot` (not registered by
  `useKit`: pass them to `configureLot` and `createLotMaterials`).
- **`tools/lot_preview.html`**: a sample house with the modern kit's furniture.
- Tests (`tests/lot.test.mjs`, `tests/lot_view.test.mjs`, fixtures `lot_setup.mjs`, `lot_catalog.mjs`): wall rules,
  merges and splits, rooms and diagonals, openings, paint, floors, upper-level support, stairs, roof plans, placement,
  rotation, walking and routes, costs and value, cutaway rules, easing, merged walls lowered without rebuilding,
  picking, a two-storey build within the phone triangle budget, dispose, and the lot files staying free of game words,
  prices and (for the pure ones) three.js.

## 0.18.0 (2026-12-03)

Furniture: a hundred good-looking contemporary pieces from recipes, as a kit (`kits/modern/`), on a new furniture module.

- **`src/furniture.js`**: `buildFurniture(id, { color, device, shape, ceilingHeight })` builds a registered recipe:
  origin at the footprint's north-west corner, front +z, parts merged per material (at most `FURNITURE.maxDrawCalls`
  meshes), within `FURNITURE.quality[device].maxTris`; prototypes cached per id, colour, device and shape, clones
  share geometry and materials. `furnitureTransform(footprint, x, z, rot)`, `furnitureColor`, `ghostOf`,
  `triangleCount`, `furnitureRecipe`, `furnitureIds`, `clearFurnitureCache`.
- **`src/furniture_parts.js`**: the toolkit a recipe models with (`FurnitureToolkit`: box, cyl, sphere, lathe, torus,
  tube, bar, extrude, bentBox, plane, cushion, legs, light; box-projected UVs in metres; named parts for states);
  `FURNITURE` settings and `FURNITURE_THREE`, the three classes recipes get as `k.THREE`.
- **`src/furniture_materials.js`**: cached PBR kinds (wood, velvet, leather, brushed, chrome, brass, marble, glass,
  ceramic, ...) with canvas textures; no DOM, no textures (node tests). `wood_gloss` now gets its wood grain.
- **`src/furniture_state.js`**: `furnitureState(obj, { on, dirty, broken, fire, water, unmade, cooking })` and
  `animateFurniture(t, camera)`: glowing lamps with a nearest-lamps light budget, animated screens, grime and dishes,
  sparks or leaks, flames, running water, unmade beds, fish and clock hands. Deterministic (the fire flicker is a
  function of time).
- **`src/content.js`**: `registerFurnitureRecipes`, `registerFurnitureTextures`, and a kit's `furniture: { recipes,
  textures }` slice; `clearContent()` empties them.
- **`kits/modern/`**: the recipes (`SHAPES`, `GROUPS`), pictures, furniture verbs by kind and the `modern` palette.
  Not applied by default: `useKit(modernKit)`.
- **`tools/furniture_preview.html`**: the showroom.
- Tests: every recipe builds within budget and footprint on phone and desktop, wall, ceiling and opening mounts,
  placement for all four turns, states, the light budget, the registry, and the kit importing neither `src/` nor
  three. The vendor test now counts four kits.

## 0.17.0 (2026-12-03)

Loading with no request code: a game that has its files' bytes bundles none of three's loaders.

- **`src/gltf.js`**: `parseGltf(bytes | json, { read, base, bin })` builds the scene and clips with three's core classes
  (nodes, skins with Bones and binds, quantized and interleaved attributes, sparse accessors, TRS animations; names as
  GLTFLoader makes them). Tested equal to GLTFLoader's output on the body and the motion set.
- **`readFigureAssets(o)`**: the figure assets from `read`, an already-parsed `gltf` (+ `morphs.set`) or an injected
  `parse`; skins and normal map from bytes, Blob, ImageBitmap, image, data: URL or a path through `read`
  (`textureFrom`, `createImageBitmap` or `decode`). `loadFigureAssets` now wraps it with the URL defaults and parses
  with `parseGltf` too.
- **`readMotionLibrary(path, table, { read, parse })`** and **`motionLibrary(gltf, table)`** (sync);
  `loadMotionLibrary` keeps loading URLs with GLTFLoader.
- **`src/asset_urls.js`**: the only module with URL loading (FileLoader, TextureLoader, GLTFLoader); a test holds
  every other module free of loaders and `fetch(`.
- **`KIT_THREE`**: outfit hooks get a named list of three classes as `T.THREE` instead of the namespace object (which
  kept every class of three, request code included, in any bundle that used figures).

## 0.16.0 (2026-12-02)

Faces, quality pass: beards, brows, skin, eyes and hair read as hair and skin, not paint (FACES.version 2,
PORTRAIT.version 2: cached portraits re-render).

- **Beards** are strand shells: one strand per cell on three offset grids, leaning down layer by layer, density falling
  toward the beard's edge (a new `fd` attribute) so skin shows through; colour varies per strand; stubble stays a skin
  layer. Alpha-to-coverage where the context has MSAA.
- **Hair**: strand cards (`cardsGeometry`) over the scalp shell break its outline; long hair hangs as cards; a sparse
  painted fringe below the shell's edge; a Kajiya-Kay highlight (two lobes) on shells, cards and locs.
- **Brows**: thinner and tapered, hair-coloured, fainter on fair skin; the skin texture's own painted brows lifted out.
- **Skin**: wrapped diffuse with a red-shifted terminator, T-zone sheen and rougher cheeks, blood in cheeks/nose/ears, a
  warmer fairest tone (ramp), the detail texture's shade kept within `FACE_RENDER.shade`.
- **Eyes**: bigger iris with fibres, greyer sclera edges, the upper lid's shadow and a catchlight.
- **Build**: `FACES.shapeCap` keeps fullness, boxiness and brow ridges in range; `FACE_RENDER.headMacro` caps the body's
  weight and muscle macros above the neck (`bakeGeometry(geo, w, { blend })`), so linemen look strong, not swollen.
- **Portraits**: a tight crop for sizes up to 48 CSS px (`PORTRAIT.frame.small`).
- **Kit**: an unknown jersey number font falls back to block digits instead of throwing.

## 0.15.0 (2026-12-02)

Portraits: a broadcast headshot of any face, fast enough to batch and cache.

- **`src/portrait.js`**: `createPortraitStudio(assets, { outfit, bodySpec })` and `renderPortrait(face, opts)`: shoulders
  in the jersey over pads, helmet off or on, key, fill and two rim lights, the team's colour as a soft backdrop with a
  faint second-colour sweep; to a canvas at row (48 px), thumbnail (96 px) or card (240 x 300) size times `scale`. One
  WebGL context for every portrait; the last figure is kept until the next frame so its shaders stay compiled (3x
  faster in a batch). The pose's small turn and tilt come from the seed. `portraitKey(face, opts)` for caches (face
  version, studio version, options); `studio.stats` (build, draw and copy time).
- **`kits/football`**: `footballPortraitOutfit(uniform, player, helmet)`.
- **`loadFigureAssets`** reads files through three's `FileLoader` when no `read` is given (no direct network call in
  the module, so an offline game that passes its own `read` bundles none).
- **Preview**: `tools/face_grid.html?n=48&size=thumb&helmet=mix` renders a grid (title: ms per portrait).

## 0.14.0 (2026-12-02)

Faces: every player gets his own face from a seed, the same wherever he is drawn, editable with the character sliders.

- **`src/faces.js`** (pure): `faceSpec(seed, { age, build })` -> a character spec. Ancestry profiles and a league mix
  (`FACES.profiles`, `FACES.mix`, blends of two) drive the head's MakeHuman face blend, skin (melanin and undertone on a
  ramp from very fair to very deep), hair texture and colour, eye colour and freckle odds; shared factors (robust, long,
  full, fine) move groups of sliders, then each slider its own noise; build fills a lineman's face out, age adds lines,
  grey and a receding hairline. 18 hair styles by texture, 8 facial hair styles, brows, freckles, blemishes, moles,
  scars. `faceKey`, `faceFeatures`, `faceDistance`. Draws use integer hashing and + - * / only.
- **`src/face_render.js`**: the skin's face layers (tone over the texture's own shading, lips, under-eye, lid line,
  freckles, blemishes and moles, scars, stubble and painted facial hair, the scalp's hair with fades, waves and rows,
  brows), placed from each vertex's rest position so they ride the face morphs; per-colour eyes; hair and beards as fur
  shells over the shaped head; locs and long hair as tubes (they show under a helmet).
- **`src/figures.js`**: `makeFigure(assets, { face })` bakes the face on the full body and eyes, keys shared geometry
  and gear on the body spec alone, refits the helmet to the face's head and hangs the hair on the Head bone.
- **Controls**: face blends (African, Asian, European: MakeHuman's ethnic face targets on the head only), receding
  hairline, faded sides, facial hair style, beard length and density, stubble, blemishes, scars, under-eye shadow, grey.
- **Morph set**: the full body carries every head, face, eye, nose, mouth and ear target (plus the double chin and the
  three face blends), and the eyes move with them: 275 targets, 872 KB (was 394 KB). `players.py morphs` rebuilds only
  the morph set; `build_player.py` composites can be masked to some bones' skin.

## 0.13.0 (2026-12-02)

Motion the engine owns outright: every football clip is now authored in this repo (keyed poses and gaits generated
from speed), and nothing in the repo uses or fetches capture data.

- **`src/motion_author.js`**: poses as anatomical joint angles (degrees, measured from a neutral stand) and body-space
  targets: hips, feet (two-bone IK through the leg, the knee steered by the thigh's own front so it never bends
  backwards), soles flat on the turf (heel up pivots on the ball), hands (IK, an elbow pole), grip, and `ground` (rest
  the lowest body part on the turf). Keys carry forward and interpolate with a monotone cubic, so a held value holds
  (planted feet don't drift); `flow` channels keep their speed through a key (a whip through the release); `lag`
  delays arms and head for overlap and follow-through. `bakeClips` and `motionGltf` write a motions.gltf a game loads
  exactly as before (int16 rotations, keys reduced within 0.25 degrees).
- **`kits/football/motion/`**: `gait.js` (cadence, contact time, stride, heel recovery, hip bob, pelvis rotation and
  drop, counter-rotating chest and arm swing, all from the ground speed; styles run, burst, pedal, drop, block, drive,
  set; `shuffleCycle` for lateral shuffles) and `keys.js` (stances two- and three-point, QB under center and in the
  shotgun, the throw, the handoff and taking it, catches chest-high, high, low and over the shoulder, juke, cut, spin,
  stiff-arm, protect, truck, hurdle, slide, engage, swim, rip, wrap, dive, fall, getting up from the belly and the back,
  celebrate). 41 clips, 133 KB (the capture set was 230 KB).
- **New actions**: `stance_qb_center`, `stance_qb_gun`, `burst`, `stiff_arm`, `protect`, `truck`, `hurdle`, `slide`,
  `down_back`, `handoff_take`, `catch_over`, `pass_set`, `rush_swim`, `rush_rip`, `bull_rush`; `run` mixes walk, jog,
  run and sprint (1.4, 3.2, 5.5, 8 m/s). The throw releases at 45 % (`release`), the handoff fires `exchange`.
- **`src/motion_state.js`**: an action whose upper-body layer is a one-shot hands over to `next` when it ends (a swim
  move, then the rush again). **`src/motion.js`**: `ik.pole` ([x, y, z]) steers the elbow.
- **`tools/football/motions.mjs`** bakes the set (`--check` compares with the committed files); `players.py` builds
  the body only; the capture reader and every capture fetch are gone. **Preview**: `view=strip` and `window.__seek` for sequences.
- **Tests** (`tests/football_authored_motion.test.mjs`): every action has its clip, joint limits, knees and elbows bend
  the right way in every baked frame, loops close, stance feet move at exactly the ground speed, no foot slide at sim
  speeds (backpedal, drop, shuffles, burst, carry, drive, pass set), the release fires as the hand whips through over
  the shoulder, lying poses rest on the turf, and the committed assets are exactly a fresh bake within 320 KB.

## 0.12.0 (2026-12-02)

Football players toward broadcast realism: bodies by position, a tight jersey over pads, numbers that hold, a real
throw, football stances and blocks, sharper skin up close.

- **Bodies** (`kits/football/bodies.js`): position builds without a soft belly (lineman ~1.97 m and thick, LB/TE, back,
  receiver, QB ~1.92 m and athletic, kicker); belly at or below zero for every player.
- **Fit** (`kits/football/outfit.js`): below the pad plates the jersey falls back onto the body within `pads.fall`
  (no tent to the hem), spans hollows (`settle`: no navel, no dip at the small of the back), tighter sleeves past the
  pad caps (`capEnd`), a higher neckline, slimmer thigh pads. The pad plates ride the chest bone inboard of the
  shoulders (`rideInboard`), so a raised arm no longer drags the back number.
- **Gear mechanisms** (`src/gear.js`): `garment.settle` (move finished cloth points), `garment.facing` (gaux.z is the
  cloth's facing) with a print `facing` threshold (front and back numbers stay on their side), `sewSeams` and
  `shareSeamNormals` in `mergeShells` (jersey and sleeves meet without a slit or a crease), fabric per slot (`knit`,
  `sheen`, `twill`: a fine knit, a grazing sheen, raised tackle-twill numbers with a shadowed edge).
- **Skin** (`src/figures.js` `skinMaterial`): an unsharp mask at the texture's texel and procedural pores up close,
  fading out with distance (no cost far away).
- **Motion**: an overhand throw with a stride into it, flat-backed stances, upright blocks with the hands up by IK,
  a grounded dive; loops and blends reach (IK) all the time; `ik.out` and `ik.width`. (The clips themselves were
  replaced in 0.13.0 by a set authored in this repo.)
- **Preview**: `tools/football_preview.html?view=field&bcast=behind` frames the 22 in their stances with the broadcast
  camera (`src/broadcast.js`).

## 0.11.1 (2026-12-02)

Generic stadium preset names.

- **`kits/football/presets/pro_bowl.json`, `pro_canopy.json`**: display names are now "Pro stadium (three tiers, ring
  lights)" and "Pro stadium with a canopy (night)" (were "Pro bowl ..."). Ids `pro_bowl` and `pro_canopy` are unchanged,
  so games importing them need no code change; re-vendor to pick up the new labels.
- **`tests/stadiums.test.mjs`**: preset display names carry no league or event marks.

## 0.11.0 (2026-12-02)

Vendor only the kits a game uses.

- **`scripts/vendor.mjs`**: `--kits=a,b` or `"3d_engine": { "kits": [...] }` in the game's `package.json` copies only
  those kits (plus the default kit, which `src/defaults.js` loads). Neither given: every kit, as before. A left-out kit
  becomes stub modules with the same exports that throw a plain error naming the kit and the fix. VERSION.json records
  `kits` and `kitsLeftOut`.
- **`scripts/check_vendor.mjs`**: checks every vendored `kits/<name>/` folder is listed in `kits` or `kitsLeftOut`, and
  returns both.

## 0.10.0 (2026-12-02)

Football motion: a motion set and a controller a game drives from its sim each frame (the clips were replaced in
0.13.0 by a set authored in this repo).

- **`src/motion_state.js`** (pure, no three.js): `createMotionState(table)`, `requestAction(st, name, params)`,
  `stepMotion(st, dt)` -> `{ samples, facing, ik, events }`. Cross-fades, one-shots that hold or hand over to `next`,
  locomotion blends (`blendAt`) phase-locked to the ground speed so planted feet don't slide, facing at `MOTION.turnRate`,
  events (a throw's release), reach windows for IK, an upper-body layer over another action's legs.
- **`src/motion.js`**: `loadMotionLibrary` (clips by name, loops closed), `createMotion(figure, lib)` with
  `setAction(player, action, params)` and `update(dt)`; bone masks (upper / lower), two-bone arm IK (`twoBoneIK`: catch
  at the ball, handoff, the tucked ball, a hand on the turf), hip height scaled to the body's size, `maskClip`.
- **`kits/football/motions.js`**: `FOOTBALL_ACTIONS` (stances, idle, run / jog / sprint, backpedal, QB drop, shuffles,
  carry, cut, juke, spin, throw, handoff, catches at three heights, block / engage / drive, pass rush, tackle wrap and
  dive, fall, down, get up, celebrate), labels, `footballMotionTable(meta)`; `assets/players/motions.gltf` (22 clips,
  rotations quantized to 16 bits, 230 KB plus JSON).
- **`tools/football_preview.html?view=motions`**: a dressed player in every action.

## 0.9.0 (2026-12-02)

Football players: a realistic body in football gear, for 22 players and the officials on a phone.

- **`src/gear.js`** (mechanisms): `garmentShell` (a garment as a shell over a skinned body: clipped exactly at its hem,
  pushed out by an offset field, the body's bone weights, optional rigid blend toward one bone and smoothing),
  `mergeShells`, `coverBody` (drops skin hidden under opaque gear), `garmentMaterial`/`outfitFor`/`setBands`/`setPrints`
  (one shader per outfit: slot colours, stripes, a vertical-stripe pattern, prints from an atlas), `textAtlas`,
  `BLOCK_DIGITS`/`blockGlyph`, `paintedShellMaterial` (a rigid shell with crown stripes and decals), `attachToBone`,
  `dequantizeSkinned`, `readMorphSet`/`attachMorphs`/`morphJoints` (a sparse morph set for the character controls),
  `pickLod`, `sceneCost`, `GEAR` (budgets and detail distances per device), `loftShell` (a smooth closed loft round a
  body region: a shoe with a toe box, sole and studs instead of a shell over the toes), `bodyProfile` (the body's extent
  by height and its concave envelope: cloth that drapes instead of printing the skin), `edgeDistance` (surface distance
  to a hem: clean collar bands), Taubin `smoothShell`.
- **`src/figures.js`**: `loadFigureAssets`, `makeFigure` (a body shaped by a character spec, dressed by a kit's outfit,
  three detail levels, rigid pieces on bones), `bodyFor`/`gearFor` (geometry shared by every figure with the same spec
  and outfit shape), `teamCache` (one atlas and material per team).
- **`kits/football/`**: the uniform spec (`validateUniform`, `withUniformDefaults`, `DEFAULT_UNIFORM`), body types as
  character specs (`BODY_TYPES`, `POSITION_BODY`, `bodySpec`), the outfit (`footballOutfit`: jersey over shoulder pads,
  sleeves with stripes, numbers front, back and on the sleeves, nameplate, pants with stripes and thigh, knee and hip
  pads, socks, cleats with studs and laces, gloves, undershirt; shoulder pads square the shoulders and the jersey hangs
  straight from them, gathered into the pants; `pads: false` for officials), the helmet (shell finishes, stripes, side decals, 2-bar, 3-bar and cage masks, chin strap,
  visor) and the officials' cap; the player body (MakeHuman, CC0) with a morph set and skin tones (`CREDITS.md`).
- **`tools/football/`**: the asset pipeline (MPFB2 data in headless Blender); **`tools/football_preview.html`**.

## 0.8.0 (2026-12-02)

A broadcast camera for field games. Additive: camera.js is unchanged.

- **`src/broadcast.js`** (pure maths): `createBroadcast({ variant, field, stadium })` with `update`, `snap`,
  `setVariant`; variants sideline, endzone, behind (all-22 / skycam) and auto (behind in portrait, sideline in
  landscape); `smoothDamp`, `fovToFit`, `tanToFit`, `placeShot`, `cameraPlatform`, `variantFor`, `BROADCAST`.
- **`kits/football/camera.js`**: `playFraming(play)` and `FOOTBALL_CAMERA`: runs tight on the carrier, passes wide on
  the route tree until the throw, then the ball.
- **`tools/venue_preview.html`**: a scripted run and pass framed by the rig (`?bcast=auto&play=pass`).

## 0.7.0 (2026-12-02)

Stadiums round the fields: stands, a crowd, lights, boards, goals and the time of day. Additive.

- **`src/stadium_plan.js`** (no three.js): `planStadium(spec, fieldPlan)`, `bowlPath`, `runLength`, `checkStadiumSpec`,
  `STADIUM_PLAN`: tiers, rows and seats, capacity, lights, boards, benches, goals.
- **`src/stadiums.js`**: `buildStadium(spec, { field, device, boardText })` with `update`, `cheer`, `lampsOn`, `boards`,
  `stats`, `dispose`; the shader crowd; `lightVenue(scene, renderer, preset, plan)` and `VENUE_LIGHT` (day, golden,
  overcast, night: three's Sky as the environment, or a night sky with floodlights); `drawBoardDefault`; `STADIUM`.
- **Specs**: a `stadium` kind (version 1) with checks.
- **Kits**: football stadium presets `pro_bowl`, `pro_canopy`, `college_u_shape`, `high_school`; soccer `arena`.
- **Studio**: a Stadium kind (built round the field preset it names). `tools/venue_preview.html` adds stadiums and
  `?time=`.

## 0.6.0 (2026-12-02)

Sports fields: a realistic, phone-sized field from a spec, crisp from a broadcast camera. Additive: every existing
call gives the same result.

- **`src/field_plan.js`** (no three.js): `planField(spec)`, `fieldPoint`, `fieldUnits`, `checkFieldSpec`, `FIELD_PLAN`,
  `PLAIN_STYLE`, `fieldStyles()`. Markings come from styles that kits register.
- **`src/fields.js`**: `buildField(spec, { device, renderer, logo })` with `setLogo`, `stats`, `uniforms`, `dispose`;
  `grassCanvas`; `FIELD` holds the knobs. The turf shader paints lines, ticks, rings and fills analytically (filtered
  per pixel); procedural natural grass with view-dependent mowing stripes or checker, or artificial turf; wear;
  numbers from a glyph atlas, end-zone words and the logo as decals.
- **Specs**: a `field` kind (version 1): size, lines, hashes, numbers, end zones, team areas, logo, turf, with checks.
- **`src/content.js`**: `registerFieldStyles` and a kit's `fields: { styles }` slice (`CONTENT.fieldStyles`).
- **`kits/football/`**: the `gridiron` style and presets `pro_field`, `college_field`, `pro_turf`.
  **`kits/soccer/`**: the `association` style and a `pitch` preset.
- **Studio**: a Field kind with live preview; the football and soccer kits' presets. **`tools/venue_preview.html`**.

## 0.5.0 (2026-12-02)

Characters: a slider for every facial and physical feature, from ordinary to not human at all.

- **`src/character_controls.js`**: `CHARACTER` (ranges, tabs, randomise tuning) and `CHARACTER_CONTROLS`: 168 shape
  sliders over MakeHuman's CC0 targets (-3 to 3, two-sided; one-sided head shapes and animal features 0 to 3), 15 bone
  proportions (length, girth, size), hair, brow, horn, tail and clothing params, 20 colours and the preset choices.
  `controlGroups`, `controlTargets`, `controlCounts`.
- **`src/characters.js`**: `applyCharacter(root, spec, { morphIndex, bones, joints, materials, controls })`;
  `morphWeights`, `boneShapes`, `shapeBones`/`resetBones`, `bakeMorphs`/`bakeGeometry` (sparse CPU morphs),
  `tintable`/`setTint` (`TINT`), `randomCharacter`, `characterDefaults`, `clampCharacter`, `characterDiff`.
- **`src/character_spec.js`**: the spec functions without three.js (re-exported by characters.js), for UIs and 2D games.
- **Specs**: `character` and `outfit` move to version 2 and status ready, their fields built from the controls
  (`values.*`, `colors.*`, `choices.*`); `migrate` brings version 1 stubs over (height, build, skin and hair colour map
  to controls; the rest stays in `extra.character_v1`). `OUTFIT_SLOTS`.

## 0.4.0 (2026-12-01)

A move stick, as in Flower: a thumb down anywhere on one side of the screen, drag to walk or run, lift to stop.
Everything is additive: agents that never steer, and agents without `ghost`, move bit for bit as in 0.3.0 (the nav and
spatial-hash tests pass unchanged).

- **`src/stick.js`**: `createStick(cfg)` with `start`, `move`, `end`, `value()` ({x, y, mag, active}) and `view()`;
  `stickCurve(r)`; `STICK` holds the radius, dead zone, response curve and whether the base follows a long drag.
  `stickToWorld(value, cameraYaw)` turns it into a camera-relative ground direction and a speed factor.
- **`nav.js`**: `steer(agent, dirX, dirZ, speed01)` steers for one step (turn rate, crowd avoidance, bounds and
  per-level bounds as before); `NAV.steer` maps speed to a stroll, walking at `walkAt` (0.6) and running at 1, eases
  up at `accel` and down to a stand over `release` seconds once the input stops. `steerSpeed(s01)`. `clipFor` picks
  walk or run from a steered agent's speed (`NAV.steer.runFrom`). `goTo` ends any stick easing.
- **Ghosts**: `agent.ghost = true` leaves an agent out of the crowd both ways (no avoidance, no overlap push) and out
  of bounds, for a bodiless explorer that goes through walls and people.
- **`camera.js`**: `rig.hold(dh)` keeps the camera's world angle while the target turns by dh (the stick turns the
  body, not the view), a drag in progress included.

## 0.3.0 (2026-12-01)

The engine is game-agnostic: it holds mechanisms, and a game or era supplies content as a kit of plain data. The
1924 content that had leaked into the core (from an independent review) now lives in `kits/1924/`, loaded by default,
so existing calls give the same results: `buildInterior('church', ...)`, `makeVehicle({ kind: 'car' })`,
`defaultVerbs()`, the presets and every room, building and town are bit-for-bit those of 0.2.0 (checked against a
fingerprint of every interior kind, size, variant and seed, every preset, a vehicle run and the schemas), and
world_builder's tests pass on the new copy.

### Kits
- **`kits/1924/`**: vehicle kinds (car, truck, horse cart), interior kinds with their layouts, variants, window
  settings and `interiorFor` words, furniture verbs, colour tokens and palettes, schema patches (seed, colour defaults
  as tokens, period hats, the office variant label) and the building and town presets (`kits/1924/presets/`, moved
  from `tools/presets/`).
- **`src/content.js`**: the registries and `useKit`, `registerVehicleKinds`, `registerInteriorKinds`,
  `defineFurnitureVerbs`, `registerColorTokens`, `registerPalettes`, `patchSchema`, `registerPresets`,
  `clearContent`, `useDefaultKit`. `VEHICLES.kinds`, `INTERIOR.kinds/tris/verbs` and `COLOR_TOKENS` are the live
  registries; `SCHEMAS` is rebuilt on every change.
- **`src/defaults.js`** is the one place the default kit is chosen; **`src/core.js`** is the engine with every
  registry emptied. Options use content without registering it: `buildInterior(..., { kinds })`,
  `defaultVerbs({ furniture })`, `interiorFor(place, { rules, fallback })`.
- `interiors.js` exports `TOOLKIT` (the pieces a layout gets). `makeVehicle()` with no kind makes the first
  registered kind. The core schema's colour defaults are hex, so a clean core validates; the interior variant check
  asks the kinds which variants they take.
- `tests/kits.test.mjs`: a made-up space kit (rover, lab, console verbs, hull colours) builds on a clean core, and
  no file in `src/` other than `defaults.js` names the era.

### Vendoring
- `vendor.mjs` copies `kits/` to `<folder>/kits/` and points the copied `defaults.js` there; kit files are in the
  sha256 manifest, so `check_vendor` catches edits to them. Re-vendor games to pick up 0.3.0.

### Studio and tools
- The studio lists presets from every registered kit folder; it frees previews with the builders' `dispose()`
  (it skipped InstancedMesh buffers before). The interiors preview takes its variants and tints from the kit.

### Changed text
- The id hint's example is `corner_shop` (was `corner_bank`); the variant error names the kinds that take it.

## 0.2.0 (2026-12-01)

Performance and safety fixes from an independent review. Every public API is backward compatible; new options and
exports are additive.

### Performance
- **nav:** `step()` finds neighbours with a uniform spatial hash (cell = avoid reach) instead of checking every pair
  twice. Results are bit-for-bit those of v0.1 (tested against a frozen copy on seeded crowds). No per-step
  allocation once the buffers have grown. 500 agents: about 11 ms to 1.2 ms per step. Knobs: `NAV_GRID`.
- **vehicles:** building rects are boxed and filed in a coarse grid once per obstacles array (`prepareObstacles`,
  cached and re-checked each step, so edits are picked up). Scratch boxes replace per-object allocations, and far
  objects are rejected before any box is built. Behaviour is bit-for-bit v0.1's. 40 vehicles among 200 buildings:
  about 1.9 ms to 0.36 ms per step. Knobs: `VEHICLES.obstacleGrid`.
- **towns:** the LOD culls by instance count (shown instances packed first, `im.count` set) instead of zero-scale
  matrices, so hidden buildings cost no GPU work. Meshes are rewritten only when their shown set changes, and the
  pass waits until the focus moves `TOWN.lod.refocus` m (`update(focus, true)` forces it). Bounding spheres follow
  the count.

### Fixes
- **dispose:** `buildInterior()` and `buildBuilding()` results gain `dispose()`; `buildTown().dispose()` also frees
  InstancedMesh buffers and its building templates; `releaseScene()` frees InstancedMeshes. Builders free the
  materials they create for one build (the interior's fallback grey) but never the game's or the shared caches.

### Vendoring
- `scripts/vendor.mjs` writes a sha256 manifest of every vendored file into VERSION.json (plus the branch), reads
  package.json with fs, and refuses to vendor from a branch other than main (`--allow-branch`) or a dirty tree
  (`--allow-dirty`).
- `scripts/check_vendor.mjs <game repo>` verifies a vendored copy against its manifest; it is copied into the
  vendored folder so a game's tests can call `checkVendor()`.
- Copies vendored before 0.2.0 have no manifest: re-vendor.

### Tools
- `tools/bench_nav.mjs` and `tools/bench_vehicles.mjs` print ms per step, v0.1 against now.

## 0.1.0
- First release: budgets, look, cameras, picking, nav, verbs, interiors, vehicles, ladders, specs, buildings, towns.
