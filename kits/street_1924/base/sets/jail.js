// Written by tools/base_1920s/pack.mjs from items/jail.py: change the recipe there and run it again.
export default {
  name: 'jail',
  bytes: {"mesh":435240, "sheet":1811086, "phone":574418},
  items: {
    cell_bunk: {"label":"Cell cot", "size":[0.807,0.62,1.916], "tris":[4992,424,195], "spots":[{"verb":"lie", "at":[0,0.43,0], "face":0},{"verb":"sit", "at":[0.3,0.43,0.1], "face":90}]},
    enamel_bucket: {"label":"Enamel bucket", "size":[0.345,0.375,0.324], "tris":[1808,440,124], "solid":false},
    cell_door: {"label":"Barred cell door", "size":[1.14,2.2,0.129], "tris":[868,260,58], "solid":false, "spots":[{"verb":"open", "at":[0.3,0,0.55], "face":180}], "parts":{"door":{"item":"cell_door_leaf", "at":[-0.475,0,0.068], "turn":{"axis":"y", "deg":-100}}}},
    cell_door_leaf: {"label":"Cell door leaf", "size":[0.972,2.03,0.104], "tris":[2232,391,118], "solid":false, "partOf":"cell_door"},
    key_rack: {"label":"Key rack", "size":[0.7,0.325,0.067], "tris":[3344,420,203], "solid":false, "spots":[{"verb":"take", "at":[0,0,0.5], "face":180}]},
    warden_desk: {"label":"Warden's desk", "size":[1.6,0.846,0.82], "tris":[2350,440,143], "spots":[{"verb":"sit", "at":[0,0.46,-0.65], "face":0},{"verb":"open", "at":[0.52,0,-0.75], "face":0}]},
    swivel_chair: {"label":"Swivel chair", "size":[0.588,0.867,0.522], "tris":[3112,439,209], "spots":[{"verb":"sit", "at":[0,0.48,0], "face":0}]},
    wall_shackles: {"label":"Wall shackles", "size":[0.856,0.569,0.073], "tris":[2888,440,186], "solid":false},
    oil_lantern: {"label":"Oil lantern", "size":[0.208,0.398,0.172], "tris":[2324,438,153], "solid":false, "parts":{"glass":{"item":"oil_lantern_glass", "at":[0,0.12,0]}}},
    oil_lantern_glass: {"label":"Lantern glass", "size":[0.124,0.114,0.124], "tris":[160,120,39], "solid":false, "partOf":"oil_lantern"},
    warden_ledger: {"label":"Warden's ledger and inkstand", "size":[0.71,0.104,0.352], "tris":[2260,423,137], "solid":false},
    wooden_stool: {"label":"Wooden stool", "size":[0.34,0.48,0.34], "tris":[1520,456,106], "spots":[{"verb":"sit", "at":[0,0.47,0], "face":0}]},
    tin_plate_cup: {"label":"Tin plate and cup", "size":[0.396,0.098,0.255], "tris":[2244,440,156], "solid":false},
  },
};
