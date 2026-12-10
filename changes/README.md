# Change notes

Each PR adds one file here, `changes/<branch>.md`: a few bullets on what changed, in the CHANGELOG's style. Nobody edits
`package.json`'s version or `CHANGELOG.md` any more, so parallel PRs never collide on them. On every merge to main, CI
tags the next version (`v0.47.0`, ...) and publishes a GitHub Release whose notes are the change files that merge added
(`.github/workflows/release.yml`). Versions up to 0.46.0 are in `CHANGELOG.md`.
