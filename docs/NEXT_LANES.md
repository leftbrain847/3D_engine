# Next lanes (queued by J, 2026-12-21; not started)

Work for a future away run. Each lane builds in 3D_engine, records each capability in docs/CATALOG.md, and is pushed to games by re-vendoring (fleet-sweep).

## Shared game UI kit
J wants the game UI that every game rebuilds in one place, so games pull from it and receive updates from it.
- [ ] A `ui` kit in 3D_engine (or a repo of its own: decide at the start of the lane) with all settings in config objects, so each game restyles without forking.
- [ ] Controls: the flick pad, stick and camera button (engine since 0.0.06: flick_pad.js, pad_draw.js, control_places.js) plus touch routing by where a touch starts (J, 2026-12-21: a touch belongs to the control it starts on; only touches that start on no control go to the camera).
- [ ] Minimap (from undercover src/render/minimap.js).
- [ ] HUD and log lines (undercover src/render/hud.js; football_game's HUD).
- [ ] Pause sheet (undercover src/render/pause.js; football_game's).
- [ ] Re-vendor into undercover and football_game; delete their local copies.
- [ ] Consider merging with the shared text and type idea (approved texts, typography) when it starts.

## Engine-first cleanup (from undercover, 2026-12-21)
Reusable 3D pieces still local in undercover:
- [ ] Far-away people and outfits the engine lacks: replace undercover's people3d.js stand-ins with the engine's stand-ins and add the missing outfits to the engine.
- [ ] Jeep and truck: engine vehicle meshes live only in the 16 MB street_1924 kit; give vehicles a small kit of their own and vendor it.
- [ ] Exit marker and the merge-everything geometry helper (undercover exit_marker.js, geo.js) as engine pieces.
- [ ] Town spec objects with a height (y), so wall-top barbed wire is placed by the engine, not drawn by the game.
