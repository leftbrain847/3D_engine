// Written by tools/base_1920s/pack.mjs from items/street.py: change the recipe there and run it again.
export default {
  name: 'street',
  bytes: {"mesh":344008, "sheet":1591044, "phone":577622},
  items: {
    street_lamp_fine: {"label":"Cast iron street lamp", "size":[0.82,3.75,0.457], "tris":[4200,900,186]},
    fountain: {"label":"Plaza fountain", "size":[2.78,2.56,2.78], "tris":[7600,851,157], "hero":true},
    letter_box: {"label":"Pillar letter box", "size":[0.59,1.68,0.59], "tris":[2800,837,150], "spots":[{"verb":"use", "at":[0,0,0.6], "face":180}]},
    street_clock: {"label":"Post clock", "size":[0.63,3.25,0.4], "tris":[3600,849,159]},
    cable_reel: {"label":"Cable drum", "size":[0.717,1.038,1.196], "tris":[3200,883,217], "spots":[{"verb":"hide", "at":[0,0,-0.8], "face":0}]},
  },
};
