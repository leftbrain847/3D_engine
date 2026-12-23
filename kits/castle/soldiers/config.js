// The toy soldiers' numbers: how they are baked (tools/castle_soldiers/bake.mjs) and what a game needs to read the result. Metres,
// seconds, +y up, the figure faces +z, its left is +x.
export const CASTLE_SOLDIERS = {
  version: 1,
  fps: 30,
  unit: 1 / 8192,
  /** The engine body whose rig the soldiers move on. */
  body: 'kits/football/assets/players/body.gltf',
  /** Body bones kept (in file order) and the finer ones folded into them: fists are closed, toes are one with the boot. */
  bones: ['Hips', 'Spine', 'Spine1', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'],
  gear: ['prop_r', 'prop_l', 'string', 'arrow'],
  /** Most triangles at each level, gear included (near, middle, far). */
  caps: [1500, 400, 80],
  /** Head, hands and gear against life size: they have to read small. */
  big: { head: 1.13, hand: 1.18, gear: 1.1 },
  /** Darkness of each material as a share of the team colour (255 = the colour itself). */
  tone: { tunic: 248, skirt: 242, fold: 0.55 /* a stitched line's share of the cloth's own tone */, mail: 228, link: 178, device: 255, belt: 115, hose: 218, boot: 155, face: 255, hand: 250, helm: 212, brim: 178, wood: 160, blade: 222, hilt: 140, shield: 212, rim: 172, boss: 200, quiver: 135, fletch: 230, string: 210 },
  /** Ambient occlusion: rays a vertex, how far they look (m), how dark a fully shut-in point gets (1 = black). */
  ao: { rays: 160, reach: 0.45, strength: 0.75, floor: 0.4, shield: 0.78, far: 0.75 },
  /** Lying dead: how far above the ground the lowest point of the body rests (m). */
  rest: 0.004,
};
