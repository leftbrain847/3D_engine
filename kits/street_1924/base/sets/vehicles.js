// Written by tools/base_1920s/pack.mjs from items/vehicles.py: change the recipe there and run it again.
export default {
  name: 'vehicles',
  bytes: {"mesh":293200, "sheet":2337662, "phone":728770},
  items: {
    staff_car: {"label":"The general's touring car", "size":[1.706,1.624,4.194], "tris":[8685,809,328], "spots":[{"verb":"drive", "at":[0.3,0.8,-0.02], "face":0},{"verb":"sit", "at":[-0.28,0.88,-1.25], "face":0},{"verb":"sit", "at":[0.28,0.88,-1.25], "face":0}], "hero":true},
    army_truck: {"label":"Army truck", "size":[1.904,2.429,5.29], "tris":[8646,789,133], "spots":[{"verb":"drive", "at":[0.32,1.1,0.2], "face":0},{"verb":"board", "at":[0,0,-3.2], "face":0},{"verb":"sit", "at":[0.66,1.46,-1.5], "face":-90},{"verb":"sit", "at":[-0.66,1.46,-1.5], "face":90}], "hero":true},
  },
};
