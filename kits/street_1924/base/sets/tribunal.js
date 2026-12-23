// Written by tools/base_1920s/pack.mjs from items/tribunal.py: change the recipe there and run it again.
export default {
  name: 'tribunal',
  bytes: {"mesh":439344, "sheet":1863148, "phone":614338},
  items: {
    judge_bench: {"label":"Judge's bench", "size":[2.44,1.355,0.96], "tris":[1764,440,105], "spots":[{"verb":"sit", "at":[0,0,-0.62], "face":0}]},
    gavel_block: {"label":"Gavel and block", "size":[0.295,0.099,0.132], "tris":[1360,339,95], "solid":false},
    witness_stand: {"label":"Witness stand", "size":[1.08,1.17,1.23], "tris":[1744,440,103], "spots":[{"verb":"sit", "at":[0,0.64,0], "face":0},{"verb":"stand", "at":[0,0.18,0.2], "face":0}]},
    courtroom_bench: {"label":"Courtroom bench", "size":[2.13,0.967,0.617], "tris":[1016,304,61], "spots":[{"verb":"sit", "at":[-0.65,0.46,0.02], "face":0},{"verb":"sit", "at":[0,0.46,0.02], "face":0},{"verb":"sit", "at":[0.65,0.46,0.02], "face":0}]},
    flag_on_stand: {"label":"Flag on a stand", "size":[0.608,2.465,0.4], "tris":[2564,439,177]},
    law_books: {"label":"Row of law books", "size":[0.602,0.298,0.208], "tris":[2456,406,325], "solid":false},
    brass_scales: {"label":"Brass scales", "size":[0.634,0.585,0.2], "tris":[2336,433,154], "solid":false},
    office_typewriter: {"label":"Typewriter", "size":[0.401,0.37,0.373], "tris":[6260,347,117], "solid":false, "hero":true},
    filing_cabinet: {"label":"Wooden filing cabinet", "size":[0.54,1.38,0.723], "tris":[1996,420,118], "spots":[{"verb":"open", "at":[0,0,0.75], "face":180}]},
    clerk_desk: {"label":"Clerk's desk", "size":[1.25,0.885,0.69], "tris":[3368,383,146], "spots":[{"verb":"sit", "at":[-0.2,0.46,0.55], "face":180},{"verb":"open", "at":[0.4,0,0.7], "face":180}]},
    judge_chair: {"label":"Judge's chair", "size":[0.67,1.538,0.665], "tris":[3592,429,205], "spots":[{"verb":"sit", "at":[0,0.56,0.03], "face":0}]},
  },
};
