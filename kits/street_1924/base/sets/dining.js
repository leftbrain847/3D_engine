// Written by tools/base_1920s/pack.mjs from items/dining.py: change the recipe there and run it again.
export default {
  name: 'dining',
  bytes: {"mesh":426704, "sheet":2097102, "phone":710814},
  items: {
    dining_table: {"label":"Long dining table", "size":[4.16,0.785,1.442], "tris":[8200,862,90], "spots":[{"verb":"use", "at":[0,0,1], "face":180}], "hero":true},
    dining_chair: {"label":"Carved dining chair", "size":[0.52,1.225,0.588], "tris":[4200,893,206], "spots":[{"verb":"sit", "at":[0,0.53,0.02], "face":0}]},
    sideboard: {"label":"Sideboard", "size":[2.062,1.523,0.654], "tris":[7599,851,193], "spots":[{"verb":"open", "at":[0,0,0.85], "face":180}], "hero":true},
    chandelier: {"label":"Brass chandelier", "size":[0.719,1.041,0.737], "tris":[5200,899,198], "solid":false, "hero":true},
  },
};
