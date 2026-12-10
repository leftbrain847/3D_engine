import { test } from 'node:test';
import assert from 'node:assert';
import { next, latest, parse } from '../scripts/version.mjs';

test('next version: minor bump over the highest of the tags and package.json', () => {
  assert.equal(next([], '0.46.0'), '0.47.0');
  assert.equal(next(['v0.47.0', 'v0.48.0', 'v0.9.0'], '0.46.0'), '0.49.0');
  assert.equal(next(['v1.2.3'], '0.46.0', 'patch'), '1.2.4');
  assert.equal(next(['v1.2.3'], '0.46.0', 'major'), '2.0.0');
});

test('ignores tags that are not versions', () => {
  assert.deepEqual(latest(['nightly', 'v0.50.0', 'v0.5'], '0.46.0'), [0, 50, 0]);
  assert.equal(parse('v0.5'), null);
});
