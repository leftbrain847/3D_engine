// Faces on a figure (three.js): the skin's face layers, the eyes' colour, and hair and facial hair as geometry.
//
//   prepareFaceAssets(assets)                       // once per body asset (figures.js loadFigureAssets): rest positions
//   const parts = faceParts(assets, face, { geometry, skinMaterial, helmet })   // makeFigure does this for o.face
//   parts.skin (material), parts.eyes (material), parts.hair ([meshes in model rest space, for the Head bone]),
//   parts.extras ([{ mesh, bone }]: horns and a tail, src/creature_parts.js), parts.dispose()
//
// Everything is placed in the body's rest space, measured on the shipped base body (players.py BASE; FACE_RENDER.at),
// so a shader can say where the lips, brows, beard and hairline are from a vertex's rest position alone: the face
// morphs move the skin and the markings ride along. Hair and beards are shell layers over the shaped head (fur shells:
// each layer a little further out, cut by a strand noise, so the hair has depth and a soft edge without sorting);
// locs and long hair are tubes. No textures to fetch: everything is procedural and seeded by the face.
import * as THREE from 'three';
import { sagAmount, SAG } from './skin_sag.js';
import { ageFace, ANATOMY } from './skin_age.js';
import { subdivideFace } from './face_subdiv.js';
import { thinAttribute, SKIN_THICK } from './skin_thickness.js';
import { sealLips } from './expressions.js';
import { eyeFits, aimEyes, socketAttributes } from './eye_socket.js';
import { FACES } from './faces.js';
import { morphWeights } from './character_spec.js';
import { bakeGeometry } from './characters.js';
import { applyBodyFat, withFatMorphs } from './body_fat.js';
import { abductArms } from './arm_pose.js';
import { creatureParts } from './creature_parts.js';
import { hairStrandMeshes } from './hair_strands.js';

export const FACE_RENDER = {
  /** Landmarks of the base body at rest (metres, model space, x left of the figure, y up, z forward). */
  at: {
    eye: [0.0309, 1.7463, 0.163], mouth: [0, 1.6715, 0.163], noseBase: [0, 1.692], chin: [0, 1.632], brow: 1.768,
    hairFront: 1.818, aboveEar: 1.778, nape: 1.668, crown: [0, 1.86, 0.01], centre: [0, 1.75, 0.035], earX: 0.07,
  },
  /** The skin texture whose light and shade the face keeps (its colour comes from the face's tone). */
  detail: 'medium', detailMix: 0.85,
  /** Fur shells: layers per hair shell and beard shell, by device. */
  shells: { hair: 7, beard: 8 },
  /** Locs and long hair: tube count, sides, segments. */
  locs: { count: 64, sides: 6, segments: 9, radius: 0.0052, length: [0.16, 0.3] },
  long: { count: 46, sides: 5, segments: 10, radius: 0.009, length: [0.14, 0.24] },
  /**
   * Eyes. Texture (size px): iris radius (share of the half texture = the eyeball's radius: 0.4 is a real ~5.8 mm
   * iris on the ~14.5 mm ball), pupil (share of the natural iris), ring (the light ring by the pupil, × the iris
   * colour), limbal ring strength, fibres and crypts (counts), sclera centre and edge, the corners' redness and its
   * vessel colour, vessels [count, strength], catchlight [x, y (canvas: down), r in iris radii, strength]; the
   * iris_size range and step (the texture cache's key) and the largest iris. `aged` (× the face's sag amount): the
   * whites' yellow tone and how far toward it, more redness and vessels, the iris duller (toward grey) and darker
   * (× factor), the pupil smaller (× factor), an arcus and pinguecula, a flatter iris (less of its light ring). Surface: roughness under a wet clearcoat.
   * `socket` (shader, by the lids' opening, eye_socket.js): shade under the upper lid (strength, band m), at the
   * lower lid, in the corners, overall (base); age adds to the lid's shade, its band, the corners and lowers the base;
   * the caruncle's colour and mix at the inner corner (and the outer corner's share), the tear line's brightness.
   */
  eye: {
    size: 512, iris: 0.4, pupil: 0.3, ring: 1.9, limbal: 0.55, fibres: 420, crypts: 26, sclera: ['#ebe4da', '#c2b6a9'],
    red: 0.1, vessel: '#b0453a', vessels: [34, 0.1], catchlight: [0.32, -0.42, 0.13, 0.75], irisRange: [0.5, 2.2, 0.02], irisMax: 0.9,
    aged: { sclera: '#d2bc98', yellow: 0.65, red: 0.22, vessels: 0.28, irisDull: 0.55, irisDark: 0.45, pupil: 0.8, arcus: 0.3, pinguecula: 0.35, ring: 0.5 },
    roughness: 0.3, clearcoatRoughness: 0.06,
    /** The lower lid's rim (skin shader): y over the eye's centre (m) + bend × dx², reach across (m), width, a tint (×) mixed by `mix`, its roughness. */
    waterline: { y: -0.0058, bend: 9, reach: 0.013, width: 0.0012, tint: [0.85, 0.5, 0.48], mix: 0.7, rough: 0.75 },
    /** Aged socket on the skin (× sag): an ellipse over the upper lid and hood (y over the eye's centre, radii, strength) and a deeper spot by the nose [x in, y, radius, strength] (m). */
    socketSkin: { y: 0.005, rx: 0.018, ry: 0.0085, k: 0.45, med: [0.011, 0.005, 0.008, 0.35] },
    socket: { up: 0.65, band: 0.0028, lo: 0.25, corner: 0.35, base: 0.95, agedUp: 0.25, agedBand: 1.6, agedCorner: 0.3, agedBase: 0.85, caruncle: ['#c06a5e', 0.85], temporal: 0.3, tear: 0.05 },
  },
  /**
   * Female skin and aging (× the face's femininity: the masculine-to-feminine control, 0..1). Sources: men's skin is
   * thicker (Shuster et al. 1975, Br J Dermatol); women lose about 30% of skin collagen in the first 5 years after
   * menopause (Brincat 2000, Maturitas); women's perioral wrinkles are more and deeper (Paes et al. 2009, Aesthet Surg J,
   * PMID 19944990); men's wrinkles, the forehead's most, are more severe and start earlier (Tsukahara et al. 2013, PMID
   * 24267416; Hamer et al. 2017, the Rotterdam Study, PMID 28392345). `fine`: a young woman's finer skin (pore strength ×, pore cells × (smaller pores), grain ×),
   * fading to the shared skin as the skin loosens (sag). `lines` (aged lines, × on the male tuning): women's thinner skin
   * after menopause crinkles finer (`fine`, `coarse`), lines round the mouth are more marked (`perioral`, also the
   * lips' vertical furrows) and forehead lines lighter (`forehead`). `browGroomed`: groomed brows (FACES.sexes) keep
   * hairs only to this share of the band's half height (plucked strays) and their edge noise × `edgeNoise`.
   */
  female: { fine: { pores: 0.7, cells: 1.25, grain: 0.8 }, lines: { fine: 1.2, coarse: 0.75, perioral: 1.6, forehead: 0.7 }, browGroomed: { edge: [0.05, 0.85], edgeNoise: 0.4 } },
  /** Body macros capped above the neck (blended in from `from` to `to`, rest y in metres): a heavy build keeps a strong, not swollen, face. */
  headMacro: { cap: { weight: 0.1, muscle: 0.5 }, from: 1.56, to: 1.63 },
  /** A bun: radius (m), its rest place on the scalp (the back of the crown, followed onto the shaped head), how much of it sinks into the hair. */
  bun: { r: 0.034, at: [0, 1.835, -0.075], sink: 0.35 },
  /** Hairline: the shell starts `shellIn` above the painted edge and rises over `ramp`; painted single hairs reach `fringe` below it; the painted cover softens over `soft` (m). */
  hairline: { shellIn: 0.003, ramp: 0.03, fringe: 0.006, soft: 0.01 },
  /** Hair layers' roughness by style kind. */
  roughness: { skin: 0.6, hair: 0.78, slick: 0.45, beard: 0.82 },
  /** How much of the skin's specular a full cover of short hair takes away (hairs shade each other). */
  hairSpecCut: 0.75,
  /** Skin light: wrap per channel (red wraps furthest: a warm terminator, the cheap look of light under the skin). */
  wrap: [0.3, 0.17, 0.12],
  /** Skin: the detail texture's light and shade kept within [min, max] of the tone; T-zone sheen and cheek roughness. */
  shade: [0.5, 1.25], sheen: 0.22, cheekRough: 0.08,
  /**
   * Skin colour zones: how much deep skin hides them (`dark`), the blood zones' tint (cheeks, nose, ears), the ears'
   * share of it (`ear`) and their own extra pink (`earTint`), the eye sockets' darkening (rgb), round the mouth (fair,
   * deep), and blotches [blood, melanin] (× noise, ±0.5).
   */
  /**
   * Skin's two specular lobes and its peach fuzz (MeshPhysicalMaterial; on for `devices`, or makeFigure's skinLobes).
   * The base specular (roughness above) is the broad lobe; `coat` adds a sharper oily one (clearcoat: strength,
   * roughness; its normal takes `coatBump` of the pores' bump so the oily highlight breaks into crisp specks), × [off,
   * on] the T-zone, × [low, high] the oil patches, `coatBody` of it off the head, `cheekRough` rougher on the cheeks.
   * `fuzz`: vellus hair as a velvet sheen (sheen strength, roughness, colour), seen only at grazing angles; `fuzzNose`
   * of it on the nose and `fuzzBody` off the head. Both lose a hair cover's and the mouth's share. `speck`: the oily
   * lobe breaks into glints (oil beads, pore rims) [cells per m, from, full, share, the pattern's mean]; under a pixel they blend to their mean.
   */
  lobes: { devices: ['desktop'], coat: 0.32, coatRough: 0.4, coatBump: 0.5, tzone: [0.65, 1.0], oil: [0.35, 1.3], coatBody: 0.4, cheekRough: 0.08,
    fuzz: 0.3, fuzzRough: 0.5, fuzzColor: '#e2c8b8', fuzzNose: 0.4, fuzzBody: 0.35, speck: [2000, 0.5, 0.8, 0.2, 0.24] },
  /**
   * No face is a mirror: one side (picked by the seed) has its creases and folds × (1 + k) and the other × (1 - k), and
   * its skin a little redder (`tone`: share, the sun-facing side of a life spent driving or walking one way).
   */
  asym: { creases: 0.15, folds: 0.1, tone: 0.025 },
  /** Oil and pore patches breaking up the sheen: noise scales (per m), roughness swing, specular × [low, high]. */
  oil: { scale: [220, 700], rough: 0.2, spec: [0.45, 1.3] },
  /**
   * Creases as a bump (m): forehead lines, crow's feet, under-eye, the nose-to-mouth fold. depth and width (m), age
   * [no lines, full] (years) and the share a young face keeps, each crease's weight (the fold's line `foldWidth` × the
   * width: soft, the broad fold itself is FACE_RENDER.folds), and the shade a crease adds.
   */
  creases: { smile: 0.8, depth: 0.00035, width: 0.0007, age: [20, 65], young: 0.35, forehead: 0.6, crow: 0.7, under: 0.35, fold: 0.5, foldWidth: 3.0, shade: 0.12 },
  /**
   * Expression wrinkles: fine lines the muscles' pulls make, too small for the mesh, drawn as creases weighted by the AUs
   * (src/face_muscles.js) and lying across each muscle's fibres (Kraissl's lines): `aus` sets the uniform fAU's order.
   * Gains (× the crease's depth, on top of the age's own lines): forehead lines by the frontalis (AU1 inner, AU2 outer),
   * crow's feet and lower-lid lines by the orbital orbicularis (AU6) and the lid tightener (AU7), vertical glabellar lines by
   * the corrugator and a line across the nose's root by the procerus (AU4), bunny lines on the nose's sides (AU9), the
   * chin's dimpling over the mentalis (AU17: pits `chin` [cell size m, share]), radial lip lines (AU23). Places [guesses]
   * on the engine's head (FACE_RENDER.at).
   */
  /**
   * The forehead's lines, irregular as real ones: gaps above the first (m, uneven), the shared wave (m), each line's own
   * wander [m, cycles per m], breaks [share of each line missing, cycles per m] and the width's spread (share).
   */
  foreheadLines: { gaps: [0, 0.0083, 0.0181, 0.0262], wave: 0.0012, wobble: [0.0009, 170], breaks: [0.3, 150], width: 0.3 },
  auCreases: { aus: ['AU1', 'AU2', 'AU4', 'AU6', 'AU7', 'AU9', 'AU17', 'AU23'], forehead: 1.1, crow: 1.5, lid: 0.8, glabella: 1.4, radix: 0.8, bunny: 1.1, chin: [0.0024, 0.9], lips: 0.7 },
  /**
   * Folds of loose skin (with skin_sag.js's volume, which carries the broad roll): a line a → b (front plane, x
   * mirrored, m; + is the hanging side, away from the middle, or up with `up`). Across it a soft rolling `bulge` (m)
   * peaking `at` (m) out on the hanging side (spread `in` toward the line, `out` away), a shallow `groove` (m, spread
   * `gw`) where the skin folds under, and a broad soft shadow (`shade`, centred `so` m off the line, spread `sw` on the
   * side it is cast onto and `swOut` up the hanging side). Strength: `base` (a young face's share) + the sag amount +
   * `smile` × the smile. `taper`: how much of the shade is gone by the line's end. `light`: how much the bulge's crest lightens (the roll catching the light).
   */
  folds: [
    { a: [0.017, 1.702], b: [0.035, 1.661], bulge: 0.0008, at: 0.004, in: 0.0025, out: 0.006, groove: 0.0012, gw: 0.0018, shade: 0.6, taper: 0.55, sw: 0.0036, swOut: 0.0014, so: -0.0010, light: 0.07, base: 0.2, smile: 0.3 },  // nose to mouth (a smile's fold is in the shape now: face_muscles.js)
    { a: [0.027, 1.666], b: [0.031, 1.622], bulge: 0.0006, at: 0.004, in: 0.0025, out: 0.005, groove: 0.0008, gw: 0.0018, shade: 0.30, sw: 0.0035, swOut: 0.0015, so: -0.0008, light: 0.05, base: 0.0 },   // the mouth's corner down (marionette)
    // the bag under the eye sits on the lid-cheek junction (+ up: the bag)
    { a: [0.019, 1.729], b: [0.046, 1.7255], bulge: 0.0006, at: 0.0018, in: 0.0012, out: 0.003, groove: 0.0004, gw: 0.0010, shade: 0.22, sw: 0.0025, swOut: 0.0010, so: -0.0008, base: 0.1, up: true },
    // the upper lid's hood: the skin under the brow hangs over the lid's crease
    { a: [0.0205, 1.7535], b: [0.034, 1.7545], bulge: 0.0006, at: 0.0015, in: 0.001, out: 0.003, groove: 0.0004, gw: 0.0008, shade: 0.22, sw: 0.0014, swOut: 0.0008, so: -0.0006, base: 0.2, up: true },
    { a: [0.034, 1.7545], b: [0.0505, 1.7495], bulge: 0.0008, at: 0.0015, in: 0.001, out: 0.0035, groove: 0.0005, gw: 0.0009, shade: 0.45, sw: 0.0024, swOut: 0.0010, so: -0.0007, base: 0.2, up: true },
  ],
  /**
   * On the near body's fine face (face_subdiv.js, attribute `ffine`) the folds are in the shape (skin_sag.js SAG.folds):
   * the drawn folds above are left out, the nose-to-mouth crease line is scaled by `crease`, and each SAG fold gets a
   * soft shade in its groove (× `shade`, × the sag, + `smile` × a smile), centred `at` × its `over` under the rim and
   * `width` × its `groove` wide. With the anatomy model (skin_age.js) the shade is `anatomy` × the creases the aged shape
   * gained (attribute `ffold`) instead.
   */
  fineFolds: { crease: 0.2, shade: 0.7, at: 0.5, width: 1.3, smile: 0.15, anatomy: 0.35 },
  zones: { dark: 0.2, blood: [1.22, 0.85, 0.83], ear: 1.0, earTint: [1.06, 0.92, 0.94], orb: [0.18, 0.22, 0.16], peri: [0.05, 0.16], mottle: [0.22, 0.14] },
  /**
   * Light through thin tissue (ears, the nose's wings, the lids): skin_thickness.js gives each head vertex its tissue's
   * thickness (attribute `fthin`, up to its maxT). What gets through: exp(-thickness / `mfp`) per channel (mean free
   * path, m: red goes furthest), × `tint` (the blood it passed). Two terms per light: `back` × the light on the far side
   * (N.L behind) and `fwd` × the light seen straight through (V against L bent `distort` toward the normal, ^`power`).
   * `ambient`: thin tissue's share of the ambient light, glowing the same tint; `wrap`: its diffuse wraps further (× its
   * thinness, per channel: light through it softens its shading). Deep skin hides it all by its own colour.
   */
  translucency: { mfp: [0.008, 0.0025, 0.0016], tint: [1.0, 0.42, 0.28], back: 3.0, fwd: 4.0, distort: 0.35, power: 2.0, ambient: 2.0, wrap: [0.6, 0.3, 0.2] },
  /**
   * The key light read as an area light in the skin's specular: the first directional light's lobes (base and oily coat)
   * widen by `keySoft` (added to GGX alpha: about the light's angular half size); 0 keeps a point light. The lab's
   * light rigs set their own (tools/lab_state.js LAB.lights[].keySoft); games keep this default.
   */
  keySoft: 0,
  /**
   * Aged skin, all × the skin's looseness (fSag, skin_sag.js: 0 on a young face, so it keeps its look). `lines`: crepey
   * fine wrinkles following the face's tension lines (horizontal forehead and neck, radial crow's feet, round the lids,
   * slanting down the cheeks, vertical on the upper lip, a crosshatch elsewhere): two octaves, spacing (m) fine and
   * coarse, each `stretch`× longer than wide, line `width` (share of a noise cell), depth [fine, coarse] (m), `cross`: the
   * crossing set's share; once a line is under a pixel (`fade`, × spacing in px) it adds `far` roughness instead; a line's
   * floor darkens by `cavity` and loses `specOcc` of its sheen. `pores`: the cheeks' and nose's coarser pores, stretched
   * down `stretch`× (cells per metre, pit threshold [from, full], depth m). `colour`: `desat` (toward grey), `yellow`
   * (blue cut), `blotch` [scale per m, red, light], lentigines [cells per m, radius share, odds, darkening], telangiectasia
   * [cells per m, line width, redness]. `soft`: the share of the smooth (unbumped) normal the diffuse light uses per
   * channel, r g b (light scattered under the skin blurs its relief, red the most); `curv`: folds of high curvature
   * (1/m, [from, full]) wrap the light further by this much (a fold's shade goes soft and warm, not black).
   */
  aged: {
    lines: { fine: 0.00055, coarse: 0.0017, stretch: 7, width: 0.11, depth: [0.00006, 0.00002], cross: 0.45, fade: [0.35, 0.8], far: 0.1, cavity: 0.22, specOcc: 0.75 },
    pores: { cells: 950, stretch: 1.8, pit: [0.8, 0.9], depth: 0.00008, fade: [0.2, 0.5] },
    colour: { desat: 0.28, yellow: 0.03, speckle: [260, 620, 1500, 0.18], pores: 0.35, blotch: [45, 0.12, 0.06], lentigo: [210, 0.38, 0.2, 0.3], telang: [330, 0.06, 0.45] },
    soft: [0.7, 0.4, 0.1], curv: [60, 300, 0.3],
    /**
     * The skin's texture between the pores and the blotches (a portrait sees it at ~0.5 mm a pixel): `dapple`, uneven
     * pigment in patches a few mm across (octaves of noise, cells per m, weights; `gain` sharpens the patches' edges;
     * `amount`: how much darker and browner (× `tint` r g b) a patch is, the gaps paler; `blood`: an independent field of
     * redder patches at the same scales; `far` [pixel from, full (m), gain]: the dapple grows by gain once the pores
     * and fine lines are under a pixel, their shade gathered into the patches). `zone`: × on the taut forehead, + on the cheeks and nose (sun-worn, their blood
     * showing). `relief`: the surface's lumps (cells per m, height m per octave). Every octave
     * fades once its cell nears a pixel (`fade`, × cells in px): the colour's to its mean, the relief's into `far` roughness.
     */
    texture: {
      dapple: { cells: [140, 300, 600, 1150], weight: [0.1, 0.25, 0.35, 0.3], gain: 1.2, amount: 0.35, far: [0.00025, 0.00055, 1.8], tint: [0.9, 1.0, 1.15], blood: 0.08 },
      relief: { cells: [300, 650, 1300], height: [0.00005, 0.00004, 0.00003], far: 0.06 },
      fade: [0.4, 0.8], zone: [0.6, 0.5],
    },
  },
  /**
   * Upper lashes: cards along the lid's edge, found as the skin that touches the eyeball (within `gap` of its sphere,
   * eyeball [x, y, z, radius], rest space) and turns in toward it (normal · radial under `turn`), `front` of its centre and
   * no lower than `below` under it. `count` per eye, `length` (m, longest mid-lid), `width`, `lift` and `splay` (how
   * far up and out they point), `curl` (upward curve, × length), `shade` (× the hair colour), roots moved `forward` and down by `drop` (m) to clear the lid.
   * `aged` (× the face's sag amount): fewer (count × 1 − count), shorter, less curled, and pointing less up (lift −), so
   * they stay under a hooded lid.
   */
  lashes: { eyeball: [0.0308, 1.7465, 0.1329, 0.0166], gap: 0.0012, turn: 0.45, front: 0.004, below: -0.001, count: 100, length: 0.0065, width: 0.0003, lift: 0.05, splay: 0.35, curl: 0.3, shade: 0.5, forward: 0.0015, drop: 0.0009,
    aged: { count: 0.45, length: 0.45, curl: 0.7, lift: 0.12 } },
  /**
   * Aged lips and the skin round them, all × the sag (fSag: 0 on a young face, which keeps its lips). `colour`: the lip
   * colour goes `toward` the skin's own (× `tint`: a little darker and rosier) and loses saturation (`desat`);
   * `upper`, `lower`: the share of each lip's coloured height lost as it thins (the upper rolls in), `edge`: how much wider the
   * vermilion's border blurs (share of the lips' ellipse), `flatten`: how much of the detail texture's painted (full,
   * young) lips is dropped (× fSag, so the geometry's thinner lips read). `seam`: the line where closed lips meet darkens by [0] on a
   * young face, [1] on an old one, its sheen cut by [2]. `furrows`: vertical lines across the lips (spacing m,
   * half width m, depth m, shade). `perioral`: vertical lines rising from the upper lip's border (spacing m, half width m,
   * longest reach m, fan: how far they lean out from the middle, depth m, shade); each line its own place, length and strength. `shadow`: under the lower lip [y below
   * the mouth m, spread m, half width m, strength] and at the corners [x m, y m, radius m, strength]. `rough`: the lips'
   * roughness swing between moist and dry patches [mean, swing, noise per m].
   */
  lipsAged: {
    colour: { toward: 1.4, tint: [0.87, 0.69, 0.74], desat: 0.3 },
    upper: 0.35, lower: 0.2, edge: 0.5, flatten: 1.2,
    seam: [0.35, 0.5, 0.85],
    furrows: [0.0011, 0.00016, 0.00006, 0.3],
    perioral: [0.0036, 0.0005, 0.005, 0.5, 0.0001, 0.12],
    shadow: { under: [0.0125, 0.0045, 0.017, 0.05], corner: [0.0255, -0.0012, 0.0028, 0.22] },
    rough: [0.5, 0.18, 900],
  },
  /** Inside the mouth: the lining is fully dark behind z [1] and fades out by [0] (rest, m; the lips' front is ~0.165), its colour (linear), the lip line's y. */
  mouth: [0.1608, 0.1595, 0.035, 0.007, 0.006, 1.6707],
  /** Brows: opacity on the fairest and the deepest skin (the contrast a brow makes), how much fair skin lightens it, half height at full thickness (m), strands [cells/m, length, radius (m), share of the dense-hair gap fill]. */
  brow: { opacity: [0.85, 0.92], lighten: 0.05, shift: -0.0035, height: 0.0048, strands: [1600, 0.007, 0.00004, 1],
    /**
     * The band's shape (rest m): the head starts `x0` from the middle and the brow runs `len` × brow_length out; the arch
     * rises `arch` × brow_arch and the tail droops `droop` at its end; half height = `height` × brow_thick^`thickPow`, the cover
     * fading from the line out to `soft` [from, to] × the half height (a gradient, not a cut). `edge`: how much a noise breaks the band's top and
     * bottom (× its half height) and the noise's cells per metre; `lowerAged`: the band sits lower with age (m at sag 1).
     */
    shape: { x0: 0.011, len: 0.042, arch: 0.0045, droop: 0.004, edge: [0.5, 500], lowerAged: 0.003, thickPow: 0.8, soft: [0.0, 1.15] },
    /**
     * Drawn in the skin under the hair cards (the hairs' undercoat and the shade they cast): opacity × the band's, how
     * dark (× brow colour), and the contact shadow on the skin round the hairs (share of the skin's light taken).
     */
    under: { opacity: 0.5, dark: 0.45, shadow: 0.12 },
    /**
     * Brow hairs as geometry: thin ribbons rooted in the band, lying on the skin and lifted `lift` (m) off it (more toward
     * the tip: `rise`), hairs per m² of band (`density`, × brow_thick^`densityPow`), kept with a chance that fades across the band from `edge`[0]
     * to `edge`[1] × its half height and thins by `tail` toward the tail (skin shows between the hairs), `length` (m, [min, max]; × `headLen` at the head: short hairs there, not a tuft), half `width` (m),
     * `segments`; never drawn thinner than `minPx` pixels (their opacity cut to match). Growth: angle up from outward
     * (radians) at the head and at the tail, `herring` (lower hairs point up, upper ones down: radians across the band),
     * `jitter` (radians). Colour: each hair's lightness varies by ± `vary`, a patchy noise (`mottle` [cells/m, ±]) and the head darker by `headDark`. Colour as hair shows it: hairTone (`saturate`, `dark`). Shading: `ao` (indirect light kept, hairs
     * shade each other), `spec` [primary, sharpness, secondary (tinted), sharpness] (Kajiya-Kay along the hair; the skin plane's own specular is
     * dropped and the environment's kept × `envSpec`).
     * `aged` (× the face's sag amount): shares of grey and white hairs (`grey`, `white`, colours sRGB), wiry ones
     * (`wiry` share, length ×`wiryLen`, rising off the skin by `wiryLift` m at the tip, `wiryJitter` radians), and more
     * hairs (`density` ×(1 + k)).
     */
    cards: {
      density: 2.3e6, densityPow: 0.8, edge: [0.1, 1.2], tail: 0.55, length: [0.004, 0.0075], headLen: 0.55, width: 0.000045, lift: 0.00012, rise: 0.0004, segments: 4, minPx: 0.75,
      angle: [0.85, -0.12], herring: 0.55, jitter: 0.2, vary: 0.22, mottle: [180, 0.45], headDark: 0.5, ao: 0.5, spec: [0.01, 120, 0.035, 40], saturate: 1.25, dark: 0.45, envSpec: 0.3,
      aged: { grey: 0.3, white: 0.04, greyColor: '#6e6a65', whiteColor: '#b8b3ab', wiry: 0.1, wiryLen: 2.1, wiryLift: 0.0022, wiryJitter: 0.45, density: 0.3 },
    },
  },
  /** Strand cards over a hair shell: count by style kind, segments, width (m), length (× the style's top length, min m). */
  cards: { count: { short: 700, curly: 500, long: 150 }, rise: { straight: [0.85, 0.1], curly: [0.75, 0.45] }, curlLength: [0.006, 0.35], segments: 3, width: 0.008, lengthK: 1.7, minLength: 0.016, longLength: [0.14, 0.24], longSegments: 6, longWidth: 0.018 },
  /** Beard strands: cells per metre (one strand per cell, two grids), strand radius in a cell, lean down per layer. */
  beard: { cells: 1300, radius: 0.5, lean: 3.2, painted: 0.6 },
  /**
   * Hair from follicles, drawn in the skin (as the pores are): one strand per cell of two offset grids, rooted at a
   * jittered point and lying along the growth direction, `cells` per metre (scalp 1000: ~200 hairs/cm^2; beard 700:
   * ~100/cm^2), strand radius (m), how much of its length shows lying down (`lie`), a soft tint for the hair under the
   * skin and the roots (`shadow`), bump height (× radius). Up close each hair is drawn (never thinner than a pixel, its
   * opacity cut to match); far off, the strands blend to their average cover. Paint styles (shaved, buzz) use it on the
   * scalp, and every face uses it for stubble: beard length runs over `beardLen` (m) with the stubble slider. Curl
   * (hair_curl) winds a hair into a coil: `coil` [width ×(1 + k·curl²), length ×(1 - k·curl)]. Curly hair over ~2 mm long
   * clumps: `clump` [cells per metre, lump height (× length), darkest shade between lumps].
   */
  follicles: {
    scalp: { cells: 1000, radius: 0.000035, lie: 0.8, shadow: 0.22, bump: 1.5, clump: [330, 0.5, 0.45] },
    beard: { cells: 700, radius: 0.00005, lie: 0.75, shadow: 0.16, bump: 1.5, beardLen: [0.0003, 0.003], styleStubble: 0.55 },
    steps: 8, crown: [0, 1.875, -0.01], coil: [10, 0.6],
    /** Dense hair fills the gaps between the strands a pixel searches: (mean cover - [0]) × [1], at most [2]. */
    fill: [0.2, 1.2, 0.9],
    /** Cell size in pixels over which a pixel's strands give way to their mean cover (a cell under [0] px: drawn; over [1]: mean). */
    far: [0.45, 0.9],
  },
  /**
   * Scalp hair's light: `ao` the least ambient a fibre deep in the hair keeps (hairShade.ao sets how fast it falls),
   * `locks` [cells across per m, along, darkening]: broad bands a few mm across, light and dark (as pigment);
   * `low`: darkening where the shell thins at its edge;
   * `shadow`: the share of a shadow map's shade kept on hair (the shadow pass sees every layer and card as solid);
   * `graze` [from, full, cut eased]: seen edge on (1 - |N·V|), the shells' inner layers fill in so the outline's gaps
   * read as hair, not backdrop; `cardEdge`: where a card strand's soft edge starts (share of its width); `tipFade`:
   * card tips' opacity lost (a halo, not strips). Grey hair is a share of white strands (hairShade), not a colour.
   */
  hairLight: { ao: [0.3, 0.45], locks: [140, 14, 0.1], low: 0.25, shadow: 0.35, graze: [0.55, 0.92, 0.6], cardEdge: 0.15, tipFade: 0.6 },
  /**
   * Scalp hair, beard and locs shading: a fibre model (Marschner's three paths, in Karis's real-time form, "Physically
   * Based Hair Shading in Unreal", SIGGRAPH 2016 course) lit along each strand's tangent, plus dual scattering
   * (Zinke et al. 2008) cut to a closed form for the light that goes through many fibres, and self-shadow from the
   * number of fibres between a point and the light.
   * - `eta`: the fibre's refractive index; `shift`: the cuticle scales' tilt (radians; R shifts -2×, TT +1×, TRT +4×);
   * - `rough`: longitudinal roughness by kind (the R lobe's width in radians is rough², TT rough²/2, TRT 2·rough²);
   *   `bn`: azimuthal roughness (pbrt's melanin-to-colour fit is taken at it); `fitW`: channel weights fitting melanin to a colour;
   * - `white`: a white strand's trace pigment [eumelanin, pheomelanin] (its keratin's faint ivory);
   * - `lobes`: [R, TT, TRT] strength (1: as the model has it; TT scaled as Karis's Backlit does: light from behind
   *   reaches a fibre through others); `backlit`: the R lobe kept lit from behind (Karis's
   *   Backlit: its grazing Fresnel flashes on single strands);
   * - `hits`: fibres a ray crosses per metre of full hair (× the shell's density, × (1 - `thinHits` × thin));
   *   `minCos`: the slant past which a path into the hair stops growing; `ao`: how fast ambient falls with the same
   *   fibre count, `aoTop` the share a fibre at the surface keeps (its neighbours hide half its sky); `gap`: the extra
   *   depth (m) in the gaps between locks (hairLight.locks), so locks shade each other rather than change colour;
   * - `ms`: dual scattering: `fresnel` a fibre's mean reflectance, `df`, `db` (Zinke's forward and back density
   *   factors), `back` the back-scatter lobe's shift (radians);
   * - `tilt`: how far each lock's tangent tips toward the scalp normal and back (breaks the highlight into locks);
   * - `lite`: devices that drop the TRT lobe and the many-fibre (global) scattering.
   */
  hairShade: {
    eta: 1.55, shift: 0.035, rough: { hair: 0.4, slick: 0.34, beard: 0.5, solid: 0.45 }, bn: 0.3, white: [0.002, 0.002],
    lobes: [1, 0.4, 0.6], hits: 600, thinHits: 0.6, minCos: 0.2, ao: 0.2, aoTop: 0.85, gap: 0.003,
    ms: { fresnel: 0.07, df: 0.7, db: 0.7, back: -0.07 }, tilt: 0.22, lite: ['phone'], fitW: [0.3, 0.6, 0.1], backlit: 0.25,
  },
  /** Skin tone shifts (skin_hue, skin_sat, skin_light) turn the tone in OKLCh (perceptual): lightness never passes `maxL`. */
  tone: { maxL: 0.95 },
  /** Blush: the cheek apple's centre [x, y] (m, rest), its radii [across, up], a lift toward the temple, strength at 1, and a powder's matte (+roughness). */
  blush: { at: [0.043, 1.709], r: [0.027, 0.019], tilt: 0.35, strength: 0.5, matte: 0.06 },
  /** Eye makeup: shadow over the upper lid (reach above the lash line, m; strength), a liner at the lash line (width m, strength) with a wing past the outer corner, and a satin sheen (−roughness). */
  makeup: { reach: 0.011, shadow: 0.75, liner: [0.0011, 0.85], wing: 0.006, sheen: 0.12 },
  /**
   * Nails: found on the body once per asset (prepareNails): finger tips are the far ends of the finger bones' skin
   * (geodesic distance from the hand), the nail is the back of each tip: `len` (m from the tip; the thumb's own). The
   * back of each hand is found from its skin (`hand` bones): the palm's plane, on the side away from the ball of the
   * thumb (`thumb` bones; it bulges into the palm); a thumb's nail faces away from the other finger tips, turned
   * `thumbBack` of the way to the hand's back; then each settles on its tip's flattest patch (`settle`: mean-shift
   * steps and sharpness over the tip's normals). `back`: how squarely the skin must face the back to be nail; the
   * cuticle's softness; polish roughness.
   */
  nails: { bones: '(HandFinger|Thumb)', hand: '(Hand|FingerBase)$', thumb: 'Thumb', len: 0.0145, thumbLen: 0.016, thumbBack: 0.3, settle: [8, 10, 0.3], tipsPerHand: 5, back: 0.3, soft: 0.12, polishRough: 0.16 },
  /**
   * Shaping the shell and card hair styles: volume adds to the shell's thickness (never below `minShare` of the style's
   * own), lift raises the crown (from `crown` y, m), wave ripples the strands (amplitude × the hair's length, `length`
   * a wavelength in m, long hair's own, the shell's thickness ripple `shell` and its streaks' bend `streak` m), the
   * fringe scales the front cards (front: rest z, y and x limits) and past 1 lets them fall over the forehead (`fall`:
   * how far out they drift per metre; `fallDir`: down and a little forward, x following the root's side). Shell layers keep the style's spacing as the hair thickens, up to `maxLayers`.
   */
  hairShape: { minShare: 0.3, crown: [1.79, 1.86], wave: { amp: 0.25, maxAmp: 0.008, length: 0.03, longAmp: 0.012, longLength: 0.06, shell: 0.25, streak: 0.003 }, front: { z: 0.05, y: 1.845, x: 0.06 }, fall: 0.12, fallDir: [0.3, -1, 0.45], maxLayers: 22 },
  /** Hair tips: where along a strand (0 root .. 1 tip) the tip colour starts and is full. */
  tips: [0.35, 1.0],
  /**
   * Thinning hair (hairThin: 0 full .. 1 sparse): age thins it from `age` [0] to [1] years by up to [2], grey hair by
   * `grey` × hair_grey (grey strands are finer), and hair_thin adds on. Thin hair lets the scalp show: the painted
   * cover keeps 1 - `paint` × thin of itself; the shells' strands fall away (`shell`: the cut, `fine`: strands that
   * much finer) and go see-through (`alpha` [full hair, fully thin], × coverage, as the cards); the cards thin out by
   * `cards` (count) and their strands narrow by `narrow`. The hairline fades in over `band` m (× thin, + `temple`× more
   * at the temples, where it recedes) instead of on a line. `scalp`: the skin under thin hair (shade from the hair,
   * a sheen kept); `strands`: the painted thin hair's strands (cells per m across, length m, sideways warp m). `flyaway`: loose single strands standing off the hair (count [any head, + × thin], length m [min,
   * max], width m, how far they lift away per metre [min, max], `arc` curl [sideways, down] (1/m), opacity), from roots above `above` m over the hairline.
   */
  thin: {
    age: [35, 85, 0.5], grey: 0.25, paint: 0.7, shell: 0.45, fine: 0.6, alpha: [1, 0.5], cards: 0.35, narrow: 0.45,
    band: 0.03, temple: 0.8, scalp: { shade: 0.12, spec: 0.5 }, strands: { cells: 1500, len: 0.007, warp: 0.0015 },
    flyaway: { count: [12, 110], length: [0.008, 0.028], width: 0.0008, out: [0.2, 0.7], arc: [90, 40], opacity: 0.7, above: 0.02 },
  },
};

