---
name: merge-agent-work
description: Bring a finished sub-agent's commit from its worktree branch into the session branch for 3D_engine, resolving the usual face_render.js / skin_sag.js conflicts, re-testing and rendering a comparison. Use when a background agent reports work to merge.
---

# Merge a sub-agent's work

1. **Read the report, then the diff.** `git log --oneline main..<agent-branch>` and `git diff main...<agent-branch> --stat`. Check the claims against the code. Reject anything that commits a real person's likeness, a photo, or third-party data or code that isn't permissively licensed.
2. **Cherry-pick** onto the session branch: `git cherry-pick <sha>` (no `-q`; this git doesn't take it).
3. **Conflicts.** Several agents edit the same config objects (`FACE_RENDER`, `SAG`):
   - Keep both sides' new keys and blocks. When both changed the same number, take the one the later merge was tuned against, and say which.
   - If any shader text changed, bump the face material's `customProgramCacheKey` (`face-N`) once per merge. Otherwise three.js reuses a stale program.
   - Remove duplicate effects that stack (two hood folds once closed the eye; tests/eye_socket.test.mjs caught it).
4. **Test.** Run `npm test`. Every agent's new tests must pass alongside the others.
5. **Look.** Use the lab-render skill for a before/after at the same state. Read the images. A lower metric with a worse-looking face is a regression.
6. **Ship.** Use ship-pr: one PR per purpose. Several agents' work can share a PR only if it is one feature.
7. **Tell J.** One line per agent: what landed, what was dropped and why, with the comparison image.
