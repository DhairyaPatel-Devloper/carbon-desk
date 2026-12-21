// Checks app/manifest.yml with Atlassian's own validator, so a broken manifest
// fails on the pull request instead of at deploy time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { validate } = require('@forge/manifest');
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('manifest.yml passes the Forge manifest validator', async () => {
  const cwd = process.cwd();
  process.chdir(appDir);
  try {
    const result = await validate('manifest.yml');
    const problems = (result.errors || []).map((e) => `${e.level || 'error'} line ${e.line}: ${e.message}`);
    assert.deepEqual(problems.filter((p) => p.startsWith('error')), []);
    assert.equal(result.success, true);
  } finally {
    process.chdir(cwd);
  }
});
