// 1924 outfits in sewn clothes (src/garments.js): which garments each wears and what they are made of. Plain data; the
// garments themselves (cut, draped and baked by tools/clothes) are in kits/1924/clothes/, loaded by name.
//
//   const clothes = await readClothes(assets, { path: outfits.clothes, read });
//   await clothes.load(outfits.sets.hero.wear);
//   fig.setOutfit(clothes.outfit({ key: 'hero', ...outfits.sets.hero }), { team });

const brown = { color: '#6b4a33', cloth: 'leather', wear: 0.7, dirt: 0.35, worn: '#a58460' };
const sole = { color: '#33281f', cloth: 'leather', rough: 0.8, wear: 0.4, dirt: 0.5, worn: '#5b4a39' }, lace = { color: '#1f1812', cloth: 'cotton' };
const brass = { color: '#b79a5c', cloth: 'brass' }, horn = { color: '#4a3526', cloth: 'horn' };

/** A number stencilled on in worn black paint. */
const stencil = (text) => (c, w, h) => { c.fillStyle = '#26221d'; c.font = `700 ${h * 0.95}px "Courier New", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2, w); };
const prison = { color: '#b5a98b', color2: '#6d7484', cloth: 'canvas', pattern: 'bands', patternScale: 0.13, patternWidth: 0.5, fade: 0.45, wear: 0.8, dirt: 0.8, worn: '#c9bfa6' };

export const outfits = {
  /** The folder of the garments, for readClothes. */
  clothes: new URL('./clothes/', import.meta.url).href,
  sets: {
    hero: {
      label: 'Hero, work clothes', wear: ['work_shirt', 'work_trousers', 'work_boots', 'work_belt'],
      looks: {
        work_shirt: { cloth: { color: '#8fa3ad', cloth: 'cotton', wear: 0.5, dirt: 0.35 }, button: horn },
        work_trousers: { cloth: { color: '#7d6a4c', cloth: 'canvas', wear: 0.6, dirt: 0.4 } },
        work_boots: { leather: brown, sole, lace },
        work_belt: { leather: { color: '#4a3021', cloth: 'leather', worn: '#87613f' }, metal: brass, loop: { color: '#7d6a4c', cloth: 'canvas', wear: 0.6 } },
      },
    },
    prisoner: {
      label: 'Prisoner, faded stripes', wear: ['prison_smock', 'prison_trousers', 'prison_shoes'],
      looks: { prison_smock: { cloth: prison }, prison_trousers: { cloth: prison }, prison_shoes: { leather: { ...brown, color: '#4a3a2e', dirt: 0.8 }, sole } },
      marks: [
        { garment: 'prison_smock', piece: 'frontL', at: [0.12, -0.25], size: [0.13, 0.05], draw: stencil('4127'), fade: 0.7 },
        { garment: 'prison_smock', piece: 'back', at: [0, -0.2], size: [0.26, 0.1], draw: stencil('4127'), fade: 0.7 },
      ],
    },
  },
};
