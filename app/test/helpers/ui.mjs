// Renders the real screens in Node, without Jira.
// Forge's UI Kit sends a tree of components over a "bridge" to the host page. Here the bridge
// is replaced by a small stand-in that (a) records the latest tree and (b) answers backend
// calls with the real resolver functions running on the in-memory store and the fake Jira.

import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const appDir = new URL('../..', import.meta.url).pathname;

export async function renderScreen(entry, { invoke, context = {} }) {
  const out = await build({
    entryPoints: [join(appDir, entry)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    loader: { '.js': 'jsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  const dir = mkdtempSync(join(tmpdir(), 'cd-ui-'));
  const file = join(dir, 'screen.cjs');
  writeFileSync(file, out.outputFiles[0].text);

  const state = { doc: null, calls: [], errors: [] };
  const bridge = {
    callBridge: async (cmd, data) => {
      if (cmd === 'reconcile') {
        state.doc = data.forgeDoc;
        return undefined;
      }
      if (cmd === 'invoke') {
        state.calls.push(data.functionKey);
        return invoke(data.functionKey, data.payload || {});
      }
      if (cmd === 'getContext') return { locale: 'en-US', ...context };
      if (cmd === 'onError') {
        state.errors.push(String(data?.error?.message || data?.error || data));
        return undefined;
      }
      return undefined;
    },
  };
  globalThis.__bridge = bridge;
  globalThis.self = globalThis;
  const errors = console.error;
  console.error = (...args) => state.errors.push(args.map(String).join(' ').slice(0, 400));
  try {
    createRequire(import.meta.url)(file);
  } finally {
    console.error = errors;
  }
  const settle = async (ms = 60) => new Promise((r) => setTimeout(r, ms));
  return { state, settle };
}

// Finds components in the tree.
export function findAll(node, test, out = []) {
  if (!node) return out;
  if (test(node)) out.push(node);
  for (const child of node.children || []) findAll(child, test, out);
  return out;
}

// All visible words in the tree, in order.
export function textOf(node) {
  if (!node) return '';
  const own = [];
  const props = node.props || {};
  if (node.type === 'String' && typeof props.text === 'string') own.push(props.text);
  for (const key of ['title', 'label', 'header', 'description', 'placeholder']) if (typeof props[key] === 'string') own.push(props[key]);
  return [...own, ...(node.children || []).map(textOf)].filter(Boolean).join(' ');
}
