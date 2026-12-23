// Written by tools/base_1920s/pack.mjs from items/mess_hall.py: change the recipe there and run it again.
export default {
  name: 'mess_hall',
  bytes: {"mesh":162424, "sheet":1679336, "phone":547100},
  items: {
    mess_table: {"label":"Mess table", "size":[2.4,0.774,0.76], "tris":[992,215,215]},
    mess_bench: {"label":"Mess bench", "size":[2.4,0.464,0.3], "tris":[876,209,209], "spots":[{"verb":"sit", "at":[-0.75,0.46,0], "face":0},{"verb":"sit", "at":[0,0.46,0], "face":0},{"verb":"sit", "at":[0.75,0.46,0], "face":0}]},
    serving_counter: {"label":"Serving counter", "size":[2.071,1.028,0.828], "tris":[3989,869,274], "spots":[{"verb":"use", "at":[0,0,0.75], "face":180}]},
    tea_urn: {"label":"Tea urn", "size":[0.41,0.643,0.444], "tris":[4504,770,171], "solid":false, "hero":true},
  },
};
