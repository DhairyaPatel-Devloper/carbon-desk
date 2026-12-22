// Builds the two screens (the app page and the work item panel) into app/web-build, which the
// manifest points at. Run by `npm run build`, before the tests and before a deploy.

import { mkdir, rm, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const appDir = fileURLToPath(new URL('..', import.meta.url));

export const SCREENS = [
  { name: 'main', entry: 'src/web/main.jsx', title: 'Carbon Desk' },
  { name: 'panel', entry: 'src/web/panel.jsx', title: 'Carbon Desk' },
];

const page = (title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"></div>
<script src="./app.js"></script>
</body>
</html>
`;

// options.alias lets the local preview and the tests swap Jira's bridge for a stand-in.
export async function buildWeb({ outDir = `${appDir}web-build`, alias = {}, minify = true } = {}) {
  await rm(outDir, { recursive: true, force: true });
  for (const screen of SCREENS) {
    const dir = `${outDir}/${screen.name}`;
    await mkdir(dir, { recursive: true });
    await build({
      entryPoints: [`${appDir}${screen.entry}`],
      outfile: `${dir}/app.js`,
      bundle: true,
      minify,
      platform: 'browser',
      format: 'iife',
      target: ['es2020'],
      jsx: 'automatic',
      define: { 'process.env.NODE_ENV': '"production"' },
      alias,
      logLevel: 'warning',
    });
    await copyFile(`${appDir}src/web/styles.css`, `${dir}/app.css`);
    await writeFile(`${dir}/index.html`, page(screen.title));
  }
  return outDir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildWeb();
  console.log('built web-build/main and web-build/panel');
}
