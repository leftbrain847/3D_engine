// Written by tools/base_1920s/pack.mjs from items/civic.py: change the recipe there and run it again.
export default {
  name: 'civic',
  bytes: {"mesh":378772, "sheet":1676330, "phone":572160},
  items: {
    bank_counter: {"label":"Bank counter with brass grille", "size":[2.54,2.133,0.76], "tris":[3772,347,167], "spots":[{"verb":"stand", "at":[0,0,0.75], "face":180},{"verb":"serve", "at":[0,0,-0.65], "face":0}]},
    vault_door: {"label":"Vault door", "size":[1.5,2.25,0.243], "tris":[1000,399,70], "solid":true, "spots":[{"verb":"open", "at":[0.2,0,0.8], "face":180}], "parts":{"door":{"item":"vault_door_leaf", "at":[-0.52,0.08,0.07], "turn":{"axis":"y", "deg":-100}}}},
    vault_door_leaf: {"label":"Vault door leaf", "size":[1.07,1.96,0.326], "tris":[3912,479,194], "solid":false, "partOf":"vault_door"},
    platen_press: {"label":"Platen printing press", "size":[1.078,1.49,0.904], "tris":[4720,578,124], "spots":[{"verb":"print", "at":[0,0,0.7], "face":180}], "hero":true},
    type_case: {"label":"Type case", "size":[0.97,1.15,0.646], "tris":[3508,231,110], "spots":[{"verb":"stand", "at":[0,0,0.65], "face":180}], "hero":true},
    barber_chair: {"label":"Barber's chair", "size":[0.724,1.475,1.058], "tris":[4998,544,209], "spots":[{"verb":"sit", "at":[0,0.62,0.02], "face":0},{"verb":"stand", "at":[0.55,0,0], "face":270}]},
    barber_mirror: {"label":"Barber's mirror and shelf", "size":[1.08,1.991,0.404], "tris":[3324,478,179], "spots":[{"verb":"stand", "at":[0,0,0.6], "face":180}]},
  },
};
