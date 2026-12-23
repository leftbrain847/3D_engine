// Written by tools/base_1920s/pack.mjs from items/balcony.py: change the recipe there and run it again.
export default {
  name: 'balcony',
  bytes: {"mesh":259032, "sheet":1219974, "phone":416168},
  items: {
    iron_table: {"label":"Iron cafe table", "size":[0.742,0.74,0.751], "tris":[3600,890,207], "spots":[{"verb":"drink", "at":[0,0,0.65], "face":180}]},
    iron_chair: {"label":"Iron cafe chair", "size":[0.426,0.938,0.473], "tris":[4200,899,200], "spots":[{"verb":"sit", "at":[0,0.46,0.02], "face":0}]},
    balustrade: {"label":"Stone balustrade", "size":[2,0.875,0.3], "tris":[3600,900,201]},
    awning: {"label":"Striped awning", "size":[2.506,0.91,1.01], "tris":[4200,898,203], "solid":false},
  },
};
