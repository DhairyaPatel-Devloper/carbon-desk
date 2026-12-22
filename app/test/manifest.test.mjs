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

test('every action the agent, the skill and the MCP server name exists, with a function behind it', async () => {
  const { readFileSync } = await import('node:fs');
  const text = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const actionKeys = [...text.matchAll(/^ {4}- key: ([a-z-]+)\n {6}name: .*\n {6}function: ([a-z-]+)\n {6}actionVerb: (GET|CREATE|UPDATE|DELETE|TRIGGER)/gm)].map((m) => ({ key: m[1], fn: m[2], verb: m[3] }));
  assert.equal(actionKeys.length, 6);
  const functionKeys = [...text.matchAll(/^ {4}- key: ([a-z-]+)\n {6}handler: index\.(\w+)/gm)].map((m) => m[1]);
  for (const action of actionKeys) assert.ok(functionKeys.includes(action.fn), `${action.key} -> ${action.fn}`);
  const lists = text.split(/\n {6}(?:actions|tools):\n| {8}tools:\n/).slice(1).map((block) => [...block.split(/\n {2,6}[a-z:]+:\n/)[0].matchAll(/- ([a-z-]+)/g)].map((m) => m[1]));
  assert.equal(lists.length, 3); // agent, skill, MCP
  for (const list of lists) assert.deepEqual(list.sort(), actionKeys.map((a) => a.key).sort());
  // Only these two actions change anything, and both ask for a yes first.
  assert.deepEqual(actionKeys.filter((a) => a.verb !== 'GET').map((a) => a.key), ['create-carbon-task', 'add-supplier']);
  const index = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  for (const m of text.matchAll(/handler: index\.(\w+)/g)) assert.match(index, new RegExp(`export (?:const|async function) ${m[1]}\\b`), m[1]);
});
