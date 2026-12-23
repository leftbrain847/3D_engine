// Written by tools/base_1920s/pack.mjs from items/workshop.py: change the recipe there and run it again.
export default {
  name: 'workshop',
  bytes: {"mesh":359464, "sheet":1972540, "phone":661060},
  items: {
    anvil: {"label":"Anvil", "size":[0.838,0.761,0.585], "tris":[3546,898,212], "spots":[{"verb":"use", "at":[0,0,0.65], "face":180}]},
    forge: {"label":"Forge", "size":[3.107,2.71,0.973], "tris":[5401,789,160], "spots":[{"verb":"use", "at":[0,0,0.85], "face":180}], "hero":true},
    workbench: {"label":"Workbench", "size":[1.942,1.145,0.8], "tris":[7999,886,160], "spots":[{"verb":"use", "at":[0,0,0.75], "face":180},{"verb":"hide", "at":[0,0,0], "face":0}], "hero":true},
    grindstone: {"label":"Grindstone", "size":[0.593,0.766,1.045], "tris":[760,228,28], "spots":[{"verb":"use", "at":[0,0,0.8], "face":180}], "parts":{"wheel":{"item":"grindstone_wheel", "at":[0,0.74,0], "turn":{"axis":"x", "deg":180}}}},
    grindstone_wheel: {"label":"Grinding wheel", "size":[0.42,0.636,0.636], "tris":[1200,359,77], "partOf":"grindstone"},
    tool_board: {"label":"Tool board", "size":[1.32,0.8,0.096], "tris":[4900,893,189], "solid":false},
  },
};
