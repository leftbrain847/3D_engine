// Written by tools/base_1920s/pack.mjs from items/field_works.py: change the recipe there and run it again.
export default {
  name: 'field_works',
  bytes: {"mesh":357364, "sheet":1924518, "phone":613720},
  items: {
    sandbag_wall_long: {"label":"Sandbag wall", "size":[2.281,0.815,0.551], "tris":[6496,872,192], "spots":[{"verb":"hide", "at":[0,0,-0.55], "face":0}], "hero":true},
    sandbag_corner: {"label":"Sandbag corner", "size":[1.368,0.818,1.359], "tris":[6500,822,114], "spots":[{"verb":"hide", "at":[-0.5,0,-0.3], "face":0}], "hero":true},
    sentry_box_fine: {"label":"Sentry box", "size":[1.337,2.85,1.27], "tris":[2808,842,165], "solid":false, "spots":[{"verb":"hide", "at":[0,0.11,0], "face":0}]},
    checkpoint_gate: {"label":"Checkpoint barrier", "size":[4.487,1.1,0.42], "tris":[846,252,51], "solid":false, "spots":[{"verb":"use", "at":[-1.9,0,0.8], "face":180}], "parts":{"pole":{"item":"checkpoint_gate_pole", "at":[-1.9,1,0], "turn":{"axis":"z", "deg":80}}}},
    checkpoint_gate_pole: {"label":"Barrier pole", "size":[4.965,0.31,0.214], "tris":[836,250,53], "partOf":"checkpoint_gate"},
    barbed_wire_coil: {"label":"Barbed wire", "size":[2.04,0.782,0.842], "tris":[1756,540,540]},
    flagpole_fine: {"label":"Flagpole", "size":[1.177,6.54,0.95], "tris":[4860,900,215]},
  },
};
