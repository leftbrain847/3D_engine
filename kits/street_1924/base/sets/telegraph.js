// Written by tools/base_1920s/pack.mjs from items/telegraph.py: change the recipe there and run it again.
export default {
  name: 'telegraph',
  bytes: {"mesh":448176, "sheet":2399728, "phone":719198},
  items: {
    telegraph_key: {"label":"Telegraph key", "size":[0.167,0.102,0.245], "tris":[1800,496,117], "solid":false, "spots":[{"verb":"send", "at":[0,0,0.4], "face":180}]},
    telegraph_sounder: {"label":"Telegraph sounder", "size":[0.118,0.136,0.2], "tris":[1798,492,2], "solid":false},
    wet_cells: {"label":"Glass wet cells", "size":[0.641,0.273,0.168], "tris":[2000,592,83], "solid":false, "parts":{"glass":{"item":"wet_cells_glass", "at":[0,0,0]}}},
    wet_cells_glass: {"label":"Battery jars", "size":[0.546,0.177,0.126], "tris":[600,200,42], "solid":false, "partOf":"wet_cells"},
    switchboard: {"label":"Telephone switchboard", "size":[1.137,1.608,0.648], "tris":[4300,776,110], "spots":[{"verb":"sit", "at":[0,0,0.75], "face":180},{"verb":"operate", "at":[0,0,0.65], "face":180}]},
    candlestick_phone: {"label":"Candlestick telephone", "size":[0.176,0.329,0.17], "tris":[1900,549,130], "solid":false, "spots":[{"verb":"call", "at":[0,0,0.45], "face":180}]},
    pigeonhole_cabinet: {"label":"Pigeonhole cabinet", "size":[1.047,1.508,0.35], "tris":[2400,604,84], "spots":[{"verb":"open", "at":[0,0,0.6], "face":180}]},
    wall_clock: {"label":"Round wall clock", "size":[0.42,0.42,0.081], "tris":[2200,503,92], "solid":false, "parts":{"glass":{"item":"wall_clock_glass", "at":[0,0,0]}}},
    wall_clock_glass: {"label":"Clock glass", "size":[0.32,0.32,0.021], "tris":[200,100,40], "solid":false, "partOf":"wall_clock"},
    operator_desk: {"label":"Operator's desk", "size":[1.36,0.796,0.721], "tris":[1900,543,120], "spots":[{"verb":"sit", "at":[-0.2,0,0.6], "face":180}]},
    tape_reel: {"label":"Paper tape reel", "size":[0.15,0.286,0.299], "tris":[1996,542,96], "solid":false},
    desk_lamp: {"label":"Green-shade desk lamp", "size":[0.334,0.377,0.243], "tris":[1999,536,113], "solid":false, "spots":[{"verb":"switch", "at":[0,0,0.35], "face":180}]},
  },
};
