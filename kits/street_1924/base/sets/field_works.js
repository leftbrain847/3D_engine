// Written by tools/base_1920s/pack.mjs from items/field_works.py: change the recipe there and run it again.
export default {
  name: 'field_works',
  bytes: {"mesh":430284, "sheet":2087452, "phone":675908},
  items: {
    flagpole_fine: {"label":"Flagpole", "size":[1.177,6.54,0.95], "tris":[4492,900,211]},
    sandbag_wall_long: {"label":"Sandbag wall", "size":[2.281,0.815,0.551], "tris":[6496,872,192], "spots":[{"verb":"hide", "at":[0,0,-0.55], "face":0}], "hero":true},
    sandbag_corner: {"label":"Sandbag corner", "size":[1.368,0.818,1.359], "tris":[6500,822,114], "spots":[{"verb":"hide", "at":[-0.5,0,-0.3], "face":0}], "hero":true},
    sentry_box_fine: {"label":"Sentry box", "size":[1.337,2.85,1.27], "tris":[2808,842,165], "solid":false, "spots":[{"verb":"hide", "at":[0,0.11,0], "face":0}]},
    checkpoint_gate: {"label":"Checkpoint barrier", "size":[4.487,1.083,0.42], "tris":[2572,771,165], "solid":false, "spots":[{"verb":"use", "at":[-1.9,0,0.8], "face":180}], "parts":{"pole":{"item":"checkpoint_gate_pole", "at":[-1.9,1,0], "turn":{"axis":"z", "deg":80}}}},
    checkpoint_gate_pole: {"label":"Barrier pole", "size":[4.965,0.315,0.226], "tris":[2006,570,104], "partOf":"checkpoint_gate"},
    barbed_wire_coil: {"label":"Barbed wire", "size":[2.04,0.792,0.85], "tris":[3532,626,626]},
  },
};
