// Written by tools/base_1920s/pack.mjs from items/card_room.py: change the recipe there and run it again.
export default {
  name: 'card_room',
  bytes: {"mesh":438240, "sheet":1793820, "phone":636352},
  items: {
    card_table: {"label":"Baize card table", "size":[1.108,0.766,1.108], "tris":[2824,700,192], "spots":[{"verb":"play", "at":[0,0,0.75], "face":180}]},
    bentwood_chair: {"label":"Bentwood chair", "size":[0.424,0.963,0.464], "tris":[2200,600,152], "spots":[{"verb":"sit", "at":[0,0,0], "face":0}]},
    chip_stacks: {"label":"Stacked chips", "size":[0.153,0.037,0.103], "tris":[2976,650,208], "solid":false},
    card_hand: {"label":"Fanned hand of cards", "size":[0.225,0.004,0.111], "tris":[1220,500,58], "solid":false, "spots":[{"verb":"play", "at":[0,0,0.45], "face":180}]},
    bar_counter: {"label":"Bar counter", "size":[2.58,1.08,0.727], "tris":[2400,650,164], "spots":[{"verb":"serve", "at":[0,0,-0.65], "face":0},{"verb":"drink", "at":[0.5,0,0.65], "face":180}]},
    bar_stool: {"label":"Bar stool", "size":[0.36,0.791,0.36], "tris":[1500,420,83], "spots":[{"verb":"sit", "at":[0,0,0], "face":0}]},
    bottle_row: {"label":"Row of bottles", "size":[0.86,0.358,0.185], "tris":[2548,799,177], "solid":false, "spots":[{"verb":"serve", "at":[0,0,0.45], "face":180}]},
    billiard_table: {"label":"Billiard table", "size":[2.496,0.838,1.376], "tris":[3400,899,187], "spots":[{"verb":"play", "at":[0,0,1], "face":180},{"verb":"play", "at":[1.6,0,0], "face":270}]},
    cue_rack: {"label":"Cue rack", "size":[0.78,1.545,0.215], "tris":[1700,499,106], "spots":[{"verb":"take", "at":[0,0,0.55], "face":180}]},
    upright_piano: {"label":"Upright piano", "size":[1.54,1.29,0.638], "tris":[3876,744,164], "spots":[{"verb":"play", "at":[0,0,0.65], "face":180},{"verb":"sit", "at":[0,0,0.65], "face":180}]},
    spittoon: {"label":"Brass spittoon", "size":[0.272,0.232,0.272], "tris":[1920,450,134], "solid":false},
  },
};
