// The siege kit: machines and beasts for a castle war, drawn by src/beast_rig.js. No era word or part of it is in src/.
//   const herd = createBeasts(SIEGE_KINDS, { sides: ['#2f6fde', '#d8432f'] });
import { trebuchet } from './trebuchet.js';
import { elephant } from './elephant.js';
import { croc } from './croc.js';

export { TREBUCHET, trebuchet, trebuchetTrack, trebuchetThrow, trebuchetRest } from './trebuchet.js';
export { ELEPHANT, elephant } from './elephant.js';
export { CROC, croc } from './croc.js';
export const SIEGE_KINDS = [trebuchet, elephant, croc];
