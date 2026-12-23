// Written by tools/base_1920s/pack.mjs from items/barracks_small.py: change the recipe there and run it again.
export default {
  name: 'barracks_small',
  bytes: {"mesh":447640, "sheet":2303362, "phone":741986},
  items: {
    army_boots: {"label":"Army boots", "size":[0.284,0.211,0.326], "tris":[3100,694,209], "solid":false},
    kit_bag: {"label":"Canvas kit bag", "size":[0.385,0.796,0.414], "tris":[2100,595,133], "spots":[{"verb":"open", "at":[0,0,0.55], "face":180}]},
    tin_plates: {"label":"Tin plates and cups", "size":[0.4,0.178,0.31], "tris":[3348,797,352], "solid":false},
    boot_brush_box: {"label":"Boot brush box", "size":[0.54,0.284,0.254], "tris":[1899,590,106], "solid":false, "spots":[{"verb":"polish", "at":[0,0,0.4], "face":180}]},
    lantern: {"label":"Hurricane lantern", "size":[0.23,0.429,0.194], "tris":[3100,797,198], "solid":false, "spots":[{"verb":"light", "at":[0,0,0.4], "face":180}], "parts":{"glass":{"item":"lantern_glass", "at":[0,0,0]}}},
    lantern_glass: {"label":"Lantern globe", "size":[0.132,0.136,0.132], "tris":[300,150,40], "solid":false, "partOf":"lantern"},
    bugle: {"label":"Bugle", "size":[0.439,0.144,0.244], "tris":[2999,799,204], "solid":false, "spots":[{"verb":"play", "at":[0,0,0.5], "face":180}]},
    folded_blankets: {"label":"Folded blankets", "size":[0.571,0.272,0.434], "tris":[1386,698,96], "solid":false},
    field_drum: {"label":"Field drum", "size":[0.431,0.305,0.42], "tris":[2500,730,157], "spots":[{"verb":"play", "at":[0,0,0.5], "face":180}]},
    water_pail: {"label":"Water pail", "size":[0.332,0.422,0.349], "tris":[2300,700,157], "spots":[{"verb":"draw", "at":[0,0,0.45], "face":180}]},
  },
};
