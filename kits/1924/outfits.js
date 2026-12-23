// 1924 outfits in sewn clothes (src/garments.js): which garments each wears and what they are made of. Plain data; the
// garments themselves (cut, draped and baked by tools/clothes) are in kits/1924/clothes/, loaded by name.
//
//   const clothes = await readClothes(assets, { path: outfits.clothes, read });
//   await clothes.load(outfits.sets.hero.wear);
//   fig.setOutfit(clothes.outfit({ key: 'hero', ...outfits.sets.hero }), { team });
//
// A set: label, group, wear, looks, marks, and variantOf where only the colours, marks or one small piece differ.

/** Everything's colours, by what it is. The cloth decides the weave and the shine (CLOTHS in src/cloth_weave.js). */
const C = {
  olive: '#6b6e4e', oliveDark: '#626548', tan: '#a8916a', tanDark: '#977f59', navy: '#2b3346', navyDark: '#242b3b', cream: '#ece6d6', white: '#e9e5da', black: '#1b1a1d',
  red: '#8f1f1c', gold: '#b38f45', brass: '#b79a5c', horn: '#4a3526', pearl: '#dcd6c6',
};
const brown = { color: '#6b4a33', cloth: 'leather', wear: 0.7, dirt: 0.35, worn: '#a58460' }, blackLeather = { color: '#2c2622', cloth: 'leather', wear: 0.5, dirt: 0.2, worn: '#6b5c4e' };
const sole = { color: '#33281f', cloth: 'leather', rough: 0.8, wear: 0.4, dirt: 0.5, worn: '#5b4a39' }, lace = { color: '#1f1812', cloth: 'cotton' };
const brass = { color: C.brass, cloth: 'brass' }, horn = { color: C.horn, cloth: 'horn' }, dull = { color: '#6d6a5a', cloth: 'brass' };
const boots = { leather: brown, sole, lace }, blackBoots = { leather: blackLeather, sole, lace };
const wool = (color, o = {}) => ({ color, cloth: 'serge', wear: 0.3, dirt: 0.2, folds: 1.1, ...o });
const beltLook = (leather = brown, metal = brass) => ({ leather, metal });

