// Written by tools/base_1920s/pack.mjs from items/church.py: change the recipe there and run it again.
export default {
  name: 'church',
  bytes: {"mesh":428148, "sheet":1676318, "phone":571216},
  items: {
    church_pew: {"label":"Church pew", "size":[2.29,1.02,0.715], "tris":[1260,500,74], "spots":[{"verb":"sit", "at":[-0.68,0.46,0.08], "face":0},{"verb":"sit", "at":[0,0.46,0.08], "face":0},{"verb":"sit", "at":[0.68,0.46,0.08], "face":0}]},
    church_altar: {"label":"Altar with cloth and candlesticks", "size":[2.4,1.82,1.16], "tris":[4784,594,191], "spots":[{"verb":"stand", "at":[0,0,-0.7], "face":0},{"verb":"kneel", "at":[0,0.14,0.55], "face":180}], "hero":true},
    confessional: {"label":"Confessional", "size":[2.3,2.7,1.04], "tris":[5164,555,120], "spots":[{"verb":"hide", "at":[0,0.08,0], "face":0},{"verb":"kneel", "at":[-0.73,0.08,0.1], "face":90},{"verb":"kneel", "at":[0.73,0.08,0.1], "face":270}], "hero":true},
    church_pulpit: {"label":"Pulpit", "size":[2.196,2.084,1.474], "tris":[4660,600,137], "spots":[{"verb":"stand", "at":[0,1.04,0], "face":0}]},
    baptismal_font: {"label":"Baptismal font", "size":[0.8,1.036,0.8], "tris":[1192,450,70], "spots":[{"verb":"stand", "at":[0,0,0.65], "face":180}]},
    votive_stand: {"label":"Votive candle stand", "size":[0.884,1.09,0.493], "tris":[4998,461,123], "spots":[{"verb":"light", "at":[0,0,0.55], "face":180},{"verb":"kneel", "at":[0,0,0.6], "face":180}]},
    bell_frame: {"label":"Bell in a frame", "size":[1.25,1.535,1.1], "tris":[700,400,38], "spots":[{"verb":"ring", "at":[0.46,0,0.75], "face":180}], "parts":{"bell":{"item":"bell_swing", "at":[0,1.52,0], "turn":{"axis":"x", "deg":38}}}},
    bell_swing: {"label":"Church bell", "size":[1.2,1.052,0.66], "tris":[2778,500,202], "solid":false, "partOf":"bell_frame"},
  },
};
