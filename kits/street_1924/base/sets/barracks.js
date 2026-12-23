// Written by tools/base_1920s/pack.mjs from items/barracks.py: change the recipe there and run it again.
export default {
  name: 'barracks',
  bytes: {"mesh":397424, "sheet":1960064, "phone":661658},
  items: {
    footlocker: {"label":"Soldier's footlocker", "size":[0.902,0.34,0.453], "tris":[1520,427,88], "spots":[{"verb":"open", "at":[0,0,0.6], "face":180}], "parts":{"lid":{"item":"footlocker_lid", "at":[0,0.34,-0.21], "turn":{"axis":"x", "deg":-105}}}},
    footlocker_lid: {"label":"Footlocker lid", "size":[0.824,0.127,0.448], "tris":[468,166,166], "partOf":"footlocker"},
    rifle_rack: {"label":"Rifle rack", "size":[1.052,1.335,0.56], "tris":[7000,874,582], "hero":true},
    pot_stove: {"label":"Potbelly stove", "size":[0.969,2.18,0.66], "tris":[7134,844,149], "hero":true},
    notice_board: {"label":"Notice board", "size":[1.04,0.74,0.047], "tris":[1794,496,365], "solid":false},
    shaving_stand: {"label":"Shaving stand", "size":[0.615,1.446,0.526], "tris":[7400,895,196], "spots":[{"verb":"wash", "at":[0,0,0.55], "face":180}], "hero":true},
  },
};
