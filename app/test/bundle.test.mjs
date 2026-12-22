// Forge bundles the backend and the screens when it deploys. This test does the same kind of
// bundling locally, so a wrong import path or a syntax error fails here and not in the pipeline.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const here = new URL('..', import.meta.url).pathname;

async function bundle(entry, platform) {
  const result = await build({
    entryPoints: [`${here}${entry}`],
    bundle: true,
    write: false,
    platform,
    format: platform === 'node' ? 'cjs' : 'esm',
    external: platform === 'node' ? ['@forge/*'] : [],
    loader: { '.js': 'jsx' },
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

test('the backend bundles, with every Forge entry point exported', async () => {
  const code = await bundle('src/index.js', 'node');
  for (const name of ['handler', 'supplierForm', 'selfTest', 'dailyReminder', 'agentListRequests', 'agentExplainRequest', 'agentEuDefault', 'agentWhatIf', 'agentCreateTask', 'agentAddSupplier']) {
    assert.match(code, new RegExp(`\\b${name}\\b`), name);
  }
  assert.ok(code.length > 500000, 'the official data tables are part of the bundle');
});

test('the screens bundle for the browser without pulling in server code', async () => {
  for (const entry of ['src/frontend/index.jsx', 'src/frontend/panel.jsx']) {
    const code = await bundle(entry, 'browser');
    assert.equal(code.includes('node:crypto'), false, entry);
    assert.equal(code.includes('COUNTRY_DEFAULTS'), false, entry);
  }
});
