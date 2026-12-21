// 1924 uniforms: four cuts of 1920s service dress (no one country: khaki US-pattern field wear and Prussian-style
// parade dress were both worn in the region), palettes over five colour slots, and a rank ladder from private to head
// of state. Plain data: src/tailored.js turns a cut, a palette and a rank into an outfit.
//
//   import { uniforms } from './kits/1924/index.js';  tailoredOutfit(uniforms.cuts.officer, { colors: uniforms.palettes.khaki, rank: uniforms.ranks.colonel })

// colours: the kit's tokens (colors.js) where one fits, plus the cloth shades uniforms need
const C = {
  white: '#f4f1ea', sand: '#d8c7a3', gold: '#c9a23a', red: '#a3322a', oxblood: '#6e1f1f', forest: '#2f4f3a', navy: '#23324a',
  slate: '#5a6670', charcoal: '#33312e', black: '#1b1a19', brown: '#5a3d2b',
  khaki: '#b9a77c', khaki_dark: '#9c8a62', olive: '#556b3a', olive_dark: '#4a5d33', feldgrau: '#6f7564', midnight: '#1d2744',
};

export const uniforms = {
  /** Slot roles: primary (tunic, cap crown), secondary (trousers), accent (cap band, piping, stripe, chevrons), metal
   * (buttons, braid, buckle, badges), leather (belt, shoes, boots, peak). */
  slots: ['primary', 'secondary', 'accent', 'metal', 'leather'],
  palettes: {
    khaki: { label: 'Khaki', primary: C.khaki, secondary: C.khaki_dark, accent: C.red, metal: C.gold, leather: C.brown },
    olive: { label: 'Olive field', primary: C.olive, secondary: C.olive_dark, accent: C.forest, metal: C.slate, leather: C.black },
    feldgrau: { label: 'Feldgrau', primary: C.feldgrau, secondary: C.charcoal, accent: C.red, metal: C.gold, leather: C.black },
    navy: { label: 'Navy dress', primary: C.midnight, secondary: C.navy, accent: C.gold, metal: C.gold, leather: C.black },
    sand: { label: 'Sand and oxblood', primary: C.sand, secondary: C.sand, accent: C.oxblood, metal: C.gold, leather: C.brown },
    fatigues: { label: 'Fatigues', primary: '#a9c48e', secondary: C.olive_dark, accent: '#a8865a', metal: C.slate, leather: C.black },
    prisoner: { label: 'Prisoner (faded)', primary: '#a9b994', secondary: '#6c7652', accent: '#a99273', metal: C.slate, leather: C.black },
    white: { label: 'White parade', primary: C.white, secondary: C.navy, accent: C.red, metal: C.gold, leather: C.black },
  },
  cuts: {
    cadet: { label: 'Cadet, parade', tunic: 'jacket', collar: 'turndown', trousers: 'slim', feet: 'shoes', cap: 'peaked', gloves: true, belt: 'leather', pockets: 2, buttons: 5, cloth: 'serge', palette: 'khaki', rank: 'sergeant' },
    officer: { label: 'Head of state, white dress', tunic: 'jacket', collar: 'open', trousers: 'slim', feet: 'shoes', cap: 'peaked', gloves: false, belt: 'leather', pockets: 4, buttons: 4, cloth: 'gabardine', palette: 'sand', rank: 'president' },
    general: { label: 'General, dress', tunic: 'jacket', sash: false, collar: 'standing', collarColor: 'metal', trousers: 'slim', stripe: 'accent', feet: 'shoes', cap: 'peaked', gloves: false, belt: 'metal', pockets: 0, buttons: 6, cloth: 'serge', palette: 'navy', rank: 'generalissimo' },
    field: { label: 'Enlisted, field', tunic: 'shirt', collar: 'turndown', trousers: 'bloused', feet: 'boots', cap: 'soft', gloves: true, belt: 'leather', pockets: 2, buttons: 4, cloth: 'drill', palette: 'olive', rank: 'corporal' },
  },
  /** Lowest to highest. Enlisted: chevrons; officers: stars on boards, cuff rings, cap braid; generals: gold boards,
   * big stars, oak leaves; the top three add batons, a sun badge, cords, a sash and (head of state) a breast star. */
  ranks: {
    private: { label: 'Private' },
    corporal: { label: 'Corporal', chevrons: 2 },
    sergeant: { label: 'Sergeant', chevrons: 3, bar: 1 },
    lieutenant: { label: 'Lieutenant', stars: 1, cuff: 1, capBraid: 1 },
    captain: { label: 'Captain', stars: 3, cuff: 1, capBraid: 1 },
    major: { label: 'Major', big: 1, cuff: 2, capBraid: 2 },
    colonel: { label: 'Colonel', big: 3, cuff: 3, capBraid: 2 },
    brigadier: { label: 'Brigadier general', gold: 1, big: 1, cuff: 3, wide: 1, capBraid: 3, leaves: 1 },
    division_general: { label: 'Division general', gold: 1, big: 2, cuff: 3, wide: 1, capBraid: 3, leaves: 1 },
    army_general: { label: 'General of the army', gold: 1, big: 3, cuff: 3, wide: 1, capBraid: 3, leaves: 1 },
    marshal: { label: 'Marshal', gold: 1, batons: 1, cuff: 3, wide: 1, capBraid: 3, leaves: 1, cords: 1 },
    generalissimo: { label: 'Generalissimo', gold: 1, batons: 1, sun: 1, cuff: 4, wide: 1, capBraid: 3, leaves: 1, cords: 1, sash: 1, sashColor: C.red },
    president: { label: 'President-General', gold: 1, sun: 1, cuff: 4, wide: 1, capBraid: 3, leaves: 1, cords: 1, sash: 1, sashColor: C.red, sashStripe: C.white, medal: 1 },
  },

  /** Fatigues (J, 2026-12-21): not service uniforms (no cap, rank or boards), so kept apart from `cuts`; cuts for
   * tailoredOutfit all the same: fig.setOutfit(tailoredOutfit(uniforms.fatigues.fatigues, { colors: uniforms.palettes.fatigues })). */
  fatigues: {
    // the hero's fatigues (J, 2026-12-21): a light green t-shirt tucked into the privates' camo trousers, bloused into mid-calf boots
    fatigues: { label: 'Fatigues (hero)', tunic: 'tee', collar: 'crew', trousers: 'bloused', camo: 'accent', feet: 'boots', cap: 'none', gloves: false, belt: 'leather', pockets: 0, buttons: 0, cloth: 'drill', boards: false, palette: 'fatigues', rank: 'private' },
    // the prisoner's: the same, worn (faded palette). Not yet: tears, the bandaged arm in a sling
    prisoner: { label: 'Prisoner (worn fatigues)', tunic: 'tee', collar: 'crew', trousers: 'bloused', camo: 'accent', feet: 'boots', cap: 'none', gloves: false, belt: 'leather', pockets: 0, buttons: 0, cloth: 'drill', boards: false, palette: 'prisoner', rank: 'private' },
  },
};

