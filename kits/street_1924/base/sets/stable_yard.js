// Written by tools/base_1920s/pack.mjs from items/stable_yard.py: change the recipe there and run it again.
export default {
  name: 'stable_yard',
  bytes: {"mesh":300500, "sheet":1790184, "phone":628260},
  items: {
    water_trough: {"label":"Water trough", "size":[1.711,0.566,0.709], "tris":[3000,900,202], "spots":[{"verb":"drink", "at":[0,0,0.65], "face":180}]},
    hand_pump: {"label":"Hand pump", "size":[0.788,1.095,0.908], "tris":[3064,900,193], "spots":[{"verb":"use", "at":[0.5,0,-0.1], "face":-90}], "parts":{"handle":{"item":"hand_pump_handle", "at":[0,0.97,-0.11], "turn":{"axis":"x", "deg":-32}}}},
    hand_pump_handle: {"label":"Pump handle", "size":[0.056,0.145,0.716], "tris":[716,214,48], "partOf":"hand_pump"},
    wheelbarrow: {"label":"Wheelbarrow", "size":[0.74,0.662,1.652], "tris":[2418,722,134]},
    feed_sacks: {"label":"Feed sacks", "size":[1.817,0.567,0.793], "tris":[2720,816,172], "spots":[{"verb":"hide", "at":[0,0,-0.55], "face":0}]},
    oat_barrel: {"label":"Oat barrel", "size":[0.882,1.06,0.951], "tris":[4000,897,172], "spots":[{"verb":"take", "at":[0,0,0.75], "face":180}]},
  },
};