/** How feminine a face is (0..1): its masculine-to-feminine control (values.gender), for FACE_RENDER.female. */
export function femininity(face) { return Math.min(1, Math.max(0, face?.values?.gender || 0)); }

/** How thin a face's scalp hair is (FACE_RENDER.thin): 0 full .. 1 sparse, from age, grey and hair_thin. */
export function hairThin(face, T = FACE_RENDER.thin) {
  const v = face?.values || {}, age = face?.age ?? 30;
  return Math.min(1, Math.max(0, T.age[2] * smooth(T.age[0], T.age[1], age) + T.grey * (v.hair_grey || 0) + (v.hair_thin || 0)));
}

/** The rest positions every face layer reads (attribute `frest`), set once per mesh; idempotent. */
export function prepareFaceAssets(assets) {
  if (assets.faceReady) return assets;
  for (const m of Object.values(assets.meshes)) {
    const g = m.geometry, p = g.attributes.position;
    if (!g.attributes.frest) g.setAttribute('frest', new THREE.BufferAttribute(Float32Array.from(p.array), 3));
    prepareNails(m);
  }
  assets.faceReady = true; return assets;
}

/**
 * Where the nails are on a skinned body mesh (FACE_RENDER.nails), as attribute `fnail` (idempotent): x is the distance
 * from the nearest finger tip over the nail's length (under 1 on the nail; 9 away from any tip), y how much the
 * surface faces the back of that finger (-1..1). The tips are the far ends of the finger bones' skin, by geodesic
 * distance from where the fingers meet the hand; the shader cuts the nail from both. -> { tips: [[x, y, z]], backs:
 * [[x, y, z]] (each nail's facing), thumbs: [bool], settled: [cos of the settle's turn] }, kept on the geometry.
 */
