// Written by tools/base_1920s/pack.mjs from items/motor_pool.py: change the recipe there and run it again.
export default {
  name: 'motor_pool',
  bytes: {"mesh":390204, "sheet":1896174, "phone":646162},
  items: {
    tyre_stack: {"label":"Tyre stack", "size":[1.244,0.762,0.788], "tris":[6800,900,218], "spots":[{"verb":"hide", "at":[0,0,-0.55], "face":0}], "hero":true},
    fuel_drums: {"label":"Fuel drums on a cradle", "size":[1.596,0.694,0.961], "tris":[4900,896,178], "spots":[{"verb":"hide", "at":[0,0,-0.65], "face":0},{"verb":"use", "at":[0,0,0.85], "face":180}]},
    oil_cans: {"label":"Oil cans", "size":[0.572,0.245,0.352], "tris":[4000,899,206], "solid":false},
    engine_on_stand: {"label":"Engine on a stand", "size":[1.06,1.052,0.552], "tris":[8230,887,158], "spots":[{"verb":"use", "at":[0,0,0.75], "face":180}], "hero":true},
    ladder: {"label":"Step ladder", "size":[0.959,1.335,0.5], "tris":[3000,899,227], "solid":false},
  },
};
