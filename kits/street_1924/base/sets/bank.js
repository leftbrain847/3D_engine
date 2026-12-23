// Written by tools/base_1920s/pack.mjs from items/bank.py: change the recipe there and run it again.
export default {
  name: 'bank',
  bytes: {"mesh":302300, "sheet":1596802, "phone":566830},
  items: {
    bank_counter: {"label":"Teller counter", "size":[3.08,2.23,0.827], "tris":[5000,843,164], "spots":[{"verb":"use", "at":[-0.75,0,0.75], "face":180},{"verb":"hide", "at":[0,0,-0.7], "face":0}], "hero":true},
    vault_door: {"label":"Strongroom doorway", "size":[2.3,2.42,0.414], "tris":[3000,896,153], "spots":[{"verb":"open", "at":[0,0,1.1], "face":180}], "parts":{"door":{"item":"vault_door_leaf", "at":[-0.94,0.38,-0.01], "turn":{"axis":"y", "deg":-105}}}, "hero":true},
    vault_door_leaf: {"label":"Vault door", "size":[1.834,1.731,0.375], "tris":[3200,888,184], "solid":false, "partOf":"vault_door"},
    teller_cage: {"label":"Cashier's cage", "size":[1.38,2.34,1.105], "tris":[4840,858,145], "spots":[{"verb":"use", "at":[0,0,0.75], "face":180},{"verb":"hide", "at":[0,0,-0.15], "face":0}], "hero":true},
  },
};
