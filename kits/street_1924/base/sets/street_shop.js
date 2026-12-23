// Written by tools/base_1920s/pack.mjs from items/street_shop.py: change the recipe there and run it again.
export default {
  name: 'street_shop',
  bytes: {"mesh":384816, "sheet":1913836, "phone":679024},
  items: {
    iron_bench: {"label":"Cast iron bench", "size":[1.368,0.943,0.587], "tris":[4600,877,196], "spots":[{"verb":"sit", "at":[-0.3,0.42,0], "face":0},{"verb":"sit", "at":[0.3,0.42,0], "face":0}]},
    shop_awning: {"label":"Shop awning", "size":[3.09,1.195,1.267], "tris":[3600,900,194], "solid":false},
    cafe_table_set: {"label":"Pavement cafe table", "size":[1.564,0.976,0.706], "tris":[4900,892,198], "spots":[{"verb":"sit", "at":[-0.56,0.46,-0.03], "face":90},{"verb":"sit", "at":[0.56,0.46,0.03], "face":270},{"verb":"drink", "at":[0,0,0.75], "face":180}]},
    planter_box: {"label":"Planter box", "size":[1.184,0.586,0.636], "tris":[4200,775,110]},
    hand_water_cart: {"label":"Water cart", "size":[1.14,1.148,1.827], "tris":[4600,875,208], "spots":[{"verb":"use", "at":[0,0,1.3], "face":180}]},
  },
};
