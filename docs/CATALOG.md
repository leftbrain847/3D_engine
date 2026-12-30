# Catalog: I need X → use Y

Read this before writing any 3D code in a game repo. If what you need is here, vendor the engine and call it. If it is
under **Not in the engine yet**, build it here in 3D_engine (a small PR with a test), then re-vendor. Build it in the
game only when it is truly game-specific (see `docs/START_A_GAME.md`).

Every import below is from the vendored copy: `./vendor/3d_engine/index.js` (src) or `./vendor/3d_engine/kits/<kit>/...`.
"Used by" is what each game actually imports today (checked 2026-12-21): **wb** world_builder (engine 0.30),
**fg** football_game (0.47), **uc** undercover (0.49), **tr** tomb_run (pieces were built for it; it does not vendor
the engine yet). The full API notes are in the README section named in each entry.

Keep this file current: a PR that adds or changes a capability updates its entry here in the same PR
(`tests/docs.test.mjs` fails if a module in `src/index.js` is missing from this file).

## Contents
People: [people and bodies](#people-and-bodies) · [faces](#faces) · [sewn clothes](#sewn-clothes) · [uniforms and staff](#uniforms-and-staff) ·
[casual clothes and underwear](#casual-clothes-and-underwear) · [outfit swaps](#outfit-swaps) · [crowds](#crowds) · [armies](#armies) · [streaming detail](#streaming-detail) ·
[motion](#motion) · [locomotion for anyone](#locomotion-for-anyone) · [street moves](#street-moves) · [takedowns](#takedowns) · [cloth that swings](#cloth-that-swings) · [portraits](#portraits)
World: [towns and walls](#towns-and-walls) · [walk grid](#walk-grid) · [buildings](#buildings) · [rooms built like rooms](#rooms-built-like-rooms) · [stairs](#stairs-and-more-than-one-floor) · [interiors](#interiors) ·
[props](#props-1924) · [furniture](#furniture) · [lots you build on](#lots-you-build-on) · [vehicles](#vehicles) · [planes, airfields and sky](#planes-airfields-and-sky) ·
[ladders](#ladders) · [fireplace and flame](#fireplace-and-flame) · [liquid](#liquid) · [land and woods](#land-and-woods) · [water of any shape](#water-of-any-shape) · [game pickups and set pieces](#game-pickups-and-set-pieces)
Play: [moving people](#moving-people-tap-to-go-and-crowd-avoidance) · [the stick](#the-stick-and-the-pad) ·
[picking](#picking) · [verbs](#things-with-verbs) · [cameras](#cameras) · [camera views](#camera-views) ·
[wall cutaway](#wall-cutaway-camera-pull-in-wall-collision) · [dollhouse camera](#dollhouse-camera) · [free look](#free-look-over-any-shot) ·
[guns, shots and loud sounds](#guns-shots-and-loud-sounds) ·
[stealth you can read](#stealth-you-can-read) ·
[evening light and the edge of town](#evening-light-and-the-edge-of-town) ·
[a city from a high window](#a-city-from-a-high-window) · [the front office](#the-front-office) ·
[rooms you walk into](#rooms-you-walk-into) ·
[townspeople in period clothes](#townspeople-in-period-clothes) ·
[far stand-ins](#far-stand-ins) · [beasts and siege engines](#beasts-and-siege-engines)
Castle: [castles](#castles)
Sports: [fields, stadiums, broadcast camera](#fields-stadiums-and-the-broadcast-camera)
Frame: [budgets](#budgets-phone-memory) · [look](#look-the-finished-frame) · [specs and the studio](#specs-and-the-studio) · [kits](#kits)
[Not in the engine yet](#not-in-the-engine-yet)

---

## People and bodies
I need a realistic person (MakeHuman CC0 body, sliders for every feature) → `src/figures.js`, `src/characters.js`, `src/character_controls.js`
```js
const assets = await readFigureAssets({ body: 'players/body.gltf', read, skins: { light, medium, dark }, normal }); // or loadFigureAssets(footballKit.figures)
const fig = makeFigure(assets, { spec, face, outfit, team: teamCache(), skin: 'medium', device: 'phone' });
fig.root.position.set(x, fig.ground, z); scene.add(fig.root);
fig.update(camera.position);            // detail level by distance (0 near, 1 mid, 2 far)
```
Used by: fg (players), uc (the whole cast), wb (character specs/sliders). README: Characters, Football players.
Limits: one body asset (it lives in `kits/football/assets/players/`, so vendor the football kit even for a non-sports
game). Skin is three textures (light, medium, dark) plus a face's tone shift; for a crowd from one population, use
the shared tone range below (`crowdSkin`).
`readFigureAssets` takes bytes (no request code, for app-store builds); `loadFigureAssets` fetches URLs.

## Faces
I need many different, plausible faces from seeds → `src/faces.js` (+ `src/face_render.js` for the close-up bake)
```js
const face = faceSpec(seed, { age: 34, build: 'back' });   // same seed, same face; a character spec
const fig = makeFigure(assets, { spec, face, outfit, team });
faceKey(face); faceDistance(a, b);                          // cache keys; how different two faces are
```
Used by: fg. README: Faces. Limits: a face on a figure bakes one body (~6 ms) and its hair (~7 ms) on desktop; bake
ahead or spread over frames on a phone. Ancestry mix is the football league's (`FACES.mix`); pass your own mix for
another population.

## Sewn clothes
I need clothes that hang and fold like cloth, on anyone, for a whole crowd → `src/garments.js`, `src/cloth_weave.js` + `kits/1924/outfits.js`
```js
const clothes = await readClothes(assets, { path: kit1924.outfits.clothes, read });   // the list (a few KB)
await clothes.load(kit1924.outfits.sets.hero.wear, { near: false });                     // middle and far levels, small maps
const hero = clothes.outfit({ key: 'hero', ...kit1924.outfits.sets.hero });              // an outfit like any other: makeFigure, setOutfit
await clothes.load(hero.wear); if (clothes.hasNear(hero.wear)) fig.setLevel(0);        // someone comes close: the near level
clothes.unloadNear(hero.wear);                                                           // and lets it go again
```
Cut from patterns and draped by an offline simulator (`tools/clothes/README.md`), so there is no cloth simulation at runtime: bent
elbows, raised arms, knees and hips blend in the folds cloth really took there, and loose hems trail and settle. One draw for a whole
outfit; `looks` set each part's colour, cloth (`CLOTHS`: serge, cotton, drill, linen, canvas, leather, silk, brass, braid...), wear, dirt, stripes;
`marks` paint or pin on numbers, chevrons and badges. Fits every body shape. Look: `tools/gallery/lists/clothes_1924.js`.
Sets: hero (his own fatigues: light green undershirt, camouflage, bloused boots), prisoner; workman, mechanic, clerk, priest, suit, suit_dark, day_dress, day_dress_striped, poncho, poncho_grey; chef, line_cook, waiter, bus_boy; private, sergeant, lieutenant, colonel, general, general_cape, military_police, medic, telegraph_operator, cavalry_officer,
bandsman (`variantOf` names the set it only recolours or trims differently).
Limits: draped on one body, then moved with the others' shapes; up to four sheets of maps an outfit (all boots, belts and caps share one);
a cap is fitted to the body's own head, not a baked face's; nothing collides with a chair or a wall.

## Uniforms and staff
I need 1924 military uniforms with ranks, or kitchen/dining staff, or the hero's fatigues → `src/tailored.js` + `kits/1924/uniforms.js`, `kits/1924/staff.js`
```js
const U = kit1924.uniforms;                                    // cuts: cadet officer general field; fatigues: fatigues prisoner
const outfit = tailoredOutfit(U.cuts.officer, { colors: U.palettes.feldgrau, rank: U.ranks.colonel });
const chef = tailoredOutfit(kit1924.staff.cuts.chef, { colors: kit1924.staff.palettes.kitchen });
const hero = tailoredOutfit(U.fatigues.fatigues, { colors: U.palettes.fatigues });
makeFigure(assets, { spec, outfit, team: teamCache() });       // one team cache per cut + palette + rank
```
Used by: uc. README: Uniforms, Restaurant staff. Limits: a jacket skirt ends above the crotch; uniform cloth doesn't
swing. The fatigues' tee fits like the casual t-shirt (same ease; `TAILORED.teeFit`) and tapers into the belt
(`cinchFor('tee')`). Running still balloons any short sleeve at the shoulder (the casual shirt too). 5 draws per dressed figure.

## Limbs that keep their width
I need bent knees, raised arms and twisted wrists that don't cave in → `src/joint_skin.js` (on for every `makeFigure` body and its gear; nothing to call)
```js
installJointSkin(); centreJoints(geometry, bones, joints);     // your own skinned mesh: before its material compiles
```
`JOINT_SKIN.on = false` before the first figure goes back to three's skinning. Limits: skin further from its joint than
a limb is thick keeps three's blend; CPU cloth follows it (`mesh.applyBoneTransform`), a mesh you skin yourself needs `jointPoint`.

## Casual clothes and underwear
I need street clothes (t-shirt, jeans, sneakers) or a stripped body → `src/casual_outfit.js`, `src/underwear.js`
```js
const outfit = casualOutfit({ shirt: '#3b5b92', jeans: '#2b3550', shoes: '#eeeeee' });   // the blue shirt and jeans: the fit standard
fig.setOutfit(underwearOutfit());                                       // short drawers and an undershirt
```
Used by: uc (underwear). Limits: one casual set; no jackets, dresses or hats outside the 1924 cuts.

## Outfit swaps
I need to take someone's outfit (disguise) at runtime → `fig.setOutfit()` in `src/figures.js`
```js
fig.setOutfit(tailoredOutfit(U.cuts.field, { colors, rank }), { team: teamFor(key) });  // same skeleton, new clothes
fig.setOutfit(null);                                                                     // bare body
```
Used by: uc. README: Outfit swaps. Limits: a face's hair keeps the headwear it was built with.

## Clothes and gear on a body (your own garments)
I need my own garment, helmet or strapped-on piece over a rigged body → `src/gear.js`
```js
const ctx = gearContext(restJoints(bodyMesh));                   // once per body shape
const shell = garmentShell(bodyGeom, garment, ctx);             // garment: { field, offset, coords, slot }: hems clipped, body weights
bodyGeom.setIndex(coverBody(bodyGeom, [garment], ctx));         // drop skin the garment hides
attachToBone(bodyMesh, 'Head', helmetMesh, placed);             // rigid gear riding a bone
```
Used by: every outfit in the engine (football, 1924 uniforms, casual). README: module table. Limits: the fit standard
is the blue shirt and jeans (`casualOutfit`); check a new garment against it in `tools/closeup_lab.html`.

## Character specs without three.js
I need sliders, clamping, diffs and random characters in a UI, a server or a 2D game → `src/character_spec.js`
```js
const spec = randomCharacter(rand, { wildness: 0.3 });       // seeded; 0 ordinary .. 1 slider ends
const small = characterDiff(spec);                            // what a save needs
```
Used by: wb. README: Characters.

## glTF without request code
I need to parse the engine's own glTF assets from bytes (app-store builds that may not ship `fetch`) → `src/gltf.js`
```js
const gltf = await parseGltf(bytes, { read, base: 'players/' });   // nodes, skins, quantized meshes, animations
```
Used by: uc and fg through `readFigureAssets` / `readMotionLibrary`. Limits: the subset the engine's assets use.

## Streaming detail
I need a big world that starts fast, sharpens as you walk up or zoom in, and lets go of what is behind you, with no hitch → `src/stream.js`
```js
const S = createStreamer({ device: 'phone' });
S.add({ id: 'lamp', x, z, size: 3.4, levels: [{ share: 0.02, load, jobs, show, hide }, { share: 0.25, load, jobs, show, hide, free }] });
S.add({ id: 'kitchen', x, z, near: 22, levels: [{ load, jobs, show, hide, free }] });      // a room: by metres to its door
S.update({ x, z, y, vx, vz, dirX, dirZ, fov: camera.fov }, dt);                             // each frame
```
`load()` runs off the main thread (fetch, worker, image decode); `jobs(data)` returns small main-thread steps that run for
`STREAM.frameMs` a frame. Pure; nothing about it is a town. Limits: a single job is never split, so keep each under ~2 ms.

I need a new object's shaders, textures and geometry on the GPU before it is seen → `src/prime.js`
```js
const steps = [...buildSteps, ...primeJobs(renderer, getGroup, scene, camera)];   // a streamer level's jobs
```
Limits: `compileAsync` only waits in the background where the browser has KHR_parallel_shader_compile; elsewhere it blocks as before.

I need clothes fitted without a dropped frame when someone walks up → `src/gear_worker.js`
```js
serveGear(self, makeKit);                              // worker.js; makeKit: a promise of { assets, outfitOf: (id) => outfit }
const gear = createGearWorker(worker, assets);         // page; worker: a module Worker running the line above
await gear.want(outfit, id, 0, spec); fig.setLevel(0);                                                        // already in the cache
```
Limits: only the fitting moves off the page; the first upload to the GPU and the shaders are still the page's.

## Crowds
I need 20-25 dressed people on a phone without a load freeze → `src/crowd.js`
```js
const crowd = createCrowd(people.map((p) => ({ make: (level) => makeFigure(assets, { lazyLevels: true, level, ...p.opts }), position: p.pos })), { device: 'phone' });
const load = crowd.preload(camera);        // under a loading screen: each frame load.step() until load.done
crowd.update(camera);                      // each frame: levels by screen size under CROWD.trisBudget
```
Used by: uc (`CROWD`, `pickCrowdLevels`, `runSlice`). README: Crowds. Limits: phone budget 260k triangles for all
people; stand-ins are ~60-triangle shapes.

I need everyone in a crowd to have their own skin shade from one shared range (nothing tied to side or role) → `src/crowd_skin.js`
```js
const s = crowdSkin(person.seed);                             // -> { skin: 'medium', tint, t, shade }
const fig = makeFigure(assets, { spec, outfit, team, skin: s.skin, skinTint: s.tint });
const face = crowdFace(person.seed);                           // a close-up face from the same nation's profile
```
Limits: the range is one population (`CROWD_SKIN`: light to deep tan); one material per shade (same shader program);
`crowdFace` keeps faces.js's own skin colour for the face.

## Armies
I need hundreds of animated soldiers on a phone in a few draws → `src/army.js`, `src/army_data.js`, `src/army_shader.js`
```js
const data = readArmyData(json, arrayBuffer);                       // army.json + army.bin: typed views, validated
const army = createArmy(data, { max: 700, sides: ['#2f6fde', '#d8432f'], scale: 1.25 }); scene.add(army.group);
army.begin(dt);                                                     // each frame
army.put(slot, data.kindIndex.spear, side, x, y, z, heading, ARMY_ACTIONS.indexOf('march'), speed, -1); // each man
army.end(camera, viewportHeight);                                   // levels by screen size, culling, uploads
army.setSide(0, '#2f6fde'); army.stats(); army.prime(); army.dispose();
```
One instanced mesh per kind and level (both sides in it) plus one draw of soft contact blobs; three shader programs
(men, their shadows, blobs). Poses are read from a float texture; a change of action blends over `ARMY.fade`; `march`
keeps step within a kind; `attack` picks another variant each swing. `actT` >= 0 drives a clip by the game's clock, -1
uses the army's own. `checkArmyBudget(data)` asserts the triangle caps (`ARMY.triCaps`); `ARMY.trisBudget` (150k)
demotes the farthest men first. Lab: `tools/army_lab.html?units=600&data=synthetic`. Also in `src/army_data.js`
without three: `poseMatrices`, `armyRestCentres`, `createArmyClips`, `armyLevel`, `fitArmyBudget`. Used by: castle_wars. Limits: keep
`army.group` at the origin (positions are the scene's own); at most 65,535 slots; far men blend no bones.

I need spearmen, swordsmen and archers for that army → `kits/castle/soldiers/index.js`
```js
const data = readArmyData(await (await fetch(SOLDIER_FILES.json)).json(), await (await fetch(SOLDIER_FILES.bin)).arrayBuffer());
```
Kinds `spear`, `sword`, `archer`; hold, march, run, attack (three each), shoot, hit and three falls, in one 397 KB file.
Heads and hands are the engine's own, resampled (`tools/castle_soldiers/skin.mjs`). Numbers: `CASTLE_SOLDIERS`. Change them: edit `tools/castle_soldiers/poses.js` or `tools/castle_soldiers/gear.js`, run `node tools/castle_soldiers/bake.mjs`, look at
the sheets from `tools/castle_soldiers/preview.mjs`. Limits: life size (scale in `createArmy`); no phone timing yet.
I need a battle sim's units played on those armies → `src/army_drive.js`
```js
const drive = driveArmies([{ army: foot, data: footData }, { army: riders, data: ridersData }]);   // then once: drive.kind('spear'), drive.act('attack')
drive.begin(dt); drive.put(i, kind, side, x, y, z, heading, act, speed, actT, period, blowAt); drive.end(camera, viewportHeight);
```
Blows land when the sim says (`strikeTime`: a short clip starts late, a long one is hurried); walking and standing keep
the army's own clock. A sim's words for acts: `ARMY_DRIVE.acts`. Used by: castle_wars.

I need mounted lancers for that army → `kits/castle/soldiers/cavalry/index.js`
```js
const riders = createArmy(readArmyData(cavalryJson, cavalryBin), { max: 80, cfg: { triCaps: CASTLE_CAVALRY.triCaps }, sides, scale: 1.25 });
```
Files: `CAVALRY_FILES`. One kind, `cavalry`: the detailed horse at a walk and a gallop with a soldier up; hold, march, run (lance
couched), two attacks, hit, two falls. Its own `createArmy` (another skeleton), same shaders. Up to 3,000 triangles near.
Made by `node tools/castle_cavalry/bake.mjs` (rerun it after changing the soldier's body); sheets from
`tools/castle_cavalry/preview.mjs`. Limits: attacks are made standing; no turning in place.

I need townsfolk, a captain or a banner carrier for that army → `kits/castle/soldiers/people/index.js`
```js
const folk = createArmy(readArmyData(peopleJson, peopleBin), { max: 80, cfg: { triCaps: CASTLE_PEOPLE.officerCaps }, sides, scale: 1.25 });
```
Files: `PEOPLE_FILES`. Four kinds: `worker` and `woman` (idle, walk, carry, hammer with its `strike`, cheer, run, hit, two falls;
no arms), `captain` (great helm and plume, cloak, the soldiers' sword strokes, a rallying cheer) and `banner` (a rippling flag
that flows back at a run; a jab with the pole, a wave as its cheer). Numbers: `CASTLE_PEOPLE`. Made by
`node tools/castle_people/bake.mjs` (rerun it after changing the soldier's body or motions); sheets from
`tools/castle_people/preview.mjs`. Limits: the officers are over the soldiers' triangle caps (pass `officerCaps`); long cloth
is not solved against the ground, so the woman's dress dips into it for a few frames as she goes down.

## Motion
I need people to walk, run, sprint, stumble, fall and get up with planted feet → `src/motion.js`, `src/motion_state.js` + `kits/football/motions.js`
```js
const lib = await readMotionLibrary('players/motions.gltf', footballMotionTable(meta), { read });  // once
const player = createMotion(fig, lib);                       // per figure
setAction(player, 'run', { speed: sim.speed, heading: sim.heading });   // walk/jog/run/sprint blended by speed
const { events } = player.update(dt);
```
Used by: fg, uc. README: Football motion. Limits: the clip set is football's (CMU mocap walk/jog/run + authored
moves: hurdle, slide, catch_high, stumble, fall_*, get_up, backpedal...). For anyone who isn't a football player, add
the locomotion set below; vaults, climbs, crouch-walks and drags are the street moves. Planted knees keep at least
`MOTION.plant.minKnee` (8°) of bend, for every game.

I need to know what is wrong with a clip (skin caving in, sliding feet, a knee bent backwards, a jump, an open loop) → `src/motion_check.js`
```js
const ck = createMotionChecker(assets.skeleton, { geometry: assets.meshes.body.geometry });   // in a test or a tool, not in a game
const { fails, m } = ck.check(lib.clips.loco_walk, lib.table.clips.loco_walk);                  // fails: [] when clean
```
Every clip at once: `node scripts/motion_report.mjs`. Look at one: `tools/motion_gallery.html` (every motion on eight
outfits and seven bodies) or `node scripts/motion_strip.mjs --action move --speed 4.6 --cams side,front --out /tmp/strips`.
What it found on 2026-12-23: docs/MOTION_CHECK.md.

I need football players to stop, plant, cut, backpedal fast or hold a ready base, a passer to throw from the platform he is on, a receiver to finish a catch, eyes on the ball, or feet that step round instead of dragging when they turn → `kits/football/motion/work.js`, `kits/football/gaze.js`, `kits/football/steps.js`
```js
const lib2 = withFootballWork(lib, assets.skeleton, { bakeInto, keyedClip, mirrorKeyed });   // src/motion_bake.js, src/motion_author.js; baked at load, motions.gltf unchanged
setAction(player, 'plant_l');                                 // a hard cut to his left off the right foot; plant_r; brake; each with a _carry (ball tucked)
setAction(player, 'backpedal_run', { speed: 4 });             // also ready, chop_feet, drive_out, set_slide_left/right, set_step_up
setAction(player, 'throw_set');                               // also throw_back, throw_run, throw_across, throw_open: the ball leaves within 0.15 s
setAction(player, 'toe_tap_l');                               // the sideline on his left; toe_tap_r, catch_turn_l/r; qb_set, qb_slide_left/right, qb_step_up, qb_roll
const gaze = createGaze(fig.skeleton); gaze.release(); player.update(dt); gaze.look(ball, dt);   // head and neck, within a neck's reach
const steps = createQuickSteps(fig.skeleton, { twoBoneIK }); steps.release(); player.update(dt); steps.step(player.feet, dt);   // twoBoneIK: src/motion.js; release every frame; lying down he does not step
```
Used by: nothing yet (fg next). Limits: authored, not captured; in place (the game moves the root); the carries tuck the ball lower than `carry` does, so draw it at the hand.

## Locomotion for anyone
I need people to stand, walk, jog, run and sprint like people → `src/gaits.js`; each role with its own walk → `src/gait_styles.js`
```js
const lib2 = withGaitStyles(withGaits(lib, assets.skeleton), assets.skeleton);   // any library; bakes in about 0.1 s. Add it last: it takes over stand, walk, run, move
setAction(player, 'move', { speed: sim.speed, heading });       // stroll 0.7 → walk 1.35 → brisk 1.95 → jog 2.7 → run 4.2 → sprint 7 m/s
setAction(player, walkFor('waiter'), { speed, phase: personPhase(id) });          // out of step with everyone else; soldiers share a phase
```
Styles: `march`, `stroll` (hands behind the back), `tray_walk`, `tired`, `hurry`, `old`, `drunk`, `limp`, `sneak`. Look:
`tools/motion_gallery.html?action=march&outfit=officer`. A set of your own: `bakeInto(lib, skeleton, defs, actions)` (`src/motion_bake.js`) bakes clips in and closes their loops. Limits: generated, not captured; the game moves the root and
turns it; a style has one natural speed (playback stretches from about 0.5 to 1.5 times it).

## Football turf
I need turf thrown up by a cut, snow or water kicked up by a stride, or a dent where a body lands → `kits/football/turf_fx.js`
```js
const turf = createTurfFx({ surface: 'grass' });                              // 'grass' | 'turf' (rubber crumb) | 'wet' | 'snow'
turf.cut(x, z, { dx, dz, power }); turf.stride(x, z, { dx, dz, power }); turf.land(x, z, { dx, dz, power, dent });
turf.update(dt); turf.setQuality(0.5);                                        // once a frame; 0: nothing new (marks fade on their own; clear() drops them)
```
Like the rest of the kit it holds no three.js: the game draws the two pools, `turf.bits` and `turf.marks`, itself:
```js
// once per pool k: an InstancedBufferGeometry of TURF_QUAD, vec4 attributes pool.fields over one InstancedInterleavedBuffer(pool.array, pool.stride)
const m = new THREE.ShaderMaterial({ vertexShader: TURF_SHADERS[k].vertex, fragmentShader: TURF_SHADERS[k].fragment, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
m.uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...turf.uniforms[k] };   // spread, never merge: a copied uTime stands still
mesh.frustumCulled = false; mesh.renderOrder = k === 'marks' ? 1 : 5;                        // its bounds are one quad's; polygonOffset on the marks
// every frame after turf.update(dt), a clear() and a shift() included:
mesh.visible = pool.visible; geometry.instanceCount = pool.count; mesh.position.set(turf.offset.x, 0, turf.offset.z);
if (pool.version !== sent) { sent = pool.version; buffer.addUpdateRange(pool.range.start, pool.range.count); buffer.needsUpdate = true; pool.sent(); }
```
football_game's `src/client/game/next/turf_mesh.ts` is this, whole.
Used by: fg (in progress). Limits: a flat field at y = 0; colours are unlit (`setLight` dims them for night). Numbers in `TURF_FX`. For battle-sized dust,
stone and water use `src/beast_fx.js`.

## Football contact
I need a tackle, a big hit, a man dragged by a runner, a gang tackle, a pile or two linemen locked up → `kits/football/contact.js` (clips: `motion/contact.js`, `motion/contact_tackles.js`)
```js
const pc = pairedContact('tackle', tackler, carrier, { speed, meta, hit: true });  // or 'truck' | 'broken' | 'block' | 'drag' (a loop)
const at = placeAt(pc, t);                                                         // each root this frame; play pc.a.action, pc.b.action
const second = joinContact(pc, him, { meta }) ?? pileContact(pc, him, { meta });   // { action, delay, duration, place(t), rest() }
```
Paired blocks (hands inside, planted feet): `pairedContact('block', a, b, { drive | shed: 'l' | 'r' | pancake })` in `kits/football/contact.js`, clips in `kits/football/motion/contact_blocks.js` (sustained drive that travels, shed to either side, pancake). README: Football motion, Contact.
Used by: fg. README: Football motion. Limits: football bodies and falls; one rider per side of a tackle, and none on a big hit (he can land on the pile).

The older set → `src/locomotion.js` (`withLocomotion`): football's captured walk, jog and run with the shoulders settled.
Hands swing across the belly and he leans like a ball carrier, so use the gaits above for anyone else; football keeps its own.

## Street moves
I need a vault over a low wall, a crouch-walk, a slide into cover, dragging a body backwards, or a hit that knocks someone down → `src/moves.js`
```js
const lib3 = withMoves(lib, assets.skeleton);                // adds locomotion and takedowns too, if missing
setAction(player, 'vault');                                  // walls up to MOVES.vaultMax (0.6 m); then 'move'
setAction(player, 'crouch_walk', { speed: 0.7 });            // also 'crouch' (still), 'slide_cover' (ends crouched)
setAction(player, 'drag_back', { speed: 0.67 });             // the drag, stepping back at the game's speed
setAction(player, hitReaction(shooter, victim, { hard: true }));   // a stumble, or a fall away from the hit
const c = wallClimb(2.2);                                     // { action: 'climb_220', duration, forward, up, then: 'stand' }
```
Used by: nothing yet (uc adopts it in U3). README: Street moves. Limits: built from football clips (hurdle, stance2,
drive, slide, get-ups, stumbles, falls), so the vault is a hurdle (no hand on the wall) and the crouch-walk is a
lineman's drive under a hunched stance; the game moves the root (the clips are in place). The climb is keyed and
baked for `MOVES.climb.heights` (1.4, 1.8, 2.2, 2.6 m; a wall within 0.2 m of one uses it): the root stays at the wall's
foot while it plays, then the game moves it `forward` and `up` (`wallClimb`). `wallMove(h)` says vault, climb or neither.

## Takedowns
I need a tackle/knockout from behind or the front, dragging or carrying a body, changing outfits, hiding a body → `src/takedowns.js`
```js
const lib2 = withTakedowns(lib, assets.skeleton);            // adds the set to any motion library, baked at runtime
const td = takedown(attacker, victim);                        // -> { kind, a, b }: play a.action / b.action at a / b
const p = pairPlace('drag', victim);                          // held pairs: drag/dragged, carry/carried
setAction(me, 'hide_body');                                   // also change_outfit, untie
const no = takedown(attacker, victim, { kind: 'takedown_broken' });   // the tackle fails: they wrestle, he shoves you off
const back = brokenReel(progress);                            // m he has been thrown back so far: your game moves him
```
Used by: uc. README: Takedowns. Limits: no weapons in the clips; victims fall forward or backward only; the broken tackle is face to face only.

## Hands with real fingers
I need fingers that grip, point, hold a cup, a spoon, a cigar or a rifle, seen up close → `src/hands.js` (opt-in; near level only)
```js
const hands = addHands(fig);                                    // the body's own skin over 15 joints a hand; no download, no new mesh
hands.grip('right', 'cup');                                     // GRIP_NAMES; null: the motion's own open-to-fist curl
const h = hands.hold('right', 'cup'); mug.position.copy(h.position); mug.quaternion.copy(h.quaternion); hands.bone('right').add(mug);
```
The motion player moves the fingers after each clip. Limits: about 45 ms a body shape in node on a desktop core, so add them
while loading or when someone first comes near, not mid-frame; the far levels keep the simple hand.

## Things people do (acts)
I need someone to cook, eat, drink, play cards, salute, write, telephone, open a door, climb, kneel, talk, shrug, ride, drive, or stop and turn, with hands that hold and touch things → `src/acts.js`, with the sets in `src/acts_kitchen.js`, `src/acts_table.js`, `src/acts_duty.js`, `src/acts_climb.js`, `src/acts_everyday.js`, `src/acts_ride.js`, `src/acts_step.js`
```js
import { actLoader, withActs, KITCHEN_ACTS, TABLE_ACTS, DUTY_ACTS, CLIMB_ACTS, EVERYDAY_ACTS, RIDE_ACTS, STEP_ACTS } from '3d-engine';
const lib2 = withActs(lib, figure.skeleton, KITCHEN_ACTS);      // all at once, while loading (about 5 ms an act in node)
const L = actLoader(lib, figure.skeleton, TABLE_ACTS);          // or a few ms a frame: L.step(4); players use L.lib
setAction(m, 'stir', { target: [0.1, 1.02, 0.5] });             // in, then on and on; the hands work over the target (35 cm at most)
setAction(m, 'stir_out');                                       // and out, back to the stand; `carry_pot_move` walks with it
```
Each act names its `grips`, what is `held` (and its `roll`: degrees to turn it about its own handle), its `events`, and for a climb where it ends (`goes`) or how fast it travels (`pace`):
your game moves the root (and turns it by `turns` degrees). Riders and drivers sit on an anchor: see the top of
`src/acts_ride.js`. Write your own: a few key poses, with `tool()` to put a spoon's tip or a knife's edge on a point and
`touch()` to lay a palm on one. Fingers need `addHands` (Hands with real fingers). Stand-in props: `tools/motion_props.js`.
Limits: made for the average body (the hands follow a target on others); a door or an oven follows
the hand only if your game turns it.

## Two people together (pairs)
I need two people to shake hands, one to hand the other an envelope, one to help a hurt man walk, or a guard to walk a prisoner → `src/acts_pair.js`
```js
import { withActs, PAIR_ACTS, pairAt } from '3d-engine';
const p = pairAt('handshake', { x, z, heading });              // also 'hand_over', 'help_along', 'escort' -> { a, b, walk }
setAction(mA, p.a.action); setAction(mB, p.b.action);          // on the same frame, each at his { x, z, heading }
setAction(mA, 'escort', { speed: 1, phase: 0 });               // the walking pairs come with the gait styles: same speed, same phase, both
```
Events: `clasp`, `given`, `taken` (give the envelope to the other hand then). Limits: made for two average bodies; the walking pairs
hold together only while both keep the pair's place, speed and phase, on level ground.

## An arm in a sling
I need a hurt person with his arm in a sling, standing, walking or running → `src/arm_sling.js`
```js
const sling = wearSling(fig, { side: 'left' });               // the cloth and its strap, over any outfit
sling.hold();                                                  // each frame after motion.update(): the arm into the sling
sling.hold(false);                                             // lets the arm go for a clip that needs it (a climb)
```
Used by: uc. Limits: stiff cloth; fitted to the engine's own bodies near average build.

## Cloth that swings
I need loose hems and sleeves that lag and settle → `src/cloth.js`
```js
const sim = createClothSim(gearMesh, pins, bodyMesh);         // pins: Float32Array per vertex, 0 free .. 1 pinned
sim.step(dt);                                                  // each frame, after the pose and matrices update
sim.cost;                                                      // ms the last step took
```
Used by: the close-up lab. Limits: CPU per vertex, so near detail only; uniforms don't use it.

## Portraits
I need a headshot on a canvas (roster cards, dialogue) → `src/portrait.js`
```js
const studio = createPortraitStudio(assets, { outfit: footballPortraitOutfit, bodySpec });   // one WebGL context
const canvas = studio.render(face, { size: 'card', scale: 2, helmet: false });
cache.put(portraitKey(face, opts), canvas);
```
Used by: fg. README: Faces. Limits: football outfits; pass your own outfit function for others.

---

## Towns and walls
I need a whole town (roads, sidewalks, lots, buildings, perimeter and retaining walls with gates) → `src/town_plan.js` (pure), `src/towns.js` (three)
```js
useKit(kit1924);
const spec = await (await fetch(kit1924.presets.url + 'boomtown.json')).json();   // the walled 1924 Boomtown
const plan = planTown(spec, { library });   // footprints, doors, walkable rects, road graph, walls, issues
const town = buildTown(spec, materials, seed, { device: 'phone', library });
scene.add(town.group); town.update({ x: cam.x, z: cam.z });   // LOD: far buildings become boxes
```
Objects: `registerObjectKinds({ crate: { footprint: [w, d], height, solid, build?(THREE) } })` (the 1924 kit registers its
props, the street kit its street props); `buildTown` draws objects whose kind has `build`, the game draws the rest
from `plan.objects`.
Used by: wb (its own older copy), uc (local `undercover/src/town/town_plan.js` and `undercover/src/render/town3d.js`, to be replaced in U3).
README: Towns, Town designer. Limits: walls are plain boxes (dress them with the 1924 props: barbed_wire, sandbag_wall, checkpoint_barrier);
props and parked vehicles go in the spec's `objects` and block walking (see Walk grid); the sky is the street kit's .hdr (`STREET_TEXTURES.sky`).
Phone budget 90k triangles for the town.

## Walk grid
I need where people can stand and an A* route on foot through a town → `src/town_walk.js`
```js
const grid = townWalkGrid(plan);                               // { cell, w, h, blocked } at TOWN_WALK.res m
const path = townFindPath(grid, { x: 3, z: 4 }, { x: 40, z: 12 });   // [{x, z}] corners, or null
townWalkable(grid, x, z); townNearestWalkable(grid, x, z);
townSurfaceY(grid, x, z);   // the ground's height there: 0 on a road, one curb up on sidewalks, open lots and building floors. Stand people, bodies and dropped items at this (ease at a curb)
```
Solid things → `src/town_dress.js`: market stalls, the plaza monument, yard fences (gates open) and every solid object
the town spec places (`objects: [{ kind, at: [x, z], heading }]`: a kit's props, a parked vehicle kind) block by their
own footprints; decoration (a wine glass, wire on a wall top, a manhole cover) doesn't. At run time:
```js
const cells = blockSolids(grid, [{ type: 'truck', shape: 'rect', x, z, w: 2, d: 5.6, heading }]);  // later: for (const k of cells) grid.blocked[k] = 0
townSolids(plan);                                    // everything the grid blocks besides footprints and walls
```
Park trees block round their trunks (people walk under the crowns). Used by: nobody yet (uc has its own). Limits: one
level. Inside a room, `room.walk.grid` (Interiors); `blockSolids` works on either grid.

## Buildings
I need a building from a spec (floors, roof, real window openings, storefront, sign, door, interior kind) → `src/buildings.js`
```js
const { ok, errors } = validate(spec);
const b = buildBuilding(spec, materials, lotSeed);
b.group.position.set(x, 0, z); scene.add(b.group);
b.footprint; b.door; b.signAnchor; b.interior;   // obstacle rect, door thing, where to letter the sign, buildInterior args
```
Used by: wb (via towns). README: Buildings. Limits: no walk-inside floors in the shell itself; use the interior.

## Rooms built like rooms
I need a room with thick walls, framed windows and doors, mouldings, panelling, curtains and a beamed or coffered ceiling → `src/room_shell.js` + `kits/street_1924/rooms/`
```js
const shell = roomShell({ w: 10, d: 7, h: 3.4, doors, windows, style: { panel: 1, ceiling: 'coffer' } });   // { geometry: { slot: BufferGeometry }, atlas, openings }
const finish = finishesFor('dining');                          // slot -> surface and colour: dining quarters kitchen hall tribunal jail barracks telegraph saloon
const material = roomMaterial(THREE, finish.wall, maps);       // maps: { c, n, r } from surfaceTexture(THREE, image, 'wallpaper', 'c')
```
Same frame and wall names as `buildInterior`, so a shell can stand round its furniture and walk grid. About 8 draws and 1,000 to 11,000 triangles.
Surfaces (16, about 1.1 MB, drawn by `tools/surfaces/make_surfaces.py`): parquet, boards, cement tiles, terracotta, flagstones, plaster, wallpaper, mahogany, painted wood, tin ceiling, marble, white tiles.
Limits: square rooms; curtains and doors don't move.

I need a room lit softly (daylight at the windows, shadows under the furniture, warm lamps) for one texture read a pixel → `src/room_light.js` + `tools/bake/`
```js
const light = roomLight(json, image, way);                     // what tools/bake/bake.mjs wrote for this room: about 12 KB
litByMap(wallMaterial, light); litByAir(tableMaterial, light); // the shell's flat slots / anything standing in the room
light.place(group);                                            // when the room is moved; light.lamps and light.sky turn the evening on
```
Limits: baked by hand when the furniture moves (needs gcc and Python); people are not lit by it.

## Stairs and more than one floor
I need stairs people really climb, and rooms above rooms → `src/floors.js`
```js
const H = createFloors({ bounds, floors: [{ y: 0, open }, { y: 5, open }], ramps: S.ramps });   // open: (x, z) => can you stand there
H.walk(me, dx, dz);                                            // me: { x, y, z }; slides along walls, goes up and down with the steps
const way = H.path(from, to);                                  // corners { x, y, z }, over the stairs when it has to
```
I need the staircase itself → `src/staircase.js`
```js
const S = staircase({ rise: 5, width: 1.3, turn: 'left' });    // { geometry: { tread riser string rail baluster newel carpet rod under }, ramps, plan, size }
```
A dog-leg with a half landing, or `straight: true`; banisters on the sides you name, level ones for a gallery. About 15,000 triangles.
Limits: right angles only; `floors.js` paths are worked out in about 20 ms across a big house, so ask once, not every frame.

## Interiors
I need a furnished room of a kind (shop, diner, bar, office, home, church, workshop, tribunal, jail_cell, kitchen, dining, balcony) → `src/interiors.js` + `kits/1924/interiors.js`
Undercover's five rooms (tribunal, jail_cell with the warden's office, kitchen, dining, balcony) are finished scenes:
each has a hiding place (a wardrobe, or a folding screen with room behind it: a `hide_<name>` spot, verb `hide`; furniture
verbs offer Hide), its stations (judge, clerk, accused, warden, guard, cook, server) and era pieces (colours, desks,
filing cabinet, pantry, sink, crates, candelabra, drinks trolley), all solid. Preview: `tools/asset_lab.html?item=finished_rooms`.
```js
const room = buildInterior('dining', { w: 8, d: 10, h: 3.4, fireplace: true }, materials, seed);
scene.add(room.group);
step(agents, dt, room.bounds[0]);         // walkable floor rect for nav
room.door; room.spots; room.furniture;    // entrance, named spots for people (with verbs), furniture boxes
```
Walk inside → `src/interior_walk.js`: `room.walk` is the floor, door gap, walls and solid furniture as a walk grid.
```js
const path = townFindPath(room.walk.grid, me, spot);   // round the furniture; the town's route functions work on it
const out = interiorExit(room.walk, me);              // through the door gap to the outside step
const p = collideCircle(me, 0.3, room.walk.walls);    // wall_cam.js: walls stop a body, the gap doesn't
```
Frame it on a phone → `src/room_camera.js`
```js
const fit = roomCameraFit(room.size, { aspect: w / h, fovDeg: camera.fov });   // every corner on screen, portrait or landscape
camera.position.set(fit.pos.x, fit.pos.y, fit.pos.z); camera.lookAt(fit.look.x, fit.look.y, fit.look.z);
const { w: rw, d: rd } = phoneRoomShape(80, { aspect: 430 / 932 });           // a room shape that fills a portrait phone
```
Used by: wb; uc keeps its local `undercover/src/render/interiors.js` (U3 deletes it). README: Interiors. Limits: the
walk grid is one floor (stairs are solid); a portrait phone is filled both ways only by rooms about 2.7 times deeper
than wide (`phoneRoomShape`), otherwise the fit fills the room's limiting side (85 %+) and leaves bands.

## Props (1924)
I need small period props, or an occupied town's checkpoint pieces → `kits/1924/props.js`
```js
const pot = buildProp(THREE, 'soup_pot');  // stash_crate closet bushes soup_pot wine_glass rifle pistol cell_key frying_pan poison_vial firecracker
const gate = buildProp(THREE, 'checkpoint_barrier', { colors: { stripe: '#23324a' } });   // sandbag_wall checkpoint_barrier sentry_box flagpole barbed_wire
pot.userData.prop.footprint;                // { w, d, h } m
disposeProp(pot);
```
Used by: uc keeps its local `undercover/src/render/props3d.js` (U3 adopts these). README: 1924 props. Limits: 3 draws, 400 triangles
each; street props are in the street kit (below); barbed wire is a 2 m run: repeat it along a wall
top at the wall's height; the flag is a flat two-band board (no cloth); flat-shaded materials. Preview:
`tools/asset_lab.html?item=occupied_town`.

## The detailed horse, a carriage and a cart
I need a horse that holds up close (standing, walking, trotting, cantering), ridden or driven, or a horse-drawn carriage or cart → `kits/street_1924/fine_horse.js`, `fine_carriage.js`
```js
const model = await loadFineHorse(T, { gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });   // T = { THREE, SkeletonUtils }; once
const h = makeFineHorse(T, model, { coat: 'chestnut', tack: 'saddle' }); scene.add(h.root);          // coats: Object.keys(FINE_HORSE.coats)
h.update(dt, speed, distance); h.seat;                                    // m/s, metres to the camera; the rider's hips (and h.pin('saddle_stirrup_L'))
const c = makeFineCarriage(T, props, model, { kind: 'victoria', coat: 'black' });   // or 'farm_cart'; props: baked prop sets with 'carriage' loaded
c.update(dt, { speed, steer, distance, hands: { l, r } }); c.seats;       // wheels, steering, reins; the driver's seat first
```
Same interface as the low-poly `horse.js` (`root`, `bit`, `seat`, `gait`, `update`, `dispose`), so a game can swap it in. About 18,000
triangles near, 5,000 middle, 2,000 far, three draws, 0.9 MB on a phone. Used by: nobody yet (uc next). Limits: riders and
drivers need MO's seated poses; one horse to a carriage; manes and tails move with the bones, not the wind.

## Baked prop sets
I need detailed furniture, tools or clutter that hold up close and stay cheap: many items on one texture sheet, three detail levels each → `src/prop_sets.js` (the loader), with a kit's items as data; make more with `tools/base_1920s/README.md`
```js
const props = createPropSets(sets, { base, gltf: gltfMeshopt, texture: textureBitmap, phone: PHONE });   // a kit's sets and its assets folder
await props.load('kitchen'); await props.warm(renderer, scene, camera);
const stove = props.make('iron_range'); scene.add(stove);      // front +z; swaps detail with distance by itself
stove.userData.prop.spots;                                     // [{ verb, at: [x, y, z], face: degrees }]: where people use it
const cups = props.many('tin_cup', [{ x: 1, y: 0.9, z: 2 }]);  // copies in one draw
S.add({ id: 'kitchen_fine', x, z, near: 4, levels: [props.fineSheet('kitchen', renderer)] });   // full-size textures up close (src/stream.js)
```
The 1920s items: `street1924Kit.base` (`kits/street_1924/base/`: `sets`, `assets`), each set loaded only when asked for; see them all with
`tools/gallery/lists/base_pieces.js`. Set `tribunal`: judge_bench judge_chair witness_stand courtroom_bench gavel_block flag_on_stand
law_books brass_scales office_typewriter filing_cabinet clerk_desk. Set `jail`: cell_bunk enamel_bucket cell_door (leaf swings) key_rack
warden_desk swivel_chair wall_shackles oil_lantern warden_ledger wooden_stool tin_plate_cup. Set `telegraph`: telegraph_key telegraph_sounder
wet_cells switchboard candlestick_phone pigeonhole_cabinet wall_clock operator_desk tape_reel desk_lamp. Set `card_room`: card_table bentwood_chair chip_stacks
card_hand bar_counter bar_stool bottle_row billiard_table cue_rack upright_piano spittoon. Set `barracks_small`: army_boots kit_bag tin_plates
boot_brush_box lantern bugle folded_blankets field_drum water_pail. Set `church`: church_pew church_altar confessional church_pulpit baptismal_font votive_stand bell_frame (bell swings). Set `civic`: bank_counter vault_door (leaf swings) platen_press type_case barber_chair barber_mirror. Set `civic_street`: cigar_bench shoeshine_stand stone_fountain poster_column. Used by: nobody yet (uc next). Limits: metal needs `scene.environment` or it goes black; one tint
an item; `gltfMeshopt` and `textureBitmap` are request code (src/asset_urls.js), a game that ships none passes its own.

## A gallery to look at what was built
I need a page where someone scrolls a list, taps a thing, turns it and zooms in (props, outfits, motions, rooms) → `tools/gallery/` (`README.md` there)
A list module exports `items`, each with a `build` run only when it is opened; `tools/gallery/build.mjs` makes the small pictures and
a folder of split files to publish. Example: `tools/gallery/lists/engine_1924.js`. Limits: one item live at a time.

## Street props, surfaces and sky (1924 streets)
I need real street props (barrels, drum, barrel stove, crates, hand truck, ladder, stool, bench, street lamp, trash cans, manhole cover), PBR street and wall surfaces, or a sky → `kits/street_1924/` (opt-in kit, ~16 MB: `--kits=1924,street_1924`)
Textured town ground: `buildTown(spec, materials, seed, { uvMetres: { road_dirt: 4, walk_plank: 2, ... } })` gives the listed ground slots world-metre UVs (one tile per N m), so a game can pass the street kit's PBR materials for those slots (a material per slot in `materials`). Unlisted slots and the flat-colour default are unchanged. Building slots already have metre UVs.
```js
const lamp = await loadStreetProp(THREE, 'street_lamp', { gltf: gltfUrl, phone: PHONE });   // gltfUrl from asset_urls.js
lamp.position.set(x, 0, z); scene.add(lamp); lamp.userData.prop;   // { name, footprint: { w, d, h }, solid }
const brick = await streetMaterial(THREE, 'red_brick_03', { texture: textureUrl, phone: PHONE, repeat: [4, 2] });
STREET_TEXTURES.sky;                                                  // an .hdr for RGBELoader + PMREM
```
Used by: nobody yet (moved from world_builder 2026-12-21; wb still has its own copy). Limits: Poly Haven CC0 models
with 1k textures (phone copies 256 px; surfaces 512 px); 600 to 33,000 triangles each, so instance them and keep them
near the camera on a phone. Credits in `kits/street_1924/CREDITS.md`.

## Weathered surfaces
I need streets and walls that don't look tiled or brand new → `src/weather.js`
```js
weathered(material);                                           // patches of light and dark over the whole town, dirt at the foot of walls
weathered(wall, { grime: 0.5, low: 1.4 });
```
Costs two more reads of the surface's own picture. Drawn grounds to use it on (`DRAWN_SURFACES` in the street kit): `earth`, `grass`, `cobbles`,
`stone_slabs`, `stucco_old`, in the phone size, made by `tools/surfaces/make_ground.py`. Limits: needs a map; the ground is taken to be level.

## Things to hold
I need the ladle, glass, cards, cigar or pen an act asks for → `kits/street_1924/held.js`: `heldThing(THREE, shapePen(1), 'ladle')`, 21 of them, in the
frame `fig.hands.hold()` gives. Names are the acts' own `held` names; a name with no drawing gives null.

## Building sides and backs
I need a building that isn't a bare box once you walk round it → `kits/street_1924/facades.js`
```js
const pen = shapePen(seed); dressFacade(pen, built, spec); const { solid, glass } = pen.shapes(THREE);   // built: buildBuilding()'s result
```
Windows with frames, sills and shutters on the sides and back, a stone base, corner stones, clay-tile eaves, rain pipes, lanterns at the door. 6,000 to 9,000 triangles for an ordinary building, up to 23,000 for a big hall; two draws.

## Market stalls
I need a market square that isn't boxes → `kits/street_1924/market.js`
```js
const m = marketStalls(THREE, { mergeGeometries }, townDressing(plan).flatMap((d) => d.stalls), { y: 0.1 }); scene.add(m.group);   // two draws for the whole square
```
Plank counters, sagging striped awnings, crates and baskets of fruit, sacks, a scale. Same footprint as `buildTown`'s plain stalls: hide those (materials `stall`, `stall_roof`).
About 14,000 triangles a stall; the wood takes any plank surface (`m.wood`).

## Furnished 1920s rooms
I need the rooms `buildInterior` lays out to look lived in: real wood, bedding, silver, books, bottles → `kits/street_1924/rooms/furniture.js`
```js
const pen = shapePen(7); furnishRoom(pen, 'tribunal', room); hangPictures(pen, room.size, { pictures, rugs }); const geometry = pen.shapes(THREE);   // one per material, about 8 draws
```
40 kinds of furniture on the layout's own footprints (walking and hiding don't change), 15,000 to 95,000 triangles a room, plus painted portraits, landscapes, a map,
notices and a woven rug. A `home` with `variant: 'full'` also gets a wardrobe to hide in, dresser, washstand, bookshelf and armchair. `FURNITURE_SLOTS` names each slot's surface. `furnishSteps` does it a piece at a time for a streamer; `skip` leaves a kind out where a baked piece stands.

## Drawing things in code
I need a detailed object without a model file → `src/shape_pen.js`: `shapePen()` draws boards with rounded edges, turned legs, rods, cushions and cloth, with texture
coordinates in metres and the grain along each board. Merged per material.

## Furniture
I need modern furniture with states (on, dirty, broken, fire, water) → `src/furniture.js` + `kits/modern/`
```js
useKit(modernKit);
const sofa = buildFurniture('sofa_3', { color: '#556', device: 'phone' });
sofa.applyMatrix4(furnitureTransform(footprint, x, z, rot)); furnitureState(sofa, { dirty: true });
```
Used by: lot preview. README: module table. Limits: a hundred contemporary pieces; no 1924 furniture recipes (1924
rooms use the interiors toolkit).

## Lots you build on
I need Sims-style building (walls, doors, windows, floors, rooms, stairs, roofs) with walls up/cutaway/down → `src/lot.js`, `src/lot_view.js`, `src/lot_materials.js`
```js
configureLot(modernKit.lot.settings);
let lot = addWall(emptyLot({ w: 30, d: 20 }), 0, 0, 0, 8, 0);   // (lot, level, x0, z0, x1, z1): a new lot; throws LotError
const view = createLotView(lot, { materials: createLotMaterials({ finishes: modernKit.lot.finishes }), device: 'phone' });
view.setWalls('cutaway'); view.update(camera, dt);
const nav = createNav(lot, objects);                       // 0.5 m walk grid and A* across levels
```
Used by: lot preview. README: module table. Limits: modern finishes only.

## Vehicles
I need cars, trucks or a horse cart that drive, queue in traffic and take passengers → `src/vehicles.js` + `kits/1924/vehicles.js`
```js
const car = makeVehicle({ x: 0, z: 0, heading: 0, kind: 'truck' });
board(car, me, true); driveTo(car, 40, 12);
stepVehicles(vehicles, dt, { bounds, obstacles: buildingRects, agents: people });
mesh.position.set(car.x, car.y, car.z); mesh.rotation.y = car.heading;
```
Meshes and horses → `kits/street_1924/vehicles3d.js`, `kits/street_1924/horse.js`
```js
const m = makeVehicleMesh(T, car.type, { color: car.color });   // T = { THREE, mergeGeometries }; 'car' | 'truck' | 'cart'
for (const w of m.userData.wheels) w.rotation.x = wheelSpin(car, dt); for (const w of m.userData.front) w.rotation.y = steerAngle(car);
const model = prepareHorse(T, await gltfUrl(HORSE.url));         // T also needs SkeletonUtils, mergeVertices
const h = makeHorse(T, model, { color: 'bay', tack: 'harness' }); h.root.position.z = CARS.cart.horseAt - model.centre; m.add(h.root);
h.update(dt, car.speed);                                          // idle / walk / trot from the ground speed
```
Used by: wb (physics; its own copy of the meshes). README: Vehicles. Limits: the truck mesh is ~30k triangles (spoked
wheels), so keep few near the camera on a phone; a saddled horse (`tack: 'saddle'`) gives a `seat` anchor for a rider,
but there is no seated-rider pose for figures yet; the horse is low-poly (Quaternius) with walk, trot and idle only.

## Planes, airfields and sky
I need a plane to fly or look at, an airfield, clouds, balloons, rings to fly through, or a camera for something that flies → `kits/aviation/` (`--kits=aviation`)
```js
const plane = toyPlane({ body: '#2f6fde' }); scene.add(plane.group);   // faces +z; on its wheels PLANE.gear above the ground
plane.update(dt, { rpm: 1, aileron: 0, elevator: 0, rudder: 0 });       // -1..1: right, nose up and right are positive
plane.inside(true); plane.dash({ speed, alt, pitch, roll, heading, rpm });   // first person: no pilot, dials that read (km/h, m, radians)
const field = airfield({ at: { x: 0, y: 6, z: 0 }, paint: '#2f6fde' }); scene.add(field.group); field.update(t);   // runway along z; field.solids to crash into
const sky = paintedSky(); scene.add(sky.mesh); const clouds = toyClouds({ seed: 3 }); scene.add(clouds.group); sky.update(camera); clouds.update(dt, camera);
scene.add(toyBalloon()); scene.add(skyRing()); throughRing(from, to, centre, heading);   // true when that step went through
const cam = createFlightCamera(); cam.set('cockpit'); const v = cam.update(dt, { x, y, z, f, u, speed }, floorY);   // 'cockpit' | 'behind' | 'above' -> { pos, look, up, fov }
```
Used by: flight_simulator (built for it). Numbers in `kits/aviation/config.js`. Limits: one plane shape (about 11,000 triangles, one detail level, so keep
full planes few); no flight physics here (the game's sim owns them); clouds are solid from inside; the runway needs level ground.

## Ladders
I need climbing onto a roof and back → `src/ladders.js`
```js
const ladder = makeLadder({ x: 4, z: 2, base: 0, top: 6, facing: 0, topBounds: roof });
climb(me, ladder); stepClimbers(agents, dt);
const p = climbPhase(me);    // { dir, stage, t, height, rung } for the animation
```
Used by: wb. README: Ladders. Limits: ladders only; for walls see street moves (`wallClimb`).

## Fireplace and flame
I need torches, braziers, fire-jet traps or a fireplace with a flickering room light → `src/flame.js`, `kits/1924/fireplace.js`
```js
const f = flame('torch', { seed: 3 }); scene.add(f);         // 'burst' | 'torch' | 'brazier'
updateFlames(t, dt, renderer);                                // once per frame for all flames
const fp = buildFireplace(THREE, flames, { h: 3 });           // flames = import * as flames from flame.js
```
Used by: tr (built for it); 1924 kitchen and dining rooms record a fireplace piece. README: 1924 props. Limits: one
real light per fireplace; the rest are glow only.

## Liquid
I need water or lava pools → `src/liquid.js`
```js
const pool = liquidSurface('water', { len: 6, wid: 3, seed: 1, renderer });  // or 'lava'
pool.position.set(x, floorY, z); scene.add(pool);
updateLiquids(t);                                                             // once per frame
disposeLiquids();
```
Used by: tr (built for it). Limits: flat rectangles; no rivers or waterfalls.

## Land and woods
I need open country from a height grid (hills, cliffs, dunes), and woods that turn see-through round units →
`src/land.js` (its material is `src/land_ground.js`), `src/toy_trees.js`
```js
const grid = { n, cell, size, h };                                    // Float32Array(n*n) heights, rows from -z to +z, each -x to +x, centred on 0,0
const land = createLand(grid, { sand, path, config: { waterLevel: -1.2 } });  scene.add(land.group);   // land.height(x, z), land.slope(x, z)
const trees = createToyTrees(plantForest(grid, forest, { seed: 3, keepOut: [{ x: 0, z: 0, r: 60 }] }), { seed: 3 });  scene.add(trees.group);
land.update(camera); trees.update(camera, { x, z, r: 12 }, near, dt);   // each frame; near: Float32Array [x, z, radius, ...]
land.setHeights(rect); land.setKinds(rect);   // after digging or painting the grid in place
```
See it: `node tools/land_lab/shot.mjs game,cliff,woods --out <folder>`. Used by: castle_wars (built for it). Limits: one height per spot (no
overhangs or caves); `height()` is for walkable ground, cliff faces are pushed in and out a little when drawn; first versions, looks still being worked on.

## Water of any shape
I need a lake, a winding river or a moat round any wall on open ground, with real depth and a shore → `src/shore_water.js`
```js
const water = createShoreWater(grid, [                       // the same grid as createLand; [] is fine
  { kind: 'lake', level: -1.2, x: -92, z: 8 },               // floods what is joined to x,z under level
  { kind: 'river', points: [{ x: 6, z: -126, level: -0.25, w: 7 }, { x: -86, z: -4, level: -1.2, w: 13 }] },
  { kind: 'ring', x: 0, z: 0, r0: 32, r1: 42, level: 3.6 },  // or { kind: 'ring', points, w, level }
], { seed: 3, renderer });
scene.add(water.group);
water.update(t);                                             // once a frame: one uniform
water.isWater(x, z); water.depth(x, z); water.level(x, z);   // level is null on dry land
water.setHeights({ x0, z0, x1, z1 }); water.setBodies(bodies);   // after digging grid.h (metres)
```
A river or moat also fills ground under its level up to 8 m past its width (`spill`).
Used by: castle_wars (built for it). Limits: one level per lake or moat, no waterfalls, wakes or splashes; the ground mesh cuts the shore, so a coarse
grid gives an angular one; `setHeights` floods and rebuilds the whole mesh (fine for a dig, not every frame).

## Game pickups and set pieces
I need gems, dust or embers, a boomerang, a whip anchor and rope, a stepping stone that matches its collision slab →
`src/gems.js`, `src/motes.js`, `src/boomerang.js`, `src/whip_rope.js`, `src/stepping_stone.js`
```js
scene.add(gemMesh('ruby_shard', { seed: 2 }));  updateGems(t, camera);
scene.add(motesEmitter('embers', { seed: 1 }));  updateMotes(t, renderer);
scene.add(steppingStone(slab, { seed: 4 }));
```
Used by: tr (built for it). Preview: `tools/asset_lab.html`. Limits: tuned for tomb_run's look (`?look=tomb`).

I need to change that ground while the game runs: flatten a building site, dig a moat or ditch, raise a rampart, show it
being dug, undo it, wear paths where people walk → `src/land_edit.js` (pure math on the same grid, no three.js)
```js
const site = levelSite(grid, { x: 60, z: 40, r: 18 });   land.setHeights(site);      // site.y: cut and fill balance
digRing(grid, { x: 60, z: 40, r0: 24, r1: 34, slope: 2, gaps: [{ angle: Math.PI / 2, width: 6 }] });
digLine(grid, { points, w: 8 });  raiseMound(grid, { points, h: 3, w: 10 });          // each returns the rect, or null
const before = snapshot(grid);  const job = startEdit(grid, { type: 'ring', x: 60, z: 40, r0: 36, r1: 44 }, 90);
const r = job.step(dt); if (r) land.setHeights(r);                                    // every frame until job.done
land.setHeights(restore(grid, before));
const wear = createWear(grid, { path });  wear.walk(xz, count, 0.5);  wear.stamp({ points, w: 4, amount: 0.7 });
const p = wear.step(dt); if (p) land.setKinds(p);                                     // path: the array createLand got
```
Numbers: `LAND_EDIT`. See it: `node tools/land_lab/shot.mjs top,far,game --parts land,edit --out <folder>`. Used by: castle_wars (built for it).
Limits: walls are no steeper than the grid can draw (one cell), and over about 0.7 rise per metre are drawn as rock; causeways come out about 1.4 cells wider on each side
than asked; a job must not overlap another change of the same points; wear's rect covers every walker's changes at once.

I need open country dressed: boulders at cliff feet and rims, shore stones, reeds, grass tufts → `src/land_dressing.js`
```js
const list = scatterDressing(grid, { waterLevel: -1.2, sand, path, forest, seed: 3, keepOut: [{ x: 0, z: 0, r: 50 }] });
const dressing = createDressing(list, { seed: 3 });  scene.add(dressing.group);
dressing.update(camera, t);                                   // each frame, t in seconds
dressing.setKeepOut([{ x0: -20, z0: -20, x1: 20, z1: 20 }]);  // hide what stands where something is being built
```
See it: `node tools/land_lab/shot.mjs game,cliff_game --parts land,trees,dressing --out <folder>`. Used by: castle_wars (built for it). Limits: three draws and
one material; items are fixed once made (only hidden, not moved: after digging, make a new one); grass thins out past about 150 m; first
version, looks still being worked on.

---

## Moving people (tap-to-go and crowd avoidance)
I need people that walk or run to a point without walking through each other → `src/nav.js`
```js
const me = makeAgent({ x: 0, z: 0 });
goTo(me, 12, 4, 'run');                     // 'walk' | 'run' | 'stop'
step(agents, dt, bounds);                   // spatial hash: about n per step
clipFor(me);                                // which clip to play
```
Used by: wb. README: module table. Limits: rect bounds, not the town walk grid (route with `townFindPath`, then
`goTo` each corner).

## The stick and the pad
I need a thumb stick → `src/stick.js`
```js
const stick = createStick(); stick.start(x, y); stick.move(x, y); stick.end();
const v = stick.value();
if (v.active) { const d = stickToWorld(v, cameraYaw); steer(me, d.x, d.z, d.speed); }
```
Used by: wb. README: Move stick. Limits: a floating stick, no pad (the flick pad is below).

I need a fixed stick on one side and a flick pad on the other (▲▼◀▶ with arm words, a left/right side swap saved per
device, a camera button slot above the pad) → `src/flick_pad.js`
```js
const arms = padArms([{ arm: 'up', label: 'Tackle', types: ['knockout'] }, { arm: 'down', label: 'Engage', types: ['hide_body', 'drop', 'drag'] }]);
const side = loadControlsSide(localStorage, controlsSideKey('undercover'));   // 'stickRight' | 'stickLeft'
const spots = controlSpots(innerWidth, innerHeight, PAD_LAYOUT, side);       // { stick, pad, camera }
const targets = armTargets(nearby, hero, people, null, arms);                 // per arm: the action it would do now
const words = armWords(targets, arms, { drag: 'Drag', hide_body: 'Hide' });   // { up: 'Tackle', down: 'Hide' }
const way = classifyFlick(samples);                                           // 'up' | 'down' | 'left' | 'right' | null
```
Used by: nothing yet (uc and fg carry local copies; uc adopts it in U3). README: Flick pad. Limits: pure (drawing:
`src/pad_draw.js` below); a game supplies its arms and words. `gesture: { eight: true, back: true }` adds diagonals and up/down
out-and-back flicks, but with this pad's thresholds (axisRatio 1.6, end point): it is not football's `classifyGesture`
(ratio 2, peak, sided out-and-back), which stays in football_game. ▼ then ▼ again
(drag, then drop or hide at a stash) comes from listing the release types before `drag` and the carried body last.

I need to draw the pad and the stick → `src/pad_draw.js`
```js
const t = armTargets(nearby, hero, people, null, arms);
drawPad(ctx, spots.pad, { arms, ready: armReady(t, arms), words: armWords(t, arms, WORDS), lit: padLitAt(last, now), word: padWordAt(fired, now) });
drawStick(ctx, spots.stick, knob);   // knob: padKnob(dx, dy) while held, else null
```
Used by: nothing yet (uc's and fg's HUDs draw the same look locally). README: Flick pad. Limits: a 2D canvas overlay
(no DOM wiring: the game binds pointers and calls `classifyFlick`); the glass grain needs a document or OffscreenCanvas.
It draws every word it is given, so pass `armWords(...)`. Undercover's warmer flow colour isn't built in: pass a
config with other `colors`. Marks follow Undercover's look; football's out-and-back tick sits a little differently.

I need players to move their controls (drag a control anywhere, kept per orientation, never overlapping) →
`src/control_places.js`
```js
let saved = parsePlaces(localStorage.getItem('my-game.places'));                // per device; junk reads as defaults
const at = resolvePlaces(saved, innerWidth, innerHeight, null, side);            // { pad, stick, camera } in px
const next = dropControl(saved, 'camera', { x, y }, innerWidth, innerHeight, null, side);   // null: no room there
```
Used by: nothing yet (fg's `control_places.ts` is the original; its own cases run here with its config). README: Flick
pad. Limits: pure placement; the game draws a "placing" mode and stores the JSON. A game names its controls and their
default spots in the config (`layouts`: 'pad', 'stick', 'follow' or { above: id }), e.g. football's run and pass layouts.

## Picking
I need a tap to mean a person or a spot on the ground → `src/pick.js`
```js
const ndc = toNdc(ev.clientX, ev.clientY, canvas.getBoundingClientRect());
const who = pickColumn(camera, people, ndc);    // column test, no skinned-mesh raycast
const spot = pickGround(camera, ndc, 0);
```
Used by: wb. Limits: ground at one height per call.

## Things with verbs
I need a tap menu (look, follow, talk, go in, knock, climb, drive, sit...) → `src/verbs.js`
```js
const verbs = createVerbs(); defaultVerbs({ furniture: kit1924.furnitureVerbs });
verbs.menuFor(me, { kind: 'door', locked: false });   // -> [{ id: 'enter', label: 'Go in', ... }]
```
Used by: wb. Limits: menus only; the game runs the verb.

## Cameras
I need a chase, vehicle, eyes or explore camera → `src/camera.js`
```js
const rig = createRig();       // CAMERA settings
rig.setMode('behind');         // 'behind' | 'vehicle' | 'pov' | 'explore'
rig.update(me, dt);            // drag: dragStart/dragMove/dragEnd; pinch: pinchStart/pinchMove/pinchEnd; hold(dYaw)
```
Used by: wb. Limits: the rig turns by hand; for a camera that follows streets on its own, use the auto camera below.

I need a camera that follows the street the hero walks, pulls back when he runs, snaps 90° to a side street on a quick
swipe at a crossroads and leans toward what matters → `src/auto_cam.js`
```js
const axes = roadAxes(planTown(spec, { library }));        // once per town: street centrelines and crossings
const cam = createAutoCam({ yaw });
cam.touch(now);                                           // any manual camera input: auto returns 2 s after the last
cam.swipe(dxPx, ms, hero, axes, now, yawAtStart);         // 'snap' (quick, at a crossroads) or 'drag' (lingers)
const v = cam.step(dt, now, hero, axes, state.focus);     // { yaw, distanceScale, look: { x, z }, mode }
```
Used by: nothing yet (uc adopts it in U3 with `state.focus`; tomb_run has the route-following original). README: Auto
camera. Limits: yaw, distance scale and look point only: the game places the camera from them (e.g. with
`overrideCamera`). Streets are bands of planTown road tiles (one centreline per east-west or north-south street, 1 to 4 cells
wide); off-street it holds its yaw. Pass the yaw from when the finger went down to `swipe`. A quick horizontal swipe
also meets the flick pad's ◀/▶ threshold: the game decides which a touch is (no rule in the engine yet).
A swipe toward a side with no street is a drag. A snap needs the hero on the crossing's road square (within `AUTO_CAM.swipe.bandM`); a few metres past a side road a quick swipe is a drag. Standing at the crossing keeps a snap until the hero moves or
touches again. Coordinates are planTown's frame: a game that offsets its world shifts the axes. Diagonal roads aren't
streets (the yaw holds).

## Camera views
I need named camera presets plus a player's Adjust (zoom, height, subject %) and three saved Custom views → `src/camera_views.js`, `src/camera_views_ui.js`
```js
const C = cameraViewsConfig({ id: 'undercover', presets: { close: 'Close', far: 'Far' }, subjectLabel: 'Agent' });
let views = loadCustomViews(localStorage, C);
const pos = overrideCamera(presetPos, presetLook, viewAdjust(pickedView(views), C), C);
injectCameraAdjustCss(document); mountCameraAdjust(hud, { views: () => views, save, done, change }, C);
```
Fixed ranges per game (zoom x the chosen camera's distance, metres added, subject %), the same whichever camera the
player starts from:
```js
const C = cameraViewsConfig({ id: 'undercover', presets, ranges: { zoom: [0.5, 2.5], heightM: [-1.5, 12], subjectPct: [20, 80, 33] } });
const r = adjustRanges(C);   // what the sliders show: { zoom, heightM, subjectPct }, each { min, max, step }
```
Used by: uc (ported from fg). README: Camera views. Limits: Adjust values are offsets from the chosen preset (zoom
multiplies its distance, height adds metres), never absolute positions. Without `ranges` a game gets football's
`CAM_ADJUST` with sliders over the first third of each range.

## Wall cutaway, camera pull-in, wall collision
I need walls between the camera and the hero to drop, the camera to stop at solid walls, and a body pushed out of walls → `src/wall_cam.js` (towns and interiors), `src/lot_cutaway.js` (lots)
```js
const st = {};
const cuts = wallCamStep(st, walls, cam, hero, dt);   // walls: [{ id, x0, z0, x1, z1, cuttable?, h? }]
collideCircle(heroPos, 0.3, walls);                    // push out of walls
```
Used by: uc (ported from tr). README: Wall cutaway. Limits: straight wall segments only.

## Dollhouse camera
I need a Sims-style orbit over a lot (pan, rotate, tilt, zoom, walls-up aware) → `src/dollhouse_camera.js`
```js
const rig = createDollhouseRig(); const g = createDollhouseGestures(rig);
bindPointer(canvas, g, { tap, long });
const { pos, look } = rig.update(dt); camera.position.copy(pos); camera.lookAt(look.x, look.y, look.z);
```
Used by: lot preview.

---


## Free look over any shot
I need the player to turn, tilt and zoom the view while a camera rig keeps following its subject (watching a play, a replay, a cutscene) → `src/free_look.js`
```js
const look = freeLookHands(canvas, { enabled: () => watching });   // drag turns and tilts, pinch or wheel zooms, a double tap resets
const shot = look.shot(rig.update(dt));                           // the rig's { pos, look, fov }, as the player has turned it
camera.position.set(shot.pos.x, shot.pos.y, shot.pos.z); camera.lookAt(shot.look.x, shot.look.y, shot.look.z);
```
Pure steps for your own controls: `freeLookShot(shot, state)`, `freeLookDrag`, `freeLookTurn`, `freeLookZoom`, `freeLookWheel`, `freeLookMoved`; `look.key(event)` takes arrows, + − and 0.
Used by: fg (watch mode and the 3D replay; built there first, moved here). README: module table. Limits: it orbits the
shot's look point and never pans it; the camera never goes under `FREE_LOOK.minHeightM`, so it is for open ground, not rooms (use the wall cutaway there).

## Guns, shots and loud sounds
I need someone to carry, aim and fire a rifle or pistol, a tap that shoots, and the bang → `src/gun_moves.js`, `src/held_gun.js`,
`src/shooter.js`, `src/shot_fx.js`, `src/bang.js`, `kits/1924/firearms.js`
```js
const lib2 = withGunMoves(lib, figure.skeleton);                 // after withMoves(): ready, aim, fire for 'long' and 'hand' holds
setAction(m, gunAction('long', 'aim', speed), { speed });
const gun = createHeldGun(kit1924.firearms.build(THREE, 'rifle')); gun.hold(figure, { aim: true, pitch });   // each frame, after the motion
const hit = shotHit(tapRay(camera, toNdc(x, y, rect)), people, { range: 40, blocked });   // { id, zone, dist, at }
const fx = createShotFx(); fx.fire(gun.muzzle(), hit.at, { hit: hit.id ? 'person' : 'wall' });
const bang = createBang(); bang.play('rifle', { distance: 12 });   // made in code, after a touch: bang.resume()
```
Used by: uc. README: this entry. Limits: no reload move; `shotHit` tests upright capsules and a wall lookup, not meshes; no
sound before the first touch (browsers).

## Stealth you can read
I need sight cones, a marker that fills, noise rings, speech bubbles, staged alerts or a timeline strip → `src/sight.js`,
`src/overhead.js`, `src/noise.js`, `src/alert_stages.js`, `src/timeline_strip.js`
```js
const cones = createSightCones(); cones.update(watchers, { eye: hero, blocked, groundY });   // one draw call for all
const marks = createOverheadMarks(); marks.update([{ id, x, y, z, fill: 0.4, state: 'wary' }], camera);
const rings = createNoiseRings(); const who = heardBy({ x, z, radius: 14 }, people, { muffled }); rings.emit({ x, y, z, radius: 14, kind: 'thud' });
let alert = raiseAlert(calmState(), 'hunting', { x, z }); alert = stepAlert(alert, dt); const jobs = searchPlan({ searchers, last: alert.last, spots });
const strip = mountTimelineStrip(hud, { width: 180 }); strip.update(clockMin, { length: 20, events });
```
Used by: uc. README: this entry. Limits: cones are flat fans on the ground (six nearest); a mark nearer than `mark.hold` metres keeps its screen size; marks and bubbles are sprites with
system fonts; the rules of who suspects whom are the game's.

## Evening light and the edge of town
I need the light to change during play, lamps that come on, leaves, hills on the skyline, posters and lanterns → `src/day_light.js`,
`src/light_pool.js`, `src/foliage.js`, `src/horizon.js`, `src/street_dressing.js`, `kits/1924/regime_dressing.js`
```js
const day = createDaySky(DAY_LIGHT.dusk, { sun, hemi, scene }); const now = day.update(t, camera.position, hero);   // t: 0..1 of the run
const pool = createLightPool({ count: 4 }); pool.set('lamps', places); pool.level('lamps', now.night); pool.update(hero, dt);   // lights never come or go
const hills = createHorizon({ center }); hills.update(now.low, 1 - now.night * 0.7);
crown.geometry = leafyCrown({ r: 1.6, y: 3.2 }); crown.material = leafMaterial(); const bushes = plantBushes(list, leafMaterial({ flowers: true }));
const yard = buildStreetDressing({ posters, drapes, strings, cannons, bags }, REGIME_DRESSING); yard.update(dt);
```
Used by: uc. README: this entry. Limits: one sky preset (dusk); leaf cards use alpha test, so keep crowns to a few dozen on
screen; the dressing is one merged mesh (move a piece by rebuilding).

## A city from a high window
I need a skyline with a lit stadium behind a window, right for the hour of the day → `kits/skyline/` (`--kits=football,skyline`)
```js
const view = createSkylineView({ engine: { buildStadium, buildField }, renderer, device: 'phone', fieldSpec });   // fieldSpec: the football kit's pro_field.json; leave it out for a bare pitch
view.frame({ left: -0.5, right: 0.5, up: 0.5, down: 0.7 });               // what the window shows, as slopes from the eye
view.light(daylightAt(18.9));                                             // an hour (hourOf(date) gives one), or 'dusk' 'night' 'dawn' 'morning' 'day' 'golden'
scene.add(view.backdrop()); view.step(1); view.update(t);                 // each frame: one pass of the picture until it is up to date (view.ready)
```
The city is drawn to a picture once per change of light and shown as one draw, so its 15,000 boxes (150,000 triangles) and the stadium are drawn only while the picture is being made, 12 times on a phone. `planCity` (pure) is the
town, `daylightAt` (pure) the light. Used by: the office kit. Limits: for a view from inside something, not a city to fly or walk through (nothing
outside shifts as you move); looks along -z only; a made-up city; no phone timing yet.

## The front office
I need a real office behind a menu: a glass corner over the city, a column, oak floor, a desk with play sheets → `kits/office/` (`--kits=football,skyline,office`)
```js
const office = createOffice({ engine: { buildStadium, buildField }, renderer, device: 'phone', fieldSpec }); renderer.setPixelRatio(Math.min(devicePixelRatio, OFFICE.dpr.phone));
office.resize(w, h); office.setTime(18.9);         // an hour, a Date or 'dusk'; call it often, it redraws only when the light has moved on
office.update(dt); renderer.render(office.scene, office.camera);   // show a still until office.ready
office.lean(x, y); office.still(true);                   // a tilt or a finger, -1..1; still() for people who ask for less motion
office.hangTv(); office.tvPicture(canvas);              // the television on the right-hand glass; hangTv(false) takes it down, tvPicture(null) darkens it
office.tvFrame();                                        // straight after each drawing of that canvas (a WebGL canvas is empty a frame later)
```
It brings its own scene and camera. Upright, the room fills the top 45 % and floor runs on under the menu; sideways it fills the frame. About 20 draws and
40,000 triangles; its light is worked out at load in 12 ms slices. It switches the renderer's shadow map on. Used by: nobody yet (football_game next).
Limits: this one view (the two walls behind you are bare); the kept reflections are right for a drift of about 20 cm; no phone timing yet.

## A short film inside the game
I need a cutscene: a few camera cuts in slow motion, then back to play → `src/cutscene.js`
```js
const shot = { cuts: [{ seconds: 1, camera: [1.2, 1.4, 4], look: [0, 1.5, 0], fov: 44, to: { camera: [0.9, 1.3, 3] } }] };
const { pos, at, fov } = shotCamera(shot, { x, y, z, heading }, aspect, CUTSCENE, t, (who) => bodyPoint(bodies.get(who)));
const bars = createLetterbox(end); bars.show(true);   // one tap or key skips; body.cutscene is on meanwhile
```
Used by: uc (the three accidents). README: this entry. Limits: the game must hold its own rules still while it plays, and put its camera back.

## Fewer shaders
I need the start to spend less time making shaders → `src/fold_looks.js`
```js
whiteByDefault(renderer); foldLooks(scene); PRIME.before = foldLooks;   // plain surfaces share a few shaders; groups that stream in too
canvas.addEventListener('webglcontextrestored', () => whiteByDefault(renderer));
```
Used by: uc. README: this entry. Limits: WebGL only; hand-written shaders are left alone unless `also(material)` says yes. A mesh without
colours is drawn white, so call `whiteByDefault` before the first `foldLooks`.
## Pictures a quarter the size in memory
I need textures to stop filling a phone's memory → `src/pack_textures.js`
```js
const packer = createPacker(renderer); PRIME.pack = packer.pack;        // what streams in is packed into ASTC on the GPU as it arrives
await packer.packAll(scene);                                           // what is there at the start, before the first frame
```
Used by: uc. README: this entry. Limits: phones and tablets with ASTC (iPhone 6 and later, nearly all Androids); elsewhere it does nothing.
Pictures from 128 px, not canvases or data textures. After a lost context call `packer.unpack(t)`, give it its picture and pack again.
`scripts/fake_astc.js` stands in for the chip in tests.

## A real opening in something solid
I need a doorway or window you can see through in a finished building → `src/cut_opening.js`
```js
cutOpening(buildingGroup, { at: { x: 0.8, y: 6.25, z: 0 }, turn: doorHeading, size: [1.2, 2.5, 0.8] });   // once, at build time
const { plug } = cutOpening(house, { at, size, keep: true });   // the piece comes back as meshes to show and hide
```
Used by: uc (the general's balcony door). README: this entry. Limits: skinned meshes are left alone, and of an instanced one the copies whose middle
is in the box go whole (not with keep);
it opens the wall but adds no reveal, so stand a frame or a room behind it.

## Rooms you walk into
I need a finished room in its own building, with the roof coming off → `src/roof_lift.js`, `src/room_dressing.js`, `src/box_uv.js`,
`kits/1924/regime_rooms.js`
```js
const room = buildInterior('quarters', { w: 8, d: 7, h: 3.4 }, materials, 11);   // also 'telegraph', 'barracks', 'card_room'
dressRoom(room, { panel: { h: 0.8, color: '#5a3520' }, rail: '#c9a24a', curtains: '#7a1f24', rugs, pictures, doors, sconces, chandeliers });
texturedRoom(room.group, { wall: 3, floor: 2.2, wood: 1.6 });      // world-metre UVs for tiling textures
const at = placeRoomAt({ door, size: { w: 8, d: 7 } }); const lift = createRoofLift(); lift.open('house', buildingGroup); lift.update(dt);
wallThings(room.group, keep);                                       // a faded wall drops its pictures
```
Used by: uc. README: this entry. Limits: a room may be bigger than its building's footprint (the building fades out while you
are in); one floor.

## Townspeople in period clothes
I need cheap dressed people for a street, hair for a bare head, or people standing about doing things → `src/dressed_person.js`,
`src/stand_moves.js`, `kits/street_1924/people/`
```js
const kit = await readDressedPeople(people1924, ['jake', 'hattie'], { read, hair: ['crop'] });   // one draw call each, ~7,000 triangles
const p = makeDressedPerson(kit, 'jake'); const m = createMotion(p, lib); setAction(m, 'move', { speed: 1.2 });
wearHair(figure, kit, 'crop', { color: '#2a1d14' });               // on a makeFigure() body; below: keep only what shows under a cap
const lib2 = withStandMoves(lib, figure.skeleton); setAction(m, 'smoke');   // STAND_MOVES.names
```
Used by: uc. README: this entry. Limits: ten people, their clothes don't come off; they add 2.4 MB to the street kit (vendor it with
`--kits=street_1924`); bodies and clothes are MakeHuman CC0 (`kits/street_1924/people/CREDITS.md`).

## Far stand-ins
I need heavy scanned props to be cheap at a distance → `src/lathe_lod.js`
```js
const geo = latheStandIn(lamp);                       // once a kind: a few hundred triangles read off the model's outline
const far = createFarSwap({ near: 16, gone: 80 }); far.add(lamp, geo, material); far.update(hero);
```
Used by: uc. README: this entry. Limits: for upright, roughly round things (lamp posts, barrels, bins); one flat colour.

## Beasts and siege engines
I need machines or animals with moving parts, many at once, any side's colour, in a draw per kind → `src/beast_rig.js` + `kits/siege/` (packed sculpted shapes: `src/beast_pack.js`)
```js
const herd = createBeasts(SIEGE_KINDS, { sides: ['#2f6fde', '#d8432f'] }); scene.add(herd.group);   // one material, one draw per kind and level
const t = herd.add('trebuchet', { side: 0 }); t.place(x, y, z, heading); t.act('throw');       // blends from what it was doing
herd.update(dt, camera);                                       // poses, detail levels, off-screen ones skipped
if (t.action === 'throw' && t.t >= trebuchetTrack().release.t) herd.anchor(t, 'stone', out);     // let your stone fly from here
```
`trebuchet`: `ready`, `throw`, `empty`, `load` (`{ seconds }`), `roll` (wheels follow the ground covered), `wreck`; anchors `stone`, `crew_left`, `crew_right`, `loader`. The throw is
the real machine worked out once (`trebuchetThrow`), so `release` gives where, when and how fast the stone leaves.
`elephant` (cloth, girths, wooden tower): `idle`, `walk`, `charge` (planted feet from the ground covered: just `place()` it), `attack` (`ELEPHANT.attack.hit`), `trumpet`, `fall` (`ELEPHANT.fall.knees`, `.down`: shake
and dust); anchors `driver`, `archer_1..4`, `tusks`, `trunk`, `flag`, `foot_1..4`. `croc`: `float`, `swim`, `lunge` (`CROC.lunge.bite`, `.back`: splash), `die` at the water's height, `walk` on the ground; anchors `jaws`, `nose`, `tail`.
`ram` (config `RAM`): `ready`, `swing` (loop: a long draw back, one blow, the shed jolting on its wheels; the head is furthest forward `RAM.hit` s into it, `ramSwing` gives the rope angle), `roll`, `wreck` (one side snaps and its roof falls, a wheel comes off); anchors `head`, `crew_1`..`crew_6`. `ladder` (`LADDER`): `carry` (level, foot end forward, bobs with the ground covered), `raise` (foot planted at the origin, top swung up from behind to `LADDER.lean` degrees; put the origin `LADDER.reach` m out from a wall `LADDER.height` high), `up`, `fall` (clatters and snaps a rail); it bends in five lengths; anchors `foot`, `top`, `carry_1`..`carry_4`. `ballista` (`BALLISTA`): `ready`, `shoot` (send your bolt from the `bolt` anchor at `BALLISTA.release` s), `load` (`{ seconds }`), `empty`, `roll`, `wreck` (a spring frame bursts, an arm snaps, a wheel comes off); aim with `vary: { pitch, yaw }`; anchors `bolt`, `crew_left`, `crew_right`.
`cannon` (`CANNON`): `ready`, `fire` (the ball leaves `CANNON.release` s in; it rolls back `CANNON.recoil` m by itself, so `place()` it once), `empty`, `load` (sponged, a ball in, rammed, run up), `roll`, `wreck`; aim with `vary: { pitch, yaw }`; anchors `muzzle`, `vent`, `breech`, and the crew's places `gunner`, `rammer`, `loader`, `trail`. `cannonBlast(fx, herd, gun)`, once as it fires, is its flame, smoke and dust through `createBeastFx`.
A creature of your own: a recipe of soft-blended shapes in `tools/beast/`, sculpted, thinned, weighted, shaded and packed by `node tools/beast/build.mjs`. Soft shade for a machine drawn in code: list its `fixed` joints and run `node tools/beast/shade.mjs`.
A kind of your own: joints, `draw(pen, level)` with `shapePen` (or packed shapes), `pose(J, c)`; see the top of the file.
Limits: 48 at once and 32 joints a kind (`BEAST`); joints are worked out on the page (about 1 µs each on a desktop core), so not for hundreds of soldiers.

Played from a battle sim (`src/beast_drive.js`): give it each unit's place, act and how far into the blow it is; clips line up so blows and shots land when the sim says, throwers load again, the gone are let go.
```js
const drive = driveBeasts(herd, moves); drive.begin(dt);       // moves: { ox: { idle: 'graze', attack: { act: 'butt', hit: 0.6 }, fall: 'drop' } }
drive.put(i, 'ox', side, x, y, z, heading, 'attack', actT, period, blowAt, speed); drive.end(); herd.update(dt, camera);
```
The siege kinds' table is `SIEGE_MOVES` (kits/siege/moves.js): acts `idle`, `walk`, `run`, `attack`, `shoot`, `fall`. `SIEGE_SIZE` is how large to draw each so it reads on a phone.

Battle effects for them (`src/beast_fx.js`): lit dust, leaning smoke, fire with embers, chunky stone and earth blocks and broken planks that bounce, roll and rest, scars on the ground, tall water splashes, arrows, boulders with one unbroken wisp and arrows left standing, in 6 draws.
Particles are written once at birth and moved by the shader; `update` writes one number.
```js
const fx = createBeastFx({ sides: ['#2f6fde', '#d8432f'], wind: [1.1, 0, 0.3] }); scene.add(fx.group);   // fx.update(dt) each frame
fx.dust(x, y, z, { size: 1, dx: -0.5 }); fx.dust(x, y, z, { burst: true });   // feet and wheels; a heavy landing
fx.smoke(x, y, z); fx.fire(x, y, z, { size: 1 });                             // call again and again while it burns
fx.impact(x, y, z, { kind: 'wood', power: 1, nx, ny, nz, groundY }); fx.scar(x, y, z, { size: 1, nx, ny, nz }); fx.splash(x, y, z);
const s = lob(from, to, { speed: 30 }); if (s) lobAt(s, t, out);             // a path that really lands on `to`
fx.trail(out[0], out[1], out[2]);                                             // along a stone's flight
fx.shots.begin(); fx.shots.arrow(x, y, z, dx, dy, dz, side); fx.shots.stone(x, y, z, side, size, spin); fx.shots.end();
fx.shots.stuck(x, y, z, dx, dy, dz, side);                                   // it stays in the ground, leaning its own way
```
Numbers in `BEAST_FX`; puffs carry their own light (`BEAST_FX.light`), so set it to your sun. Chips and stones cast shadows (`shadows: false` to stop them).
Look: `node tools/beast_shot.mjs views.json out/ tools/beast_fx_lab.html`.

## Fields, stadiums and the broadcast camera
I need a football or soccer field, a stadium with a crowd, venue lighting and a TV camera → `src/fields.js`, `src/stadiums.js`, `src/broadcast.js` + `kits/football`, `kits/soccer`
```js
useKit(footballKit);
const field = buildField(spec, { device: 'phone', renderer }); scene.add(field.group);
const stadium = buildStadium(stadiumSpec, { field: field.plan, device: 'phone' }); lightVenue(scene, renderer, 'night', stadium.plan);
const shot = createBroadcast({ variant: 'auto', field: field.plan, stadium: stadium.plan }).update({ focus, aspect: w / h }, dt);
```
Used by: fg. README: Fields, Stadiums, Broadcast camera.

---

## Budgets (phone memory)
I need to stay under iPhone WebKit's memory limit → `src/budget.js`
```js
const dev = PHONE ? BUDGETS.phone : BUDGETS.desktop;      // PHONE = isPhone() at load   // pbr 512, props 256, people 256, dpr 1.25, crowd 24 on phone
capTexture(tex, dev.pbr); uploadAndFree(renderer, tex);
releaseScene(scene);                                         // on leaving a scene
```
Used by: wb, fg. Phone check: `tools/PHONE_CHECK.md`. Target phone: iPhone 14 Plus, portrait and landscape.
Budgets in one place: town 90k tris (`TOWN.budget`), crowd 260k (`CROWD.trisBudget`), a prop 400 tris / 3 draws
(`PROPS.budget`), interiors per kind (`INTERIOR.budget`), football field + 29 players 360k / 150 draws.

## Look (the finished frame)
I need AO, bloom, tone output, colour grade and anti-aliasing → `src/look.js`, `src/scene_pass.js`
```js
const composer = makeComposer(renderer, scene, camera, w, h, { ao: !PHONE }, LOOK);
composer.render();
```
Used by: wb, fg. Limits: realistic PBR look; props in the 1924 kit still use a flatter material.

## Specs and the studio
I need designs saved as plain JSON (building, town, character, outfit, field, stadium) and an author tool → `src/specs.js`, `tools/studio.html`
```js
const s = withDefaults(migrate(spec)); const { ok, errors } = validate(s);   // plain-word errors with paths
// http://localhost:8000/tools/studio.html?kind=town&preset=boomtown
```
README: Specs, Studio, Town designer.

## Castles
I need castle walls, houses, towers and a keep in one team's muted colours, cheap enough for a phone → `kits/castle/` (`--kits=castle`)
```js
const tex = castleTexture(THREE), blue = castleMaterial(THREE, tex, '#2f6fde');   // one texture array, one shader for every side; blue.userData.setTeam(colour)
const pen = castlePen(shapePen, { seed: 3, level: 1 }).step(0).block('stone', 0, 0, 0, 4, 5, 1.6);   // draw your own piece: level 0 near, 1 game distance, 2 far
const mesh = new THREE.Mesh(builtTo(pen.geometry(THREE), 0.5), blue);   // half built: steps appear in order
```
A whole castle from its plain state (rings, buildings, work going on), kept in step for a few draws (`kits/castle/castle.js`, `kits/castle/plan.js`):
```js
const lib = castleLibrary(THREE, { shapePen });   // once, shared by every castle
const view = castleView(THREE, lib, { material: blue, height: (x, z) => 0, full: { tower: 900 } }); scene.add(view.group);   // full: hit points of a whole building, by kind
view.sync(castle); view.work(3); view.look(60); view.update(1 / 60); view.gate = 1;   // sync when the state changes; the rest every frame; blue.userData.time.value waves the flags
```
`castle`: `{ x, z, rings: [{ r, wall, gates, hp, hpMax, segs }], buildings: [{ kind, x, z, ry, done, hp }], town: { work, great } }`. Finished pieces are one mesh; what is being built, and gates, are their own.
Works on three 0.160 and 0.187 (there, set `scene.environmentIntensity`; the material's own is ignored). A wall part at 0 is a breach in that place. `view.posts`: where archers stand. `castleView(..., { towers: 2 })` puts a round tower on every second corner of a stone ring by itself. A stone castle with keep, gatehouse and eight towers: 26,000 triangles at game distance.
Walls round any ring or path, on sloping ground, as stakes, palisade or stone (`kits/castle/walls.js`):
```js
for (const p of ringLayout({ r: 28, gates: [0], kind: 'stone', height: (x, z) => 0 })) {}   // { piece: 'wall' | 'corner' | 'gate', x, y, z, ry, length, rise }
const wall = castleWall(THREE, { shapePen }, { kind: 'stone', length: 20, rise: 0, level: 1, damage: 0, seed: 3 });   // userData.posts: where soldiers stand; damage 1 battered, 2 breached
const { frame, leaves } = castleGate(THREE, { shapePen }, { kind: 'palisade', level: 1 });   // each leaf turns about y to leaf.open
```
A 20 m stone wall is under 3,500 / 900 / 140 triangles near, at game distance, far. `castleCorner` with `plain: true` is a join without a turret, for beside a tower.
Towers, a gatehouse and a keep (`kits/castle/towers.js`, `kits/castle/gatehouse.js`, `kits/castle/keep.js`), all with `level`, `damage` and `seed`:
```js
const tower = castleTower(THREE, { shapePen }, { kind: 'round', level: 1 });   // 'watch' | 'round' | 'square'; userData.posts for archers, userData.marks.flag
const g = castleGatehouse(THREE, { shapePen }, { level: 1 });   // { frame, bridge: { geometry, y, z, down, up }, portcullis: { geometry, x, y, z, lift }, chains }
const keep = castleKeep(THREE, { shapePen }, { size: 1, level: 1 });   // size 2 is the great castle: about 24 x 20 m and over 40 m tall
const { pole, cloth } = castleBanner(THREE, { shapePen }, { kind: 'pole', h: 3 });
```
At most, near / game distance / far: round tower 5,000 / 1,450 / 220 triangles; gatehouse 11,700 / 3,700 / 570; keep 7,600 / 2,600 / 420; great castle 24,000 / 8,000 / 1,200.
The town inside: yurt, tent, pavilion, house, well, granary, market, barracks, range, stables, workshop, elephant_yard (`kits/castle/buildings.js`):
```js
const house = castleBuilding(THREE, { shapePen }, { kind: 'house', level: 1, damage: 0, seed: 2 });   // each inside a circle of BUILDINGS[kind].r; userData.marks: door, smoke, flag
```
900 to 3,400 triangles near, 400 to 1,300 at game distance, 62 to 200 far. Scaffolding (`kits/castle/site.js`): `buildingSite` round a house, `towerSite` round a tower, gatehouse or keep, `wallSite` behind a rising wall; `castleView` shows them by itself.
A town on the move (`kits/castle/carts.js`): loads `yurt`, `tent`, `granary`, `goods`, `siege`, `empty`:
```js
const c = castleCart(THREE, { shapePen }, { load: 'yurt', level: 1 });   // { body, wheel, wheels: [{ x, y, z }], radius, hitch }: draw the wheel at each of wheels and roll it by distance / radius
```
2,200 / 600 / 110 triangles with wheels. Damage 2 is tipped over, wheels and all. A whole caravan in a few draws (`kits/castle/caravan.js`): rolling wheels, slopes, wrecks where carts are lost:
```js
const road = caravanView(THREE, { shapePen }, { material: blue, height: (x, z) => 0, full: { cart: 160, heart: 700 } }); scene.add(road.group);
road.look(60); road.update([{ kind: 'yurt', x: 0, z: 0, h: 0, hp: 700, heart: true }], 1 / 60);   // every frame, with the carts as they are now
```
Every piece from `castleLibrary` gets contact shading baked in (`kits/castle/shade.js`); drawing one yourself, call `bakeShade(geometry)` once.
Colours: `castleTones(team)`. Numbers: `CASTLE` (kits/castle/config.js). Look at pieces: `node tools/castle_lab/shot.mjs pieces all --level 0,1,2`.

## Kits
I need my game's own content (vehicle kinds, interior kinds, verbs, colours, presets) → `src/content.js`
```js
useKit(kit1924);                    // 1924: vehicles, interiors, verbs, colours, presets, uniforms, staff, props, fireplace
useKit(myKit);                      // later kits add and override, name by name
```
README: Kits. Rule: `src/` never names an era; era content lives in `kits/<name>/` (`tests/kits.test.mjs`).

---

## Reuse for 1924 (take it from the engine, transform it cheaply)
Queue 0.0.06 (J, 02:17): before building anything new for a 1924 game, take it from here. Done in the engine:
- **Lantern and cigar ember** → `flame('lantern')`, `flame('ember')` (src/flame.js): a small steady flame for wall lanterns
  and lamps, a glowing tip for the general's cigar; `flame('torch')` for torches at the gate, `kits/1924/fireplace.js` for
  the stove fire.
- **Smoke** → `motesEmitter('smoke')` (src/motes.js): cigar smoke, chimney and stove-pipe smoke; `'dust'` for the jail.
- **Spills and water** → `liquidSurface('wine' | 'soup' | 'water')` (src/liquid.js): spilled wine and soup, a plaza
  fountain basin, the river (rectangles; a game shapes them by placing several).
- **Period furniture** → `kit1924.periodFurniture` (kits/1924/period_furniture.js): the modern kit's desk, dresser
  (wardrobe, a hiding place), bookshelf, armchair, settee, piano, chess table, chandelier, palms, rug, curtains and a
  portrait in 1924 wood, brass and oxblood: `useKit(modernKit); buildFurniture(P.recipe, { color: P.color })`.
- **Hiding places and stations in the game rooms** → the 1924 layouts' finishes (Interiors above).
Ready to reuse as they are (how):
- **Parked carts and the convoy truck** → `makeVehicleMesh(T, 'cart' | 'truck')` placed as town `objects` (they block
  walking); a cart bed is a hiding place for the game's sim (it knows where the bed is from the vehicle's frame).
- **Rooftop routes** → `makeLadder` + `climb` (src/ladders.js) onto a roof's bounds.
- **Flag ropes, washing lines, the prisoner's ropes** → `whipRope()` (src/whip_rope.js) between two points.
- **A garden path** → `steppingStone(slab)` per stone (src/stepping_stone.js).
- **Onlookers at the execution or a speech** → the stadium crowd shader (`buildStadium(spec, { stands: false })` pieces;
  src/stadiums.js) for many cheap people far off; real figures near the camera (Crowds).
- **Dossier portraits and a wanted poster** → `createPortraitStudio` + `faceSpec` (src/portrait.js, src/faces.js), then a
  sepia filter on the canvas in the game.
- **Townsfolk** → `casualOutfit()` on `makeFigure` (src/casual_outfit.js), staff cuts for workers.
- **A startled face** → `src/expressions.js` on a close figure.
- **A convoy-arrival intro shot** → `createBroadcast` rails (src/broadcast.js) with a `focus` on the truck.
- **Blending in** → the furniture verbs (sit, use counter) the 1924 kit registers; the sim decides what it lowers.

---

## Not in the engine yet
Build these **here**, not in a game. Lane and UAT item in brackets (undercover `docs/overnight/queue.md`).
- A seated rider pose for figures on a horse or in a vehicle (the seat anchors exist).
- Short sleeves that follow a swinging arm: in a run, the sleeve cap balloons at the shoulder (casual shirt and tee).
- Minimap, HUD, log lines, pause sheet: game UI, built locally for now; planned as a shared UI kit (docs/NEXT_LANES.md).
- Period weapons as held gear (rifle, pistol, sabre on a figure); rifle and pistol exist only as props.
