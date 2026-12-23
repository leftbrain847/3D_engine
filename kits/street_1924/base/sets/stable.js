// Written by tools/base_1920s/pack.mjs from items/stable.py: change the recipe there and run it again.
export default {
  name: 'stable',
  bytes: {"mesh":320632, "sheet":1810828, "phone":588664},
  items: {
    hay_bale_stack: {"label":"Hay bales", "size":[2.104,0.842,0.885], "tris":[4050,894,210], "spots":[{"verb":"hide", "at":[0,0,-0.55], "face":0}], "hero":true},
    saddle_rack: {"label":"Saddle rack", "size":[0.991,1.136,0.562], "tris":[5366,891,187], "hero":true},
    horseshoe_board: {"label":"Tack board", "size":[1.1,0.75,0.102], "tris":[4552,828,184], "solid":false},
    pitchfork_and_broom: {"label":"Pitchfork and broom", "size":[0.913,1.563,0.587], "tris":[1554,454,96], "solid":false},
    stable_door: {"label":"Stable door", "size":[1.68,2.445,0.25], "tris":[824,246,44], "solid":false, "spots":[{"verb":"open", "at":[0,0,0.9], "face":180}], "parts":{"top":{"item":"stable_door_top", "at":[-0.6,1.2,0], "turn":{"axis":"y", "deg":-100}}, "bottom":{"item":"stable_door_bottom", "at":[-0.6,0.03,0], "turn":{"axis":"y", "deg":-100}}}},
    stable_door_top: {"label":"Upper half door", "size":[1.211,0.95,0.111], "tris":[964,288,60], "partOf":"stable_door"},
    stable_door_bottom: {"label":"Lower half door", "size":[1.211,1.162,0.111], "tris":[964,288,60], "partOf":"stable_door"},
  },
};