export function prepareNails(mesh, N = FACE_RENDER.nails) {
  const g = mesh.geometry; if (g.userData.nails) return g.userData.nails;
  const P = g.attributes.frest || g.attributes.position, NR = g.attributes.normal, n = P.count, out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { out[2 * i] = 9; out[2 * i + 1] = -1; }
  const tips = [];
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = mesh.skeleton?.bones || [];
  if (si && sw && g.index && NR && bones.length) {
    const re = new RegExp(N.bones), finger = bones.map((b) => re.test(b.name)), thumb = bones.map((b) => /Thumb/.test(b.name));
    // weld by rest position (UV seams split vertices), then each welded vertex's finger weight
    const key = new Map(), weld = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`; if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
    const fw = new Float32Array(n), tw = new Float32Array(n), get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < n; i++) if (weld[i] === i) for (let k = 0; k < 4; k++) { const b = si[get[k]](i), w = sw[get[k]](i); if (finger[b]) fw[weld[i]] += w; if (thumb[b]) tw[weld[i]] += w; }
    const isF = (i) => fw[i] > 0.5, adj = new Map(), I = g.index.array;
    const link = (a, b) => { if (a === b) return; (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); };
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = weld[I[t + e]], b = weld[I[t + (e + 1) % 3]]; link(a, b); link(b, a); }
    const len = (a, b) => Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b));
    // geodesic distance over the finger skin, from the given sources (Dijkstra; a plain array scan is fast enough here)
    const geodesic = (src, limit = Infinity) => {
      const d = new Map(src.map((s) => [s, 0])), open = new Set(src);
      while (open.size) {
        let u = -1, du = Infinity; for (const x of open) { const dx = d.get(x); if (dx < du) { du = dx; u = x; } }
        open.delete(u); if (du > limit) continue;
        for (const v of adj.get(u) || []) { if (!isF(v)) continue; const nd = du + len(u, v); if (nd < (d.get(v) ?? Infinity)) { d.set(v, nd); open.add(v); } }
      }
      return d;
    };
    const roots = []; for (const [u, vs] of adj) if (isF(u) && [...vs].some((v) => !isF(v))) roots.push(u);
    const fromHand = geodesic(roots), near = new Map(); // welded vertex -> { g, tip }
    const left = new Set(fromHand.keys());
    for (let k = 0; k < 2 * N.tipsPerHand && left.size; k++) {
      let u = -1, du = -1; for (const x of left) { const dx = fromHand.get(x); if (dx > du) { du = dx; u = x; } }
      if (tips.length && du < 0.35 * tips[0].d) break;
      const tip = { i: u, d: du, thumb: tw[u] > 0.5, p: [P.getX(u), P.getY(u), P.getZ(u)] }; tips.push(tip);
      const gd = geodesic([u], 0.03);
      for (const [x, dx] of gd) { left.delete(x); const cur = near.get(x); if (!cur || dx < cur.g) near.set(x, { g: dx, tip }); }
    }
    // the back of each hand: the palm's plane (its least-spread axis), away from the ball of the thumb
    const handRe = new RegExp(N.hand), thumbRe = new RegExp(N.thumb), backOf = {};
    for (const sd of [1, -1]) {
      const pick = (re) => { const out = []; for (let i = 0; i < n; i++) if (weld[i] === i && P.getX(i) * sd > 0) { let w = 0; for (let k = 0; k < 4; k++) if (re.test(bones[si[get[k]](i)].name)) w += sw[get[k]](i); if (w > 0.5) out.push(i); } return out; };
      const hv = pick(handRe), tv = pick(thumbRe); if (hv.length < 4 || !tv.length) continue;
      const mean = (ix) => ix.reduce((c, i) => [c[0] + P.getX(i) / ix.length, c[1] + P.getY(i) / ix.length, c[2] + P.getZ(i) / ix.length], [0, 0, 0]);
      const c = mean(hv), tc = mean(tv), C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (const i of hv) { const d = [P.getX(i) - c[0], P.getY(i) - c[1], P.getZ(i) - c[2]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]; }
      const nrm = leastAxis(C), side = (tc[0] - c[0]) * nrm[0] + (tc[1] - c[1]) * nrm[1] + (tc[2] - c[2]) * nrm[2];
      backOf[sd] = nrm.map((x) => (side > 0 ? -x : x));
    }
    // each tip's axis (from the finger 15..25 mm back to the tip) and its back (the hand's back, square to the axis)
    for (const tip of tips) {
      const c = [0, 0, 0]; let m = 0;
      for (const [x, o] of near) if (o.tip === tip && o.g > 0.015 && o.g < 0.025) { c[0] += P.getX(x); c[1] += P.getY(x); c[2] += P.getZ(x); m++; }
      const ax = m ? [tip.p[0] - c[0] / m, tip.p[1] - c[1] / m, tip.p[2] - c[2] / m] : [0, -1, 0], al = Math.hypot(...ax) || 1; ax.forEach((x, k) => { ax[k] = x / al; });
      let dr = backOf[Math.sign(tip.p[0]) || 1] || [Math.sign(tip.p[0]) || 1, 0, 0];
      if (tip.thumb) { // the thumb's nail turns away from the fingers it opposes (toward the hand's back by N.thumbBack)
        const o = tips.filter((t) => !t.thumb && Math.sign(t.p[0]) === Math.sign(tip.p[0])), f = [0, 0, 0];
        for (const t of o) for (let k = 0; k < 3; k++) f[k] += t.p[k] / o.length;
        if (o.length) { const aw = [tip.p[0] - f[0], tip.p[1] - f[1], tip.p[2] - f[2]], l = Math.hypot(...aw) || 1; dr = dr.map((x, k) => x * N.thumbBack + (aw[k] / l) * (1 - N.thumbBack)); }
      }
      const dd = dr[0] * ax[0] + dr[1] * ax[1] + dr[2] * ax[2];
      let b = [dr[0] - ax[0] * dd, dr[1] - ax[1] * dd, dr[2] - ax[2] * dd], bl = Math.hypot(...b) || 1; b = b.map((x) => x / bl); const b0 = b;
      // the nail plate is flat: its normals bunch together, so shift the back to the nearest bunch of the tip's normals
      // (a little finger's nail rolls outward from the hand's back)
      const ns = []; for (let i = 0; i < n; i++) { const o = near.get(weld[i]); if (o && o.tip === tip && o.g < (tip.thumb ? N.thumbLen : N.len)) ns.push([NR.getX(i), NR.getY(i), NR.getZ(i)]); }
      for (let it = 0; it < N.settle[0] && ns.length; it++) {
        const s = [0, 0, 0]; for (const v of ns) { const w = Math.exp(N.settle[1] * (v[0] * b[0] + v[1] * b[1] + v[2] * b[2] - 1)) * Math.max(0, v[0] * b0[0] + v[1] * b0[1] + v[2] * b0[2]) ** 2; s[0] += v[0] * w; s[1] += v[1] * w; s[2] += v[2] * w; }
        const sl = Math.hypot(...s); if (sl > 1e-9) b = s.map((x) => x / sl);
      }
      tip.shift = b[0] * b0[0] + b[1] * b0[1] + b[2] * b0[2]; tip.back = tip.shift > N.settle[2] ? b : b0; // never far off the hand's back
    }
    for (let i = 0; i < n; i++) {
      const o = near.get(weld[i]); if (!o) continue; const L = o.tip.thumb ? N.thumbLen : N.len;
      out[2 * i] = Math.min(9, o.g / L); const bk = o.tip.back;
      out[2 * i + 1] = NR.getX(i) * bk[0] + NR.getY(i) * bk[1] + NR.getZ(i) * bk[2];
    }
  }
  g.setAttribute('fnail', new THREE.BufferAttribute(out, 2));
  g.userData.nails = { tips: tips.map((t) => t.p), backs: tips.map((t) => t.back), thumbs: tips.map((t) => t.thumb), settled: tips.map((t) => t.shift) };
  return g.userData.nails;
}

const lin = (hex) => new THREE.Color(hex);
/**
 * A hair colour as hair shows it (linear): light scattered through many fibres takes the colour again at each bounce, so
 * hair reads deeper and more saturated than its single-fibre colour: each channel × (c / luminance)^k
 * (FACE_RENDER.brow.cards.saturate), then × `dark`. A grey or white hair stays grey.
 */
export function hairTone(c, k = FACE_RENDER.brow.cards.saturate, dark = FACE_RENDER.brow.cards.dark) {
  const l = Math.max(1e-4, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722), f = (x) => Math.min(1, x * Math.pow(Math.max(x, 1e-5) / l, k) * dark);
  return new THREE.Color().setRGB(f(c.r), f(c.g), f(c.b), THREE.LinearSRGBColorSpace);
}

// ---- Hair pigment (FACE_RENDER.hairShade) ----------------------------------------------------------------------------
// Melanin to absorption and absorption to the colour of a dense mass of hair: the mapping published with pbrt-v3
// (Pharr, Jakob, Humphreys; src/materials/hair.cpp, BSD-2-Clause licence; after Chiang et al. 2016, "A Practical and
// Controllable Hair and Fur Model for Production Path Tracing"). Absorption is per unit of fibre radius.
const EUMELANIN = [0.419, 0.697, 1.37], PHEOMELANIN = [0.187, 0.4, 1.05];
/** Chiang's fit: how a dense mass's colour falls with sqrt(absorption), for azimuthal roughness bn. */
const massK = (bn) => 5.969 - 0.215 * bn + 2.532 * bn ** 2 - 10.73 * bn ** 3 + 5.574 * bn ** 4 + 0.245 * bn ** 5;
/** Absorption [r, g, b] (per fibre radius) of a fibre with eumelanin ce and pheomelanin cp. */
export function melaninSigma(ce, cp) { return EUMELANIN.map((e, i) => ce * e + cp * PHEOMELANIN[i]); }
/** The colour (linear [r, g, b]) a dense mass of fibres with absorption sigma shows, for azimuthal roughness bn. */
export function hairMassColor(sigma, bn = FACE_RENDER.hairShade.bn) { const k = massK(bn); return sigma.map((s) => Math.exp(-Math.sqrt(Math.max(0, s)) * k)); }
/**
 * Melanin from a hair colour (linear THREE.Color or [r, g, b]): the eumelanin and pheomelanin (both >= 0) whose dense
 * mass (hairMassColor) comes closest to it, matched in cube-root colour (near how the eye compares them; FACE_RENDER.hairShade.fitW
 * weighs the channels), by a coarse grid then a finer one round the best. -> { ce, cp }.
 */
export function melaninFromColor(c, bn = FACE_RENDER.hairShade.bn, W = FACE_RENDER.hairShade.fitW) {
  const rgb = Array.isArray(c) ? c : [c.r, c.g, c.b], k = massK(bn), t = rgb.map((x) => Math.cbrt(Math.min(1, Math.max(0, x))));
  const err = (ce, cp) => { let e = 0; for (let i = 0; i < 3; i++) { const d = Math.exp(-Math.sqrt(ce * EUMELANIN[i] + cp * PHEOMELANIN[i]) * k / 3) - t[i]; e += W[i] * d * d; } return e; };
  let best = { ce: 0, cp: 0, e: err(0, 0) }, lo = [0, 0], hi = [12, 12];
  for (let pass = 0; pass < 4; pass++) {
    const N = 40, b0 = best;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      // the first pass spaced on a square root (most hair colours sit at low melanin)
      const u = i / N, v = j / N, ce = pass ? lo[0] + (hi[0] - lo[0]) * u : hi[0] * u * u, cp = pass ? lo[1] + (hi[1] - lo[1]) * v : hi[1] * v * v, e = err(ce, cp);
      if (e < best.e) best = { ce, cp, e };
    }
    const span = pass ? (hi[0] - lo[0]) / 8 : Math.max(0.05, best.ce * 0.3), spanP = pass ? (hi[1] - lo[1]) / 8 : Math.max(0.05, best.cp * 0.3);
    lo = [Math.max(0, best.ce - span), Math.max(0, best.cp - spanP)]; hi = [best.ce + span, best.cp + spanP]; if (b0 === best && pass) break;
  }
  return { ce: best.ce, cp: best.cp };
}
/**
 * A face's hair pigment: eumelanin and pheomelanin from its hair colour (pbrt's inverse), the grey share (hair_grey:
 * the share of strands that are white, not a colour blend) and the white strands' own trace pigment
 * (FACE_RENDER.hairShade.white). -> { ce, cp, grey, sigma (pigmented strands), sigmaWhite, color (linear mass colour) }.
 */
export function hairPigment(face, HS = FACE_RENDER.hairShade) {
  const c = lin(face?.colors?.hair_color || '#1a1410'), { ce, cp } = melaninFromColor(c, HS.bn), sigma = melaninSigma(ce, cp), sigmaWhite = melaninSigma(...HS.white);
  return { ce, cp, grey: Math.min(1, Math.max(0, face?.values?.hair_grey || 0)), sigma, sigmaWhite, color: hairMassColor(sigma, HS.bn) };
}

/** The unit axis a symmetric 3×3 matrix stretches least along (Jacobi rotations): a point cloud's plane normal from its covariance. */
function leastAxis(M) {
  const A = M.map((r) => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 50; it++) {
    let p = 0, q = 1; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.abs(A[i][j]) > Math.abs(A[p][q])) { p = i; q = j; }
    if (Math.abs(A[p][q]) < 1e-15) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
  }
  const k = [0, 1, 2].reduce((b, i) => (A[i][i] < A[b][b] ? i : b), 0), v = [V[0][k], V[1][k], V[2][k]], l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
}

/**
 * A skin tone turned in OKLCh, a perceptual space (so a hue turn keeps the tone's lightness and a saturation change
 * keeps its hue): hue in turns (-0.5..0.5), sat and light as factors on chroma and lightness (lightness capped at
 * FACE_RENDER.tone.maxL). Out-of-gamut results lose chroma, not hue. -> THREE.Color (linear); no change returns the tone.
 */
export function shiftTone(hex, hue = 0, sat = 1, light = 1, T = FACE_RENDER.tone) {
  const c = lin(hex); if (!hue && sat === 1 && light === 1) return c;
  const cb = Math.cbrt, l = cb(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b), m = cb(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b), s = cb(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  const L0 = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a0 = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, b0 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const L = Math.min(T.maxL, Math.max(0, L0 * light)), h = Math.atan2(b0, a0) + hue * 2 * Math.PI;
  const rgb = (C) => {
    const A = C * Math.cos(h), B = C * Math.sin(h), l_ = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m_ = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s_ = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_, -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_, -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_];
  };
  let C = Math.hypot(a0, b0) * Math.max(0, sat), out = rgb(C);
  for (let k = 0; k < 30 && out.some((x) => x < 0 || x > 1); k++) { C *= 0.9; out = rgb(C); }
  return new THREE.Color().setRGB(...out.map((x) => Math.min(1, Math.max(0, x))), THREE.LinearSRGBColorSpace);
}
const seedOf = (face) => ((face.seed >>> 0) % 9973) / 9973;

// ---- GLSL shared by skin, hair and beard ----------------------------------------------------------------------------
const NOISE = `
float fH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fH(i), fH(i + vec3(1,0,0)), f.x), mix(fH(i + vec3(0,1,0)), fH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fH(i + vec3(0,0,1)), fH(i + vec3(1,0,1)), f.x), mix(fH(i + vec3(0,1,1)), fH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fFbm(vec3 p) { return fN(p) * 0.5 + fN(p * 2.03) * 0.3 + fN(p * 4.1) * 0.2; }
// dots: a jittered point per cell, 1 inside radius r (cells of 1)
float fDots(vec3 p, float r, float odds, float s) { vec3 i = floor(p); vec3 c = vec3(fH(i + s), fH(i + s + 3.1), fH(i + s + 7.7));
  float on = step(1.0 - odds, fH(i + s + 11.3)); return on * (1.0 - smoothstep(r * 0.6, r, length(fract(p) - c))); }
// hair from follicles (FACE_RENDER.follicles): q rest position (m), n the surface normal, d the growth direction,
// cells per metre, L strand length (m), R radius (m), pix a pixel's size (m). x: cover (0..1), y: height (share of R)
vec2 fStrands(vec3 q, vec3 n, vec3 d, float cells, float L, float R, float pix, float s, float curl, float fillK) {
  d = d - n * dot(d, n); float dl = length(d); d = dl > 1e-4 ? d / dl : normalize(cross(n, vec3(1.0, 0.0, 0.0)));
  // a curl winds each hair into a coil: wider and shorter, a ripple along it (coily hair mats the scalp)
  float Lc = L * cells * (1.0 - ${FACE_RENDER.follicles.coil[1].toFixed(2)} * curl), Rc = R * cells * (1.0 + ${FACE_RENDER.follicles.coil[0].toFixed(1)} * curl * curl), pc = pix * cells, r = max(Rc, pc * 0.6), op = Rc / r;
  float mean = clamp(4.0 * Rc * (Lc + Rc), 0.0, 1.0);          // two strands a cell, each about 2R by L
  float far = smoothstep(${FACE_RENDER.follicles.far[0].toFixed(2)}, ${FACE_RENDER.follicles.far[1].toFixed(2)}, pc); // strands near a pixel wide alias: blend to their mean
  if (far > 0.999) return vec2(mean, 0.5 * mean);
  float best = 0.0, hgt = 0.0; vec3 p = q * cells;
  for (int g = 0; g < 2; g++) {
    vec3 pg = p + float(g) * vec3(0.5, 0.37, 0.21);
    for (int k = 0; k < ${FACE_RENDER.follicles.steps}; k++) {
      float t = float(k) * 0.7; if (t > Lc + 0.71) break;
      vec3 i = floor(pg - d * t), c = i + vec3(fH(i + s), fH(i + s + 3.1), fH(i + s + 7.7));
      vec3 rel = pg - c; rel -= n * dot(rel, n);                    // the root on the skin's plane
      float ln = Lc * (0.55 + 0.45 * fH(i + s + 5.3)), u = clamp(dot(rel, d), 0.0, ln);
      float w = r * (1.0 - 0.45 * u / max(ln, 1e-3));               // tapering to the tip
      float cv = (1.0 - smoothstep(w * 0.45, w, length(rel - d * u))) * op * mix(1.0, 0.6 + 0.4 * sin(u / max(Rc, 1e-3) * 2.5 + fH(i + s + 9.1) * 6.283), curl);
      if (cv > best) { best = cv; hgt = (1.0 - 0.5 * u / max(ln, 1e-3)); }
    }
  }
  // the neighbours' strands (not searched) fill the gaps where hair is dense: lower down, so they read darker
  float fill = clamp((mean - ${FACE_RENDER.follicles.fill[0].toFixed(2)}) * ${FACE_RENDER.follicles.fill[1].toFixed(2)}, 0.0, ${FACE_RENDER.follicles.fill[2].toFixed(2)}) * fillK;
  hgt = mix(0.25, hgt, best / max(best + (1.0 - best) * fill, 1e-3)); best += (1.0 - best) * fill;
  return mix(vec2(best, best * hgt), vec2(mean, 0.5 * mean), far);
}
`;
// regions, in rest space: q = rest position. A = angle round the head from the front (0) to the back (pi).
const REGIONS = (A) => `
const vec3 fEye = vec3(${A.eye.map((x) => x.toFixed(4)).join(',')});
const vec3 fCen = vec3(${A.centre.map((x) => x.toFixed(4)).join(',')});
float fAng(vec3 q) { return atan(abs(q.x), q.z - fCen.z); }
// the scalp's lower edge by angle: forehead, temples, sideburn, over the ear, behind the ear, nape
float fHairY(vec3 q, float recede) {
  float a = fAng(q);
  float front = ${A.hairFront.toFixed(4)} + recede * (0.026 + 0.03 * smoothstep(0.012, 0.045, abs(q.x)));
  float temple = front - 0.012 + recede * 0.012;
  float y = mix(front, temple, smoothstep(0.35, 0.75, a));
  y = mix(y, ${(A.aboveEar - 0.04).toFixed(4)}, smoothstep(0.85, 1.05, a));            // sideburn in front of the ear
  y = mix(y, ${A.aboveEar.toFixed(4)}, smoothstep(1.12, 1.25, a));                    // over the ear
  y = mix(y, ${(A.nape + 0.035).toFixed(4)}, smoothstep(1.65, 2.0, a));               // behind the ear
  y = mix(y, ${A.nape.toFixed(4)}, smoothstep(2.1, 2.6, a));                          // nape
  return y;
}
// where a beard grows (0..1, soft), and its parts: x cheeks, y chin, z upper lip, w jaw line
vec4 fBeardParts(vec3 q) {
  float a = fAng(q), X = abs(q.x);
  float front = smoothstep(${(A.earX - 0.01).toFixed(3)}, ${(A.earX - 0.025).toFixed(3)}, X) * step(-0.01, q.z);
  float top = mix(1.712, 1.738, smoothstep(0.55, 1.0, a));                            // cheek line rising to the sideburn
  top = mix(top, ${A.noseBase[1].toFixed(4)}, 1.0 - smoothstep(0.022, 0.04, X));         // under the nose
  float jawY = mix(1.638, 1.676, smoothstep(0.3, 1.1, a));
  float under = smoothstep(jawY - 0.03, jawY - 0.016, q.y);                            // under the jaw, not down the neck
  float cheek = (1.0 - smoothstep(top - 0.014, top + 0.004 + 0.006 * fN(q * 500.0), q.y)) * front * under;
  float chin = (1.0 - smoothstep(0.022, 0.034, X)) * (1.0 - smoothstep(1.664, 1.668, q.y)) * step(0.09, q.z) * under;
  float lip = (1.0 - smoothstep(0.022, 0.036, X)) * smoothstep(1.681, 1.686, q.y) * (1.0 - smoothstep(${A.noseBase[1].toFixed(4)}, ${(A.noseBase[1] + 0.004).toFixed(4)}, q.y)) * step(0.13, q.z);
  float jaw = (1.0 - smoothstep(jawY + 0.01, jawY + 0.02, q.y)) * cheek;
  return vec4(cheek, chin, lip, jaw);
}
float fLips(vec3 q) { vec2 d = vec2(q.x / 0.0245, (q.y - ${A.mouth[1].toFixed(4)}) / mix(0.0115, 0.0095, step(${A.mouth[1].toFixed(4)}, q.y)));
  return (1.0 - smoothstep(0.75, 1.05, length(d))) * step(0.14, q.z); }
`;

// wrapped diffuse for skin: each channel's light reaches past the terminator by fWrap (specular keeps the plain N.L)
const wrapLight = (T = FACE_RENDER.translucency) => {
  const a = 'vec3 irradiance = dotNL * directLight.color;', b = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  const src = THREE.ShaderChunk.lights_physical_pars_fragment;
  if (!src.includes(a) || !src.includes(b)) return '#include <lights_physical_pars_fragment>'; // a three.js that moved it: plain light
  // aged skin (FACE_RENDER.aged): each channel's diffuse sees the relief through its own share of the smooth normal, and
  // tight folds wrap further (light under the skin softens and warms a fold's shade)
  return src.replace(a, `${a}
\tvec3 fSk = fSoftK(); vec3 fL = directLight.direction;
\tvec3 fDots3 = vec3( dot( normalize( mix( geometryNormal, fSoftN, fSk.r ) ), fL ), dot( normalize( mix( geometryNormal, fSoftN, fSk.g ) ), fL ), dot( normalize( mix( geometryNormal, fSoftN, fSk.b ) ), fL ) );
\tvec3 fW = fWrap + fCurvW() + vThin * vec3( ${T.wrap.map((x) => x.toFixed(3)).join(', ')} );
\tvec3 fWrapIrr = saturate( ( fDots3 + fW ) / ( 1.0 + fW ) ) * directLight.color;`)
    .replace(b, `reflectedLight.directDiffuse += fWrapIrr * BRDF_Lambert( material.diffuseColor );
\t// light through thin tissue (FACE_RENDER.translucency): from behind (N.L on the far side) and seen straight through
\tif ( vThin > 0.001 ) {
\t\tvec3 fTr = exp( - ( 1.0 - vThin ) * ${SKIN_THICK.maxT.toFixed(4)} / vec3( ${T.mfp.map((x) => x.toFixed(5)).join(', ')} ) ) * smoothstep( 0.0, 0.08, vThin );
\t\tvec3 fHt = normalize( fL + geometryNormal * ${T.distort.toFixed(3)} );
\t\tfloat fThru = ${T.back.toFixed(3)} * saturate( - dot( geometryNormal, fL ) ) + ${T.fwd.toFixed(3)} * pow( saturate( dot( geometryViewDir, - fHt ) ), ${T.power.toFixed(2)} );
\t\treflectedLight.directDiffuse += fTr * fThru * directLight.color * BRDF_Lambert( material.diffuseColor * vec3( ${T.tint.map((x) => x.toFixed(3)).join(', ')} ) );
\t}`)
    // the key light as an area light (FACE_RENDER.keySoft): its specular lobes widen, the other lights' keep their own
    .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
\tPhysicalMaterial fKeyM = material;
\tif ( fDirI == 0 && fKeySoft > 0.0 ) {
\t\tfKeyM.roughness = sqrt( min( 1.0, pow2( material.roughness ) + fKeySoft ) );
\t\t#ifdef USE_CLEARCOAT
\t\tfKeyM.clearcoatRoughness = sqrt( min( 1.0, pow2( material.clearcoatRoughness ) + fKeySoft ) );
\t\t#endif
\t}`)
    .replace('BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material )', 'BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, fKeyM )')
    .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, fKeyM );')
    // thin tissue glows with a share of the ambient light too
    .replace('reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
\tif ( vThin > 0.001 ) reflectedLight.indirectDiffuse += ${T.ambient.toFixed(3)} * exp( - ( 1.0 - vThin ) * ${SKIN_THICK.maxT.toFixed(4)} / vec3( ${T.mfp.map((x) => x.toFixed(5)).join(', ')} ) ) * smoothstep( 0.0, 0.08, vThin ) * irradiance * BRDF_Lambert( material.diffuseColor * vec3( ${T.tint.map((x) => x.toFixed(3)).join(', ')} ) );`);
};
// which directional light the loop is on (the key is the first: wrapLight's area-light key)
const DIR_INDEX = (() => {
  const a = 'getDirectionalLightInfo( directionalLight, directLight );', src = THREE.ShaderChunk.lights_fragment_begin;
  return src.includes(a) ? src.replace(a, `${a}\n\t\tfDirI = UNROLLED_LOOP_INDEX;`) : '#include <lights_fragment_begin>';
})();

// ---- the skin ---------------------------------------------------------------------------------------------------------
/**
 * The figure's skin with the face's layers: tone and undertone over the detail texture's light and shade, lips,
 * under-eye shade, freckles, blemishes and moles, scars, stubble and painted facial hair, the hair painted on the scalp
 * (short cuts, the root of every cut, fades), and brows. make: (map, normalMap) -> material (figures.js skinMaterial).
 */
export function faceSkinMaterial(assets, face, make, o = {}) {
  const tex = assets.skins[FACE_RENDER.detail] || Object.values(assets.skins)[0] || null, AC = FACE_RENDER.auCreases, FL = FACE_RENDER.foreheadLines, BS = FACE_RENDER.brow.shape, BU = FACE_RENDER.brow.under, TS = FACE_RENDER.thin.strands, MK = FACE_RENDER, Z = FACE_RENDER.zones, C = FACE_RENDER.creases, AG = FACE_RENDER.aged, LB = FACE_RENDER.lobes, FG = FACE_RENDER.fineFolds, LA = FACE_RENDER.lipsAged, TX = FACE_RENDER.aged.texture, WL = FACE_RENDER.eye.waterline, SS = FACE_RENDER.eye.socketSkin;
  const lobes = o.lobes ?? LB.devices.includes(o.device);
  const FF = FACE_RENDER.female.fine, fk = femininity(face) * (1 - sagAmount(face)), fine = { pores: 1 + (FF.pores - 1) * fk, cells: 1 + (FF.cells - 1) * fk, grain: 1 + (FF.grain - 1) * fk }; // a young woman's finer skin
  const m = make(tex, assets.normal, undefined, { ...(lobes ? { lobes: LB } : {}), fine }); m.roughness = FACE_RENDER.roughness.skin;
  const v = face.values || {}, st = FACES.hairStyles[face.choices?.hair] || {}, bd = FACES.beardStyles[face.choices?.beard] || FACES.beardStyles.clean;
  const hair = lin(face.colors?.hair_color || '#1a1410').lerp(lin(FACES.grey.color), (v.hair_grey || 0) * 0.85);
  const scalpCover = face.choices?.hair === 'shaved' ? 0.32 : st.paint ? (st.rows ? 0.95 : 0.8) : 1;
  const longBeard = (bd.len || 0) > 0;
  const FS = FACE_RENDER.follicles.scalp, FB = FACE_RENDER.follicles.beard, hairChoice = face.choices?.hair;
  const folScalp = !!st.paint && !st.rows && hairChoice !== 'none';
  const stubble = Math.max(v.stubble || 0, bd.stubble ? FB.styleStubble : 0);
  // brows: hair-coloured, lighter and fainter on fair skin (a dark band reads heavy there), stronger on deep skin
  const skinC = shiftTone(face.colors?.skin || '#c68e65', v.skin_hue || 0, v.skin_sat ?? 1, v.skin_light ?? 1), skinL = skinC.r * 0.3 + skinC.g * 0.55 + skinC.b * 0.15, fair = Math.min(1, Math.max(0, (skinL - 0.05) / 0.45));
  const browC = hairTone(lin(face.colors?.brow_color || face.colors?.hair_color || '#2a1e16')).lerp(skinC, FACE_RENDER.brow.lighten * fair);
  const browOpacity = FACE_RENDER.brow.opacity[1] + (FACE_RENDER.brow.opacity[0] - FACE_RENDER.brow.opacity[1]) * fair;
  const U = {
    fTone: { value: skinC.clone() },
    fMeanL: { value: 0.38 },
    fHair: { value: hair },
    fHairP: { value: new THREE.Vector4(v.hairline || 0, v.hair_fade || 0, face.choices?.hair === 'none' ? 0 : scalpCover, st.waves ? 1 : st.rows ? 2 : 0) },
    // thinning hair (FACE_RENDER.thin) over a shell cut's painted scalp: thin, hairline band (m), temple widening, paint cut
    fThin: { value: new THREE.Vector4(st.paint ? 0 : hairThin(face), FACE_RENDER.thin.band, FACE_RENDER.thin.temple, FACE_RENDER.thin.paint) },
    fThinF: { value: new THREE.Vector2(st.back ? 1 : 0, st.part ? (v.hair_part || 0) : 0) }, // the cut's flow: back, the part
    fBeard: { value: new THREE.Vector4(bd.area >= 1 ? 1 : (bd.cheek || 0), bd.chin || bd.area >= 1 ? 1 : 0, bd.lip || bd.area >= 1 ? 1 : 0, bd.jaw || 0) },
    fBeardP: { value: new THREE.Vector4(v.stubble || 0, v.beard_density ?? 1, longBeard ? 1 : (bd.stubble ? 0 : bd.area ? 0.75 : 0), seedOf(face)) },
    fBrow: { value: new THREE.Vector4(v.brow_thick ?? 1, v.brow_arch || 0, v.brow_length ?? 1, browOpacity) },
    fBrowC: { value: browC },
    fWrap: { value: new THREE.Vector3(...FACE_RENDER.wrap) },
    fKeySoft: { value: FACE_RENDER.keySoft }, // the key light as an area light (the lab's rig sets it)
    fMarks: { value: new THREE.Vector4(v.freckles || 0, v.blemishes || 0, v.scars || 0, seedOf(face)) },
    fSex: { value: (() => { const k = femininity(face), L = FACE_RENDER.female.lines, f = (x) => 1 + (x - 1) * k; return new THREE.Vector4(f(L.perioral), f(L.forehead), f(L.fine), f(L.coarse)); })() }, // female aging (FACE_RENDER.female.lines): perioral, forehead, fine, coarse ×
    fSag: { value: sagAmount(face) }, // loose skin (skin_sag.js): the folds' edges, drawn as a bump
    fAU: { value: new Float32Array(8) }, // the expression's AU weights, FACE_RENDER.auCreases.aus order (figures.js setExpression)
    fOpen: { value: 0 }, fSmile: { value: 0 }, // expression weights the folds deepen with // the jaw's opening (figures.js setExpression): the lips' lining and slit darken only as it opens
    fCrease: { value: (() => { const C = FACE_RENDER.creases, a = Math.min(1, Math.max(0, ((face.age ?? 30) - C.age[0]) / (C.age[1] - C.age[0]))); return C.young + (1 - C.young) * a; })() },
    fAge: { value: new THREE.Vector4(v.under_eye || 0, v.age_spots || 0, v.skin_shine ?? 0.5, v.lips_mix ?? 0.4) },
    fLipC: { value: lin(face.colors?.lips || '#9a5a4a') },
    fShineK: { value: new THREE.Vector2(FACE_RENDER.sheen, FACE_RENDER.cheekRough) },
    // follicles: scalp strand length (m; 0: the scalp is painted as before), beard strand length (m), stubble amount
    fFol: { value: new THREE.Vector4(folScalp ? st.len * (v.hair_length ?? 1) : 0, FB.beardLen[0] + (FB.beardLen[1] - FB.beardLen[0]) * stubble, stubble, v.hair_curl || 0) },
    // make-up and nails: colour (linear) and amount
    fBlush: { value: new THREE.Vector4(...lin(face.colors?.blush_color || '#d0646a').toArray(), v.blush || 0) },
    fMakeup: { value: new THREE.Vector4(...lin(face.colors?.makeup_color || '#3a2a40').toArray(), v.makeup_eyes || 0) },
    fNail: { value: new THREE.Vector4(...lin(face.colors?.nails || '#ffffff').toArray(), v.nails_mix || 0) },
  };
  const prev = m.onBeforeCompile, hasSkin = !!m.userData.skin;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 frest; attribute vec2 fnail; attribute float fseam; attribute float ffine; attribute float fthin; attribute float ffold; varying vec3 vRest; varying vec2 vNail; varying float vSeam; varying float vFine; varying float vThin; varying float vFold;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = frest; vNail = fnail; vSeam = fseam; vFine = ffine; vThin = fthin; vFold = ffold;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying float vThin; uniform float fKeySoft; int fDirI = -1; uniform vec3 fTone; uniform float fMeanL; uniform vec3 fHair; uniform vec4 fHairP; uniform vec4 fThin; uniform vec2 fThinF; uniform vec4 fBeard; uniform vec4 fBeardP;
uniform vec4 fBrow; uniform vec3 fBrowC; uniform vec4 fMarks; uniform vec4 fAge; uniform vec3 fLipC; uniform vec3 fWrap; uniform vec2 fShineK; uniform vec4 fFol; float fShine; float fCheek; float fHairCov; float fMouth; float fOil; float fWL; varying float vSeam; varying float vFine; varying float vFold; uniform float fCrease; uniform vec4 fSex; uniform float fOpen; uniform float fSag; uniform float fSmile; uniform float fAU[8];
// a fold along a line (front plane, x mirrored): signed distance (+ away from the middle) and how far along (0..1)
vec2 fFold(vec2 p, vec2 a, vec2 b, float up) { vec2 ba = b - a, pa = p - a; float t = dot(pa, ba) / dot(ba, ba); vec2 nn = normalize(vec2(-ba.y, ba.x)); if ((up > 0.5 ? nn.y : nn.x) < 0.0) nn = -nn; return vec2(dot(pa, nn), t); }
float fSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
uniform vec4 fBlush; uniform vec4 fMakeup; uniform vec4 fNail; varying vec2 vNail; float fMakeRough; float fNailK;
float fCoatK = 1.0; float fFuzzK = 1.0; float fCoatR = 0.0; // the oily lobe's and the peach fuzz's share here, the oily lobe's added roughness (FACE_RENDER.lobes)
// aged skin (FACE_RENDER.aged): the smooth normal and its curvature (1/m), a line's floor, fine lines under a pixel
vec3 fSoftN = vec3(0.0, 0.0, 1.0); float fCurv = 0.0; float fCav = 0.0; float fCrepeFar = 0.0; float fReliefFar = 0.0; float fTexZ = 1.0;
vec3 fSoftK() { return vec3(${AG.soft.map((x) => x.toFixed(3)).join(', ')}) * fSag; }
vec3 fCurvW() { return vec3(1.0, 0.55, 0.35) * ${AG.curv[2].toFixed(3)} * smoothstep(${AG.curv[0].toFixed(1)}, ${AG.curv[1].toFixed(1)}, fCurv) * fSag; }
${NOISE}${REGIONS(FACE_RENDER.at)}
// aged lips (FACE_RENDER.lipsAged): the coloured lips as the upper lip thins and its border blurs; the lips' mask and the closed seam for the light
float fLipK = 0.0; float fSeamK = 0.0;
float fLipsA(vec3 q) { float my = ${FACE_RENDER.at.mouth[1].toFixed(4)}, up = step(my, q.y);
  vec2 d = vec2(q.x / 0.0245, (q.y - my) / mix(0.0115 * (1.0 - ${LA.lower.toFixed(3)} * fSag), 0.0095 * (1.0 - ${LA.upper.toFixed(3)} * fSag), up));
  float e = ${LA.edge.toFixed(3)} * fSag; return (1.0 - smoothstep(0.75 - e, 1.05 + e * 0.6, length(d))) * step(0.14, q.z); }
// short vertical lines, one per cell of width 1/F (m) across x, each at its own place, strength and length (h: height
// along the line from its root, m; reach: the longest, m); w: half width (m), widened to a pixel and dimmed to match
float fVLine(float x, float h, float F, float w, float reach, float s, float pix) { float g = x * F, ci = floor(g);
  float off = 0.2 + 0.6 * fH(vec3(ci, s, 1.0)), d = abs(fract(g) - off) / F, we = max(w, pix * 0.8);
  float len = reach * (0.35 + 0.65 * fH(vec3(ci, s, 2.0))), on = step(0.3, fH(vec3(ci, s, 3.0))) * (0.5 + 0.5 * fH(vec3(ci, s, 4.0)));
  return (1.0 - smoothstep(0.0, we, d)) * (w / we) * on * (1.0 - smoothstep(len * 0.5, len, h)); }
// fine lines running along uv.y, F per metre across (uv in m): parallel lines wavering and broken into dashes about st
// spacings long (contours of plain noise would close into cells, a reptile's scales); 1 on a line, w its half width (share of a spacing)
// pw: a pixel in spacings; a line thinner than a pixel widens to one and dims to match (no sparkle)
float fLine(vec2 uv, float F, float st, float w, float s, float pw) { vec2 g = vec2(uv.x * F, uv.y * F / st);
  float ph = g.x + 1.4 * fN(vec3(g.x * 0.3, g.y, s)); float d = abs(fract(ph) - 0.5), we = max(w, pw * 0.8);
  return (1.0 - smoothstep(0.0, we, 0.5 - d)) * (w / we) * smoothstep(0.35, 0.65, fN(vec3(g.x * 0.5 + 7.0, g.y * 1.3, s + 3.0))); }
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 q = vRest; float X = abs(q.x); vec3 c; float fHairH = 0.0; fHairCov = 0.0; fMouth = 0.0;
    // the skin's plane and a pixel's size, in rest space (for hair from follicles; taken outside any branch)
    vec3 fNrm = cross(dFdx(vRest), dFdy(vRest)); fNrm = dot(fNrm, fNrm) > 1e-20 ? normalize(fNrm) : vec3(0.0, 0.0, 1.0);
    float fPix = max(length(dFdx(vRest)), length(dFdy(vRest)));
    // tone over the texture's own light and shade (its colour is dropped); after the skin's sharpening and pores
    float L = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    // the texture's own painted brows are lifted out (the face draws its own, hair-coloured)
    float texBrow = smoothstep(0.006, 0.014, X) * (1.0 - smoothstep(0.052, 0.066, X)) * smoothstep(fEye.y + 0.003, fEye.y + 0.008, q.y)
      * (1.0 - smoothstep(${(FACE_RENDER.at.brow + 0.004).toFixed(4)}, ${(FACE_RENDER.at.brow + 0.012).toFixed(4)}, q.y)) * step(0.11, q.z);
    float shadeK = mix(clamp(L / fMeanL, ${FACE_RENDER.shade[0].toFixed(2)}, ${FACE_RENDER.shade[1].toFixed(2)}), 1.0, texBrow * 0.9);
    // aged lips: the detail texture's painted full lips (fixed on the skin) give way to the geometry's thinner ones
    float lipTex = (1.0 - smoothstep(0.9, 1.35, length(vec2(q.x / 0.0245, (q.y - ${FACE_RENDER.at.mouth[1].toFixed(4)}) / 0.0115)))) * step(0.13, q.z);
    shadeK = mix(shadeK, 1.0, min(1.0, ${LA.flatten.toFixed(3)} * fSag) * lipTex);
    c = fTone * mix(1.0, shadeK, ${FACE_RENDER.detailMix.toFixed(2)});
    float head = smoothstep(1.56, 1.6, q.y);
    float dark = 1.0 - smoothstep(0.02, 0.3, dot(fTone, vec3(0.3, 0.55, 0.15)));
    // colour zones: blood in the cheeks, nose and ears, a warmer-yellow forehead, a faint mottle (less on deep skin)
    fCheek = (1.0 - smoothstep(0.008, 0.034, length(vec2(X - 0.042, (q.y - 1.712) * 0.9)))) * step(0.1, q.z) * head;
    float noseZ = (1.0 - smoothstep(0.006, 0.026, length(vec2(q.x, (q.y - 1.708) * 0.8)))) * step(0.14, q.z);
    float earZ = smoothstep(0.06, 0.072, X) * smoothstep(1.69, 1.71, q.y) * (1.0 - smoothstep(1.77, 1.8, q.y));
    float foreZ = smoothstep(1.765, 1.795, q.y) * (1.0 - smoothstep(0.03, 0.06, X)) * step(0.1, q.z);
    float vis = head * (1.0 - dark * ${Z.dark.toFixed(2)});
    float blood = clamp(fCheek * 0.85 + noseZ * 0.8 + earZ * ${Z.ear.toFixed(3)}, 0.0, 1.0) * vis;
    c *= mix(vec3(1.0), vec3(${Z.blood.map((x) => x.toFixed(3)).join(', ')}), blood);
    c *= mix(vec3(1.0), vec3(${Z.earTint.map((x) => x.toFixed(3)).join(', ')}), earZ * vis); // the ears pinker still (thin skin over cartilage, the blood near the surface)
    c *= mix(vec3(1.0), vec3(1.02, 1.0, 0.94), foreZ * vis);
    // round the eyes and the mouth: darker, a little cooler (thin skin, the beard's shadow)
    float orb = (1.0 - smoothstep(0.008, 0.02, length(vec2((X - fEye.x) * 0.7, (q.y - fEye.y) * 1.1)))) * step(0.11, q.z);
    float peri = (1.0 - smoothstep(0.018, 0.032, length(vec2(X * 0.75, (q.y - ${FACE_RENDER.at.mouth[1].toFixed(4)}) * 0.9)))) * step(0.12, q.z) * (1.0 - fLips(q));
    c *= 1.0 - head * (orb * vec3(${Z.orb.map((x) => x.toFixed(3)).join(', ')}) + peri * mix(${Z.peri[0].toFixed(3)}, ${Z.peri[1].toFixed(3)}, dark) * vec3(1.0, 1.05, 1.0));
    // blotches: blood and melanin at two scales (skin is never one flat colour)
    float mb = fN(q * 45.0) * 0.6 + fN(q * 140.0 + 7.0) * 0.4 - 0.5, mm = fN(q * 90.0 + 3.0) - 0.5;
    c *= 1.0 + (vec3(${Z.mottle[0].toFixed(3)}, ${(-Z.mottle[0] * 0.5).toFixed(3)}, ${(-Z.mottle[0] * 0.5).toFixed(3)}) * mb + vec3(${Z.mottle[1].toFixed(3)}) * mm) * head;
    if (fSag > 0.0) { // aged colour: greyer and a little yellower, blotchy blood, brown lentigines, fine red vessels on the cheeks and nose
      float ag = fSag * head, lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(lum), ${AG.colour.desat.toFixed(3)} * ag); c.b *= 1.0 - ${AG.colour.yellow.toFixed(3)} * ag;
      float bR = fN(q * ${AG.colour.blotch[0].toFixed(1)} + 21.0) * 0.65 + fN(q * ${(AG.colour.blotch[0] * 2.3).toFixed(1)} + 4.0) * 0.35 - 0.5, bL = fN(q * ${(AG.colour.blotch[0] * 0.7).toFixed(1)} + 13.0) - 0.5;
      float bz = 0.5 + 0.5 * clamp(fCheek + noseZ, 0.0, 1.0); // redder where the blood shows
      // speckle: pigment and blood uneven at 1-2 mm (an older skin's grain of colour); under a pixel it averages out
      vec3 spF = vec3(${AG.colour.speckle.slice(0, 3).map((x) => x.toFixed(1)).join(', ')}), spV = 1.0 - smoothstep(vec3(0.3), vec3(0.7), fPix * spF);
      float sp0 = (fN(q * spF.x + 51.0) - 0.5) * spV.x, sp1 = (fN(q * spF.y + 61.0) - 0.5) * spV.y, sp2 = (fN(q * spF.z + 77.0) - 0.5) * spV.z, spR = (fN(q * spF.x * 1.3 + 93.0) - 0.5) * spV.x;
      c *= 1.0 + ag * ${AG.colour.speckle[3].toFixed(3)} * 2.0 * ((sp0 * 0.45 + sp1 * 0.35 + sp2 * 0.2) * vec3(1.0) + spR * vec3(0.7, -0.5, -0.4));
      { // dapple (FACE_RENDER.aged.texture): pigment and blood in patches a few mm across, each octave faded under a pixel
        float dp = 0.0, db = 0.0, dv;
        ${TX.dapple.cells.map((F, i) => `dv = 1.0 - smoothstep(${TX.fade[0].toFixed(2)}, ${TX.fade[1].toFixed(2)}, fPix * ${F.toFixed(1)});
        dp += ${TX.dapple.weight[i].toFixed(3)} * (fN(q * ${F.toFixed(1)} + ${(113 + 17 * i).toFixed(1)}) - 0.5) * dv; db += ${TX.dapple.weight[i].toFixed(3)} * (fN(q * ${(F * 1.1).toFixed(1)} + ${(127 + 19 * i).toFixed(1)}) - 0.5) * dv;`).join('\n        ')}
        dp *= ${(TX.dapple.gain * 4).toFixed(2)}; db *= ${(TX.dapple.gain * 4).toFixed(2)}; dp /= 1.0 + abs(dp); db /= 1.0 + abs(db); // soft-clipped: patches, not ripples (zero mean)
        float tz = mix(1.0, ${TX.zone[0].toFixed(2)}, foreZ) + ${TX.zone[1].toFixed(2)} * clamp(fCheek + noseZ, 0.0, 1.0); fTexZ = tz;
        c *= 1.0 - ag * tz * (${TX.dapple.amount.toFixed(3)} * (1.0 + ${TX.dapple.far[2].toFixed(2)} * smoothstep(${TX.dapple.far[0].toExponential(2)}, ${TX.dapple.far[1].toExponential(2)}, fPix)) * dp * vec3(${TX.dapple.tint.map((x) => x.toFixed(3)).join(', ')}) + ${TX.dapple.blood.toFixed(3)} * db * vec3(-0.3, 1.0, 0.8));
      }
      c *= 1.0 + ag * bz * (vec3(1.0, -0.55, -0.45) * ${AG.colour.blotch[1].toFixed(3)} * 2.0 * bR) + ag * ${AG.colour.blotch[2].toFixed(3)} * 2.0 * bL;
      float lz = smoothstep(1.69, 1.705, q.y) * step(0.07, q.z) * (1.0 - fLips(q)) * (0.5 + 0.5 * smoothstep(0.03, 0.05, X) + foreZ);
      float lr = ${AG.colour.lentigo[1].toFixed(3)} * (0.6 + 0.8 * fN(q * ${(AG.colour.lentigo[0] * 3.0).toFixed(1)})); // ragged edges
      float lg = fDots(q * ${AG.colour.lentigo[0].toFixed(1)}, lr, ${AG.colour.lentigo[2].toFixed(3)}, fMarks.w * 17.0 + 3.0) * (0.4 + 0.6 * fN(q * 60.0 + 2.0));
      c *= 1.0 - clamp(lg * lz, 0.0, 1.0) * ag * ${AG.colour.lentigo[3].toFixed(3)} * vec3(0.85, 1.0, 1.35);
      float tw = ${AG.colour.telang[1].toFixed(3)}, tl = 1.0 - smoothstep(0.0, tw, abs(fN(q * ${AG.colour.telang[0].toFixed(1)} + 31.0) - 0.5));
      tl = mix(tl, tw * 1.6, smoothstep(0.12, 0.35, fPix * ${AG.colour.telang[0].toFixed(1)})) * smoothstep(0.5, 0.75, fN(q * 70.0 + 9.0)); // under a pixel: their average flush
      c *= 1.0 - tl * clamp(fCheek * 0.8 + noseZ, 0.0, 1.0) * ag * ${AG.colour.telang[2].toFixed(3)} * vec3(-0.25, 0.8, 0.6);
    }
    // lips
    float lp = fLips(q);
    { // aged (× fSag): the lips' colour goes toward the skin's, a little darker and rosier, greyer; the upper lip thins
      float la = fSag > 0.0 ? fLipsA(q) : lp; vec3 lc = fLipC * mix(1.0, clamp(mix(L / fMeanL, 1.0, min(1.0, ${LA.flatten.toFixed(3)} * fSag) * lipTex), 0.6, 1.3), 0.6);
      lc = mix(lc, c * vec3(${LA.colour.tint.map((x) => x.toFixed(3)).join(', ')}), min(1.0, ${LA.colour.toward.toFixed(3)} * fSag));
      lc = mix(lc, vec3(dot(lc, vec3(0.299, 0.587, 0.114))), ${LA.colour.desat.toFixed(3)} * fSag);
      c = mix(c, lc, la * fAge.w); fLipK = la; }
    // inside the mouth (the lips' lining, behind the lips): dark and wet, shown when the jaw opens
    fMouth = (1.0 - smoothstep(0.024, 0.034, X)) * smoothstep(1.642, 1.648, q.y) * (1.0 - smoothstep(1.688, 1.694, q.y)) * (1.0 - smoothstep(${FACE_RENDER.mouth[1].toFixed(4)}, ${FACE_RENDER.mouth[0].toFixed(4)}, q.z)) * step(0.09, q.z) * max(1.0 - smoothstep(-0.2, 0.35, fNrm.z), smoothstep(0.45, 0.7, abs(fNrm.y))); // facing back, up or down: the lining, not the face
    fMouth = max(fMouth, smoothstep(0.02, 0.15, fOpen) * (1.0 - smoothstep(0.022, 0.03, X)) * (1.0 - smoothstep(0.1618, 0.1632, q.z)) * smoothstep(0.6, 0.85, abs(fNrm.y)) * (1.0 - smoothstep(0.0015, 0.0035, abs(q.y - ${FACE_RENDER.mouth[5].toFixed(4)})))); // the lips' inner faces at the line
    fMouth = max(fMouth, smoothstep(0.35, 0.9, vSeam) * smoothstep(0.02, 0.15, fOpen));
    if (vSeam > 0.5 && fOpen > 0.02) discard; // open: the slit's stretched triangles would curtain the teeth // the slit between the lips (expressions.js): dark as the jaw opens, a line when closed
    c = mix(c, vec3(${FACE_RENDER.mouth.slice(2, 5).map((x) => x.toFixed(3)).join(', ')}) * (0.4 + 0.6 * smoothstep(0.13, 0.158, q.z)), fMouth);
    // closed lips meet in a dark line, not a lit ledge: the slit, and the lips' inner faces at the line (facing up or down)
    fSeamK = max(smoothstep(0.4, 1.0, vSeam), (1.0 - smoothstep(0.022, 0.03, X)) * (1.0 - smoothstep(0.1618, 0.1632, q.z)) * smoothstep(0.5, 0.85, abs(fNrm.y)) * (1.0 - smoothstep(0.0015, 0.0035, abs(q.y - ${FACE_RENDER.mouth[5].toFixed(4)})))) * (1.0 - smoothstep(0.02, 0.15, fOpen));
    c *= 1.0 - fSeamK * mix(${LA.seam[0].toFixed(3)}, ${LA.seam[1].toFixed(3)}, fSag);
    // under the eyes
    float ue = (1.0 - smoothstep(0.004, 0.013, length(vec2((X - fEye.x) * 0.55, q.y - (fEye.y - 0.0115))))) * step(0.13, q.z);
    c *= 1.0 - ue * fAge.x * vec3(0.2, 0.25, 0.19);
    // the lid line: lashes and the lid's shadow round each eye
    float lid = 1.0 - smoothstep(0.0, 0.0035, abs(length(vec2((X - fEye.x) * 0.62, (q.y - fEye.y) * 1.15)) - 0.0087));
    c *= 1.0 - lid * step(0.15, q.z) * 0.3 * step(fEye.y - 0.004, q.y);
    // the lower lid's rim (it faces up, toward the eye): the wet pink waterline, not skin catching the key light
    { float wdx = X - fEye.x; float wl = fWL = (1.0 - smoothstep(${WL.reach.toFixed(4)} * 0.8, ${WL.reach.toFixed(4)}, abs(wdx))) * (1.0 - smoothstep(0.0, ${WL.width.toFixed(4)}, abs(q.y - (fEye.y + ${WL.y.toFixed(4)} + ${WL.bend.toFixed(2)} * wdx * wdx)))) * smoothstep(0.3, 0.7, fNrm.y) * step(0.14, q.z);
      c = mix(c, c * vec3(${WL.tint.map((v) => v.toFixed(3)).join(", ")}), wl * ${WL.mix.toFixed(2)}); }
    // aged: the socket deepens: shade over the upper lid and the hood, deepest by the nose (× fSag: none on a young face)
    { float sk = (1.0 - smoothstep(0.3, 1.0, length(vec2((X - fEye.x) / ${SS.rx.toFixed(4)}, (q.y - fEye.y - ${SS.y.toFixed(4)}) / ${SS.ry.toFixed(4)})))) * step(0.13, q.z);
      float skm = (1.0 - smoothstep(0.2, 1.0, length(vec2(X - fEye.x + ${SS.med[0].toFixed(4)}, q.y - fEye.y - ${SS.med[1].toFixed(4)}) / ${SS.med[2].toFixed(4)}))) * step(0.12, q.z);
      c *= 1.0 - fSag * (sk * ${SS.k.toFixed(2)} + skm * ${SS.med[3].toFixed(2)}) * vec3(1.0, 1.08, 1.04); }
    // freckles (cheeks and nose), blemishes and moles, age spots
    float fz = (1.0 - smoothstep(0.02, 0.05, length(vec2(X - 0.03, q.y - 1.718)))) * step(0.11, q.z) * head;
    float fr = fDots(q * 720.0, 0.32, 0.45, fMarks.w * 91.0) * fz * fMarks.x;
    c *= 1.0 - fr * 0.28 * vec3(0.7, 0.95, 1.15);
    float bl = fDots(q * 260.0, 0.3, 0.07, fMarks.w * 37.0) * fMarks.y * head;
    c = mix(c, c * vec3(0.92, 0.72, 0.68), bl * 0.6);
    float mole = fDots(q * 55.0, 0.09, 0.05, fMarks.w * 13.0) * head * step(0.05, fMarks.y + fMarks.x + 0.06);
    c = mix(c, c * vec3(0.45, 0.36, 0.32), mole * 0.85);
    float as_ = fDots(q * 120.0, 0.35, 0.12, fMarks.w * 5.0) * fAge.y * head; c *= 1.0 - as_ * 0.18;
    // scars: up to three short lines placed by the seed (brow, cheek, chin)
    for (int i = 0; i < 3; i++) {
      float fi = float(i); if (fMarks.z < 0.3 * fi + 0.05) continue;
      float h1 = fract(fMarks.w * (13.7 + fi * 5.3)), h2 = fract(fMarks.w * (71.3 + fi * 3.1)), h3 = fract(fMarks.w * (29.9 + fi * 7.7));
      vec2 p0 = vec2((h1 - 0.5) * 0.09, mix(1.645, 1.785, h2)); vec2 dir = normalize(vec2(cos(h3 * 6.2832), sin(h3 * 6.2832)));
      vec2 d = vec2(q.x, q.y) - p0; float t = clamp(dot(d, dir), -0.006 - h1 * 0.008, 0.006 + h2 * 0.008);
      float s = (1.0 - smoothstep(0.0004, 0.0011, length(d - dir * t))) * step(0.12, q.z);
      c = mix(c, mix(c * 1.18, vec3(0.78, 0.6, 0.58), 0.35 * (1.0 - dark)) , s * 0.8);
    }
    // make-up over the skin (stubble grows through it): pigment tints the skin and partly covers it, keeping its light and shade
    fMakeRough = 0.0; vec3 shadeC = vec3(mix(1.0, shadeK, ${FACE_RENDER.detailMix.toFixed(2)}));
    if (fBlush.w > 0.0) { // blush on the apples of the cheeks, lifting toward the temples, a matte powder
      float bdx = X - ${MK.blush.at[0].toFixed(4)}, bd = length(vec2(bdx / ${MK.blush.r[0].toFixed(4)}, (q.y - ${MK.blush.at[1].toFixed(4)} - ${MK.blush.tilt.toFixed(3)} * bdx) / ${MK.blush.r[1].toFixed(4)}));
      float bz = (1.0 - smoothstep(0.15, 1.0, bd)) * step(0.08, q.z) * head * fBlush.w * ${MK.blush.strength.toFixed(3)};
      vec3 bt = c * mix(vec3(1.0), fBlush.rgb / max(max(fBlush.r, max(fBlush.g, fBlush.b)), 0.04), 0.9);
      c = mix(c, mix(bt, fBlush.rgb * shadeC, 0.35), bz); fMakeRough += bz * ${MK.blush.matte.toFixed(3)};
    }
    if (fMakeup.w > 0.0) { // eye make-up: shadow over the upper lid (spreading out past the outer corner), a liner on the lash line with a wing
      float ox = X - fEye.x, upper = smoothstep(fEye.y - 0.002, fEye.y + 0.0008, q.y);
      float e = length(vec2(ox * (ox > 0.0 ? 0.5 : 0.62), (q.y - fEye.y) * 1.15)), el = length(vec2(ox * 0.62, (q.y - fEye.y) * 1.15));
      float sh = smoothstep(0.0081, 0.0089, el) * (1.0 - smoothstep(0.0088, ${(0.0088 + MK.makeup.reach).toFixed(4)}, e)) * upper * step(0.11, q.z);
      vec3 mt = c * mix(vec3(1.0), fMakeup.rgb / max(max(fMakeup.r, max(fMakeup.g, fMakeup.b)), 0.04), 0.9);
      c = mix(c, mix(mt, fMakeup.rgb * shadeC, 0.6), sh * fMakeup.w * ${MK.makeup.shadow.toFixed(3)});
      float lw = ${MK.makeup.liner[0].toExponential(3)}, line = (1.0 - smoothstep(lw * 0.35, lw, abs(el - 0.0091))) * mix(0.35, 1.0, upper) * step(0.13, q.z);
      vec2 corner = vec2(fEye.x + 0.0089 / 0.62, fEye.y + 0.0006), wd = normalize(vec2(1.0, 0.5)), wp = vec2(X, q.y) - corner;
      float wt = clamp(dot(wp, wd), 0.0, ${MK.makeup.wing.toFixed(4)}), wk = 1.0 - wt / ${MK.makeup.wing.toFixed(4)};
      float wing = (1.0 - smoothstep(lw * 0.25 * wk, lw * 0.7 * wk + 1e-5, length(wp - wd * wt))) * step(0.0, dot(wp, wd)) * step(0.11, q.z);
      c = mix(c, fMakeup.rgb * 0.3 * shadeC, clamp(max(line, wing) * fMakeup.w * ${MK.makeup.liner[1].toFixed(3)}, 0.0, 1.0));
      fMakeRough -= sh * fMakeup.w * ${MK.makeup.sheen.toFixed(3)};
    }
    // facial hair painted on the skin: stubble everywhere a beard grows, the style's parts darker and denser
    vec4 bp = fBeardParts(q); float area = max(max(bp.x * fBeard.x, bp.y * fBeard.y), max(bp.z * fBeard.z, bp.w * fBeard.w));
    float grow = max(max(bp.x, bp.y), max(bp.z, bp.w)) * (1.0 - lp);
    // stubble: a hair from each follicle where a beard grows, lying down and toward the throat
    float stub = 0.0;
    if (grow * fFol.z > 0.0) {
      vec2 bs = fStrands(q, fNrm, vec3(0.0, -1.0, -0.3), ${FB.cells.toFixed(1)}, fFol.y * ${FB.lie.toFixed(3)}, ${FB.radius.toExponential(3)}, fPix, fBeardP.w * 53.0, fFol.w * 0.6, 1.0);
      float on = grow * fBeardP.y * smoothstep(0.0, 0.12, fFol.z);
      stub = on * (${FB.shadow.toFixed(3)} * fFol.z + bs.x); fHairCov = max(fHairCov, on * bs.x);
      fHairH += on * bs.y * ${(FB.radius * FB.bump).toExponential(3)};
    }
    float beard = area * (1.0 - lp) * fBeardP.z * fBeardP.y * smoothstep(0.15, 0.75, fN(q * 700.0) * 0.6 + fDots(q * 1500.0, 0.42, 0.85, 3.0) * 0.4 + 0.25);
    c = mix(c, fHair, clamp(stub, 0.0, 0.95));
    c = mix(c, fHair, clamp(beard * ${FACE_RENDER.beard.painted.toFixed(2)}, 0.0, 0.6));
    // the scalp: hair painted above the hairline (soft, with a fade up the sides), waves or rows
    float hy = fHairY(q, fHairP.x); float edge = 0.004 + 0.006 * fN(q * 400.0);
    float scalp = smoothstep(hy - edge * 0.5, hy + edge, q.y);
    // below the edge: fine single hairs thinning out over a few millimetres (no hard line where the hair starts)
    float fringe = smoothstep(hy - ${FACE_RENDER.hairline.fringe.toFixed(4)}, hy, q.y);
    scalp = max(scalp * (0.8 + 0.2 * smoothstep(hy, hy + ${FACE_RENDER.hairline.soft.toFixed(4)}, q.y)), fringe * smoothstep(0.75 - 0.4 * fringe, 0.95 - 0.3 * fringe, mix(fN(vec3(q.x * 3000.0, q.y * 900.0, q.z * 3000.0)), 0.6, smoothstep(0.3, 0.8, fPix * 3000.0))) * 0.75); // single hairs under a pixel: their average
    float side = smoothstep(0.85, 1.35, fAng(q)) * (1.0 - smoothstep(1.83, 1.85, q.y));
    float cover = fHairP.z * (1.0 - fHairP.y * side * (1.0 - smoothstep(hy + 0.005, hy + 0.06, q.y)) * 0.75);
    float strands = 0.55 + 0.45 * fN(vec3(q.x * 2400.0, q.y * 300.0, q.z * 2400.0));
    if (fHairP.w > 0.5 && fHairP.w < 1.5) { float r = length(q - vec3(0.0, 1.87, 0.0)); strands *= 0.65 + 0.35 * sin(r * 1400.0); }
    if (fHairP.w > 1.5) { float row = abs(fract(q.x * 70.0 + 0.5) - 0.5); float braid = fract(q.z * 260.0 + q.x * 30.0); cover *= smoothstep(0.42, 0.25, row) * (0.75 + 0.25 * braid); }
    if (fFol.x > 0.0) { // shaved and buzz cuts: a hair from each follicle, growing out from the crown, shorter down a fade
      float lenK = clamp(cover / max(fHairP.z, 1e-3), 0.0, 1.0);
      vec3 gd = q - vec3(${FACE_RENDER.follicles.crown.map((x) => x.toFixed(4)).join(', ')}); gd.y -= 0.04;
      vec2 hs = fStrands(q, fNrm, gd, ${FS.cells.toFixed(1)}, fFol.x * ${FS.lie.toFixed(3)} * max(lenK, 0.15), ${FS.radius.toExponential(3)}, fPix, 17.0, fFol.w, 1.0);
      float wv = fHairP.w > 0.5 && fHairP.w < 1.5 ? 0.75 + 0.25 * sin(length(q - vec3(0.0, 1.87, 0.0)) * 1400.0) : 1.0; // waves: brushed ripples
      hs.y *= wv;
      // curls clump (a few mm across): each clump a rounded lump that catches the light, the gaps between in shade
      float clk = fFol.w * smoothstep(0.0015, 0.004, fFol.x), cl = fFbm(q * ${FS.clump[0].toFixed(1)} + 31.0);
      hs.y *= mix(1.0, ${FS.clump[2].toFixed(2)} + 2.0 * (1.0 - ${FS.clump[2].toFixed(2)}) * cl, clk);
      c = mix(c, fHair * (0.85 + 0.3 * hs.y), clamp(scalp * (${FS.shadow.toFixed(3)} * (0.4 + 0.6 * lenK) + hs.x), 0.0, 1.0));
      fHairCov = max(fHairCov, scalp * clamp(hs.x * 1.5 + 0.3 * lenK, 0.0, 1.0));
      fHairH += scalp * hs.y * ${(FS.radius * FS.bump).toExponential(3)};
      fHairH += scalp * clk * cl * fFol.x * lenK * ${FS.clump[1].toFixed(2)};
    } else {
      float pc = scalp * cover;
      if (fThin.x > 0.0) {
        // thin hair: the cover fades in over a band above the hairline (wider at the temples), fine strands with the
        // scalp between them (their mean once a strand is under a pixel), the scalp a little shaded by the hair over it
        float th = fThin.x, ta = fAng(q), temple = smoothstep(0.25, 0.7, ta) * (1.0 - smoothstep(0.95, 1.2, ta));
        float ramp = smoothstep(hy - 0.003, hy + th * fThin.y * (1.0 + fThin.z * temple), q.y);
        float dens = ramp * (1.0 - th * fThin.w);
        // strands lying along the cut's flow (back for a slick cut, else out from the crown), a line per cell across
        // it, each as wide as the density asks (so their cover is the density) and broken into lengths
        vec3 fd = fThinF.x > 0.5 ? vec3(0.0, 0.15, -1.0) : vec3(q.x - fThinF.y * 0.03, (q.y - 1.86) * 0.6, q.z - 0.02);
        fd -= fNrm * dot(fd, fNrm); fd = normalize(fd + 1e-5); vec3 fa = normalize(cross(fNrm, fd));
        float su = dot(q, fa) + ${TS.warp.toExponential(3)} * (fN(vec3(dot(q, fd) * 120.0, dot(q, fa) * 60.0, 2.0)) - 0.5);
        float sg = su * ${TS.cells.toFixed(1)}, sid = floor(sg), sw = dot(q, fd) / ${TS.len.toExponential(3)} + fH(vec3(sid, 1.0, 7.0)) * 9.0;
        float hw = 0.5 * clamp(dens * (0.5 + fH(vec3(sid, floor(sw), 3.0))), 0.0, 1.0), pw = fPix * ${TS.cells.toFixed(1)};
        float sl = 1.0 - smoothstep(hw - 0.5 * pw - 0.05, hw + 0.5 * pw + 0.05, abs(fract(sg) - 0.5));
        float sm = mix(sl, dens, smoothstep(0.6, 1.2, pw));
        float fs = fH(vec3(sid, floor(sw), 5.0));
        c *= 1.0 - ${FACE_RENDER.thin.scalp.shade.toFixed(3)} * th * scalp * ramp;
        pc *= mix(1.0, sm, min(1.0, th * 4.0)); // (a touch of thinning eases in)
        c = mix(c, fHair * (0.8 + 0.3 * fs), clamp(pc, 0.0, 1.0));
        fHairCov = max(fHairCov, clamp(pc * (1.0 - ${FACE_RENDER.thin.scalp.spec.toFixed(3)} * th), 0.0, 1.0)); // the scalp's sheen shows through
      } else {
        c = mix(c, fHair * (0.75 + 0.35 * strands), clamp(pc * (0.6 + 0.4 * strands), 0.0, 1.0));
        fHairCov = max(fHairCov, clamp(pc, 0.0, 1.0)); // painted hair is matte too
      }
    }
    // brows: a band over each eye (FACE_RENDER.brow.shape, as browBand), thick at the head, tapering to a fine tail and
    // arching out, its top and bottom broken by a noise. The hairs are ribbons over the skin (browGeometry); the skin keeps
    // their undercoat (fine follicle strands, darker) and the shade they cast. Far off (a pixel over ~1 mm) it is the whole brow.
    float bt = (X - ${BS.x0.toFixed(4)}) / (${BS.len.toFixed(4)} * fBrow.z);
    float by = ${(FACE_RENDER.at.brow + FACE_RENDER.brow.shift).toFixed(4)} - ${BS.lowerAged.toFixed(4)} * fSag + ${BS.arch.toFixed(4)} * fBrow.y * sin(clamp(bt, 0.0, 1.0) * 2.6) - ${BS.droop.toFixed(4)} * bt * bt;
    float btc = clamp(bt, 0.0, 1.0), bh = ${FACE_RENDER.brow.height.toFixed(4)} * pow(max(fBrow.x, 0.05), ${BS.thickPow.toFixed(3)}) * (1.15 - 0.75 * btc);
    float bdy = abs(q.y - by) * (1.0 + ${(2 * BS.edge[0]).toFixed(3)} * (fN(vec3(X * ${BS.edge[1].toFixed(1)}, q.y * ${BS.edge[1].toFixed(1)}, sign(q.x) * 5.0)) - 0.5)) - 0.15 * bh * (1.0 - smoothstep(0.0, 0.3, btc));
    float bm = (1.0 - smoothstep(bh * ${BS.soft[0].toFixed(3)}, bh * ${BS.soft[1].toFixed(3)}, bdy)) * smoothstep(-0.1, 0.12, bt) * (1.0 - smoothstep(0.7, 1.0, bt)) * step(0.12, q.z);
    // the undercoat: follicle strands slanting up and out from the inner end
    vec2 bsd = vec2(0.0); if (bm > 0.0) bsd = fStrands(q, fNrm, vec3(sign(q.x) * (0.4 + 0.6 * btc), 0.55 - 0.45 * btc, 0.0), ${FACE_RENDER.brow.strands[0].toFixed(1)}, ${FACE_RENDER.brow.strands[1].toFixed(4)}, ${FACE_RENDER.brow.strands[2].toExponential(3)}, fPix, 71.0, 0.0, ${FACE_RENDER.brow.strands[3].toFixed(2)});
    float bfar = smoothstep(0.0006, 0.0015, fPix);
    float bcov = bm * fBrow.w * mix(${BU.opacity.toFixed(3)}, 1.0, bfar) * clamp(0.2 + 1.2 * bsd.x, 0.0, 1.0);
    c *= 1.0 - ${BU.shadow.toFixed(3)} * bm * (1.0 - bfar); // the hairs' shade on the skin
    float bmot = 1.0 + ${(2 * FACE_RENDER.brow.cards.mottle[1]).toFixed(3)} * (fN(q * ${FACE_RENDER.brow.cards.mottle[0].toFixed(1)} + 9.0) - 0.5) - ${FACE_RENDER.brow.cards.headDark.toFixed(3)} * (1.0 - smoothstep(0.0, 0.35, btc));
    c = mix(c, fBrowC * bmot * mix(${BU.dark.toFixed(3)}, 1.0, bfar) * (0.7 + 0.6 * bsd.y), clamp(bcov, 0.0, 0.95));
    fHairCov = max(fHairCov, bm * 0.9); // hair, not skin: no oily lobe or peach fuzz there
    { // creases (a bump into the skin, and a little shade in each)
      float w = ${C.width.toFixed(5)}, k = 0.0; vec2 p = vec2(X, q.y);
      float kF = 0.0, kL = 0.0, kC = 0.0, kU = 0.0, kE = 0.0; // forehead (inner, outer), crow's feet, under the eye; expression-only lines
      for (int i = 0; i < 4; i++) { float fi = float(i); // uneven gaps, a wander of their own (signed x: the sides differ), broken in places
        float y = ${(FACE_RENDER.at.brow + 0.014).toFixed(4)} + (${FL.gaps.map((g, k) => k < FL.gaps.length - 1 ? `fi < ${k}.5 ? ${g.toFixed(4)} :` : g.toFixed(4)).join(' ')}) + ${FL.wave.toFixed(4)} * sin(X * 110.0 + fi * 2.0)
          + ${FL.wobble[0].toFixed(4)} * (2.0 * fN(vec3(q.x * ${FL.wobble[1].toFixed(1)}, fi * 7.3, 1.0)) - 1.0);
        float br = smoothstep(${(FL.breaks[0] - 0.12).toFixed(3)}, ${(FL.breaks[0] + 0.12).toFixed(3)}, fN(vec3(q.x * ${FL.breaks[1].toFixed(1)}, fi * 3.1 + 11.0, 2.0)));
        float lw = w * (${(1 - FL.width).toFixed(2)} + ${(2 * FL.width).toFixed(2)} * fN(vec3(q.x * ${FL.breaks[1].toFixed(1)}, fi * 5.7, 3.0)));
        float ln = fSex.y * (1.0 - fi * 0.25) * exp(-pow((q.y - y) / lw, 2.0)) * (1.0 - smoothstep(0.025, 0.045, X)) * (i == 3 ? 0.0 : 1.0) * (0.5 + 0.5 * br);
        float le = fSex.y * (1.0 - fi * 0.2) * exp(-pow((q.y - y) / lw, 2.0)) * (1.0 - smoothstep(0.045, 0.058, X)) * br;
        kF += ${C.forehead.toFixed(2)} * ln; kL += le * (1.0 - smoothstep(0.012, 0.03, X)); kE += le * smoothstep(0.014, 0.032, X) * ${AC.forehead.toFixed(2)} * fAU[1]; }
      kE += kL * ${AC.forehead.toFixed(2)} * fAU[0];
      vec2 ec = vec2(fEye.x + 0.017, fEye.y);
      for (int i = -1; i <= 1; i++) { float a = float(i) * 0.4; kC += exp(-pow(fSeg(p, ec, ec + 0.011 * vec2(cos(a), sin(a))) / w, 2.0)); }
      for (int i = -2; i <= 2; i++) { float a = float(i) * 0.3 + 0.15; kE += ${AC.crow.toFixed(2)} * (fAU[3] + 0.5 * fAU[4]) * (1.0 - 0.2 * abs(float(i))) * exp(-pow(fSeg(p, ec - 0.002 * vec2(cos(a), sin(a)), ec + (0.013 - 0.002 * abs(float(i))) * vec2(cos(a), sin(a))) / w, 2.0)); } // radial round the eye's outer corner
      kC *= ${C.crow.toFixed(2)};
      float under = exp(-pow((length(vec2((X - fEye.x) * 0.8, q.y - fEye.y - 0.004)) - 0.0165) / w, 2.0)) * (1.0 - smoothstep(fEye.y - 0.008, fEye.y - 0.004, q.y)) * (1.0 - smoothstep(0.012, 0.02, abs(X - fEye.x)));
      kU = ${C.under.toFixed(2)} * under; kE += ${AC.lid.toFixed(2)} * (fAU[3] + fAU[4]) * under;
      // glabella: two vertical lines between the brows (corrugator), one across the nose's root (procerus)
      kE += ${AC.glabella.toFixed(2)} * fAU[2] * (exp(-pow((X - 0.0045 - 0.0015 * (q.y - ${(FACE_RENDER.at.brow - 0.004).toFixed(4)}) / 0.012) / w, 2.0)) * smoothstep(${(FACE_RENDER.at.brow - 0.016).toFixed(4)}, ${(FACE_RENDER.at.brow - 0.010).toFixed(4)}, q.y) * (1.0 - smoothstep(${(FACE_RENDER.at.brow + 0.002).toFixed(4)}, ${(FACE_RENDER.at.brow + 0.008).toFixed(4)}, q.y))
        + 0.6 * exp(-pow((X - 0.0095) / w, 2.0)) * smoothstep(${(FACE_RENDER.at.brow - 0.012).toFixed(4)}, ${(FACE_RENDER.at.brow - 0.007).toFixed(4)}, q.y) * (1.0 - smoothstep(${(FACE_RENDER.at.brow).toFixed(4)}, ${(FACE_RENDER.at.brow + 0.005).toFixed(4)}, q.y)));
      kE += ${AC.radix.toFixed(2)} * fAU[2] * exp(-pow((q.y - ${(FACE_RENDER.at.eye[1] - 0.001).toFixed(4)}) / w, 2.0)) * (1.0 - smoothstep(0.004, 0.009, X));
      // bunny lines: short oblique lines down the nose's sides (nasalis, levator labii superioris alaeque nasi)
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 b0 = vec2(0.006 + fi * 0.0012, ${(FACE_RENDER.at.eye[1] - 0.012).toFixed(4)} - fi * 0.0035); kE += ${AC.bunny.toFixed(2)} * fAU[5] * (1.0 - fi * 0.25) * exp(-pow(fSeg(p, b0, b0 + vec2(0.006, 0.003)) / w, 2.0)); }
      // the chin's dimpling (peau d'orange) over the mentalis: pits in the chin's pad
      { float cell = ${AC.chin[0].toExponential(3)}; vec3 cq = vec3(X, q.y, q.z) / cell; float pit = smoothstep(${(1 - AC.chin[1]).toFixed(2)}, 1.0, fN(cq) + 0.35 * fN(cq * 2.3 + 7.0));
        kE += 1.4 * fAU[6] * pit * (1.0 - smoothstep(0.010, 0.017, X)) * smoothstep(${(FACE_RENDER.at.chin[1] - 0.004).toFixed(4)}, ${(FACE_RENDER.at.chin[1] + 0.004).toFixed(4)}, q.y) * (1.0 - smoothstep(${(FACE_RENDER.at.mouth[1] - 0.02).toFixed(4)}, ${(FACE_RENDER.at.mouth[1] - 0.014).toFixed(4)}, q.y)); }
      // radial lip lines (orbicularis oris pursing), on the skin above and below the red lips
      { float ang = atan(X, (q.y - ${FACE_RENDER.at.mouth[1].toFixed(4)}) * 2.2), r = length(vec2(X, (q.y - ${FACE_RENDER.at.mouth[1].toFixed(4)}) * 2.2));
        kE += ${AC.lips.toFixed(2)} * fAU[7] * smoothstep(0.75, 0.98, abs(sin(ang * 9.0 + 0.3 * sin(ang * 23.0)))) * smoothstep(0.012, 0.016, r) * (1.0 - smoothstep(0.024, 0.032, r)) * (1.0 - smoothstep(0.022, 0.03, X)); }
      vec2 n0 = vec2(0.019, ${(FACE_RENDER.at.noseBase[1] + 0.008).toFixed(4)}), n1 = vec2(0.028, 1.688), n2 = vec2(0.035, ${(FACE_RENDER.at.mouth[1] - 0.004).toFixed(4)});
      float kN = ${C.fold.toFixed(2)} * (1.0 - vFine * ${(1 - FG.crease).toFixed(2)}) * exp(-pow(min(fSeg(p, n0, n1), fSeg(p, n1, n2)) / (w * ${C.foldWidth.toFixed(2)}), 2.0));
      float fSide = clamp(q.x / 0.01, -1.0, 1.0) * (fMarks.w < 0.5 ? -1.0 : 1.0); // the seed's more lined side
      k = (kF + kC + kU + kN) * fCrease + kE * (0.6 + 0.4 * fCrease); // the age's lines, and the expression's (deeper on older skin)
      k *= 1.0 + ${MK.asym.creases.toFixed(3)} * fSide;
      k *= head * step(0.1, q.z) * (1.0 - fLips(q));
      // loose skin's folds: the cheek hangs over the nose-to-mouth line, the jowl over the line down from the mouth's corner
      float foldH = 0.0, foldK = 0.0;
      ${(FACE_RENDER.folds).map((F) => `{ vec2 f = fFold(p, vec2(${F.a.map((x) => x.toFixed(4)).join(', ')}), vec2(${F.b.map((x) => x.toFixed(4)).join(', ')}), ${F.up ? '1.0' : '0.0'});
        float env = smoothstep(-0.15, 0.1, f.y) * (1.0 - smoothstep(0.9, 1.15, f.y)) * (${F.base.toFixed(2)} + fSag + ${(F.smile || 0).toFixed(2)} * fSmile);
        float u = (f.x - ${F.at.toFixed(4)}) / (f.x < ${F.at.toFixed(4)} ? ${F.in.toFixed(4)} : ${F.out.toFixed(4)});
        foldH += env * (1.0 - vFine) * (${F.bulge.toExponential(2)} * exp(-0.5 * u * u) - ${F.groove.toExponential(2)} * exp(-0.5 * pow(f.x / ${F.gw.toFixed(4)}, 2.0)));
        float sv = (f.x - (${F.so.toFixed(4)})) / (f.x < ${F.so.toFixed(4)} ? ${F.sw.toFixed(4)} : ${F.swOut.toFixed(4)});
        foldK += env * (1.0 - vFine) * (${F.shade.toFixed(2)} * (1.0 - ${(F.taper || 0).toFixed(2)} * clamp(f.y, 0.0, 1.0)) * exp(-0.5 * sv * sv) - ${(F.light || 0).toFixed(3)} * exp(-0.5 * u * u)); }`).join('\n      ')}
      // on the fine face the folds are in the shape: with the anatomy (skin_age.js) a shade where the aged shape gained a
      // crease (attribute ffold); with the hand-placed sag (skin_sag.js SAG.folds), a soft shade in the groove under each rim
      ${ANATOMY.model !== 'sag' ? `foldK += vFine * vFold * ${FG.anatomy.toFixed(2)} * (1.0 + ${FG.smile.toFixed(2)} * fSmile);` : ''}
      ${(ANATOMY.model === 'sag' ? SAG.folds || [] : []).map((F) => `{ vec2 f = fFold(p, vec2(${F.a.map((x) => x.toFixed(4)).join(', ')}), vec2(${F.b.map((x) => x.toFixed(4)).join(', ')}), ${F.up ? '1.0' : '0.0'});
        float env = smoothstep(${(-F.taper[0]).toFixed(3)}, ${F.taper[0].toFixed(3)}, f.y) * (1.0 - smoothstep(${(1 - F.taper[1]).toFixed(3)}, ${(1 + F.taper[1]).toFixed(3)}, f.y));
        foldK += vFine * env * (fSag + ${(FG.smile).toFixed(2)} * fSmile) * ${FG.shade.toFixed(2)} * exp(-pow((f.x + ${(F.over * FG.at).toFixed(5)}) / ${(F.groove * FG.width).toFixed(5)}, 2.0)); }`).join('\n      ')}
      foldH *= head * step(0.1, q.z) * (1.0 + ${MK.asym.folds.toFixed(3)} * fSide); foldK *= head * step(0.1, q.z) * (1.0 - fLips(q)) * (1.0 + ${MK.asym.folds.toFixed(3)} * fSide);
      c *= 1.0 + ${MK.asym.tone.toFixed(3)} * fSide * head * vec3(1.0, -0.4, -0.6);
      fHairH += foldH; c *= 1.0 - clamp(foldK, -0.15, 0.6);
      fHairH -= k * ${C.depth.toFixed(5)}; c *= 1.0 - min(k, 1.0) * ${C.shade.toFixed(2)};
      fCav = 0.0; fCrepeFar = 0.0;
      if (fSag > 0.0) { // aged: crepey fine lines along the tension lines (two octaves, faded under a pixel), and coarser pores stretched down
        float Ff = 1.0 / ${AG.lines.fine.toExponential(4)}, Fc = 1.0 / ${AG.lines.coarse.toExponential(4)};
        float st = ${AG.lines.stretch.toFixed(2)}, lw = ${AG.lines.width.toFixed(3)};
        float fdF = 1.0 - smoothstep(${AG.lines.fade[0].toFixed(2)}, ${AG.lines.fade[1].toFixed(2)}, fPix * Ff), fdC = 1.0 - smoothstep(${AG.lines.fade[0].toFixed(2)}, ${AG.lines.fade[1].toFixed(2)}, fPix * Fc);
        float ex = X - fEye.x, ey = q.y - fEye.y;
        vec2 ec = vec2(fEye.x + 0.0105, fEye.y + 0.001), cd = p - ec; float cr = length(cd);
        float wNeck = 1.0 - smoothstep(1.615, 1.64, q.y);
        float wFore = smoothstep(fEye.y + 0.017, fEye.y + 0.027, q.y) * (1.0 - wNeck);
        float wCrow = smoothstep(-0.001, 0.004, cd.x) * (1.0 - smoothstep(0.014, 0.024, cr)) * (1.0 - wFore);
        float le = length(vec2(ex * 0.72, ey)); float wLid = (1.0 - smoothstep(0.013, 0.019, le)) * (1.0 - wCrow) * (1.0 - wFore);
        float wLip = (1.0 - smoothstep(0.015, 0.024, X)) * smoothstep(${(FACE_RENDER.at.mouth[1] + 0.004).toFixed(4)}, ${(FACE_RENDER.at.mouth[1] + 0.008).toFixed(4)}, q.y) * (1.0 - smoothstep(${(FACE_RENDER.at.noseBase[1] - 0.005).toFixed(4)}, ${(FACE_RENDER.at.noseBase[1] - 0.001).toFixed(4)}, q.y)) * step(0.12, q.z);
        float wChk = (1.0 - smoothstep(fEye.y - 0.012, fEye.y - 0.004, q.y)) * smoothstep(0.012, 0.024, X) * (1.0 - wNeck) * (1.0 - wLid) * (1.0 - wCrow);
        float tot = wNeck + wFore + wCrow + wLid + wLip + wChk; float nk = tot > 1.0 ? 1.0 / tot : 1.0;
        wNeck *= nk; wFore *= nk; wCrow *= nk; wLid *= nk; wLip *= nk; wChk *= nk; float wDef = max(0.0, 1.0 - tot * nk);
        vec2 lf = vec2(0.0); // x: fine lines, y: coarse
        #define F_OCT(uv, s, w) if (w > 0.01) { lf += w * vec2(fLine(uv, Ff, st, lw, s, fPix * Ff) + ${AG.lines.cross.toFixed(2)} * fLine(vec2(dot(uv, vec2(0.5, 0.866)), dot(uv, vec2(-0.866, 0.5))), Ff, st * 0.6, lw, s + 5.0, fPix * Ff), fLine(uv, Fc, st, lw * 1.3, s + 9.0, fPix * Fc)); }
        F_OCT(vec2(q.y, X), 1.0, wFore)
        F_OCT(vec2(q.y, atan(q.x, q.z) * 0.06), 2.0, wNeck)
        F_OCT(vec2(atan(cd.y, cd.x) * 0.012, cr), 3.0, wCrow)
        F_OCT(vec2(le, atan(ey, ex * 0.72) * 0.012), 4.0, wLid)
        F_OCT(vec2(X, q.y), 5.0, wLip)
        F_OCT(vec2(dot(p, vec2(0.958, -0.287)), dot(p, vec2(0.287, 0.958))), 6.0, wChk)
        F_OCT(vec2(dot(p, vec2(0.707, 0.707)), dot(p, vec2(-0.707, 0.707))), 7.0, wDef * 0.6)
        #undef F_OCT
        float ak = fSag * step(0.0, q.z + 0.02) * (1.0 - fLips(q) * 0.7) * (1.0 - fHairCov) * (0.75 + 0.5 * fN(q * 150.0 + 1.0)); // patchy, as real crepe is
        lf *= ak;
        lf *= fSex.zw; // female: finer crinkling, shallower coarse lines
        fHairH -= lf.x * fdF * ${AG.lines.depth[0].toExponential(3)} + lf.y * fdC * ${AG.lines.depth[1].toExponential(3)};
        fCav = clamp(lf.x * fdF * 0.5 + lf.y * fdC * 0.4, 0.0, 1.0);
        fCrepeFar = ((1.0 - fdF) * 0.6 + (1.0 - fdC) * 0.4) * ak;
        // pores: coarser on the cheeks and nose, stretched down as the skin hangs
        float pz = clamp(fCheek * 1.2 + noseZ, 0.0, 1.0) * fSag * head, pfd = 1.0 - smoothstep(${AG.pores.fade[0].toFixed(2)}, ${AG.pores.fade[1].toFixed(2)}, fPix * ${AG.pores.cells.toFixed(1)}); // a pit under ~2 px is a speck: gone (the relief's finest octave and roughness carry it)
        if (pz * pfd > 0.0) { float pn = fN(vec3(X * ${AG.pores.cells.toFixed(1)}, q.y * ${(AG.pores.cells / AG.pores.stretch).toFixed(1)}, q.z * ${AG.pores.cells.toFixed(1)}) + 41.0);
          float pit = smoothstep(${AG.pores.pit[0].toFixed(2)}, ${AG.pores.pit[1].toFixed(2)}, pn) * pz * pfd; fHairH -= pit * ${AG.pores.depth.toExponential(3)}; fCav = max(fCav, pit * 0.6); }
        { // relief (FACE_RENDER.aged.texture): the surface's lumps; an octave under a pixel turns into roughness
          float rv; fReliefFar = 0.0;
          ${TX.relief.cells.map((F, i) => `rv = 1.0 - smoothstep(${TX.fade[0].toFixed(2)}, ${TX.fade[1].toFixed(2)}, fPix * ${F.toFixed(1)}); fHairH += fSag * head * fTexZ * rv * ${TX.relief.height[i].toExponential(3)} * (fN(q * ${F.toFixed(1)} + ${(151 + 23 * i).toFixed(1)}) - 0.5) * 2.0; fReliefFar += (1.0 - rv) * ${(TX.relief.height[i] / TX.relief.height[0]).toFixed(3)};`).join('\n          ')}
          fReliefFar *= fSag * head * fTexZ / ${TX.relief.height.reduce((a, h) => a + h / TX.relief.height[0], 0).toFixed(3)};
        }
        c *= 1.0 - fCav * ${AG.lines.cavity.toFixed(3)} * vec3(0.8, 1.0, 1.0);
        { // aged lips (FACE_RENDER.lipsAged): vertical furrows across the lips, vertical lines above the upper lip, shade under the lower lip and at the corners
          float my = ${FACE_RENDER.at.mouth[1].toFixed(4)}, border = my + 0.0095 * (1.0 - ${LA.upper.toFixed(3)} * fSag);
          float fu = fVLine(X, abs(q.y - my), 1.0 / ${LA.furrows[0].toExponential(3)}, ${LA.furrows[1].toExponential(3)}, 0.02, 11.0, fPix) * fLipK * (1.0 - fSeamK);
          float ph = q.y - border, pz = smoothstep(-0.0008, 0.0004, ph) * (1.0 - smoothstep(0.017, 0.022, X)) * step(0.13, q.z);
          float pl = fVLine(X + ${LA.perioral[3].toFixed(2)} * X / 0.02 * ph, ph, 1.0 / ${LA.perioral[0].toExponential(3)}, ${LA.perioral[1].toExponential(3)}, ${LA.perioral[2].toFixed(4)}, 13.0, fPix) * pz * fSex.x; // more marked on women
          fHairH -= fSag * (fu * ${LA.furrows[2].toExponential(3)} + pl * ${LA.perioral[4].toExponential(3)});
          c *= 1.0 - fSag * (fu * ${LA.furrows[3].toFixed(3)} + pl * ${LA.perioral[5].toFixed(3)});
          vec4 su = vec4(${LA.shadow.under.map((x) => x.toFixed(4)).join(', ')}), sc = vec4(${LA.shadow.corner.map((x) => x.toFixed(4)).join(', ')});
          float under = exp(-0.5 * pow((q.y - (my - su.x)) / su.y, 2.0)) * (1.0 - smoothstep(su.z * 0.6, su.z, X)) * step(0.13, q.z);
          float corner = exp(-0.5 * dot(vec2(X - sc.x, q.y - my - sc.y), vec2(X - sc.x, q.y - my - sc.y)) / (sc.z * sc.z)) * step(0.13, q.z);
          c *= 1.0 - fSag * head * (under * su.w + corner * sc.w) * vec3(0.9, 1.0, 1.0);
        }
      }
    }
    // oil and pores in patches: the sheen breaks up (a real highlight is never one smooth sheet)
    fOil = fN(q * ${MK.oil.scale[0].toFixed(1)}) * 0.6 + fN(q * ${MK.oil.scale[1].toFixed(1)} + 5.0) * 0.4;
    // T-zone sheen: forehead, nose and chin
    fShine = ((1.0 - smoothstep(0.01, 0.03, X)) * smoothstep(1.69, 1.72, q.y) * (1.0 - smoothstep(1.745, 1.76, q.y)) + foreZ
      + (1.0 - smoothstep(0.012, 0.03, X)) * (1.0 - smoothstep(1.645, 1.66, q.y)) * step(0.12, q.z)) * head * (1.0 - scalp);
    // nails: the back of each finger tip, its cuticle an arc (the sides end sooner than the middle); polish covers it
    fNailK = (1.0 - smoothstep(1.0 - ${MK.nails.soft.toFixed(3)}, 1.0, vNail.x + 0.25 * (1.0 - clamp(vNail.y, 0.0, 1.0))))
      * smoothstep(${(MK.nails.back - 0.12).toFixed(3)}, ${(MK.nails.back + 0.12).toFixed(3)}, vNail.y) * fNail.w;
    c = mix(c, fNail.rgb * mix(1.0, shadeK, 0.3), fNailK);${hasSkin ? '\n    skPore *= 1.0 - fNailK; // polish fills the skin\'s grain\n    skPore *= 1.0 - ' + AG.colour.pores.toFixed(2) + ' * fSag * head; // aged: the even orange-peel gives way to crepe lines' : ''}
    diffuseColor.rgb = c;${hasSkin ? ' skHairH = fHairH;' : ''}
    // the oily lobe and the peach fuzz (FACE_RENDER.lobes): oily in the T-zone and the oil patches, fuzz on the face's
    // soft skin; neither under hair, inside the mouth or on polish
    float lobeOff = (1.0 - fHairCov) * (1.0 - fMouth) * (1.0 - fNailK);
    fCoatK = mix(${LB.coatBody.toFixed(3)}, 1.0, head) * mix(${LB.tzone[0].toFixed(3)}, ${LB.tzone[1].toFixed(3)}, clamp(fShine, 0.0, 1.0)) * mix(${LB.oil[0].toFixed(3)}, ${LB.oil[1].toFixed(3)}, fOil)
      * (0.5 + fAge.z) * (1.0 - fCav * ${AG.lines.specOcc.toFixed(3)}) * lobeOff;
    { float sf = 1.0 - smoothstep(0.5, 1.0, fPix * ${LB.speck[0].toFixed(1)}), sp = smoothstep(${LB.speck[1].toFixed(3)}, ${LB.speck[2].toFixed(3)}, fN(q * ${LB.speck[0].toFixed(1)} + 13.0));
      fCoatK *= mix(1.0, sp / ${LB.speck[4].toFixed(3)}, ${LB.speck[3].toFixed(3)} * sf); } // glints, kept to the same mean
    fCoatR = fCheek * ${LB.cheekRough.toFixed(3)};
    fFuzzK = mix(${LB.fuzzBody.toFixed(3)}, 1.0, head) * (1.0 - ${(1 - LB.fuzzNose).toFixed(3)} * noseZ) * (1.0 - fLips(q) * head) * lobeOff;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor - fShine * (fAge.z - 0.15) * fShineK.x + fCheek * fShineK.y + fMakeRough + (0.5 - fOil) * ${MK.oil.rough.toFixed(3)}, 0.34, 1.0);
roughnessFactor = clamp(roughnessFactor + fCrepeFar * ${AG.lines.far.toFixed(3)} + fReliefFar * ${TX.relief.far.toFixed(3)} + fCav * 0.15, 0.0, 1.0); // aged: crepe under a pixel and line floors are matte
roughnessFactor = mix(roughnessFactor, ${MK.nails.polishRough.toFixed(3)}, fNailK); // polish is glossy
roughnessFactor = mix(roughnessFactor, ${FACE_RENDER.roughness.hair.toFixed(2)}, fHairCov); // hair is matte over the skin's sheen
roughnessFactor = mix(roughnessFactor, 0.5, fMouth); // inside the mouth
roughnessFactor = mix(roughnessFactor, ${WL.rough.toFixed(2)}, fWL); // the waterline: its sheen spread, not a white rim
roughnessFactor = mix(roughnessFactor, ${LA.rough[0].toFixed(3)} + ${LA.rough[1].toFixed(3)} * (fN(vRest * ${LA.rough[2].toFixed(1)} + 17.0) - 0.5) * 2.0, fLipK * fSag); // aged lips: moist and dry patches break the sheen up`)
      .replace('#include <clearcoat_normal_fragment_begin>', `fSoftN = nonPerturbedNormal; fCurv = length(fwidth(nonPerturbedNormal)) / max(length(fwidth(vViewPosition)), 1e-7);
#include <clearcoat_normal_fragment_begin>`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
clearcoatNormal = normalize(mix(clearcoatNormal, normal, ${LB.coatBump.toFixed(3)})); // the oily lobe sees most of the pores' bump: crisp specks, not one sheet
#endif`)
      .replace('#include <lights_physical_pars_fragment>', wrapLight())
      .replace('#include <lights_fragment_begin>', DIR_INDEX)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
{ float hk = (1.0 - ${FACE_RENDER.hairSpecCut.toFixed(2)} * fHairCov) * (1.0 - 0.85 * fMouth); hk *= mix(${MK.oil.spec[0].toFixed(2)}, ${MK.oil.spec[1].toFixed(2)}, fOil); hk *= 1.0 - fCav * ${AG.lines.specOcc.toFixed(2)}; hk *= 1.0 - fSeamK * ${LA.seam[2].toFixed(2)}; material.specularColor *= hk; material.specularF90 *= hk; } // coiled hair shades its own sheen; inside the mouth is in shadow
#ifdef USE_CLEARCOAT
material.clearcoat *= fCoatK; material.clearcoatRoughness = clamp(material.clearcoatRoughness + fCoatR, 0.0, 1.0);
#endif
#ifdef USE_SHEEN
material.sheenColor *= fFuzzK;
#endif`);
  };
  const key = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => `${key ? key() : ''}|face-28${lobes ? '-lobes' : ''}`;
  m.userData.faceUniforms = U;
  return m;
}

