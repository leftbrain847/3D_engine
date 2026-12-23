// Rooms of the 1920s: floors, walls and ceilings (textures drawn by tools/surfaces/make_surfaces.py, so there is nothing to credit) and the finishes that
// go together, for src/room_shell.js and src/room_light.js. Opt-in (about 1.1 MB): node scripts/vendor.mjs ../game --kits=1924,street_1924
export const ROOM_SURFACES = {
  url: new URL('./assets/', import.meta.url).href, maps: ['c', 'n', 'r'], file: (name, map) => `${name}_${map}.webp`,
  metres: { parquet: 1.12, boards_oak: 1.5, boards_dark: 1.5, boards_worn: 1.7, tile_star: 0.8, tile_petal: 0.8, tile_checker: 1.8, terracotta: 1.3, flagstone: 2.4, plaster: 3.2, wallpaper: 1.2, mahogany: 1.1, painted_wood: 1.4, tin_ceiling: 1.2, marble: 2.6, tiles_white: 1.2 }, // one tile of the picture
  relief: { plaster: 0.5, wallpaper: 0.45, painted_wood: 0.5, mahogany: 0.5, parquet: 0.8 }, anisotropy: 8,
};
const S = (tex, color = '#ffffff', o = {}) => ({ tex, color, ...o });
/** A room's finishes: slot -> { tex, color, rough? (times the picture's), metal?, turn? }. What isn't named here comes from `base`. */
export const ROOM_FINISHES = {
  base: { wall: S('plaster', '#e9dcc4'), panel: S('mahogany'), trim: S('mahogany'), cornice: S('plaster', '#f0e8d8'), floor: S('boards_oak'), ceiling: S('plaster', '#f3ece0'), beam: S('boards_oak', '#8d6a4e'), reveal: S('plaster', '#efe5d2'), frame: S('painted_wood', '#e9e2d0'), leaf: S('mahogany'), metal: { color: '#b08d4a', rough: 0.34, metal: 1 }, curtain: { color: '#6b1f22', rough: 0.95 }, glass: { glass: true } },
  dining: { wall: S('wallpaper', '#c98a80'), panel: S('painted_wood', '#efe6d4'), trim: S('painted_wood', '#efe6d4'), cornice: S('painted_wood', '#f3ecdc'), floor: S('parquet'), ceiling: S('plaster', '#f6efe2'), beam: S('painted_wood', '#f1e9d9'), frame: S('painted_wood', '#efe6d4'), curtain: { color: '#7a1f2c', rough: 0.9 } },
  quarters: { wall: S('wallpaper', '#6f8f9a'), panel: S('painted_wood', '#e7dcc4'), trim: S('painted_wood', '#e7dcc4'), cornice: S('painted_wood', '#efe6d2'), floor: S('boards_dark'), curtain: { color: '#54202a', rough: 0.9 } },
  kitchen: { wall: S('plaster', '#f0e6cf'), panel: S('tiles_white'), trim: S('painted_wood', '#9ab3b1'), cornice: S('plaster', '#f0e6cf'), floor: S('terracotta'), ceiling: S('plaster', '#efe6d4'), beam: S('boards_oak', '#9a7a5c'), frame: S('painted_wood', '#9ab3b1'), leaf: S('painted_wood', '#9ab3b1') },
  hall: { wall: S('plaster', '#e8cfa4'), panel: S('mahogany'), trim: S('mahogany'), floor: S('tile_star'), cornice: S('painted_wood', '#f3ead6') },
  tribunal: { wall: S('plaster', '#dcc9a2'), floor: S('tile_checker'), panel: S('mahogany'), trim: S('mahogany'), beam: S('mahogany', '#e8c8a8'), curtain: { color: '#6b1a20', rough: 0.9 } },
  jail: { wall: S('plaster', '#b9ab8c', { rough: 1.05 }), panel: S('painted_wood', '#5d6d5a'), trim: S('painted_wood', '#4a5648'), floor: S('flagstone'), ceiling: S('plaster', '#cbbfa6'), frame: S('painted_wood', '#4a4a44'), leaf: S('painted_wood', '#4a5648'), metal: { color: '#4b4a48', rough: 0.55, metal: 0.9 } },
  barracks: { wall: S('plaster', '#cdb98e'), panel: S('painted_wood', '#6d7354'), trim: S('painted_wood', '#565c42'), floor: S('boards_worn'), frame: S('painted_wood', '#e2d9c2'), beam: S('boards_worn', '#a5927a'), metal: { color: '#5a5852', rough: 0.5, metal: 0.9 } },
  telegraph: { wall: S('plaster', '#cdd0ae'), panel: S('painted_wood', '#566443'), trim: S('painted_wood', '#48553a'), floor: S('tile_petal'), ceiling: S('tin_ceiling', '#e9e2cc'), frame: S('painted_wood', '#48553a'), curtain: { color: '#8a7540', rough: 0.95 } },
  saloon: { wall: S('wallpaper', '#8c3038'), panel: S('mahogany'), trim: S('mahogany'), floor: S('boards_dark'), ceiling: S('tin_ceiling', '#c9a56a'), curtain: { color: '#274536', rough: 0.9 } },
};
/** The finishes of a room by name, with the base's for what it leaves out. */
export const finishesFor = (name) => ({ ...ROOM_FINISHES.base, ...(ROOM_FINISHES[name] ?? {}) });
/** Every surface some rooms need, for a loader. */
export const surfacesFor = (...names) => [...new Set(names.flatMap((n) => Object.values(finishesFor(n)).map((f) => f.tex).filter(Boolean)))];

/** A material for one finish. maps: { c, n, r } textures of its surface (or null: the plain colour). */
export function roomMaterial(THREE, finish, maps = null, C = ROOM_SURFACES) {
  if (finish.glass) return new THREE.MeshStandardMaterial({ color: '#dfe8ea', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false });
  const m = new THREE.MeshStandardMaterial({ color: finish.color, roughness: finish.rough ?? (maps ? 1 : 0.8), metalness: finish.metal ?? 0 }); m.name = `room_${finish.tex ?? 'plain'}`;
  if (maps) { m.map = maps.c; m.normalMap = maps.n; m.roughnessMap = maps.r; m.aoMap = maps.r; const k = C.relief[finish.tex] ?? 1; m.normalScale.set(k, k); } return m;
}
/** Prepare a decoded picture as a texture of a surface: tiles every so many metres. */
export function surfaceTexture(THREE, image, name, map, C = ROOM_SURFACES) { const t = new THREE.Texture(image), r = 1 / (C.metres[name] ?? 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, r); t.anisotropy = C.anisotropy; if (map === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

export const rooms1920sKit = { name: 'rooms_1920s', surfaces: ROOM_SURFACES, finishes: ROOM_FINISHES };
export default rooms1920sKit;
