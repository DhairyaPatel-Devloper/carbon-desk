// Builds the live preview for the docs site into site/demo: the real screens and the real backend
// calls, bundled for a browser, on sample data. Run by `npm run site`.

import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const appDir = fileURLToPath(new URL('../..', import.meta.url));
const here = fileURLToPath(new URL('.', import.meta.url));
const out = fileURLToPath(new URL('../../../site/demo', import.meta.url));

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Carbon Desk: live preview</title>
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"></div>
<script src="./app.js"></script>
</body>
</html>
`;

const extra = `
/* Only on the docs site's preview. */
#preview-note { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 50; max-width: 720px; margin: 0 auto; display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center;
  padding: 12px 14px; border-radius: 12px; background: #172b4d; color: #fff; font-size: 14px; line-height: 20px; box-shadow: 0 8px 28px rgba(9, 30, 66, .35); }
#preview-note strong { flex: 1 1 100%; }
#preview-note span { flex: 1 1 260px; color: #dfe6f0; overflow-wrap: anywhere; }
#preview-note button { border: 1px solid #8fa3c2; background: transparent; color: #fff; border-radius: 8px; padding: 6px 12px; font: inherit; cursor: pointer; }
`;

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await build({
  entryPoints: [`${appDir}src/web/main.jsx`],
  outfile: `${out}/app.js`,
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' },
  alias: { '@forge/bridge': `${here}demo-bridge.mjs`, 'node:crypto': `${here}crypto-shim.mjs` },
  inject: [`${here}buffer-global.mjs`],
  logLevel: 'warning',
});
await writeFile(`${out}/app.css`, (await readFile(`${appDir}src/web/styles.css`, 'utf8')) + extra);
await writeFile(`${out}/index.html`, page);
console.log('built site/demo');
