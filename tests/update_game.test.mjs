// scripts/update_game.sh must fail loudly when any step fails (a clone that fails must not read as "already on").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('a failed clone fails the game update', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'update_game_'));
  const r = spawnSync('bash', ['scripts/update_game.sh', 'nobody/missing_game'], {
    encoding: 'utf8',
    env: { ...process.env, GIT_HOST: `file://${tmp}`, VERSION: '9.9.9', FOLDER: 'vendor/3d_engine', BOT_TOKEN: 'x', GIT_AUTH_HEADER: 'X-None: 1', RUNNER_TEMP: tmp },
  });
  rmSync(tmp, { recursive: true, force: true });
  assert.notEqual(r.status, 0);
  assert.doesNotMatch(r.stdout, /already on/);
});
