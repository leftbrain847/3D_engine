// Written by tools/base_1920s/pack.mjs from items/guns_field.py: change the recipe there and run it again.
export default {
  name: 'guns_field',
  bytes: {"mesh":407744, "sheet":2093606, "phone":720626},
  items: {
    field_cannon: {"label":"Field gun", "size":[1.8,1.55,3.078], "tris":[6876,864,153], "spots":[{"verb":"use", "at":[-0.45,0,-1.2], "face":0},{"verb":"hide", "at":[0,0,-0.55], "face":0}], "hero":true},
    ammo_crates: {"label":"Ammunition crates", "size":[1.883,0.885,0.888], "tris":[4900,900,147], "spots":[{"verb":"hide", "at":[0,0,-0.6], "face":0},{"verb":"take", "at":[0,0,0.95], "face":180}]},
    field_telephone: {"label":"Field telephone", "size":[0.494,0.266,0.202], "tris":[2066,619,136], "solid":false},
    machine_gun_post: {"label":"Machine gun", "size":[1.092,0.835,1.132], "tris":[5378,899,157], "spots":[{"verb":"use", "at":[0,0,-0.75], "face":0}], "hero":true},
    signal_brazier: {"label":"Brazier", "size":[0.673,0.995,0.698], "tris":[4852,879,172]},
  },
};
