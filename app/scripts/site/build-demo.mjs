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
<title>Carbon Desk: demo page</title>
<link rel="stylesheet" href="./app.css">
</head>
<body>
<aside id="demo-notice" aria-label="About this page">
  <div>
    <p><strong>This is a demo page, not the real app.</strong> <span>Sample data only. Nothing is saved or sent to Jira.</span></p>
    <a id="demo-real" href="../#jira" target="_top">Get the real app in Jira</a>
  </div>
</aside>
<div id="root"></div>
<script src="../assets/config.js?v=142"></script>
<script>
(function () {
  var install = (window.CARBON_DESK || {}).install;
  if (!install) return;
  var link = document.getElementById('demo-real');
  link.href = install;
  link.textContent = 'Open the real app in Jira';
})();
</script>
<script src="./app.js"></script>
</body>
</html>
`;

const extra = `
/* Only on the docs site's preview. */
#demo-notice { background: #ffd84a; color: #1b2a34; font-size: 15px; line-height: 21px; }
#demo-notice div { max-width: 1120px; margin: 0 auto; padding: 10px 24px; display: flex; align-items: center; justify-content: space-between; gap: 10px 24px; }
#demo-notice p { margin: 0; }
#demo-notice strong { font-weight: 650; }
#demo-notice a { flex: none; padding: 7px 14px; border-radius: 3px; background: #1b2a34; color: #fff; font-weight: 600; text-decoration: none; }
#demo-notice a:hover { background: #000; }
#demo-notice a:focus-visible { outline: 3px solid #0b57c9; outline-offset: 2px; }
@media (max-width: 640px) {
  #demo-notice div { flex-direction: column; align-items: stretch; padding: 12px; }
  #demo-notice span { display: block; }
  #demo-notice a { text-align: center; padding: 10px 14px; }
}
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
