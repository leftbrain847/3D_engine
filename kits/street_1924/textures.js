// The street kit's surfaces and sky: Poly Haven CC0 PBR textures (diff, nor, arm at 1k; phone copies in s/ at 512 px)
// and the kloofendal partly-cloudy sky (HDRI, 1k), moved from world_builder (public/street/tex, hdri). Paths plus one
// material builder; the game passes THREE and its texture loader.
//
//   const brick = await streetMaterial(THREE, 'red_brick_03', { texture: textureUrl, phone: PHONE, repeat: [4, 2] });
//   const sky = STREET_TEXTURES.sky;   // an .hdr: load with three's RGBELoader, then PMREM for scene.environment

export const STREET_TEXTURES = {
  base: new URL('./assets/tex/', import.meta.url).href,
  sky: new URL('./assets/hdri/sky.hdr', import.meta.url).href,
  maps: ['diff', 'nor', 'arm'], // colour, OpenGL normal, AO/roughness/metal packed (r, g, b)
  // what each surface is for in a 1924 town (any use is fine)
  surfaces: {
    brick_pavement_02: 'brick street', concrete_floor_02: 'concrete floor', brushed_concrete: 'sidewalk',
    red_brick_03: 'brick wall', brick_wall_001: 'old brick wall', painted_plaster_wall: 'plaster wall',
    distressed_painted_planks: 'painted boards', blue_painted_planks: 'blue boards', worn_planks: 'boardwalk',
    old_planks_02: 'barn boards', dirt: 'dirt road', rusty_metal_02: 'rusty sheet metal',
  },
};

/** Drawn for this kit by tools/surfaces/make_ground.py, in ground/, in the phone size only (nothing to credit): what each is for. */
export const DRAWN_SURFACES = { earth: 'packed earth', grass: 'grass', cobbles: 'cobbled street', stone_slabs: 'stone sidewalk', stucco_old: 'old stucco over brick' };

/** { diff, nor, arm } paths of a surface (the phone copies when phone is true). */
export function streetTexturePaths(name, { phone = false, T = STREET_TEXTURES } = {}) {
  if (DRAWN_SURFACES[name]) return Object.fromEntries(T.maps.map((m) => [m, new URL(`./ground/${name}/${m}.jpg`, import.meta.url).href]));
  if (!T.surfaces[name]) throw new Error(`street_1924: no surface '${name}' (have ${Object.keys(T.surfaces).join(', ')})`);
  return Object.fromEntries(T.maps.map((m) => [m, `${T.base}${name}/${phone ? 's/' : ''}${m}.jpg`]));
}

/** A MeshStandardMaterial for a surface; texture(url) -> Promise<THREE.Texture>. repeat: [u, v] tiles. */
export async function streetMaterial(THREE, name, { texture, phone = false, repeat = [1, 1], T = STREET_TEXTURES } = {}) {
  const p = streetTexturePaths(name, { phone, T });
  const [diff, nor, arm] = await Promise.all(T.maps.map((m) => texture(p[m])));
  for (const t of [diff, nor, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  diff.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: diff, normalMap: nor, aoMap: arm, roughnessMap: arm, metalnessMap: arm, metalness: 1, roughness: 1, name: `street_${name}` });
}