// ---- eyes -------------------------------------------------------------------------------------------------------------
// The eye texture is painted as seen from the front (flipY off: canvas up is the eye's up, canvas right is +x), on the
// eyeball's planar map (the texture's half width is the ball's radius). The lids' shade, the corners and the tear line
// come from the shader, by where the lids open over each ball (eye_socket.js: the eyeC / eyeUp / eyeLo attributes).
const eyeRnd = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };

/**
 * An eye texture for an iris colour (cached on the assets per look). o: { sclera: a tint the whites are multiplied by
 * (white keeps them as they are), irisSize: a factor on the iris's radius (FACE_RENDER.eye.irisRange; the pupil keeps
 * its size), age: how aged the eyes are (0..1, the face's sag amount: duller, darker iris, yellower whites with
 * vessels, a smaller pupil, an arcus, a heavier socket shade) }.
 */
export function eyeMaterial(assets, iris = '#4a3324', o = {}, size = FACE_RENDER.eye.size) {
  const E0 = FACE_RENDER.eye, [lo, hi, q] = E0.irisRange, sclera = /^#[0-9a-f]{6}$/i.test(o.sclera || '') ? o.sclera.toLowerCase() : '#ffffff';
  const irisK = Math.round(Math.min(hi, Math.max(lo, o.irisSize ?? 1)) / q) * q, age = Math.round(Math.min(1, Math.max(0, o.age || 0)) * 10) / 10;
  const key = `eyes5|${iris}|${sclera}|${irisK.toFixed(3)}|${age}`; let m = assets.materials.get(key); if (m) return m;
  const can = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : (typeof document !== 'undefined' ? document.createElement('canvas') : null);
  let map = null; const E = FACE_RENDER.eye, A = E.aged;
  if (can) {
    can.width = can.height = size; const x = can.getContext('2d'), h = size / 2, px = size / 512, rnd = eyeRnd(key);
    const css = (c, a = 1) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; // sRGB components
    const srgb = (lc) => lc.clone().convertLinearToSRGB();
    // sclera: off-white, greyer toward the ball's edge; yellower and duller with age
    const tint = lin(sclera), s0 = lin(E.sclera[0]).lerp(lin(A.sclera), age * A.yellow).multiply(tint), s1 = lin(E.sclera[1]).lerp(lin(A.sclera).multiplyScalar(0.8), age * A.yellow).multiply(tint);
    const sr = x.createRadialGradient(h, h, h * 0.25, h, h, h * 1.02); sr.addColorStop(0, css(srgb(s0))); sr.addColorStop(1, css(srgb(s1)));
    x.fillStyle = sr; x.fillRect(0, 0, size, size);
    // the corners redden (more with age), and faint vessels run in from them toward the iris
    const red = lin(E.vessel), redA = E.red + A.red * age;
    for (const sd of [-1, 1]) {
      const g = x.createRadialGradient(h + sd * 0.78 * h, h, 0, h + sd * 0.78 * h, h, 0.45 * h); g.addColorStop(0, css(srgb(red), redA)); g.addColorStop(1, css(srgb(red), 0));
      x.fillStyle = g; x.fillRect(0, 0, size, size);
    }
    const R = h * Math.min(E.iris * irisK, E.irisMax);
    x.lineCap = 'round';
    const vessel = (x0, y0, ang, len, w, a, depth) => {
      let cx = x0, cy = y0; x.strokeStyle = css(srgb(red), a); x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy);
      const n = Math.max(3, Math.round(len / (6 * px)));
      for (let i = 0; i < n; i++) {
        ang += (rnd() - 0.5) * 0.7; cx += Math.cos(ang) * len / n; cy += Math.sin(ang) * len / n;
        if (Math.hypot(cx - h, cy - h) < R * 1.12) break; x.lineTo(cx, cy);
        if (depth < 2 && rnd() < 0.12) { x.stroke(); vessel(cx, cy, ang + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), len * 0.45, w * 0.65, a * 0.8, depth + 1); x.strokeStyle = css(srgb(red), a); x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); }
      }
      x.stroke();
    };
    const vesA = E.vessels[1] + A.vessels * age;
    for (let i = 0; i < E.vessels[0]; i++) {
      const sd = i % 2 ? 1 : -1, y0 = h + (rnd() - 0.5) * 0.7 * h, x0 = h + sd * (0.82 + rnd() * 0.14) * h;
      vessel(x0, y0, sd > 0 ? Math.PI + (rnd() - 0.5) * 0.6 : (rnd() - 0.5) * 0.6, (0.18 + rnd() * 0.32) * h, (0.6 + rnd() * 1.1) * px, vesA * (0.4 + rnd() * 0.6), 0);
    }
    // with age, a faint yellow thickening each side of the iris (pinguecula)
    if (age > 0) for (const sd of [-1, 1]) {
      const cx = h + sd * (R + 0.09 * h), g = x.createRadialGradient(cx, h, 0, cx, h, 0.09 * h); g.addColorStop(0, `rgba(214,190,128,${A.pinguecula * age})`); g.addColorStop(1, 'rgba(214,190,128,0)');
      x.fillStyle = g; x.fillRect(0, 0, size, size);
    }
    // the limbus: the white greys into the iris's edge
    const lm = x.createRadialGradient(h, h, R * 0.96, h, h, R * 1.16); lm.addColorStop(0, 'rgba(70,62,58,0.4)'); lm.addColorStop(1, 'rgba(70,62,58,0)');
    x.fillStyle = lm; x.beginPath(); x.arc(h, h, R * 1.16, 0, Math.PI * 2); x.fill();
    // iris: with age duller (toward its own grey) and darker
    const c = new THREE.Color(iris), grey = (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722); c.lerp(new THREE.Color(grey, grey, grey), A.irisDull * age).multiplyScalar(1 - (1 - A.irisDark) * age);
    const dk = c.clone().multiplyScalar(0.4), lt = c.clone().multiplyScalar(1 + (E.ring - 1) * (1 - A.ring * age)).lerp(new THREE.Color('#d9c38a'), 0.04); // linear: a small lerp to gold is already a lot
    const pupil = E.pupil * (1 - (1 - A.pupil) * age), pu = Math.min(0.85, (pupil * E.iris * h) / R), mid = pu + (0.55 - pu) * 0.5;
    const g = x.createRadialGradient(h, h, 0, h, h, R);
    g.addColorStop(0, '#050505'); g.addColorStop(pu, '#060505'); g.addColorStop(Math.min(mid - 0.01, pu + 0.06), css(srgb(lt))); g.addColorStop(mid, css(srgb(c))); g.addColorStop(0.86, css(srgb(dk))); g.addColorStop(0.95, '#15110e'); g.addColorStop(1, 'rgba(21,17,14,0)');
    x.fillStyle = g; x.beginPath(); x.arc(h, h, R, 0, Math.PI * 2); x.fill();
    // fibres: wavy radial strands, light and dark, from the pupil's rim to the edge
    x.save(); x.beginPath(); x.arc(h, h, R * 0.97, 0, Math.PI * 2); x.clip();
    for (let i = 0; i < E.fibres; i++) {
      const a0 = rnd() * Math.PI * 2, r0 = R * (pu + 0.02 + rnd() * 0.1), r1 = R * (0.7 + rnd() * 0.28), wob = (rnd() - 0.5) * 0.12, light = rnd() < 0.5;
      x.strokeStyle = css(srgb(light ? lt : dk), 0.06 + rnd() * 0.16); x.lineWidth = (0.5 + rnd() * 1.1) * px; x.beginPath();
      for (let k = 0; k <= 6; k++) { const t = k / 6, r = r0 + (r1 - r0) * t, a = a0 + wob * Math.sin(t * Math.PI * 2 + i); k ? x.lineTo(h + Math.cos(a) * r, h + Math.sin(a) * r) : x.moveTo(h + Math.cos(a) * r, h + Math.sin(a) * r); }
      x.stroke();
    }
    // crypts: small dark pits in the middle band; the collarette: a pale wavy ring a third of the way out
    for (let i = 0; i < E.crypts; i++) {
      const a = rnd() * Math.PI * 2, r = R * (pu + 0.12 + rnd() * 0.4), w = R * (0.03 + rnd() * 0.05);
      x.fillStyle = css(srgb(dk.clone().multiplyScalar(0.6)), 0.2 + rnd() * 0.25); x.beginPath(); x.ellipse(h + Math.cos(a) * r, h + Math.sin(a) * r, w * 0.6, w * 1.4, a, 0, Math.PI * 2); x.fill();
    }
    x.strokeStyle = css(srgb(lt), 0.22); x.lineWidth = 1.4 * px; x.beginPath();
    for (let k = 0; k <= 96; k++) { const a = (k / 96) * Math.PI * 2, r = R * (pu + (1 - pu) * 0.3) * (1 + 0.05 * Math.sin(a * 17) + 0.03 * Math.sin(a * 7 + 1)); k ? x.lineTo(h + Math.cos(a) * r, h + Math.sin(a) * r) : x.moveTo(h + Math.cos(a) * r, h + Math.sin(a) * r); }
    x.stroke(); x.restore();
    // the limbal ring (a dark rim, fainter with age) and, with age, a grey-white arcus just inside it (top and bottom first)
    const ring = x.createRadialGradient(h, h, R * 0.8, h, h, R); ring.addColorStop(0, 'rgba(10,8,8,0)'); ring.addColorStop(0.8, `rgba(10,8,8,${E.limbal * (1 - 0.5 * age)})`); ring.addColorStop(1, 'rgba(10,8,8,0)');
    x.fillStyle = ring; x.beginPath(); x.arc(h, h, R, 0, Math.PI * 2); x.fill();
    if (age > 0) {
      x.save(); x.translate(h, h); x.scale(1, 1.0); const ar = x.createRadialGradient(0, 0, R * 0.82, 0, 0, R * 0.99); ar.addColorStop(0, 'rgba(190,190,186,0)'); ar.addColorStop(0.7, `rgba(190,190,186,${A.arcus * age})`); ar.addColorStop(1, 'rgba(190,190,186,0)');
      x.fillStyle = ar; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.fill(); x.restore();
    }
    // the pupil's soft dark rim, and a small catchlight of the key light (up and to +x)
    const pr = x.createRadialGradient(h, h, R * pu * 0.9, h, h, R * pu * 1.35); pr.addColorStop(0, 'rgba(8,6,5,0.9)'); pr.addColorStop(1, 'rgba(8,6,5,0)');
    x.fillStyle = pr; x.beginPath(); x.arc(h, h, R * pu * 1.35, 0, Math.PI * 2); x.fill();
    const [cx, cy, cr, ca] = E.catchlight; const cl = x.createRadialGradient(h + cx * R, h + cy * R, 0, h + cx * R, h + cy * R, cr * R);
    cl.addColorStop(0, `rgba(255,255,255,${ca})`); cl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = cl; x.fillRect(0, 0, size, size);
    map = new THREE.CanvasTexture(can); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  }
  const S = E.socket;
  m = new THREE.MeshPhysicalMaterial({ map, roughness: E.roughness, clearcoat: 1, clearcoatRoughness: E.clearcoatRoughness });
  const U = {
    eSock: { value: new THREE.Vector4(S.up + S.agedUp * age, S.band * (1 + S.agedBand * age), S.lo, S.corner + S.agedCorner * age) },
    eSock2: { value: new THREE.Vector4(S.base - S.agedBase * age, S.tear, S.caruncle[1], S.temporal) },
    eCar: { value: lin(S.caruncle[0]) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 eyeC; attribute vec4 eyeUp; attribute vec4 eyeLo;\nvarying vec3 vEyeP; varying vec4 vEyeC; varying vec4 vEyeUp; varying vec4 vEyeLo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeP = position; vEyeC = eyeC; vEyeUp = eyeUp; vEyeLo = eyeLo;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vEyeP; varying vec4 vEyeC; varying vec4 vEyeUp; varying vec4 vEyeLo;
uniform vec4 eSock; uniform vec4 eSock2; uniform vec3 eCar;
float eOn, eShade, eTear;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
    // the socket: shade under the upper lid (the hood), at the lower lid and in the corners; the caruncle; the tear line
    eOn = step(1.5, vEyeC.w); eShade = 1.0; eTear = 0.0;
    if (eOn > 0.5) {
      vec3 ed = vEyeP - vEyeC.xyz; float ex = ed.x, ey = ed.y;
      float yU = vEyeUp.x + vEyeUp.y * ex + vEyeUp.z * ex * ex, yL = vEyeLo.x + vEyeLo.y * ex + vEyeLo.z * ex * ex;
      float eHalf = ex > 0.0 ? vEyeUp.w : vEyeLo.w, ax = clamp(abs(ex) / max(eHalf, 1e-4), 0.0, 1.2);
      float nasal = step(ex * sign(vEyeC.x), 0.0);
      float car = nasal * smoothstep(0.74, 0.97, ax) + (1.0 - nasal) * eSock2.w * smoothstep(0.86, 1.0, ax);
      diffuseColor.rgb = mix(diffuseColor.rgb, eCar, clamp(car, 0.0, 1.0) * eSock2.z);
      float dU = yU - ey, dL = ey - yL;
      eShade *= 1.0 - eSock.x * (1.0 - smoothstep(0.0, eSock.y, dU));
      eShade *= 1.0 - eSock.z * (1.0 - smoothstep(0.0, 0.0012, dL));
      eShade *= 1.0 - eSock.w * smoothstep(0.5, 1.0, ax);
      eShade *= eSock2.x;
      eTear = eSock2.y * exp(-pow((dL - 0.00025) / 0.00014, 2.0)) * (1.0 - smoothstep(0.7, 0.95, ax));
    }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * eShade + eTear * vec3(0.9, 0.92, 0.95);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'eyes-socket-1';
  m.userData.eyeUniforms = U;
  assets.materials.set(key, m); return m;
}

// ---- hair and beard shells --------------------------------------------------------------------------------------------
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same scalp edge as the shader's fHairY, in JS (shell extents). */
export function hairEdgeY(x, z, recede = 0, A = FACE_RENDER.at) {
  const a = Math.atan2(Math.abs(x), z - A.centre[2]);
  const front = A.hairFront + recede * (0.026 + 0.03 * smooth(0.012, 0.045, Math.abs(x))), temple = front - 0.012 + recede * 0.012;
  let y = front + (temple - front) * smooth(0.35, 0.75, a);
  y += (A.aboveEar - 0.04 - y) * smooth(0.85, 1.05, a);
  y += (A.aboveEar - y) * smooth(1.12, 1.25, a);
  y += (A.nape + 0.035 - y) * smooth(1.65, 2.0, a);
  y += (A.nape - y) * smooth(2.1, 2.6, a);
  return y;
}
/** Beard reach (0..1) at a rest point, for a style: the shader's fBeardParts in JS. */
export function beardReach(x, y, z, style, A = FACE_RENDER.at) {
  const X = Math.abs(x), a = Math.atan2(X, z - A.centre[2]);
  const front = smooth(A.earX - 0.01, A.earX - 0.025, X) * (z > -0.01 ? 1 : 0);
  let top = 1.712 + (1.738 - 1.712) * smooth(0.55, 1.0, a); top += (A.noseBase[1] - top) * (1 - smooth(0.022, 0.04, X));
  const jawY = 1.638 + (1.676 - 1.638) * smooth(0.3, 1.1, a), under = smooth(jawY - 0.03, jawY - 0.016, y);
  const cheek = (1 - smooth(top - 0.006, top + 0.004, y)) * front * under;
  const chin = (1 - smooth(0.022, 0.034, X)) * (1 - smooth(1.664, 1.668, y)) * (z > 0.09 ? 1 : 0) * under;
  const lip = (1 - smooth(0.022, 0.036, X)) * smooth(1.681, 1.686, y) * (1 - smooth(A.noseBase[1], A.noseBase[1] + 0.004, y)) * (z > 0.13 ? 1 : 0);
  const jaw = (1 - smooth(jawY + 0.01, jawY + 0.02, y)) * cheek;
  const lipsD = Math.hypot(x / 0.0245, (y - A.mouth[1]) / 0.0115), lips = z > 0.14 ? 1 - smooth(0.75, 1.1, lipsD) : 0;
  const s = style || {};
  const r = s.area >= 1 ? cheek : Math.max(cheek * (s.cheek || 0), chin * (s.chin || 0), lip * (s.lip || 0), jaw * (s.jaw || 0));
  return Math.max(r, s.area >= 1 ? Math.max(chin, lip) : 0) * (1 - lips);
}

/**
 * The brow band at a rest point (the skin shader draws the same band, FACE_RENDER.brow.shape): m cover 0..1, t along
 * (0 head .. 1 the tail's end), u across (-1 the lower edge .. 1 the upper, at the band's half height h, m), y its line.
 */
export function browBand(x, y, z, v = {}, sag = 0) {
  const B = FACE_RENDER.brow, S = B.shape, bt = (Math.abs(x) - S.x0) / (S.len * (v.brow_length ?? 1)), btc = Math.min(1, Math.max(0, bt));
  const by = FACE_RENDER.at.brow + B.shift - S.lowerAged * sag + S.arch * (v.brow_arch || 0) * Math.sin(btc * 2.6) - S.droop * bt * bt;
  const h = B.height * Math.pow(Math.max(0.05, v.brow_thick ?? 1), S.thickPow) * (1.15 - 0.75 * btc);
  const m = z < 0.12 ? 0 : (1 - smooth(h * S.soft[0], h * S.soft[1], Math.abs(y - by))) * smooth(-0.1, 0.12, bt) * (1 - smooth(0.7, 1, bt));
  return { m, t: btc, u: (y - by) / h, h, y: by };
}

// a smooth value noise in the plane (0..1): the brow's broken edge
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };

