// Written by tools/base_1920s/pack.mjs from items/kitchen.py: change the recipe there and run it again.
export default {
  name: 'kitchen',
  bytes: {"mesh":431336, "sheet":2249852, "phone":730908},
  items: {
    icebox: {"label":"Oak icebox", "size":[0.986,1.382,0.639], "tris":[3200,871,166], "spots":[{"verb":"open", "at":[0,0,0.7], "face":180}]},
    kitchen_dresser: {"label":"Kitchen dresser", "size":[1.587,2.086,0.584], "tris":[7000,872,205], "spots":[{"verb":"open", "at":[0,0,0.65], "face":180}], "hero":true},
    bread_oven: {"label":"Bread oven", "size":[1.51,1.966,1.16], "tris":[4500,799,118], "spots":[{"verb":"cook", "at":[0,0,1], "face":180}], "parts":{"door":{"item":"bread_oven_door", "at":[0.24200000000000002,0.9,0.48500000000000004], "turn":{"axis":"y", "deg":100}}}},
    bread_oven_door: {"label":"Bread oven door", "size":[0.503,0.372,0.077], "tris":[700,210,43], "partOf":"bread_oven"},
    kitchen_table: {"label":"Pine kitchen table", "size":[1.703,0.781,0.896], "tris":[3000,898,194], "spots":[{"verb":"use", "at":[0,0,0.75], "face":180}]},
    flour_sacks: {"label":"Flour sacks", "size":[0.964,0.751,0.761], "tris":[4900,879,207], "spots":[{"verb":"take", "at":[0,0,0.75], "face":180}]},
  },
};
