// The toy lancer's numbers: how he is baked (tools/castle_cavalry/bake.mjs) and what a game needs to read the result. Metres, seconds,
// +y up, horse and rider face +z, their left is +x.
export const CASTLE_CAVALRY = {
  version: 1,
  fps: 30,
  unit: 1 / 8192,
  /** The engine horse (kits/street_1924) and the mesh level its shape is decimated from. */
  horse: { glb: 'kits/street_1924/assets/animals/fine_horse/horse.glb', mesh: 'horse_lod0' },
  /** The engine body the rider moves on. */
  body: 'kits/football/assets/players/body.gltf',
  /** Horse bones kept; every other joint folds into the one named. */
  horseBones: ['pelvis', 'back', 'chest', 'neck1', 'neck3', 'head', 'ear_L', 'ear_R', 'tail1', 'tail3',
    'humerus_L', 'radius_L', 'fcannon_L', 'fpastern_L', 'fhoof_L', 'humerus_R', 'radius_R', 'fcannon_R', 'fpastern_R', 'fhoof_R',
    'femur_L', 'tibia_L', 'hcannon_L', 'hpastern_L', 'hhoof_L', 'femur_R', 'tibia_R', 'hcannon_R', 'hpastern_R', 'hhoof_R'],
  fold: { root: 'pelvis', loin: 'back', neck2: 'neck1', neck4: 'neck3', jaw: 'head', tail2: 'tail1', tail4: 'tail3', tail5: 'tail3', scapula_L: 'chest', scapula_R: 'chest' },
  riderBones: ['Hips', 'Spine', 'Spine1', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'],
  gear: ['rein', 'prop_r', 'prop_l'],
  /** Most triangles at each level, horse, rider and gear together (near, middle, far). */
  triCaps: [3000, 800, 160],
  /** How much thicker the lower legs are moulded than the horse's own. */
  stout: 1.16,
  /** Triangles the decimated horse hide gets at near and middle (far is built by hand). */
  hide: [970, 300],
  /** How much dearer it is to take a vertex away from these parts (dominant bone). */
  protect: { head: 5, ear_L: 12, ear_R: 12, neck3: 1.5, fhoof_L: 8, fhoof_R: 8, hhoof_L: 8, hhoof_R: 8, fpastern_L: 4, fpastern_R: 4, hpastern_L: 4, hpastern_R: 4, fcannon_L: 2.5, fcannon_R: 2.5, hcannon_L: 2.5, hcannon_R: 2.5, radius_L: 2, radius_R: 2, tibia_L: 2, tibia_R: 2 },
  /** Shade of each part as a share of the team colour (255 = the colour itself). */
  tone: { hide: 234, muzzle: 170, hoof: 118, eye: 70, mane: 172, saddle: 128, cloth: 250, border: 140, strap: 108, pennon: 255 },
  ao: { rays: 120, reach: 0.45, strength: 0.72, floor: 0.4 },
  /** The saddle seat on the back bone (from its rest joint) and how far the rider's hip joint rides above it. */
  seat: { at: [0, 0.205, -0.05], hips: 0.04 },
  /** The stirrup from the hip joint: out, down, ahead. */
  stirrup: [0.385, 0.69, 0.08],
  /** Seconds of each made clip (walk and canter keep the horse's own). */
  seconds: { hold: 3, attack: 1.1, hit: 0.45, fall: 1.6 },
  /** The made gallop. speed m/s; duty: share of the stride a hoof is down; start: when each lands (0..1); under: where a
   *  stance is centred (z) for fore and hind; lift: how high a swinging hoof comes; drive, float: phases of the push and
   *  of the gathered float; pitch, fold, neck, tail in degrees; bob, crouch in metres. */
  gallop: { speed: 6.8, seconds: 0.5, duty: 0.23, start: { hhoof_R: 0, hhoof_L: 0.11, fhoof_R: 0.32, fhoof_L: 0.45 }, under: [0.56, -0.56], lift: [0.5, 0.4], drive: 0.13, float: 0.84, pitch: 8, fold: 13, neck: [-14, 32], tail: 62, bob: 0.09, crouch: 0.06 },
  /** Lying dead: how far above the ground the lowest point rests (m). */
  rest: 0.004,
};