/**
 * Brow hairs (FACE_RENDER.brow.cards): a ribbon per hair, rooted in the brow band of a shaped head (geo: the baked body,
 * frest kept), lying along the skin (each point settled on the skin's local plane, lifted a little) and slanting up and
 * out at the head, sideways along the tail; with age grey, white and long wiry hairs. -> BufferGeometry (position: the
 * hair's centre line, normal: the skin's, color: each hair's, ftan, fuv (x: side -1/1, y: along 0..1), fw (half width,
 * m)); userData.follow: the body vertex each vertex moves with (expressions), userData.hairs: how many.
 */
export function browGeometry(geo, face) {
  const C = FACE_RENDER.brow.cards, CA = C.aged, v = face.values || {}, ag = sagAmount(face), rnd = rng(((face.seed || 1) * 7 + 3) >>> 0);
  const GR = FACE_RENDER.female.browGroomed, groomed = face.choices?.brows === 'groomed', edge = groomed ? GR.edge : C.edge; // groomed: plucked strays, a cleaner edge
  const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.frest || P, I = geo.index.array, A = FACE_RENDER.at;
  // the skin near the brows, hashed by position (2 mm cells): the local plane under a point
  const cell = 0.002, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < P.count; i++) {
    const ry = R.getY(i), rz = R.getZ(i); if (ry < A.brow - 0.035 || ry > A.brow + 0.03 || rz < 0.08 || Math.abs(R.getX(i)) > 0.08) continue;
    const k = key(P.getX(i), P.getY(i), P.getZ(i)); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(i);
  }
  const settle = (p, lift) => { // -> [point on the skin's plane + lift, normal, nearest vertex]
    const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell), cz = Math.floor(p[2] / cell); let wsum = 0, best = -1, bd = Infinity; const o = [0, 0, 0], n = [0, 0, 0];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const i of grid.get(`${cx + a},${cy + b},${cz + c}`) || []) {
      const dx = P.getX(i) - p[0], dy = P.getY(i) - p[1], dz = P.getZ(i) - p[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > 9e-6) continue;
      const w = 1 / (d2 + 1e-8); wsum += w; o[0] += P.getX(i) * w; o[1] += P.getY(i) * w; o[2] += P.getZ(i) * w; n[0] += N.getX(i) * w; n[1] += N.getY(i) * w; n[2] += N.getZ(i) * w;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return null;
    const nl = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) { o[k] /= wsum; n[k] /= nl; }
    const h = (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1] + (p[2] - o[2]) * n[2] - lift;
    return [[p[0] - n[0] * h, p[1] - n[1] * h, p[2] - n[2] * h], n, best];
  };
  const browC = hairTone(new THREE.Color(face.colors?.brow_color || face.colors?.hair_color || '#2a1e16')), greyC = new THREE.Color(CA.greyColor), whiteC = new THREE.Color(CA.whiteColor);
  const greyShare = Math.min(0.85, (CA.grey + 0.1 * (v.hair_grey || 0)) * ag), whiteShare = CA.white * ag, wiryShare = CA.wiry * ag;
  const dens = C.density * Math.pow(Math.min(3, Math.max(0.1, v.brow_thick ?? 1)), C.densityPow) * (1 + CA.density * ag);
  const pos = [], nor = [], col = [], tan = [], uv = [], fw = [], idx = [], follow = [], S = C.segments; let hairs = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (R.getY(a) < A.brow - 0.03 || R.getY(a) > A.brow + 0.025 || R.getZ(a) < 0.1) continue;
    const bands = [a, b, c].map((i) => browBand(R.getX(i), R.getY(i), R.getZ(i), v, ag).m); if (Math.max(...bands) <= 0) continue;
    const e1 = [P.getX(b) - P.getX(a), P.getY(b) - P.getY(a), P.getZ(b) - P.getZ(a)], e2 = [P.getX(c) - P.getX(a), P.getY(c) - P.getY(a), P.getZ(c) - P.getZ(a)];
    const area = 0.5 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
    const want = area * dens; let n = Math.floor(want); if (rnd() < want - n) n++;
    for (let s = 0; s < n; s++) {
      let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; } const r0 = 1 - r1 - r2;
      const lerp3 = (X) => [0, 1, 2].map((k) => X.getComponent(a, k) * r0 + X.getComponent(b, k) * r1 + X.getComponent(c, k) * r2);
      const rp = lerp3(R), bb = browBand(rp[0], rp[1], rp[2], v, ag);
      // a broken edge: the band's top and bottom wander (a noise), the head is densest
      const en = vnoise(rp[0] * 900 + (rp[0] > 0 ? 0 : 50), rp[1] * 900), u = Math.abs(bb.u) * (1 + 0.7 * (groomed ? GR.edgeNoise : 1) * (en - 0.5)) - 0.15 * (1 - smooth(0, 0.3, bb.t));
      const keep = Math.max(0, 1 - smooth(edge[0], edge[1], u)) * (1 - C.tail * smooth(0.3, 1, bb.t)) * smooth(-0.1, 0.12, (Math.abs(rp[0]) - FACE_RENDER.brow.shape.x0) / (FACE_RENDER.brow.shape.len * (v.brow_length ?? 1))) * (1 - smooth(0.72, 1, bb.t));
      if (rp[2] < 0.12 || rnd() > keep) continue;
      const sx = rp[0] > 0 ? 1 : -1, wiry = rnd() < wiryShare;
      const ang = C.angle[0] + (C.angle[1] - C.angle[0]) * smooth(0, 0.45, bb.t) - C.herring * Math.max(-1, Math.min(1, bb.u)) * (0.4 + 0.6 * smooth(0, 0.35, bb.t))
        + (rnd() + rnd() - 1) * (C.jitter + (wiry ? CA.wiryJitter : 0));
      const len = (C.length[0] + (C.length[1] - C.length[0]) * rnd()) * (C.headLen + (1 - C.headLen) * smooth(0, 0.3, bb.t)) * (1 - 0.35 * smooth(0.6, 1, bb.t)) * (wiry ? CA.wiryLen * (0.8 + 0.4 * rnd()) : 1);
      const bend = (rnd() - 0.5) * (wiry ? 3 : 0.8) / len * 0.02; // a gentle curve in the skin's plane (radians per m)
      let st = settle(lerp3(P), C.lift); if (!st) continue;
      // the hair's colour: the brow's, lighter or darker; with age some grey and white ones
      const mot = 1 + 2 * C.mottle[1] * (vnoise(rp[0] * C.mottle[0] + 9, rp[1] * C.mottle[0]) - 0.5) - C.headDark * (1 - smooth(0, 0.35, bb.t));
      const hc = browC.clone().multiplyScalar(mot * (1 + C.vary * (2 * rnd() - 1))); const g = rnd();
      if (g < whiteShare) hc.lerp(whiteC, 0.85 + 0.15 * rnd()); else if (g < whiteShare + greyShare) hc.lerp(greyC, 0.4 + 0.5 * rnd());
      const halfW = C.width * (wiry ? 1.35 : 0.8 + 0.4 * rnd()), base = pos.length / 3;
      let d = [sx * Math.cos(ang), Math.sin(ang), 0]; const pts = [st];
      for (let k = 1; k <= S; k++) {
        const prev = pts[k - 1], pn = prev[1], f = k / S;
        d = [d[0] - pn[0] * (d[0] * pn[0] + d[1] * pn[1] + d[2] * pn[2]), d[1] - pn[1] * (d[0] * pn[0] + d[1] * pn[1] + d[2] * pn[2]), d[2] - pn[2] * (d[0] * pn[0] + d[1] * pn[1] + d[2] * pn[2])];
        const dl = Math.hypot(...d) || 1; d = d.map((x) => x / dl);
        const side = [pn[1] * d[2] - pn[2] * d[1], pn[2] * d[0] - pn[0] * d[2], pn[0] * d[1] - pn[1] * d[0]], bk = bend * (len / S);
        d = [d[0] + side[0] * bk, d[1] + side[1] * bk, d[2] + side[2] * bk];
        const step = len / S, q = [prev[0][0] + d[0] * step, prev[0][1] + d[1] * step, prev[0][2] + d[2] * step];
        const lift = C.lift + C.rise * f + (wiry ? CA.wiryLift * f * f : 0), nx = settle(q, lift);
        pts.push(nx || [q, pn, prev[2]]);
      }
      for (let k = 0; k <= S; k++) {
        const pa = pts[Math.max(0, k - 1)][0], pb = pts[Math.min(S, k + 1)][0], td = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], tl = Math.hypot(...td) || 1;
        for (const sd of [-1, 1]) { pos.push(...pts[k][0]); nor.push(...pts[k][1]); col.push(hc.r, hc.g, hc.b); tan.push(td[0] / tl, td[1] / tl, td[2] / tl); uv.push(sd, k / S); fw.push(halfW); follow.push(pts[k][2]); }
      }
      for (let k = 0; k < S; k++) { const q0 = base + k * 2; idx.push(q0, q0 + 2, q0 + 1, q0 + 1, q0 + 2, q0 + 3); }
      hairs++;
    }
  }
  const g = new THREE.BufferGeometry(), F = (x, n) => new THREE.Float32BufferAttribute(x, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3)); g.setAttribute('ftan', F(tan, 3)); g.setAttribute('fuv', F(uv, 2)); g.setAttribute('fw', F(fw, 1));
  g.setIndex(idx); g.computeBoundingSphere(); g.userData.follow = follow; g.userData.hairs = hairs;
  return g;
}

