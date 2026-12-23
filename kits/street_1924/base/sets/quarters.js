// Written by tools/base_1920s/pack.mjs from items/quarters.py: change the recipe there and run it again.
export default {
  name: 'quarters',
  bytes: {"mesh":413584, "sheet":1618114, "phone":575726},
  items: {
    canopy_bed: {"label":"Four-poster bed", "size":[1.752,2.53,2.281], "tris":[8800,841,172], "spots":[{"verb":"lie", "at":[0,0.7,0.1], "face":0},{"verb":"hide", "at":[1.15,0,-0.2], "face":270}], "hero":true},
    wardrobe: {"label":"Mirrored wardrobe", "size":[1.44,2.288,0.749], "tris":[4900,877,194], "spots":[{"verb":"hide", "at":[0,0,0], "face":0}]},
    safe: {"label":"Iron strongbox", "size":[0.786,1.046,0.66], "tris":[3874,892,205], "spots":[{"verb":"open", "at":[0,0,0.85], "face":180}], "parts":{"door":{"item":"safe_door", "at":[-0.29200000000000004,0.21000000000000002,0.28400000000000003], "turn":{"axis":"y", "deg":-105}}}},
    safe_door: {"label":"Strongbox door", "size":[0.58,0.74,0.159], "tris":[3000,848,141], "solid":false, "partOf":"safe"},
    nightstand: {"label":"Nightstand", "size":[0.564,0.959,0.494], "tris":[3400,896,206], "spots":[{"verb":"open", "at":[0,0,0.55], "face":180}]},
  },
};