/** What is painted or sewn on (marks): each draws in its own box of w x h pixels. */
const text = (t, color, share = 0.95, font = '"Courier New", monospace') => (c, w, h) => { c.fillStyle = color; c.font = `700 ${h * share}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h / 2, w); };
const chevrons = (n, color) => (c, w, h) => { c.strokeStyle = color; c.lineWidth = h / (n * 2.6); for (let i = 0; i < n; i++) { const y = (h * (i + 0.45)) / (n + 0.6); c.beginPath(); c.moveTo(w * 0.06, y); c.lineTo(w / 2, y + h * 0.22); c.lineTo(w * 0.94, y); c.stroke(); } };
const ribbons = (rows) => (c, w, h) => rows.forEach((row, r) => row.forEach((stripes, i) => { const W = w / row.length, H = h / rows.length, s = W / stripes.length; stripes.forEach((k, j) => { c.fillStyle = k; c.fillRect(i * W + j * s + 1, r * H + 1, s + 0.5, H - 2); }); }));
const medal = (ribbon, metal) => (c, w, h) => {
  c.fillStyle = ribbon[0]; c.fillRect(w * 0.18, 0, w * 0.64, h * 0.5); c.fillStyle = ribbon[1]; c.fillRect(w * 0.4, 0, w * 0.2, h * 0.5); c.translate(w / 2, h * 0.73); c.fillStyle = metal; c.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = (i % 2 ? 0.2 : 0.46) * w; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); c.fillStyle = '#7a5a22'; c.beginPath(); c.arc(0, 0, w * 0.1, 0, 7); c.fill();
};
const bolt = (color) => (c, w, h) => { c.fillStyle = color; c.beginPath(); [[0.62, 0], [0.2, 0.56], [0.46, 0.56], [0.34, 1], [0.8, 0.4], [0.53, 0.4]].forEach(([x, y]) => c.lineTo(x * w, y * h)); c.fill(); };
/** A cloth band sewn round the upper sleeve (drawn on the sleeve itself, so it bends with it): its colour, its stripes' colour, and what is on it. */
const armband = (cloth, edge, on) => (c, w, h) => {
  c.fillStyle = cloth; c.fillRect(0, 0, w, h); c.fillStyle = edge; c.fillRect(0, h * 0.09, w, h * 0.1); c.fillRect(0, h * 0.81, w, h * 0.1);
  c.save(); c.translate(w / 2 - h * 0.5, h * 0.2); on(c, h, h * 0.6); c.restore();
};
const plainCross = (color) => (c, w, h) => { c.fillStyle = color; c.fillRect(w / 2 - h * 0.15, h * 0.05, h * 0.3, h * 0.9); c.fillRect(w / 2 - h * 0.45, h * 0.35, h * 0.9, h * 0.3); };
const braid = (color, dark = '#6f5423') => (c, w, h) => { // a twisted cord with a loop at each end
  const strand = (x, y, r) => { const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, '#f0d793'); g.addColorStop(0.55, color); g.addColorStop(1, dark); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 0.75, r, 0.7, 0, 7); c.fill(); };
  const r = h * 0.17; for (let x = w * 0.12; x < w * 0.88; x += r * 0.8) strand(x, h / 2, r); for (const s of [0.09, 0.91]) for (let a = 0; a < 6.28; a += 0.5) strand(w * s + Math.cos(a) * h * 0.27, h / 2 + Math.sin(a) * h * 0.27, r * 0.8);
};

/** A soldier's field dress: tunic, breeches and cap of one wool. o: { cloth, dark, metal, boards, leather, officer } */
const field = ({ cloth, dark, metal = dull, board = cloth, leather = brown, band = C.red, dirt = 0.35 }) => ({
  field_tunic: { cloth: wool(cloth, { dirt }), collar: wool(cloth, { inside: 1 }), cuff: wool(cloth, { dirt }), button: metal }, breeches: { cloth: wool(dark, { dirt: dirt * 1.3 }) }, puttees: { cloth: wool(cloth, { cloth: 'knit', dirt: 0.6 }) },
  service_boots: { ...boots, leather }, riding_boots: blackBoots, field_belt: beltLook(leather, brass), officer_belt: beltLook(leather, brass),
  boards: { board: { color: board, cloth: board === cloth ? 'serge' : 'braid' }, board_r: { color: board, cloth: board === cloth ? 'serge' : 'braid' }, button: metal },
  field_cap: { cloth: wool(cloth), metal: brass }, peaked_cap: { cloth: wool(cloth), band: { color: band, cloth: 'felt' }, piping: { color: band, cloth: 'felt' }, peak: { color: '#15120f', cloth: 'patent' }, strap: { color: C.gold, cloth: 'braid' }, metal: brass },
});
const dress = ({ cloth, trousers = cloth, facing, board = C.gold, metal = brass }) => ({
  dress_tunic: { cloth: { color: cloth, cloth: 'gabardine', wear: 0.1 }, collar: { color: facing, cloth: 'serge', inside: 1 }, cuff: { color: facing, cloth: 'serge' }, button: metal }, dress_trousers: { cloth: { color: trousers, cloth: 'gabardine', wear: 0.1 } }, service_shoes: blackBoots, socks: { cloth: { color: '#26242a', cloth: 'knit' } },
  boards: { board: { color: board, cloth: 'braid' }, board_r: { color: board, cloth: 'braid' }, button: metal }, sash: { silk: { color: C.red, cloth: 'silk' }, fringe: { color: C.gold, cloth: 'braid' } },
  peaked_cap: { cloth: { color: cloth, cloth: 'gabardine' }, band: { color: facing, cloth: 'felt' }, piping: { color: facing, cloth: 'felt' }, peak: { color: '#15120f', cloth: 'patent' }, strap: { color: C.gold, cloth: 'braid' }, metal: brass },
});
const RANKER = ['field_tunic', 'breeches', 'service_boots', 'puttees', 'field_belt', 'boards', 'field_cap'], OFFICER = ['field_tunic', 'breeches', 'riding_boots', 'officer_belt', 'boards', 'peaked_cap'], DRESS = ['dress_tunic', 'dress_trousers', 'service_shoes', 'socks', 'boards', 'peaked_cap'];
const linen = (color, o = {}) => ({ color, cloth: 'cotton', wear: 0.15, dirt: 0.08, ...o });
const checks = { color: C.white, color2: '#4a5262', cloth: 'cotton', pattern: 'check', patternScale: 0.016 }, pearl = { color: C.pearl, cloth: 'horn' };
const table = { dress_shirt: { cloth: linen(C.white), button: pearl }, vest_shirt: { cloth: linen(C.white), button: pearl }, dress_trousers: { cloth: wool(C.black, { dirt: 0.05 }) }, service_shoes: blackBoots, socks: { cloth: { color: '#26242a', cloth: 'knit' } }, waistcoat: { cloth: wool(C.black, { dirt: 0 }), button: { color: '#15130f', cloth: 'horn' } }, apron: { cloth: linen(C.white) }, apron_tie: { cloth: linen(C.white) }, bow_tie: { cloth: { color: '#17151a', cloth: 'silk' } }, necktie: { cloth: { color: '#5a2024', cloth: 'silk' } } };
const cook = { chef_jacket: { cloth: linen(C.white), collar: linen(C.white), cuff: linen(C.white), button: pearl }, dress_trousers: { cloth: checks }, service_shoes: blackBoots, socks: { cloth: { color: '#26242a', cloth: 'knit' } }, toque: { cloth: linen(C.white) }, kerchief: { cloth: { color: '#a63a2e', cloth: 'cotton' } } };
const work = ({ shirt, trousers, dirt = 0.4 }) => ({
  work_shirt: { cloth: { color: shirt, cloth: 'cotton', wear: 0.5, dirt, folds: 1.25 }, button: horn }, work_trousers: { cloth: { color: trousers, cloth: 'canvas', wear: 0.6, dirt: dirt * 1.1, folds: 1.25 } }, work_boots: boots,
  work_belt: { leather: { color: '#4a3021', cloth: 'leather', worn: '#87613f' }, metal: brass, loop: { color: trousers, cloth: 'canvas', wear: 0.6 } }, field_cap: { cloth: { color: trousers, cloth: 'canvas', wear: 0.6, dirt }, metal: horn },
});
/** The hero's fatigues: a light green undershirt and jungle camouflage, which nobody on the base wears. */
const camo = { color: '#53563a', color2: '#6e5c40', cloth: 'canvas', pattern: 'camo', patternScale: 0.105, wear: 0.4, dirt: 0.35, folds: 1.2 };
const fatigues = {
  fatigue_tee: { cloth: { color: '#7f8c69', cloth: 'cotton', wear: 0.4, dirt: 0.4, folds: 1.3 }, collar: { color: '#77845f', cloth: 'knit', inside: 1, dirt: 0.3 } }, fatigue_trousers: { cloth: camo, button: { color: '#3c3a28', cloth: 'horn' } }, field_boots: { leather: { ...blackLeather, wear: 0.75, dirt: 0.5 }, sole, lace },
  fatigue_belt: { leather: { color: '#3b4029', cloth: 'canvas', wear: 0.25, worn: '#5a6044' }, metal: dull, loop: camo },
};
const prison = { color: '#a3946f', color2: '#3f434a', cloth: 'canvas', pattern: 'bands', patternScale: 0.09, patternWidth: 0.42, fade: 0.3, wear: 0.85, dirt: 0.95, folds: 1.25, worn: '#bcae8a' };
const suit = (jacket, trousers, tie, cloth) => ({ ...table, jacket_shirt: { cloth: linen(C.white), button: pearl }, suit_jacket: { cloth: { color: jacket, cloth, wear: 0.25, dirt: 0.12 }, button: horn }, dress_trousers: { cloth: { color: trousers, cloth, wear: 0.3, dirt: 0.15 } }, necktie: { cloth: { color: tie, cloth: 'silk' } }, service_shoes: boots });
const frock = (cloth, trim) => ({ day_dress: { cloth: { cloth: 'cotton', wear: 0.2, dirt: 0.08, ...cloth }, button: pearl, collar: linen(C.white), cuff: linen(C.white) }, dress_sash: { cloth: linen(trim) }, service_shoes: boots });
const blanket = (color, color2) => ({ cloth: { color, color2, cloth: 'canvas', pattern: 'bands', patternScale: 0.16, patternWidth: 0.22, wear: 0.4, dirt: 0.3 } });
const WORK = ['work_shirt', 'work_trousers', 'work_boots', 'work_belt'];
const medals = [
  { garment: 'dress_tunic', piece: 'frontL', at: [0.105, -0.245], size: [0.034, 0.066], draw: medal(['#7a1f24', '#e6dcc0'], '#c9a250'), metal: 0.5, raise: 0.0014 },
  { garment: 'dress_tunic', piece: 'frontL', at: [0.143, -0.245], size: [0.034, 0.066], draw: medal(['#23406b', '#d8c48c'], '#b9bcc0'), metal: 0.5, raise: 0.0014 },
  { garment: 'dress_tunic', piece: 'frontL', at: [0.124, -0.18], size: [0.08, 0.03], draw: ribbons([[['#7a1f24', '#e6dcc0', '#7a1f24'], ['#2f5a3a', '#d8c48c'], ['#23406b', '#e6dcc0', '#23406b']], [['#d8c48c', '#7a1f24'], ['#e6dcc0', '#23406b', '#e6dcc0'], ['#7a1f24', '#2f5a3a']]]), raise: 0.0012 },
];
const sleeves = (draw, at, size, o = {}) => ['sleeveL', 'sleeveR'].map((piece) => ({ garment: o.garment || 'field_tunic', piece, at, size, draw, raise: 0.0009, ...o }));

export const outfits = {
  /** The folder of the garments, for readClothes. */
  clothes: new URL('./clothes/', import.meta.url).href,
  sets: {
    hero: { label: 'Hero, fatigues', group: 'Leads', wear: ['fatigue_tee', 'fatigue_trousers', 'field_boots', 'fatigue_belt'], looks: fatigues },
    workman: { label: 'Workman', group: 'Town', wear: WORK, looks: work({ shirt: '#8fa3ad', trousers: '#7d6a4c' }) },
    prisoner: {
      label: 'Prisoner, faded stripes', group: 'Leads', wear: ['prison_smock', 'prison_trousers', 'prison_shoes'],
      looks: { prison_smock: { cloth: prison }, prison_trousers: { cloth: prison }, prison_shoes: { leather: { ...brown, color: '#4a3a2e', dirt: 0.8 }, sole } },
      marks: [
        { garment: 'prison_smock', piece: 'frontL', at: [0.12, -0.25], size: [0.13, 0.05], draw: text('4127', '#14110e'), fade: 0.25 },
        { garment: 'prison_smock', piece: 'back', at: [0, -0.2], size: [0.26, 0.1], draw: text('4127', '#14110e'), fade: 0.25 },
      ],
    },
    // ---- the army ----
    private: { label: 'Private, field dress', group: 'Army', wear: RANKER, looks: field({ cloth: C.olive, dark: C.oliveDark }) },
    sergeant: { label: 'Sergeant, field dress', group: 'Army', variantOf: 'private', wear: RANKER, looks: field({ cloth: C.tan, dark: C.tanDark }), marks: sleeves(chevrons(3, '#3d140d'), [0, -0.17], [0.11, 0.12]) },
    lieutenant: { label: 'Lieutenant, riding boots', group: 'Army', wear: OFFICER, looks: field({ cloth: C.olive, dark: C.oliveDark, metal: brass, board: C.red, dirt: 0.12 }) },
    colonel: { label: 'Colonel, navy', group: 'Army', variantOf: 'lieutenant', wear: OFFICER, looks: field({ cloth: C.navy, dark: C.navyDark, metal: brass, board: C.gold, leather: blackLeather, dirt: 0.06 }), marks: [{ garment: 'field_tunic', piece: 'frontL', at: [0.118, -0.185], size: [0.08, 0.026], draw: ribbons([[['#7a1f24', '#e6dcc0', '#7a1f24'], ['#2f5a3a', '#d8c48c'], ['#23406b', '#e6dcc0']]]), raise: 0.0012 }] },
    general: { label: 'General, dress whites and sash', group: 'Army', wear: [...DRESS, 'sash'], looks: dress({ cloth: C.cream, facing: C.red }), marks: medals },
    general_cape: { label: 'General, sash and cape', group: 'Army', wear: ['dress_tunic', 'dress_trousers', 'service_shoes', 'socks', 'sash', 'cape', 'clasp'], looks: { ...dress({ cloth: C.cream, facing: C.red }), clasp: { cord: { color: C.gold, cloth: 'braid' }, metal: brass }, cape: { cloth: { color: '#262c40', color2: C.red, cloth: 'serge', wear: 0.1 } } }, marks: medals },
    military_police: { label: 'Military policeman, dark blue armband', group: 'Army', variantOf: 'private', wear: RANKER, looks: { ...field({ cloth: C.tan, dark: C.tanDark, leather: { ...brown, color: '#d9d2c2', worn: '#f1ece0', dirt: 0.2 } }), service_boots: boots }, marks: [{ garment: 'field_tunic', piece: 'sleeveL', at: [0, -0.18], size: [0.37, 0.1], draw: armband('#22304d', '#d9d2c2', text('PM', '#e6dfcc', 0.95, 'Georgia, serif')), px: [740, 200], raise: 0.0012 }] },
    medic: { label: 'Medic, white armband with a green cross', group: 'Army', variantOf: 'private', wear: RANKER, looks: field({ cloth: C.olive, dark: C.oliveDark }), marks: [{ garment: 'field_tunic', piece: 'sleeveL', at: [0, -0.18], size: [0.37, 0.1], draw: armband('#e4ded0', '#d3ccba', plainCross('#2f6b45')), px: [740, 200], raise: 0.0012 }] },
    telegraph_operator: { label: 'Telegraph operator', group: 'Army', variantOf: 'private', wear: ['field_tunic', 'breeches', 'service_boots', 'puttees', 'officer_belt', 'boards', 'field_cap'], looks: field({ cloth: '#5c6470', dark: '#4e5560', metal: brass, dirt: 0.08 }), marks: sleeves(bolt('#c9a250'), [0, -0.17], [0.06, 0.08]) },
    cavalry_officer: { label: 'Cavalry officer', group: 'Army', variantOf: 'lieutenant', wear: OFFICER, looks: { ...field({ cloth: '#3f4a3c', dark: '#b7a37c', metal: brass, board: C.gold, band: '#c0a052', dirt: 0.15 }), breeches: { cloth: { color: '#b7a37c', cloth: 'gabardine', wear: 0.3, dirt: 0.3 } } } },
    bandsman: { label: 'Bandsman', group: 'Army', variantOf: 'general', wear: DRESS, looks: dress({ cloth: '#7d1f22', trousers: C.navy, facing: C.navy }), marks: ['frontL', 'frontR'].flatMap((piece) => [-0.16, -0.24, -0.32, -0.4].map((y) => ({ garment: 'dress_tunic', piece, at: [piece === 'frontL' ? 0.075 : -0.075, y], size: [0.125, 0.03], draw: braid('#c9a250'), metal: 0.3, raise: 0.0024 }))) },
    // ---- the kitchen and the table ----
    chef: { label: 'Chef, toque and kerchief', group: 'Kitchen and table', wear: ['chef_jacket', 'dress_trousers', 'service_shoes', 'socks', 'kerchief', 'toque'], looks: cook },
    line_cook: { label: 'Line cook, shirt sleeves and apron', group: 'Kitchen and table', wear: ['dress_shirt', 'dress_trousers', 'service_shoes', 'socks', 'apron', 'apron_tie', 'kerchief'], looks: { ...table, dress_trousers: { cloth: checks }, kerchief: { cloth: { color: '#3d5a78', cloth: 'cotton' } } } },
    waiter: { label: 'Waiter, waistcoat and bow tie', group: 'Kitchen and table', wear: ['vest_shirt', 'waistcoat', 'dress_trousers', 'service_shoes', 'socks', 'bow_tie'], looks: table },
    bus_boy: { label: 'Bus boy, black apron', group: 'Kitchen and table', variantOf: 'line_cook', wear: ['dress_shirt', 'dress_trousers', 'service_shoes', 'socks', 'apron', 'apron_tie', 'bow_tie'], looks: { ...table, apron: { cloth: linen('#23211f') }, apron_tie: { cloth: linen('#23211f') } } },
    // ---- the town ----
    priest: { label: 'Priest, cassock', group: 'Town', wear: ['cassock', 'fascia', 'service_shoes', 'socks'], looks: { fascia: { cloth: { color: '#17161a', cloth: 'silk' } }, cassock: { cloth: wool('#201f23', { dirt: 0.05 }), button: { color: '#141216', cloth: 'silk' }, collar: { color: '#e9e4d8', cloth: 'linen' }, cuff: wool('#201f23') }, service_shoes: blackBoots, socks: { cloth: { color: '#26242a', cloth: 'knit' } } } },
    suit: { label: 'Townsman, linen suit', group: 'Town', wear: ['jacket_shirt', 'suit_jacket', 'dress_trousers', 'service_shoes', 'socks', 'necktie'], looks: suit('#b9ab8d', '#b0a284', '#5a2024', 'linen') },
    suit_dark: { label: 'Businessman, dark wool suit', group: 'Town', variantOf: 'suit', wear: ['jacket_shirt', 'suit_jacket', 'dress_trousers', 'service_shoes', 'socks', 'bow_tie'], looks: { ...suit('#34343c', '#34343c', '#17151a', 'serge'), service_shoes: blackBoots } },
    day_dress: { label: 'Townswoman, day dress', group: 'Town', body: 'woman', wear: ['day_dress', 'dress_sash', 'service_shoes'], looks: frock({ color: '#7d93a6' }, '#e9e5da') },
    day_dress_striped: { label: 'Shopkeeper, striped dress', group: 'Town', body: 'woman', variantOf: 'day_dress', wear: ['day_dress', 'dress_sash', 'service_shoes'], looks: frock({ color: '#e2d8c4', color2: '#a8493c', pattern: 'stripes', patternScale: 0.022, patternWidth: 0.3 }, '#a8493c') },
    poncho: { label: 'Farmhand, poncho', group: 'Town', wear: [...WORK, 'poncho'], looks: { ...work({ shirt: '#a39372', trousers: '#8b8068', dirt: 0.7 }), poncho: blanket('#7a2f28', '#c9a45c') } },
    poncho_grey: { label: 'Muleteer, grey poncho', group: 'Town', variantOf: 'poncho', wear: [...WORK, 'poncho'], looks: { ...work({ shirt: '#8d816a', trousers: '#5a4d3e', dirt: 0.9 }), poncho: blanket('#6d6a62', '#d3c8ae') } },
    clerk: { label: 'Clerk, waistcoat and tie', group: 'Town', variantOf: 'waiter', wear: ['vest_shirt', 'waistcoat', 'dress_trousers', 'service_shoes', 'socks', 'necktie'], looks: { ...table, waistcoat: { cloth: wool('#6a5a48'), button: horn }, dress_trousers: { cloth: wool('#54483a') }, service_shoes: boots } },
    mechanic: { label: 'Mechanic', group: 'Town', variantOf: 'workman', wear: [...WORK, 'field_cap'], looks: work({ shirt: '#5b6a78', trousers: '#44505c', dirt: 1.1 }) },
  },
};
