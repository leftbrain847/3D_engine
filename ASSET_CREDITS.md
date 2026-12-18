# Asset credits

Game assets in `src/` shown in the asset lab (`tools/asset_lab.html`). Each row says where an asset came from and its
licence. "Made here" means procedural geometry and textures written in this repo, no outside files.

| Asset | Module | Source | Licence |
|---|---|---|---|
| Stepping stone | `src/stepping_stone.js` | Made here: procedural geometry and a seeded 128 px canvas texture | CC0 |
| Carved boomerang | `src/boomerang.js` | Made here: procedural lofted aerofoil geometry, canvas grain and paint textures, smear disc | CC0 |
| Liquid system: lava preset (crust plates, molten cracks, edge glow) and water preset (ripple normal, broken foam lines, fresnel reflection, depth darkening, wet rim) | src/liquid.js | Made here; ported from tomb_run's port of world_builder web/town.js (env maps incl. the water env colours, noise), shader and Worley noise written here | CC0 |
| Dust motes and embers | `src/motes.js` | Made here: procedural shader points (per-particle seeded attributes, soft falloff in the fragment shader, no textures or image files) | CC0 |
| Whip anchor and rope | `src/whip_rope.js` | Made here: procedural iron ring, chain, stone corbel and lintel geometry, fresnel rim glint patch, braided rope tube with a tiny seeded canvas texture | CC0 |
| Gems: topaz, emerald, sapphire, diamond, ruby shard, pearl (cuts, fake-refraction shader, star sparkle, halo) | `src/gems.js` | Made here: procedural cut geometry, shader, 64 x 32 env and sprite textures as generated data | CC0 |
| Flame: burst jet, wall torch, brazier | `src/flame.js` | Made here: lathe teardrop geometry, shader flicker and 3D value noise, analytic glow (no textures or image files); sparks reuse `src/motes.js` embers; look lifted from tomb_run's jet and torch code | CC0 |
| Goal relic: ruby and golden idol on a carved stepped pedestal, light shaft, halo | `src/relic.js` | Made here: procedural briolette, idol and pedestal geometry, seeded 128 x 256 canvas stone/glyph atlas, shaft shader, halo as generated data; gem shader from `src/gems.js` | CC0 |
