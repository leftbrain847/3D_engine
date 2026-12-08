---
name: agent-brief
description: Write the brief for a background sub-agent working on 3D_engine (realism, anatomy, hair, clothes, bodies), so it starts with the repo's rules, tools and report format. Use before spawning any agent for this repo.
---

# Brief a 3D_engine agent

A sub-agent only knows what the brief says. Fill in this template and keep it under about 60 lines.

```
Goal: <one sentence, the visible result J will judge>.
Done when: <a test that passes and a render that shows it>. Visual target: <what a pass looks like next to a real
photo, and what counts as a fail>.

Repo: 3D_engine (three.js r160, MakeHuman meshes, rest space `frest` in metres, +z forward). Work in your worktree,
commit there, don't push. Start from: <files and functions>. Already ruled out: <what failed, why>.

Rules:
- Public-safe. No real person's likeness, photos, names-as-targets or third-party assets in commits. Facts and
  numbers from papers are fine; code only under MIT/BSD/Apache with attribution in a comment.
- Settings go in config objects (FACE_RENDER, SAG, LAB, ...), not literals. Add a test for each new behaviour.
  Run `npm test` before reporting.
- If you change the face shader, bump its customProgramCacheKey.
- Render with `node .claude/skills/lab-render/render.mjs` (no web server). Look at your renders.
- Don't work around a denied tool call. Report it.
- Label guesses as guesses. Cite the source of every number.

Before calling it final, render one before/after sheet (same view, same lighting) and look at it against the target.

Report (inline, final message, under 25 lines): what changed (file:function), the commit sha, test counts, the
before/after sheet path, known flaws, and what you'd do next. No file-based reports.
```

Also:
- Give overlapping agents disjoint files where you can, and name the shared ones so they edit only their own keys.
- Run independent agents in the background, in parallel, at most 2-3 at once (J's token budget). Don't also do
  their task yourself.
