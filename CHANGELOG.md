# Changelog

## 0.2.0 (2026-12-01)

Performance and safety fixes from an independent review. Every public API is backward compatible; new options and
exports are additive.

### Performance
- **nav:** `step()` finds neighbours with a uniform spatial hash (cell = avoid reach) instead of checking every pair
  twice. Results are bit-for-bit those of v0.1 (tested against a frozen copy on seeded crowds). No per-step
  allocation once the buffers have grown. 500 agents: about 11 ms to 1.2 ms per step. Knobs: `NAV_GRID`.
- **vehicles:** building rects are boxed and filed in a coarse grid once per obstacles array (`prepareObstacles`,
  cached and re-checked each step, so edits are picked up). Scratch boxes replace per-object allocations, and far
  objects are rejected before any box is built. Behaviour is bit-for-bit v0.1's. 40 vehicles among 200 buildings:
  about 1.9 ms to 0.36 ms per step. Knobs: `VEHICLES.obstacleGrid`.
- **towns:** the LOD culls by instance count (shown instances packed first, `im.count` set) instead of zero-scale
  matrices, so hidden buildings cost no GPU work. Meshes are rewritten only when their shown set changes, and the
  pass waits until the focus moves `TOWN.lod.refocus` m (`update(focus, true)` forces it). Bounding spheres follow
  the count.

### Fixes
- **dispose:** `buildInterior()` and `buildBuilding()` results gain `dispose()`; `buildTown().dispose()` also frees
  InstancedMesh buffers and its building templates; `releaseScene()` frees InstancedMeshes. Builders free the
  materials they create for one build (the interior's fallback grey) but never the game's or the shared caches.

### Vendoring
- `scripts/vendor.mjs` writes a sha256 manifest of every vendored file into VERSION.json (plus the branch), reads
  package.json with fs, and refuses to vendor from a branch other than main (`--allow-branch`) or a dirty tree
  (`--allow-dirty`).
- `scripts/check_vendor.mjs <game repo>` verifies a vendored copy against its manifest; it is copied into the
  vendored folder so a game's tests can call `checkVendor()`.
- Copies vendored before 0.2.0 have no manifest: re-vendor.

### Tools
- `tools/bench_nav.mjs` and `tools/bench_vehicles.mjs` print ms per step, v0.1 against now.

## 0.1.0
- First release: budgets, look, cameras, picking, nav, verbs, interiors, vehicles, ladders, specs, buildings, towns.
