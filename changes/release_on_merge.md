- Versions come from git tags made by CI on every merge (`v0.47.0`, ...), with a GitHub Release per version built from
  `changes/*.md`. PRs no longer edit `package.json`'s version or `CHANGELOG.md` (`scripts/version.mjs`).
- `vendor.mjs` stamps the copy with the release tag, so a game's `VERSION.json` names the exact engine release.
- `consumers.json` lists the games that use the engine; after each release CI opens an update PR in every game that
  follows the latest version (needs the `ENGINE_BOT_TOKEN` secret; skipped with a notice until it exists).
