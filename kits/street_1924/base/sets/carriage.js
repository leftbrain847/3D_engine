// Written by tools/base_1920s/pack.mjs from items/carriage.py: change the recipe there and run it again.
export default {
  name: 'carriage',
  bytes: {"mesh":416552, "sheet":1897758, "phone":671026},
  items: {
    victoria: {"label":"Victoria carriage", "size":[1.701,2.028,3.242], "tris":[8899,813,514], "spots":[{"verb":"drive", "at":[0,1.36,1.5], "face":0},{"verb":"sit", "at":[-0.24,1.03,-0.16], "face":0},{"verb":"sit", "at":[0.24,1.03,-0.16], "face":0}], "parts":{"wheel_front_left":{"item":"victoria_wheel_front", "at":[0.72,0.42,1.62], "rot":[0,0,0], "turn":{"axis":"x", "deg":20}}, "wheel_front_right":{"item":"victoria_wheel_front", "at":[-0.72,0.42,1.62], "rot":[0,3.141592653589793,0], "turn":{"axis":"x", "deg":20}}, "wheel_rear_left":{"item":"victoria_wheel_rear", "at":[0.72,0.56,0], "rot":[0,0,0], "turn":{"axis":"x", "deg":20}}, "wheel_rear_right":{"item":"victoria_wheel_rear", "at":[-0.72,0.56,0], "rot":[0,3.141592653589793,0], "turn":{"axis":"x", "deg":20}}, "fore":{"item":"victoria_fore", "at":[0,0,1.62], "turn":{"axis":"y", "deg":20}}}, "hero":true},
    victoria_fore: {"label":"Victoria fore", "size":[1.701,0.756,3.157], "tris":[5200,898,202], "partOf":"victoria", "hero":true},
    victoria_wheel_rear: {"label":"Victoria wheel rear", "size":[0.258,1.119,1.119], "tris":[2600,773,430], "partOf":"victoria"},
    victoria_wheel_front: {"label":"Victoria wheel front", "size":[0.258,0.839,0.839], "tris":[2300,684,403], "partOf":"victoria"},
    farm_cart: {"label":"Farm cart", "size":[1.42,0.795,4.195], "tris":[8600,800,168], "spots":[{"verb":"drive", "at":[0,1.4,0.7], "face":0}], "parts":{"wheel_left":{"item":"farm_cart_wheel", "at":[0.74,0.66,0], "rot":[0,0,0], "turn":{"axis":"x", "deg":20}}, "wheel_right":{"item":"farm_cart_wheel", "at":[-0.74,0.66,0], "rot":[0,3.141592653589793,0], "turn":{"axis":"x", "deg":20}}}, "hero":true},
    farm_cart_wheel: {"label":"Farm cart wheel", "size":[0.258,1.319,1.319], "tris":[2199,653,409], "partOf":"farm_cart"},
  },
};
