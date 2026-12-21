// 1924 restaurant staff: the kitchen (back of house) and the dining room (front of house), each with a dressed tier and a
// plain tier under it. The chef's white double-breasted jacket, neckerchief, checked trousers, toque and long apron go
// back to Carême and Escoffier; the waiter's short white jacket, bow tie and long apron are the bar and dining-room dress
// of the 1920s. The plain tiers are a button-down shirt and dress trousers, no jacket: all white in the kitchen, all black
// in the dining room. Same five colour slots and cut fields as the uniforms (kits/1924/uniforms.js), no rank.
//
//   import { staff } from './kits/1924/index.js';  tailoredOutfit(staff.cuts.chef, { colors: staff.palettes.kitchen })

const C = {
  white: '#f4f2ec', cream: '#ebe3cf', black: '#1b1a19', charcoal: '#2b2a28', red: '#a3322a', navy: '#23324a',
  gold: '#c9a23a', brown: '#5a3d2b', tobacco: '#6b4a2e', bottle: '#2f4f3a',
};

export const staff = {
  /** The same slot roles as the uniforms: primary (jacket or shirt, toque, apron), secondary (trousers), accent
   * (neckerchief, bow tie, the check's second colour), metal (buttons), leather (belt, shoes). */
  slots: ['primary', 'secondary', 'accent', 'metal', 'leather'],
  palettes: {
    kitchen: { label: 'Kitchen whites', primary: C.white, secondary: C.white, accent: C.red, metal: C.white, leather: C.black },
    kitchen_plain: { label: 'Kitchen plain (all white)', primary: C.white, secondary: C.white, accent: C.white, metal: C.white, leather: C.black },
    dining: { label: 'Dining room', primary: C.white, secondary: C.black, accent: C.black, metal: C.gold, leather: C.black },
    dining_plain: { label: 'Dining plain (all black)', primary: C.black, secondary: C.black, accent: C.black, metal: C.charcoal, leather: C.black },
    cantina: { label: 'Cantina', primary: C.cream, secondary: C.tobacco, accent: C.bottle, metal: C.gold, leather: C.brown },
  },
  cuts: {
    // back of house
    chef: { label: 'Chef (cocinero)', side: 'kitchen', tunic: 'jacket', collar: 'standing', kerchief: 'accent', breast: 'double', buttons: 4, buttonColor: 'primary', cloth: 'cotton', trousers: 'straight', check: 'leather', feet: 'shoes', cap: 'toque', gloves: false, belt: null, pockets: 0, boards: false, apron: 'primary', palette: 'kitchen' },
    kitchen_hand: { label: 'Kitchen hand', side: 'kitchen', tunic: 'shirt', collar: 'turndown', buttons: 5, buttonColor: 'primary', cloth: 'cotton', trousers: 'straight', feet: 'shoes', cap: 'none', gloves: false, belt: null, pockets: 0, boards: false, palette: 'kitchen_plain' },
    // front of house
    waiter: { label: 'Waiter (mesero)', side: 'dining', tunic: 'shirt', collar: 'standing', bowTie: 'accent', buttons: 4, buttonColor: 'metal', cloth: 'cotton', trousers: 'slim', feet: 'shoes', cap: 'none', gloves: false, belt: null, pockets: 0, boards: false, apron: 'primary', palette: 'dining' },
    runner: { label: 'Runner', side: 'dining', tunic: 'shirt', collar: 'turndown', buttons: 5, buttonColor: 'primary', cloth: 'cotton', trousers: 'slim', feet: 'shoes', cap: 'none', gloves: false, belt: 'leather', pockets: 0, boards: false, palette: 'dining_plain' },
  },
  /** Each side of the house, dressed tier first. */
  sides: { kitchen: ['chef', 'kitchen_hand'], dining: ['waiter', 'runner'] },
};