/**
 * The brow hairs' material: each ribbon turned to face the camera and never thinner than FACE_RENDER.brow.cards.minPx
 * pixels (its opacity cut to match, so a hair under a pixel reads as a faint line, not a gap or a sparkle), fading at the
 * tip; hair shading, not skin's: its own colour (no wrap, no fill-light sheen), darker toward the root, the indirect light
 * shaded by the other hairs, and a Kajiya-Kay highlight along the hair (a white lobe and a tinted one).
 */
export function browMaterial() {
  const C = FACE_RENDER.brow.cards;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const U = { fViewH: { value: 640 }, fSpec: { value: new THREE.Vector4(...C.spec) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 ftan; attribute vec2 fuv; attribute float fw; uniform float fViewH; varying vec3 vT; varying vec2 vFuv; varying float vCov;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  {
    vec3 tV = normalize((modelViewMatrix * vec4(ftan, 0.0)).xyz), sV = cross(tV, normalize(mvPosition.xyz));
    sV = dot(sV, sV) > 1e-8 ? normalize(sV) : vec3(1.0, 0.0, 0.0);
    float px = -mvPosition.z * 2.0 / (projectionMatrix[1][1] * fViewH);   // a pixel's size at this depth (m)
    float hw = fw * (1.0 - 0.55 * fuv.y), dw = max(hw, px * 0.5 * ${C.minPx.toFixed(2)});
    vCov = hw / dw; mvPosition.xyz += sV * dw * fuv.x; gl_Position = projectionMatrix * mvPosition;
    vT = tV; vFuv = fuv;
  }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 fSpec; varying vec3 vT; varying vec2 vFuv; varying float vCov;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.a *= clamp(vCov * 1.3 * (1.0 - vFuv.x * vFuv.x * 0.7), 0.0, 1.0) * (1.0 - smoothstep(0.75, 1.0, vFuv.y)) * smoothstep(0.0, 0.08, vFuv.y);
  if (diffuseColor.a < 0.004) discard;
  diffuseColor.rgb *= mix(0.65, 1.0, vFuv.y); // the root sits among the other hairs, in their shade`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  // a hair's sheen runs along it (below), not the skin plane's lobe: the surface specular is dropped, the environment's kept faint
  reflectedLight.directSpecular = vec3(0.0); reflectedLight.indirectDiffuse *= ${C.ao.toFixed(2)}; reflectedLight.indirectSpecular *= ${(C.ao * C.envSpec).toFixed(3)};
#if NUM_DIR_LIGHTS > 0
  {
    vec3 fTv = normalize(vT), fV = normalize(vViewPosition);
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      vec3 Ld = directionalLights[i].direction, Hh = normalize(Ld + fV), H2 = normalize(Hh + normal * 0.3);
      float t1 = dot(fTv, Hh), t2 = dot(fTv, H2), lit = smoothstep(-0.2, 0.4, dot(normal, Ld));
      reflectedLight.directSpecular += directionalLights[i].color * lit * (pow(sqrt(max(0.0, 1.0 - t1 * t1)), fSpec.y) * fSpec.x
        + pow(sqrt(max(0.0, 1.0 - t2 * t2)), fSpec.w) * fSpec.z * diffuseColor.rgb);
    }
  }
#endif`);
  };
  m.customProgramCacheKey = () => 'face-brow-1';
  m.userData.browUniforms = U;
  return m;
}

/**
 * Shell layers over a region of a shaped head. geo: the baked body (positions, normals, frest), reach(rest) -> height
 * in metres (0 outside), layers: how many, o.dens(rest) -> 0..1 (strand density there; default 1). -> BufferGeometry
 * (position, normal, frest, fl: layer 0..1, fh: the height there, fd: density) in the model's rest space.
 */
