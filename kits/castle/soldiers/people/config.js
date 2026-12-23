// The townsfolk, captain and banner carrier: how they are baked (tools/castle_people/bake.mjs) and what a game needs to
// read the result. The rig, units and ambient occlusion are the soldiers' own (../config.js).
import { CASTLE_SOLDIERS } from '../config.js';

export const CASTLE_PEOPLE = {
  version: 1,
  fps: CASTLE_SOLDIERS.fps,
  unit: CASTLE_SOLDIERS.unit,
  body: CASTLE_SOLDIERS.body,
  bones: CASTLE_SOLDIERS.bones,
  /** Gear bones: right-hand piece (sword, mallet), left-hand or shoulder piece (shield, load), the banner's pole and the
   *  three moving columns of its flag. */
  gear: ['prop_r', 'prop_l', 'pole', 'flag1', 'flag2', 'flag3'],
  /** Most triangles at each level (near, middle, far): townsfolk as the soldiers, officers a little more. */
  caps: [1500, 400, 80],
  officerCaps: [1800, 500, 110],
  officers: ['captain', 'banner'],
  /** Darkness of each material as a share of the team colour (255 = the colour itself). */
  tone: { tunic: 248, skirt: 228, dress: 244, apron: 156, sleeve: 248, skin: 255, hair: 150, scarf: 188, cap: 160, hood: 205, belt: 115, hose: 200, boot: 150, sack: 214, tie: 130, timber: 170, grain: 140, mallet: 160, haft: 185, cloak: 186, hem: 140, helm: 214, slit: 90, plume: 255, pole: 150, finial: 205, flag: 255, device: 150, scabbard: 125 },
  /** The banner: the pole below and above the grip (m), the cloth's height and length, how far it hangs at rest (share of
   *  each column's length that goes down), its ripple (rad) and how many columns of quads it is drawn with. */
  flag: { butt: -1.04, top: 2.05, height: 0.86, length: 1.35, sag: 0.6, ripple: 0.55, waves: 1.6, columns: 6 },
};
