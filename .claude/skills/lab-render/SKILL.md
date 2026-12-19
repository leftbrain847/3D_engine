---
name: lab-render
description: Render the 3D_engine close-up lab (tools/closeup_lab.html) headlessly to a PNG, with an optional head design, state and load timing, without starting a web server. Use whenever a change to faces, skin, hair, clothes or lighting needs a look, a before/after, or a load-time number.
---

# Render the close-up lab

Local web servers can be refused in cloud sessions, so this script answers every request from the repo through Playwright routing.

```
node .claude/skills/lab-render/render.mjs --out shot.png \
  [--query "cam=face&outfit=none"] [--spec design.json] [--set '{"orbit":30,"light":"portrait"}'] \
  [--size 640] [--time] [--ui]
```

- `--query`: lab URL state (the same keys as `stateQuery` in tools/lab_state.js).
- `--spec`: a head or body design JSON (`{spec}` or a bare spec), applied with `__lab.setSpec`.
- `--set`: state patch through `__lab.set`.
- `--time`: prints the ms until `__lab.ready()`, then the lab's load breakdown (`__lab.phone().load`, src/load_marks.js: ms per span, `ready` and `wait` from the page's own clock). With `--spec`, the design is the first build, so the time is that look's load.
- `--frame N`: pause on motion frame N instead of after 900 ms of play, for a repeatable pose (byte-identical before/after checks).
- `--ui`: keeps the panels, which are hidden by default.
- The lab averages 16 jittered frames while paused, and the script waits for them (slow in SwiftShader). Add `still=off` to `--query` for a quick single frame.

## Rules
- Write output to the scratchpad, never the repo. Renders are not committed.
- Designs of real people stay out of the repo. Pass them by path from the scratchpad.
- For a before/after, render with `git stash` applied, then again with it popped. Compare at the same `--size` and state.
- Swiftshader is software GL. Its timings show what changed, not what a phone will see.
- Look at the PNG yourself (Read the file) before describing it. Send J the image with SendUserFile when it matters.

## Publishing the lab artifact
`node .claude/skills/lab-render/changed.mjs <scratchpad>/lab_manifest.json` lists the lab files that changed since the last publish: everything tools/closeup_lab.js imports, plus designs/heads and designs/looks. Publish exactly those with publish_files, then rerun with `--save`. On a first run with no manifest, every file is listed. Seed the manifest from the artifact's list_files sha256 values instead of republishing everything.
