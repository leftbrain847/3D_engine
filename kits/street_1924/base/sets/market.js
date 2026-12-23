// Written by tools/base_1920s/pack.mjs from items/market.py: change the recipe there and run it again.
export default {
  name: 'market',
  bytes: {"mesh":390152, "sheet":2379494, "phone":671508},
  items: {
    market_stall: {"label":"Market stall", "size":[2.101,2.309,1.316], "tris":[8800,791,622], "spots":[{"verb":"hide", "at":[0,0,-0.05], "face":0},{"verb":"use", "at":[0,0,0.9], "face":180}], "hero":true},
    fruit_crates: {"label":"Fruit crates", "size":[1.275,0.815,0.757], "tris":[7500,772,110], "spots":[{"verb":"take", "at":[0,0,0.65], "face":180}], "hero":true},
    water_jars: {"label":"Water jars", "size":[1.742,0.842,0.572], "tris":[4900,891,186], "spots":[{"verb":"drink", "at":[0,0,0.65], "face":180}]},
  },
};