export function shellGeometry(geo, reach, layers, o = {}) {
  const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.frest || P, I = geo.userData.subdiv?.coarse || geo.index.array; // shells over the coarse face (face_subdiv.js): a fine one costs 16x
  const h = new Float32Array(P.count), dn = new Float32Array(P.count); const v = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    v[0] = R.getX(i); v[1] = R.getY(i); v[2] = R.getZ(i); h[i] = v[1] > 1.5 ? reach(v[0], v[1], v[2]) : 0;
    dn[i] = h[i] > 0 ? (o.dens ? o.dens(v[0], v[1], v[2]) : 1) : 0;
  }
  const tris = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (h[a] > 0 || h[b] > 0 || h[c] > 0) tris.push(a, b, c); }
  const used = [...new Set(tris)], map = new Map(used.map((x, k) => [x, k])), n = used.length;
  const pos = new Float32Array(n * layers * 3), nor = new Float32Array(n * layers * 3), rest = new Float32Array(n * layers * 3), fl = new Float32Array(n * layers), fh = new Float32Array(n * layers), fd = new Float32Array(n * layers);
  const lift = o.lift || 0.0006, up = o.up || null;
  for (let k = 0; k < layers; k++) {
    const t = (k + 1) / layers;
    for (let j = 0; j < n; j++) {
      const i = used[j], o3 = (k * n + j) * 3, hh = h[i] * (o.curve ? o.curve(t) : t) + lift;
      let nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (up) { const u = up(R.getX(i), R.getY(i), R.getZ(i)) * t; ny += u; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
      pos[o3] = P.getX(i) + nx * hh; pos[o3 + 1] = P.getY(i) + ny * hh; pos[o3 + 2] = P.getZ(i) + nz * hh;
      if (o.clampY != null && pos[o3 + 1] > o.clampY) pos[o3 + 1] = o.clampY;
      nor[o3] = N.getX(i); nor[o3 + 1] = N.getY(i); nor[o3 + 2] = N.getZ(i);
      rest[o3] = R.getX(i); rest[o3 + 1] = R.getY(i); rest[o3 + 2] = R.getZ(i); fl[k * n + j] = t; fh[k * n + j] = h[i]; fd[k * n + j] = dn[i];
    }
  }
  const idx = new Uint32Array(tris.length * layers);
  for (let k = 0; k < layers; k++) for (let t = 0; t < tris.length; t++) idx[k * tris.length + t] = k * n + map.get(tris[t]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('frest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('fl', new THREE.BufferAttribute(fl, 1)); g.setAttribute('fh', new THREE.BufferAttribute(fh, 1));
  g.setAttribute('fd', new THREE.BufferAttribute(fd, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return g;
}

/**
 * The hair fibre's light (FACE_RENDER.hairShade), as GLSL shared by every hair surface (shells, cards and flyaways
 * here, the GPU strands in hair_strands.js): it replaces the standard material's direct light with Marschner's three
 * paths along the strand tangent fHT (view space; Karis 2016's real-time form: R the white highlight, TT light through
 * the fibre, TRT the coloured second highlight), absorption fHSig per fibre radius (from melanin: hairSigmaGlsl), and
 * dual scattering (Zinke et al. 2008) for light that has passed many fibres: fibres crossed toward the light from the
 * depth into the hair (fHDepth m), the hair's thickness (fHThick m: what light from behind crosses) and the fibres per
 * metre (fHDens). The caller sets those globals before the
 * light loop and supplies the uniform fRough (hairFibreUniforms). lite: no TRT, no global scattering (phones).
 */
export function hairFibreGlsl(lite = false) {
  const HS = FACE_RENDER.hairShade, MS = HS.ms, f0 = ((1 - HS.eta) / (1 + HS.eta)) ** 2, a = HS.shift, F = (x) => x.toFixed(5);
  return `
vec3 fHT = vec3(0.0, 1.0, 0.0); float fHTilt = 0.0; vec3 fHSig = vec3(0.0); float fHDepth = 0.0; float fHDens = 0.0; float fHThick = 0.0; uniform vec3 fRough;
float fHg(float B, float x) { return exp(-0.5 * x * x / (B * B)) / (2.5066283 * B); }
float fHF(float c) { float m = 1.0 - clamp(c, 0.0, 1.0), m2 = m * m; return ${F(f0)} + ${F(1 - f0)} * m2 * m2 * m; }
void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  vec3 L = directLight.direction, V = geometryViewDir, T = fHT;
  float sL = clamp(dot(T, L), -0.999, 0.999), sV = clamp(dot(T, V), -0.999, 0.999), sH = sL + sV;
  float cosD = max(cos(0.5 * abs(asin(sL) - asin(sV))), ${F(HS.minCos)}), cosI = sqrt(1.0 - sL * sL);
  vec3 Lp = L - sL * T, Vp = V - sV * T;
  float cPhi = dot(Lp, Vp) * inversesqrt(dot(Lp, Lp) * dot(Vp, Vp) + 1e-4), cHalf = sqrt(clamp(0.5 + 0.5 * cPhi, 0.0, 1.0));
  float BR = fRough.x, BT = fRough.y, BTRT = fRough.z;
  // R: reflection off the cuticle (Karis: the shift follows the half angle; the lobe narrows toward the back)
  float shift = ${F(2 * Math.sin(-2 * a))} * (${F(Math.cos(-2 * a))} * cHalf * sqrt(1.0 - sV * sV) + ${F(Math.sin(-2 * a))} * sV);
  vec3 S = vec3(${F(HS.lobes[0])} * mix(1.0, ${F(HS.backlit)}, clamp(-dot(L, V), 0.0, 1.0)) * fHg(BR * 1.4142 * max(cHalf, 0.05), sH - shift) * 0.25 * cHalf * fHF(sqrt(clamp(0.5 + 0.5 * dot(L, V), 0.0, 1.0))));
  // TT: through the fibre (forward scattering, the back-lit glow); absorbed along the chord
  float na = 1.0 / (1.19 / cosD + 0.36 * cosD), h = cHalf * (1.0 + na * (0.6 - 0.8 * cPhi)), ft = fHF(cosD * sqrt(clamp(1.0 - h * h, 0.0, 1.0)));
  S += ${F(HS.lobes[1])} * fHg(BT, sH - ${F(a)}) * exp(-3.65 * cPhi - 3.98) * (1.0 - ft) * (1.0 - ft) * exp(-fHSig * 2.0 * sqrt(clamp(1.0 - h * h * na * na, 0.0, 1.0)) / cosD);
${lite ? '' : `  // TRT: in, off the far wall, out: the coloured second highlight
  float fr = fHF(cosD * 0.5);
  S += ${F(HS.lobes[2])} * fHg(BTRT, sH - ${F(4 * a)}) * exp(17.0 * cPhi - 16.78) * (1.0 - fr) * (1.0 - fr) * fr * exp(-fHSig * 3.2 / cosD);`}
  // a fibre's mean forward (af) and backward (ab) attenuation, and the back scatter of the hair round it (Zinke's Ab)
  vec3 T1 = exp(-fHSig * 1.5708), FT = ${F(MS.fresnel)} * ${F(MS.fresnel)} * T1 * T1;
  vec3 af = ${F((1 - MS.fresnel) ** 2)} * T1 / (1.0 - FT), ab = ${F(MS.fresnel)} + ${F((1 - MS.fresnel) ** 2 * MS.fresnel)} * T1 * T1 / (1.0 - FT);
  vec3 q = max(1.0 - af * af, 0.05), Ab = ab * af * af / q + ab * ab * ab * af * af / (q * q * q);
  float BB = BR * BR + BTRT * BTRT; // (Karis drops Marschner's 1 / cos²θd: it blows up seen along a strand)
  // fibres between here and the light: straight in from the hair's surface, or, lit from behind, through the hair's
  // whole thickness fHThick (m) as well (only the outline, edge on, lets back light through)
  float NL = dot(geometryNormal, L), n = fHDens * (fHDepth + 2.0 * fHThick * max(-NL, 0.0)) / max(NL, ${F(HS.minCos)});
  float Td = exp(-n); // light that reached this fibre without touching another
  vec3 fb = ${F(2 * MS.db / Math.PI)} * Ab;
  vec3 F = Td * (S + fb * fHg(sqrt(BB), sH - ${F(MS.back)}));
${lite ? '' : `  // light scattered forward through the fibres on the way: it keeps going, spread and tinted (white hair's glowing body)
  float sf = n * BT * BT;
  vec3 Tf = pow(max(af, 1e-4), vec3(n)) * mix(1.0, ${F(MS.df)}, 1.0 - Td);
  // (scattered again: back toward a viewer on the light's side, forward toward one across)
  F += max(Tf - Td, 0.0) * ${F(MS.df)} * (fHg(sqrt(BT * BT + sf), sH) * mix(ab, af, 0.5 - 0.5 * cPhi) * ${F(2 / Math.PI)} + ${F(Math.PI)} * fb * fHg(sqrt(BB + sf), sH - ${F(MS.back)}));`}
  reflectedLight.directDiffuse += directLight.color * F * cosI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`;
}
/** The fibre light's uniforms (hairFibreGlsl): longitudinal widths of R, TT, TRT (radians) for a roughness kind or value. */
export function hairFibreUniforms(rough = 'hair', HS = FACE_RENDER.hairShade) {
  const r = typeof rough === 'number' ? rough : HS.rough[rough] ?? HS.rough.hair;
  return { fRough: { value: new THREE.Vector3(r * r, (r * r) / 2, 2 * r * r) } };
}
/** GLSL: the fibre absorption (per radius) behind a dense mass of colour c (linear), pbrt's inverse; sets fHSig. */
export function hairSigmaGlsl(c, HS = FACE_RENDER.hairShade) {
  return `{ vec3 lc = log(clamp(${c}, 1e-4, 1.0)) / ${massK(HS.bn).toFixed(4)}; fHSig = lc * lc; }`;
}

/**
 * Hair material for shells, strand cards and tubes: a strand or curl noise cut per layer, lit as fibres
 * (FACE_RENDER.hairShade; hairBsdfGlsl). color: the hair's colour, taken as the colour of a dense mass of it and
 * turned into melanin (melaninFromColor, pbrt's mapping); o.grey: the share of strands that are white. o.mode: 'shell'
 * (scalp hair), 'beard' (one strand per cell, thinning where the density attribute falls), 'cards' (strands painted
 * across each card's width, alpha edge), 'solid' (tubes, bun). o.free: strands standing clear of the hair (flyaways:
 * nothing shades them); o.lite: the cheaper fibre light (phones; FACE_RENDER.hairShade.lite).
 */
export function hairMaterial(color, o = {}) {
  const mode = o.mode || (o.solid ? 'solid' : 'shell'), M = { shell: 0, beard: 1, cards: 2, solid: 3 }[mode];
  const HS = FACE_RENDER.hairShade, col = new THREE.Color(color), mel = melaninFromColor(col, HS.bn), sig = melaninSigma(mel.ce, mel.cp);
  const mass = hairMassColor(sig, HS.bn), white = hairMassColor(melaninSigma(...HS.white), HS.bn);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...mass, THREE.LinearSRGBColorSpace), roughness: o.roughness ?? FACE_RENDER.roughness.hair, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const thin = o.thin || 0, TH = FACE_RENDER.thin, lite = !!o.lite;
  if (mode === 'cards' || mode === 'beard' || (mode === 'shell' && thin > 0)) m.alphaToCoverage = true; // thin shells go see-through too
  const B = FACE_RENDER.beard, HL = FACE_RENDER.hairLight;
  const r = o.rough ?? HS.rough[mode === 'beard' ? 'beard' : mode === 'solid' ? 'solid' : (o.roughness ?? 1) < FACE_RENDER.roughness.hair ? 'slick' : 'hair'];
  const U = {
    fKind: { value: new THREE.Vector4(o.curl || 0, o.flow || 0, o.part || 0, o.coarse ?? 1) }, fSeed: { value: o.seed || 0 }, fGrey: { value: o.grey || 0 },
    fLen: { value: o.len || 0.01 }, fMode: { value: M }, fDens: { value: o.density ?? 1 },
    // tips: colour (linear) and how much of it; wave: the strands' ripple (amplitude m, wavelength m) in the shell's streaks
    fTip: { value: new THREE.Vector4(...new THREE.Color(o.tip || '#ffffff').toArray(), o.tipMix || 0) },
    fWave: { value: new THREE.Vector2(o.waveAmp || 0, o.waveLength || FACE_RENDER.hairShape.wave.length) },
    // thinning (FACE_RENDER.thin): thin, strand opacity, strands per card, card strand width (× its own)
    fThinH: { value: new THREE.Vector4(thin, (o.opacity ?? 1) * (TH.alpha[0] + (TH.alpha[1] - TH.alpha[0]) * thin), o.cardStrands || 5, (o.strandWidth ?? 1) * (1 - TH.narrow * thin)) },
    // fibre light (FACE_RENDER.hairShade): the white strands' mass colour; longitudinal widths R, TT, TRT (radians);
    // fibres per metre (0: free strands)
    fWhite: { value: new THREE.Vector3(...white) }, ...hairFibreUniforms(r),
    fHits: { value: o.free ? 0 : HS.hits * (1 - HS.thinHits * thin) },
    fMel: { value: new THREE.Vector2(mel.ce, mel.cp) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 frest; attribute float fl; attribute float fh; attribute float fd; attribute vec3 ftan; attribute vec2 fuv; uniform vec4 fKind;
varying vec3 vRest; varying float vL; varying float vH; varying float vD; varying vec3 vT; varying vec2 vFuv;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = frest; vL = fl; vH = fh; vD = fd; vFuv = fuv;
vec3 fT = ftan; if (dot(fT, fT) < 1e-6) fT = vec3(frest.x - fKind.z * 0.03, (frest.y - 1.86) * 0.6, frest.z - mix(0.02, 0.12, fKind.y)) + 1e-4;
vT = normalize(normalMatrix * fT);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying float vL; varying float vH; varying float vD; varying vec3 vT; varying vec2 vFuv;
uniform vec4 fKind; uniform float fSeed; uniform float fGrey; uniform float fLen; uniform float fMode; uniform float fDens; uniform vec4 fTip; uniform vec2 fWave; uniform vec4 fThinH;
uniform vec3 fWhite; uniform float fHits;
float fHairAO = 1.0; float fLock = 0.5; float fWhiteW = 0.0;
${NOISE}
// one strand per cell of a grid in rest space (leaning down as the shells go out): 0..1 coverage, and its id
vec2 fStrand(vec3 p, float layer, float dens, float off) {
  p.y += layer * ${B.lean.toFixed(2)} + off; vec3 ci = floor(p + off), cf = fract(p + off);
  vec3 c0 = vec3(fH(ci + fSeed), fH(ci + fSeed + 3.1), fH(ci + fSeed + 7.7)) * 0.6 + 0.2;
  float id = fH(ci + fSeed + 11.3), lenK = 0.4 + 0.6 * fH(ci + fSeed + 19.1);
  float r = ${B.radius.toFixed(2)} * (1.0 - 0.55 * clamp(layer / lenK, 0.0, 1.0));
  float on = step(id, dens) * step(layer, lenK);
  return vec2(on * (1.0 - smoothstep(r * 0.55, r, length(cf - c0))), id);
}
// a strand white or pigmented (grey hair: a share of white strands); under a pixel, the share itself
float fWhiteOf(float id, float pix) { return mix(step(id, fGrey), fGrey, smoothstep(0.4, 1.2, pix)); }`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
${hairFibreGlsl(lite)}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 q = vRest + fSeed; float n = 0.5;
    if (fMode < 0.5) {
      // scalp shells: streaks along the flow (from the crown or the part, or back for a slick cut); curls: clumps
      vec3 fromCrown = normalize(vec3(vRest.x - fKind.z * 0.03, (vRest.y - 1.86) * 0.6, vRest.z - mix(0.02, 0.12, fKind.y)));
      vec3 side = normalize(cross(fromCrown, vec3(0.0, 1.0, 0.0)) + 1e-4);
      float across = dot(q, side) + fWave.x * sin(dot(vRest, fromCrown) * 6.2832 / fWave.y + vRest.x * 40.0); // waves bend the streaks
      float fk = 1.0 + ${TH.fine.toFixed(3)} * fThinH.x; // thin hair: finer strands
      float sx = across * 900.0 * fk, sy = dot(q, fromCrown) * 60.0;
      float streak = fN(vec3(sx, sy, 0.0)) * 0.65 + fN(vec3(across * 2200.0 * fk, dot(q, fromCrown) * 120.0, 3.0)) * 0.35;
      fWhiteW = fWhiteOf(fH(vec3(floor(sx * 2.0), floor(sy * 0.5), 5.0 + fSeed)), fwidth(sx) * 2.0);
      n = mix(streak, fFbm(q * mix(420.0, 260.0, fKind.w)), fKind.x);
      // inner layers nearly solid, the outer ones broken up; thinning where the density falls (the hairline) and with
      // thin hair, whose strands also go see-through (alpha to coverage)
      float cut = smoothstep(0.35, 1.0, vL) * 0.75 + (1.0 - vD) * (0.5 + 0.5 * fThinH.x) + fThinH.x * ${TH.shell.toFixed(3)};
      // seen edge on, hair is dense (many strands along the line of sight): the shell fills in there, so its gaps at
      // the outline read as hair, not as the backdrop between strips
      float graze = smoothstep(${HL.graze[0].toFixed(2)}, ${HL.graze[1].toFixed(2)}, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))));
      cut -= graze * ${HL.graze[2].toFixed(2)} * (1.0 - smoothstep(0.6, 1.0, vL));
      if (n < cut) discard;
      fLock = fN(vec3(across * ${HL.locks[0].toFixed(1)}, dot(q, fromCrown) * ${HL.locks[1].toFixed(1)}, 9.0));
      diffuseColor.rgb *= 1.0 - ${HL.low.toFixed(3)} * (1.0 - vD); // thinner hair near its edge lets the shade under it through
      if (fThinH.x > 0.0) diffuseColor.a = fThinH.y * smoothstep(cut, cut + 0.12, n);
      if (vH < fLen * (0.12 + 0.5 * vL) * (1.2 - n)) discard;
      // depth into the hair: the cover of the layers above (the outer ones are mostly cut away), × the shell's height
      float cov = 0.0, base = (1.0 - vD) * (0.5 + 0.5 * fThinH.x) + fThinH.x * ${TH.shell.toFixed(3)};
      for (int k = 0; k < 4; k++) { float l = mix(vL, 1.0, (float(k) + 0.5) / 4.0); cov += clamp(1.0 - smoothstep(0.35, 1.0, l) * 0.75 - base, 0.0, 1.0); }
      fHDepth = (1.0 - vL) * vH * cov * 0.25; fHDens = fHits; fHThick = vH;
    } else if (fMode < 1.5) {
      // beard: two offset strand grids; the density attribute thins the edges, skin shows between strands
      vec3 p = vRest * ${B.cells.toFixed(1)}; float dens = vD * fDens;
      vec2 s1 = fStrand(p, vL, dens, 0.0), s2 = fStrand(p * 1.13 + 17.0, vL, dens, 0.5);
      vec2 s3 = fStrand(p * 0.91 + 41.0, vL, dens, 0.25);
      float a = max(max(s1.x, s2.x), s3.x);
      a = max(a, (1.0 - smoothstep(0.1, 0.3, vL)) * smoothstep(0.75, 0.98, dens) * (0.6 + 0.4 * fN(p * 0.5)));   // the dense middle: an undercoat
      fWhiteW = fWhiteOf(fract((s1.x > s2.x ? s1.y : s2.y) * 7.13), fwidth(p.x) * 2.0);
      if (a < 0.3) discard; diffuseColor.a = a;
      n = s1.x > s2.x ? s1.y : s2.y;
      fHDepth = (1.0 - vL) * vH; fHDens = fHits * vD * fDens; fHThick = vH;
    } else if (fMode < 2.5) {
      // cards: a few strands across the width, tapering to ragged tips, faded in at the root
      float k = fThinH.z, sx = vFuv.x * k, id = floor(sx), f = fract(sx), cid = vH;
      float wv = 0.36 * fThinH.w * (1.0 - 0.65 * vFuv.y), off = (fH(vec3(id, cid * 97.0, 2.0)) - 0.5) * 0.35 * step(1.5, k);
      float a = (1.0 - smoothstep(wv * ${HL.cardEdge.toFixed(2)}, wv, abs(f - 0.5 - off))) * step(vFuv.y, 0.55 + 0.45 * fH(vec3(id, cid * 97.0, 3.0))) * smoothstep(0.0, 0.18, vFuv.y);
      a *= 1.0 - ${HL.tipFade.toFixed(2)} * vFuv.y * vFuv.y; // soft tips: a halo, not strips
      fWhiteW = fWhiteOf(fH(vec3(id, cid * 97.0, 7.0)), fwidth(sx));
      a *= fThinH.y; if (a < 0.12) discard; diffuseColor.a = a; n = fH(vec3(id, cid * 97.0, 5.0));
      fLock = fH(vec3(cid * 131.0, 4.0, 1.0));
      fHDepth = fLen * (1.0 - vL) * 0.6; fHDens = fHits; fHThick = fLen; // cards ride in the shell's outer part, their roots deeper
    } else {
      fWhiteW = fWhiteOf(fH(floor(vRest * 2000.0)), 1.0);
      fHDepth = 0.002 * (1.0 - vH); fHDens = fHits; fHThick = 0.004;
    }
    // locks: broad light and dark bands a few millimetres across (scalp hair only), and the lock's tangent tips a little
    if (fMode < 0.5 || (fMode > 1.5 && fMode < 2.5)) { float gap = 1.0 - smoothstep(0.2, 0.75, fLock); diffuseColor.rgb *= 1.0 - ${HL.locks[2].toFixed(3)} * gap; fHDepth += ${FACE_RENDER.hairShade.gap.toFixed(4)} * gap * (fMode < 0.5 ? vD : 1.0); fHTilt = ${FACE_RENDER.hairShade.tilt.toFixed(3)} * (fLock - 0.5) * 2.0; }
    // the strand's pigment: white strands (the grey share) keep only their keratin's trace; the pigmented ones vary
    vec3 fPig = diffuseColor.rgb * (fMode > 0.5 && fMode < 1.5 ? 0.85 + 0.25 * n : 0.8 + 0.4 * n);
    diffuseColor.rgb = mix(fPig, fWhite * (0.92 + 0.16 * n), fWhiteW);
    // tips: toward the strand's end (shells: the outer layers; cards: along the card; tubes: along the tube)
    float along = fMode < 0.5 ? vL : fMode < 1.5 ? 0.0 : fMode < 2.5 ? vFuv.y : vH;
    diffuseColor.rgb = mix(diffuseColor.rgb, fTip.rgb, fTip.w * smoothstep(${FACE_RENDER.tips[0].toFixed(2)}, ${FACE_RENDER.tips[1].toFixed(2)}, along));
    // the colour of a dense mass back to a fibre's absorption (pbrt's inverse): what the fibre light absorbs with
    ${hairSigmaGlsl('diffuseColor.rgb')}
    // light from all round reaches only so far into the hair (by the fibres above)
    fHairAO = mix(${HL.ao[0].toFixed(3)}, ${FACE_RENDER.hairShade.aoTop.toFixed(3)}, exp(-${FACE_RENDER.hairShade.ao.toFixed(3)} * fHDens * fHDepth));
    fHT = vT;
  }`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
#ifdef USE_SHADOWMAP
// hair's own shadow: the shadow pass sees every shell layer and card as solid, so a strand's shadow on the hair is
// only partly kept (FACE_RENDER.hairLight.shadow); the fibre count toward the light (hairShade.hits) shades the rest
float fHairShadow(sampler2D m, vec2 sz, float b, float r, vec4 c) { return mix(1.0, getShadow(m, sz, b, r, c), ${HL.shadow.toFixed(3)}); }
#endif`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('getShadow(', 'fHairShadow('))
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  if (fMode > 1.5 && fMode < 2.5) normal = normalize(vNormal); // cards: lit from the scalp's side, front or back
  // the strand's tangent lies in the hair's surface (shells: the flow from the crown, projected; cards: along the card)
  fHT = normalize(normalize(fHT - normal * dot(fHT, normal) * (fMode < 0.5 ? 1.0 : 0.0) + 1e-5) + fHTilt * normal);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= fHairAO; reflectedLight.indirectSpecular *= fHairAO; // light from all round barely reaches into the hair`);
  };
  m.customProgramCacheKey = () => `face-hair-6-${mode}-${lite ? 'lite' : 'full'}`;
  m.userData.hairUniforms = U;
  return m;
}

/**
 * Strand cards over a scalp: thin ribbons from roots inside the hair shell, lying along the flow and hugging the
 * head (short cuts), or hanging (long hair). They break the shell's outline so hair stops reading as a cap.
 * roots: [{ p, n, h, d (flow, unit), len, w, hang, wave: [amplitude m, wavelength m, phase] (a ripple across the
 * card's run, growing in from the root), out (drift away from the head per metre of run: a fringe falling clear of the
 * face) }], o: { segments }. -> BufferGeometry (position, normal, frest, fl (along 0..1), fh (card id 0..1), fd, ftan, fuv).
 */
export function cardsGeometry(roots, o = {}) {
  const pos = [], nor = [], rest = [], fl = [], fh = [], fd = [], tan = [], uv = [], idx = [];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  roots.forEach((c, ci) => {
    const wv = c.wave && c.wave[0] > 0 ? c.wave : null, base = pos.length / 3, pts = [];
    const S = Math.max(c.segments || o.segments || 3, wv ? Math.min(24, Math.ceil((6 * c.len) / wv[1])) : 0);
    const across = c.hang ? unit([c.n[2], 0, -c.n[0]]) : unit(cross(c.n, c.d));
    for (let k = 0; k <= S; k++) {
      const t = k / S, s = c.len * t;
      if (c.hang) pts.push([c.p[0] + c.n[0] * c.h + c.d[0] * s * 0.35 + c.n[0] * 0.01 * t, c.p[1] + c.n[1] * c.h - s * (0.25 + 0.75 * t), c.p[2] + c.n[2] * c.h + c.d[2] * s * 0.35 - 0.03 * t * t]);
      else { const lift = Math.max(c.h * 0.45, c.h * (c.rise[0] + c.rise[1] * t) - (s * s) / (2 * 0.09)) + (c.out || 0) * s; pts.push([c.p[0] + c.d[0] * s + c.n[0] * lift, c.p[1] + c.d[1] * s + c.n[1] * lift, c.p[2] + c.d[2] * s + c.n[2] * lift]); }
      if (wv) { const r = wv[0] * Math.sin((2 * Math.PI * s) / wv[1] + wv[2]) * Math.min(1, (2 * s) / wv[1]); for (let a = 0; a < 3; a++) pts[k][a] += across[a] * r; }
      if (c.arc) { const sa = (c.arc[0] * s * s) / 2, sn = (c.arc[1] * s * s) / 2; for (let a = 0; a < 3; a++) pts[k][a] += across[a] * sa + c.n[a] * sn; } // a loose strand curls off
    }
    for (let k = 0; k <= S; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(S, k + 1)], d = unit(sub(b, a)), w = unit(cross(c.n, d)), hw = c.w * (1 - 0.4 * (k / S)) / 2;
      for (const side of [-1, 1]) {
        pos.push(pts[k][0] + w[0] * hw * side, pts[k][1] + w[1] * hw * side, pts[k][2] + w[2] * hw * side); nor.push(...c.n);
        rest.push(c.p[0], c.p[1], c.p[2]); fl.push(0.25 + 0.75 * (k / S)); fh.push((ci % 997) / 997); fd.push(1); tan.push(...d); uv.push(side < 0 ? 0 : 1, k / S);
      }
    }
    for (let k = 0; k < S; k++) { const a = base + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('frest', F(rest, 3)); g.setAttribute('fl', F(fl, 1));
  g.setAttribute('fh', F(fh, 1)); g.setAttribute('fd', F(fd, 1)); g.setAttribute('ftan', F(tan, 3)); g.setAttribute('fuv', F(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}

/**
 * Where a rest-space point (FACE_RENDER.at's frame: the shipped base body) is on a shaped head: the vertex whose rest
 * position is nearest, and its shaped position and normal. Anything placed by a fixed rest point (a bun) must go through
 * this, or it stays where the base body's head was (a woman's head sits ~13 cm lower). -> { i, p: [x, y, z], n }.
 */
export function onShapedHead(geo, rest) {
  const R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, N = geo.attributes.normal; let best = 0, bd = Infinity;
  for (let i = 0; i < R.count; i++) { const d = (R.getX(i) - rest[0]) ** 2 + (R.getY(i) - rest[1]) ** 2 + (R.getZ(i) - rest[2]) ** 2; if (d < bd) { bd = d; best = i; } }
  return { i: best, p: [P.getX(best), P.getY(best), P.getZ(best)], n: N ? [N.getX(best), N.getY(best), N.getZ(best)] : [0, 0, -1] };
}

/** A bundle of tubes (locs, long clumps) from roots on the scalp, falling with gravity. -> BufferGeometry (fh: 0 root .. 1 tip). */
export function tubesGeometry(roots, o) {
  const S = o.sides, G = o.segments, pos = [], nor = [], idx = [], rest = [], fl = [], along = [], tan = [];
  for (const rt of roots) {
    const { p, n, len, r, sway } = rt; let base = pos.length / 3;
    // a path: out along the normal a little, then down (gravity), swaying
    const pts = [];
    for (let k = 0; k <= G; k++) {
      const t = k / G, out = Math.min(t * 3, 1) * (o.out ?? 0.012);
      pts.push([p[0] + n[0] * out + sway[0] * t * t * len, p[1] + n[1] * out - len * t * t * 0.9 - len * t * 0.1, p[2] + n[2] * out + sway[1] * t * t * len - (o.back ?? 0.04) * t * t]);
    }
    for (let k = 0; k <= G; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(G, k + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const dl = Math.hypot(...d) || 1; d[0] /= dl; d[1] /= dl; d[2] /= dl;
      let s1 = [d[1] * 0 - d[2] * 1, d[2] * 0 - d[0] * 0, d[0] * 1 - d[1] * 0]; let sl = Math.hypot(...s1); if (sl < 1e-4) { s1 = [1, 0, 0]; sl = 1; } s1 = s1.map((x) => x / sl);
      const s2 = [d[1] * s1[2] - d[2] * s1[1], d[2] * s1[0] - d[0] * s1[2], d[0] * s1[1] - d[1] * s1[0]];
      const rr = r * (1 - 0.35 * (k / G)) * (o.flat ? 1 : 1);
      for (let s = 0; s < S; s++) {
        const a2 = (s / S) * Math.PI * 2, cx = Math.cos(a2), cy = Math.sin(a2) * (o.flat || 1);
        const nn = [s1[0] * cx + s2[0] * cy, s1[1] * cx + s2[1] * cy, s1[2] * cx + s2[2] * cy];
        pos.push(pts[k][0] + nn[0] * rr, pts[k][1] + nn[1] * rr, pts[k][2] + nn[2] * rr); nor.push(...nn);
        rest.push(pts[k][0] * 1 + s * 0.001, pts[k][1] + k * 0.003, pts[k][2]); fl.push(1); along.push(k / G); tan.push(d[0], d[1], d[2]);
      }
    }
    for (let k = 0; k < G; k++) for (let s = 0; s < S; s++) {
      const a = base + k * S + s, b = base + k * S + (s + 1) % S, c = a + S, d = b + S; idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('frest', new THREE.Float32BufferAttribute(rest, 3)); g.setAttribute('fl', new THREE.Float32BufferAttribute(fl, 1)); g.setAttribute('fh', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('fd', new THREE.Float32BufferAttribute(fl, 1)); g.setAttribute('ftan', new THREE.Float32BufferAttribute(tan, 3));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}

/** Roots for tubes: rest positions on the scalp spread by a seeded jitter (deterministic). */
function scalpRoots(geo, face, n, pickArea, rnd) {
  const P = geo.attributes.position, N = geo.attributes.normal, R = geo.attributes.frest || P, cand = [];
  for (let i = 0; i < P.count; i++) { const x = R.getX(i), y = R.getY(i), z = R.getZ(i); if (y > 1.6 && pickArea(x, y, z)) cand.push(i); }
  const out = [];
  for (let k = 0; k < n && cand.length; k++) {
    const i = cand[Math.floor(rnd() * cand.length)];
    out.push({ i, p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)] });
  }
  return out;
}
function rng(seed) { let a = (seed >>> 0) ^ 0x5bd1e995; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Hair and facial hair meshes for a face over a shaped head (geo: the baked full body). o: { helmet (true: only what
 * shows under a helmet: the beard, locs and long hair below the shell), layers, device ('phone' | 'desktop': phones get the cheaper fibre light, FACE_RENDER.hairShade.lite) }. -> [THREE.Mesh] in model rest space.
 */
export function hairMeshes(geo, face, o = {}) {
  const v = face.values || {}, st = FACES.hairStyles[face.choices?.hair] || {}, bd = FACES.beardStyles[face.choices?.beard] || FACES.beardStyles.clean;
  const L = o.layers || FACE_RENDER.shells, out = [], rnd = rng(face.seed || 1), A = FACE_RENDER.at;
  // the hair's colour: the colour of the mass, turned into melanin by hairMaterial (FACE_RENDER.hairShade)
  const hairCol = new THREE.Color(face.colors?.hair_color || '#1a1410');
  const len = (st.len || 0) * (v.hair_length ?? 1), HS = FACE_RENDER.hairShape;
  // shaping (FACE_RENDER.hairShape): volume (m), crown lift (m), wave (0..1), fringe length (×)
  const vol = v.hair_volume || 0, lift = v.hair_lift || 0, wave = v.hair_wave || 0, fringe = v.hair_fringe ?? 1;
  const frontOf = (x, y, z) => smooth(HS.front.z - 0.015, HS.front.z + 0.015, z) * (1 - smooth(HS.front.y - 0.01, HS.front.y + 0.01, y)) * (1 - smooth(HS.front.x - 0.01, HS.front.x + 0.01, Math.abs(x)));
  const phaseOf = (p) => (p[0] * 977 + p[1] * 613 + p[2] * 731) % (2 * Math.PI); // no extra draws: the layout stays the seed's
  const lite = FACE_RENDER.hairShade.lite.includes(o.device || 'desktop');
  const common = { curl: v.hair_curl || 0, seed: seedOf(face) * 7, grey: v.hair_grey || 0, tip: face.colors?.hair_tip, tipMix: v.hair_tip_mix || 0, lite };
  const thin = hairThin(face), TH = FACE_RENDER.thin;
  let shellReach = null; // the shell's height function, for the strands (hair_strands.js)
  // the hair shell (not under a helmet; painted cuts have none)
  if (!o.helmet && !st.paint && len > 0) {
    const recede = v.hairline || 0, fade = v.hair_fade || 0, side = st.side ?? 0.5, thick = Math.max(len * HS.minShare, len + vol);
    // the shell's height over the scalp; own: the style's own (no volume, lift or wave: what sets a strand's length)
    const reach = (x, y, z, own = false) => {
      const e = hairEdgeY(x, z, recede) + FACE_RENDER.hairline.shellIn; if (y < e) return 0;
      const inside = smooth(e, e + FACE_RENDER.hairline.ramp, y), top = smooth(1.775, 1.84, y);
      const sides = side * (1 - fade * (1 - smooth(e + 0.01, e + 0.07, y)) * 0.9), shape = inside * (top + (1 - top) * sides);
      let r = (own ? len : thick) * shape * (st.curl ? 0.92 + 0.16 * Math.sin(x * 310 + z * 270 + y * 190) : 1);
      if (own) return r;
      if (lift) r += lift * inside * smooth(HS.crown[0], HS.crown[1], y);                            // the crown raised or flattened
      if (fringe < 1) r *= 1 - (1 - fringe) * 0.7 * frontOf(x, y, z);                               // a short fringe thins the front
      if (wave) r *= 1 + wave * HS.wave.shell * Math.sin((Math.hypot(x, y - HS.crown[1], z) * 2 * Math.PI) / HS.wave.length + x * 40);
      return Math.max(r, thick * HS.minShare * shape);
    };
    shellReach = reach;
    const opts = { curve: (t) => t }, most = thick + Math.max(0, lift);
    if (st.flat) { opts.clampY = A.crown[1] + most * 0.95; opts.up = (x, y) => smooth(1.79, 1.85, y) * 1.2; }
    if (st.long || st.bun || st.locs) opts.curve = (t) => t;
    // density: thinning over the last few millimetres above the hairline
    // thin hair fades in over a wider band (FACE_RENDER.thin), widest at the temples
    opts.dens = (x, y, z) => {
      const e = hairEdgeY(x, z, recede), a = Math.atan2(Math.abs(x), z - A.centre[2]), temple = smooth(0.25, 0.7, a) * (1 - smooth(0.95, 1.2, a));
      return 0.35 * (1 - thin) + (1 - 0.35 * (1 - thin)) * smooth(e - 0.002, e + 0.012 + thin * TH.band * (1 + TH.temple * temple), y);
    };
    // thicker hair keeps the style's layer spacing (more layers, up to HS.maxLayers)
    const layers = Math.min(HS.maxLayers, Math.max(L.hair, Math.round((L.hair * most) / len)));
    const g = shellGeometry(geo, reach, layers, opts);
    const curly = !!(st.curl || st.twists), part = st.part ? (v.hair_part || 0) : 0;
    const look = { ...common, thin, curl: curly ? 1 : Math.min(1, (v.hair_curl || 0) * 0.8), flow: st.back ? 1 : 0, part, coarse: st.twists ? 0 : 1, len: thick * (st.side ?? 0.5), roughness: st.back ? FACE_RENDER.roughness.slick : FACE_RENDER.roughness.hair, waveAmp: wave * HS.wave.streak };
    out.push(new THREE.Mesh(g, hairMaterial(hairCol, look))); out[out.length - 1].name = 'hair';
    // strand cards over the shell: they break its outline
    const C = FACE_RENDER.cards, count = Math.round((curly ? C.count.curly : C.count.short) * (1 - TH.cards * thin));
    const roots = scalpRoots(geo, face, st.flat ? 0 : count, (x, y, z) => reach(x, y, z) > len * 0.3, rnd).map((r) => {
      const R = geo.attributes.frest || geo.attributes.position, x = R.getX(r.i), y = R.getY(r.i), z = R.getZ(r.i), h = reach(x, y, z);
      let d = st.back ? [0, 0.15, -1] : [x - part * 0.03, (y - 1.86) * 0.6, z - 0.02];
      if (curly) d = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
      const dn = d[0] * r.n[0] + d[1] * r.n[1] + d[2] * r.n[2]; d = [d[0] - r.n[0] * dn, d[1] - r.n[1] * dn, d[2] - r.n[2] * dn];
      const tw = (rnd() - 0.5) * (curly ? 0 : 0.5), side = [r.n[1] * d[2] - r.n[2] * d[1], r.n[2] * d[0] - r.n[0] * d[2], r.n[0] * d[1] - r.n[1] * d[0]];
      d = [d[0] + side[0] * tw, d[1] + side[1] * tw, d[2] + side[2] * tw]; const dl = Math.hypot(...d) || 1;
      // volume and lift puff the hair up (the cards ride on the thicker shell), they don't make the strands longer
      const hs = reach(x, y, z, true), L0 = curly ? C.curlLength[0] + hs * C.curlLength[1] : Math.max(C.minLength, hs * C.lengthK);
      const card = { p: r.p, n: r.n, h, d: d.map((c) => c / dl), len: L0 * (0.7 + 0.6 * rnd()), w: C.width * (curly ? 0.7 : 1) * (0.8 + 0.4 * rnd()), rise: curly ? C.rise.curly : C.rise.straight };
      // the fringe: front cards longer or shorter; past 1 they fall down over the forehead, drifting clear of the face
      const f = frontOf(x, y, z);
      if (f > 0 && fringe !== 1) {
        card.len *= 1 + (fringe - 1) * f; const fall = smooth(1, 2, fringe) * f;
        if (fall > 0) {
          const down = [r.n[0] * HS.fallDir[0], HS.fallDir[1], HS.fallDir[2]], dl2 = Math.hypot(...down) || 1;
          card.d = card.d.map((c, k) => c * (1 - fall) + (down[k] / dl2) * fall); const l3 = Math.hypot(...card.d) || 1; card.d = card.d.map((c) => c / l3);
          card.out = HS.fall * fall; card.rise = [card.rise[0], 0];
        }
      }
      if (wave > 0 && !curly) card.wave = [Math.min(HS.wave.maxAmp, wave * HS.wave.amp * card.len), HS.wave.length, phaseOf(r.p)];
      return card;
    });
    // (a flat top keeps its sculpted shape: no cards)
    if (!st.flat) { out.push(new THREE.Mesh(cardsGeometry(roots, { segments: C.segments }), hairMaterial(hairCol, { ...look, mode: 'cards' }))); out[out.length - 1].name = 'hair_cards'; }
    // flyaways: loose single strands lifting off the hair (more on thin hair); their own seed, so the layout above holds
    const FW = TH.flyaway, nf = st.flat || curly ? 0 : Math.round(FW.count[0] + FW.count[1] * thin);
    if (nf > 0) {
      const fr = rng((face.seed || 1) * 31 + 7), R = geo.attributes.frest || geo.attributes.position;
      const fly = scalpRoots(geo, face, nf, (x, y, z) => y > hairEdgeY(x, z, recede) + FW.above && reach(x, y, z) > len * 0.3, fr).map((r) => {
        const x = R.getX(r.i), y = R.getY(r.i), z = R.getZ(r.i);
        let d = st.back ? [0, 0.15, -1] : [x - part * 0.03, (y - 1.86) * 0.6, z - 0.02];
        d = d.map((c) => c + (fr() - 0.5) * 0.9); const dn = d[0] * r.n[0] + d[1] * r.n[1] + d[2] * r.n[2]; d = [d[0] - r.n[0] * dn, d[1] - r.n[1] * dn, d[2] - r.n[2] * dn];
        const dl = Math.hypot(...d) || 1;
        return { p: r.p, n: r.n, h: reach(x, y, z) * 0.8, d: d.map((c) => c / dl), len: FW.length[0] + (FW.length[1] - FW.length[0]) * fr(), w: FW.width * (0.7 + 0.6 * fr()), rise: C.rise.straight, out: FW.out[0] + (FW.out[1] - FW.out[0]) * fr(), arc: [(fr() - 0.5) * 2 * FW.arc[0], -FW.arc[1] * fr()] };
      });
      out.push(new THREE.Mesh(cardsGeometry(fly, { segments: 4 }), hairMaterial(hairCol, { ...look, mode: 'cards', cardStrands: 1, strandWidth: 2.4, opacity: FW.opacity, free: true }))); out[out.length - 1].name = 'hair_flyaways';
    }
  }
  // long hair: hanging strand cards from the back and sides of the scalp (they show under a helmet too)
  if (st.long) {
    const C = FACE_RENDER.cards;
    const roots = scalpRoots(geo, face, C.count.long, (x, y, z) => y > hairEdgeY(x, z, 0) + 0.01 && (o.helmet ? y < 1.72 && z < 0.03 : (z < 0.06 || y > 1.83)), rnd);
    const ll = C.longLength[0] + (C.longLength[1] - C.longLength[0]) * (v.hair_length ?? 1) * 0.6;
    const cards = roots.map((r) => ({ p: r.p, n: r.n, h: o.helmet ? 0.03 : Math.max(len * HS.minShare, len + vol) * 0.8 + Math.max(0, lift) * smooth(HS.crown[0], HS.crown[1], r.p[1]), d: [r.n[0] + (rnd() - 0.5) * 0.3, 0, r.n[2]], len: ll * (0.75 + 0.5 * rnd()) * (r.p[2] > 0.05 ? 0.6 * fringe : 1), w: C.longWidth * (0.8 + 0.4 * rnd()), hang: true, segments: C.longSegments,
      wave: wave > 0 ? [Math.min(HS.wave.longAmp, wave * HS.wave.amp * ll), HS.wave.longLength, phaseOf(r.p)] : null }));
    out.push(new THREE.Mesh(cardsGeometry(cards), hairMaterial(hairCol, { ...common, mode: 'cards', flow: 1 }))); out[out.length - 1].name = 'locs';
  }
  // locs: tubes from the back and sides of the scalp (they show under a helmet too)
  if (st.locs) {
    const T = st.locs ? FACE_RENDER.locs : FACE_RENDER.long, n = T.count;
    const roots = scalpRoots(geo, face, n, (x, y, z) => y > hairEdgeY(x, z, 0) + 0.01 && (o.helmet ? y < 1.72 && z < 0.03 : (z < 0.06 || y > 1.83)), rnd);
    const ll = (T.length[0] + (T.length[1] - T.length[0]) * (v.hair_length ?? 1) * 0.6);
    const tubes = roots.map((r) => ({ ...r, len: ll * (0.75 + 0.5 * rnd()) * (r.p[2] > 0.05 ? 0.6 : 1), r: T.radius * (0.8 + 0.4 * rnd()), sway: [(rnd() - 0.5) * 0.25 + r.n[0] * 0.25, -0.15 - rnd() * 0.15] }));
    const g = tubesGeometry(tubes, { sides: T.sides, segments: T.segments, flat: st.long ? 0.45 : 1, out: o.helmet ? 0.03 : 0.01 });
    const m = hairMaterial(hairCol, { ...common, curl: st.locs ? 1 : 0, coarse: 0, solid: true, roughness: FACE_RENDER.roughness.hair });
    out.push(new THREE.Mesh(g, m)); out[out.length - 1].name = 'locs';
  }
  if (st.bun && !o.helmet) {
    // on the shaped head: at the scalp point nearest FACE_RENDER.bun's rest place, sitting `sink` of its radius into the hair
    const B = FACE_RENDER.bun, at = onShapedHead(geo, B.at), g = new THREE.SphereGeometry(B.r, 12, 10);
    g.translate(...at.p.map((x, k) => x + at.n[k] * B.r * (1 - B.sink)));
    const n = g.attributes.position.count; g.setAttribute('frest', g.attributes.position.clone()); g.setAttribute('fl', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('fh', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.7), 1));
    g.setAttribute('fd', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
    out.push(new THREE.Mesh(g, hairMaterial(hairCol, { ...common, curl: 0.3, solid: true }))); out[out.length - 1].name = 'bun';
  }
  // lashes: thin cards along each upper lid's edge (the skin there touches the eyeball and turns in toward it), curving up
  if (FACE_RENDER.lashes) {
    const L0 = FACE_RENDER.lashes, ag = sagAmount(face), LA = L0.aged || {};
    const Lc = { ...L0, count: Math.round(L0.count * (1 - (LA.count || 0) * ag)), length: L0.length * (1 - (LA.length || 0) * ag), curl: L0.curl * (1 - (LA.curl || 0) * ag), lift: L0.lift - (LA.lift || 0) * ag }, [ex, ey, ez, er] = Lc.eyeball, R = geo.attributes.frest || geo.attributes.position, P = geo.attributes.position, N = geo.attributes.normal;
    const seen = new Set(), margin = [[], []];
    for (let i = 0; i < R.count; i++) {
      const x = R.getX(i), y = R.getY(i), z = R.getZ(i), side = x > 0 ? 0 : 1, cx = x > 0 ? ex : -ex;
      if (z < ez + Lc.front || y < ey + Lc.below || Math.abs(x - cx) > 0.022) continue;
      const dx = x - cx, dy = y - ey, dz = z - ez, d = Math.hypot(dx, dy, dz); if (d - er > Lc.gap || d - er < -Lc.gap * 0.7) continue; // folds hidden inside the eyeball don't count
      if (N) { const nd = (N.getX(i) * dx + N.getY(i) * dy + N.getZ(i) * dz) / d; if (nd > Lc.turn || nd < -0.5) continue; }
      const k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`; if (seen.has(k)) continue; seen.add(k);
      margin[side].push({ a: Math.atan2(dy, dx * (side ? -1 : 1)), p: [P.getX(i), P.getY(i), P.getZ(i)], i });
    }
    const cards = [];
    for (const [si, m] of margin.entries()) {
      if (m.length < 3) continue; m.sort((p, q) => p.a - q.a); const arc = [0]; for (let i = 1; i < m.length; i++) arc.push(arc[i - 1] + Math.hypot(m[i].p[0] - m[i - 1].p[0], m[i].p[1] - m[i - 1].p[1], m[i].p[2] - m[i - 1].p[2])); const sx = si ? -1 : 1, span = Math.max(...m.map((p) => p.a)) - Math.min(...m.map((p) => p.a)) || 1, a0 = Math.min(...m.map((p) => p.a));
      for (let k = 0; k < Lc.count; k++) {
        // evenly along the lid (by length, not by vertex: the vertices crowd the inner corner)
        const want = (k + rnd()) / Lc.count * arc[arc.length - 1]; let j = 0; while (j < arc.length - 2 && arc[j + 1] < want) j++;
        const u = Math.min(1, (want - arc[j]) / ((arc[j + 1] - arc[j]) || 1)), A = m[j].p, B = m[j + 1].p;
        const p = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - Lc.drop, A[2] + (B[2] - A[2]) * u + Lc.forward]; // out past the lid's bulge
        const along = (m[j].a - a0) / span, outer = sx * (p[0] - sx * ex) > 0 ? 1 : 0; // 0 inner corner .. 1 outer
        const tilt = (p[0] - sx * ex) / 0.012 * Lc.splay, d = [tilt, Lc.lift, 1], dl = Math.hypot(...d);
        const len = Lc.length * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, along * 0.9 + 0.1)))) * (0.75 + 0.5 * rnd()) * (1 + 0.15 * outer);
        cards.push({ p, d: d.map((c) => c / dl), len, w: Lc.width * (0.7 + 0.6 * rnd()), ri: (u < 0.5 ? m[j] : m[j + 1]).i });
      }
    }
    if (cards.length) {
      // each lash: a tapering ribbon curving up (a quarter circle of `curl` × its length), facing the camera's usual side
      const pos = [], idx = [], follow = [], S = 4; // follow: the body vertex each lash vertex moves with (expressions)
      for (const c of cards) {
        const b = pos.length / 3, side = [c.d[2], 0, -c.d[0]], sl = Math.hypot(...side) || 1;
        for (let k = 0; k <= S; k++) {
          const t = k / S, s2 = c.len * t, up = c.len * Lc.curl * t * t, hw = c.w * (1 - 0.8 * t) / 2;
          const q = [c.p[0] + c.d[0] * s2, c.p[1] + c.d[1] * s2 + up, c.p[2] + c.d[2] * s2];
          for (const sd of [-1, 1]) { pos.push(q[0] + side[0] / sl * hw * sd, q[1] + side[1] / sl * hw * sd, q[2] + side[2] / sl * hw * sd); follow.push(c.ri); }
        }
        for (let k = 0; k < S; k++) { const a = b + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.follow = follow;
      const m = new THREE.MeshStandardMaterial({ color: hairCol.clone().multiplyScalar(Lc.shade), roughness: 0.7, side: THREE.DoubleSide });
      out.push(new THREE.Mesh(g, m)); out[out.length - 1].name = 'lashes';
    }
  }
  // the beard shell (styles with length)
  const blen = (bd.len || 0) * (0.5 + (v.beard_length ?? 0.3)) * (v.beard_density ?? 1);
  if (blen > 0.001 || ((bd.chin || bd.lip || bd.jaw) && (v.beard_density ?? 1) > 0.3)) {
    const h = Math.max(blen, 0.0035 * (0.5 + (v.beard_length ?? 0.3)));
    const reach = (x, y, z) => { const r = beardReach(x, y, z, bd); return r > 0.02 ? h * (0.35 + 0.65 * smooth(0.02, 0.5, r)) * (y < 1.64 && Math.abs(x) < 0.03 ? 1.25 : 1) : 0; };
    // density falls toward the beard's edge, so the skin shows through and the outline is soft
    const dens = (x, y, z) => smooth(0.02, 0.7, beardReach(x, y, z, bd));
    const g = shellGeometry(geo, reach, L.beard, { lift: 0.0004, dens });
    const m = hairMaterial(hairCol.clone().lerp(new THREE.Color('#3a2e26'), 0.12).lerp(new THREE.Color('#6a4c38'), 0.25), { ...common, tipMix: 0, mode: 'beard', density: 0.55 + 0.45 * (v.beard_density ?? 1), curl: 0.6 + 0.4 * (v.hair_curl || 0), coarse: 1, len: h, roughness: FACE_RENDER.roughness.beard });
    out.push(new THREE.Mesh(g, m)); out[out.length - 1].name = 'beard';
  }
  // GPU strands over the shell (hair_strands.js), close up only: o.strands is the device whose budget they keep
  if (o.strands && !o.helmet && shellReach) { const s = hairStrandMeshes(geo, face, out, { device: o.strands, reach: shellReach }); if (s) out.push(s); }
  for (const m of out) { m.castShadow = true; m.frustumCulled = false; }
  // brow hairs: ribbons lying on the skin over the brow band the skin draws (it keeps their undercoat and shade)
  if (FACE_RENDER.brow.cards && face.choices?.brows !== 'none') {
    const g = browGeometry(geo, face);
    if (g.userData.hairs) {
      const m = new THREE.Mesh(g, browMaterial()), U = m.material.userData.browUniforms, sz = new THREE.Vector2();
      m.onBeforeRender = (r) => { const rt = r.getRenderTarget(); U.fViewH.value = rt ? rt.height : r.getDrawingBufferSize(sz).y || 640; };
      m.name = 'brows'; m.frustumCulled = false; m.renderOrder = 1; out.push(m);
    }
  }
  return out;
}

/**
 * Everything a face adds to a figure. o: { geometry (the full body, baked with the face; frest kept), skinMaterial:
 * (map, normalMap) -> material, helmet }. -> { skin, eyes, hair: [meshes], dispose() }.
 */
export function faceParts(assets, face, o) {
  prepareFaceAssets(assets);
  const skin = faceSkinMaterial(assets, face, o.skinMaterial, { device: o.device, lobes: o.lobes });
  const eyes = eyeMaterial(assets, face.colors?.iris || '#4a3324', { sclera: face.colors?.sclera, irisSize: face.values?.iris_size ?? 1, age: sagAmount(face) });
  const hair = o.geometry ? hairMeshes(o.geometry, face, { helmet: o.helmet, strands: o.strands, device: o.device }) : [];
  const extras = o.geometry ? creatureParts(o.geometry, face, { helmet: o.helmet }) : [];
  const shared = new Set();
  return { skin, eyes, hair, extras, dispose() {
    skin.dispose(); for (const h of [...hair, ...extras.map((e) => e.mesh)]) { h.geometry.dispose(); if (!shared.has(h.material)) { shared.add(h.material); h.material.dispose(); } }
  } };
}

/**
 * The full body (and eyes) shaped by a body spec and a face together: new geometries (positions and normals baked,
 * everything else shared). -> { body, eyes } (eyes may be null).
 */
export function bakeFace(assets, bodySpec, face, o = {}) {
  prepareFaceAssets(assets);
  const values = { ...(bodySpec?.values || {}), ...(face?.values || {}) }, age = face?.age ?? bodySpec?.age, out = {};
  // the body's weight and muscle macros also fill the head: above the neck they are capped (FACE_RENDER.headMacro)
  const HM = FACE_RENDER.headMacro, capped = { ...values }; let blend = null;
  for (const [k, cap] of Object.entries(HM.cap)) if ((capped[k] ?? 0) > cap) capped[k] = cap;
  // the chin and face fat (body_fat.js fatMorphs) sit on the head, so they follow the capped macros too
  const w = withFatMorphs(morphWeights({ values }), { values: capped, age });
  if (Object.keys(HM.cap).some((k) => capped[k] !== values[k])) blend = { weights: withFatMorphs(morphWeights({ values: capped }), { values: capped, age }), mask: (x, y) => smooth(HM.from, HM.to, y) };
  for (const n of ['body', 'eyes']) {
    const src = assets.meshes[n]?.geometry; if (!src) { out[n] = null; continue; }
    const g = new THREE.BufferGeometry();
    for (const [a, attr] of Object.entries(src.attributes)) g.setAttribute(a, a === 'position' || a === 'normal' ? attr.clone() : attr);
    g.setIndex(src.index); g.userData.sparseMorphs = src.userData.sparseMorphs;
    if (g.userData.sparseMorphs) { bakeGeometry(g, w, { blend }); if (n === 'body') applyBodyFat(g, values, assets.joints, { age, blend: blend && { values: capped, mask: blend.mask } }); } // where the weight goes (body_fat.js)
    if (n === 'body' && o.arms && (o.arms.Left || o.arms.Right)) abductArms(g, o.armJoints || assets.joints, assets.skeleton, o.arms); // the arms as the body holds them (arm_pose.js)
    delete g.userData.sparseMorphs; out[n] = g;
  }
  // the near body's face split finer (face_subdiv.js) so the sag's folds live in the shape, then the sag (skin_sag.js)
  // o.detail (default on): the close-up bake, the face split finer (face_subdiv.js) and the tissue's thickness (light
  // through the ears, skin_thickness.js); off, the head mesh's own triangles (~0.5 s less per face)
  const detail = o.detail ?? true;
  if (out.body && face) { if (detail) { subdivideFace(out.body); thinAttribute(out.body); } ageFace(out.body, face, { detail }); sealLips(out.body); } // thickness is read before ageing: an aged fold's overhang is still full-thickness tissue, not a thin edge // closed lips meet (expressions.js)
  if (out.body && out.eyes) { const fits = eyeFits(out.body, out.eyes); aimEyes(out.eyes, fits); socketAttributes(out.eyes, fits); } // the eyes in the lids' opening (eye_socket.js)
  return out;
}
