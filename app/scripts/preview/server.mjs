// Opens the screens in a normal browser, without Jira: `npm run preview`, then
// http://localhost:4173/ (add #panel for the work item panel). Data lives in memory.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildResolvers } from '../../src/resolvers.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { context } from '../../test/helpers/world.mjs';
import { appDir, buildWeb } from '../build-web.mjs';

const port = Number(process.env.PORT || 4173);
const out = `${appDir}web-build-preview`;
await buildWeb({ outDir: out, alias: { '@forge/bridge': fileURLToPath(new URL('./bridge.js', import.meta.url)) } });

const world = context();
const api = buildResolvers({ store: world.ctx.store, jira: world.ctx.jira, formUrl: world.ctx.formUrl, now: () => new Date() });
world.ctx.now = () => new Date();
if (process.env.EMPTY !== '1') {
  await saveSettings(world.ctx, { companyName: 'Harbor Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  if (process.env.SAMPLE !== '0') await api.loadSample();
}

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname.startsWith('/invoke/')) {
    let body = '';
    for await (const chunk of req) body += chunk;
    const name = url.pathname.slice('/invoke/'.length);
    const context_ = url.searchParams.get('issue') ? { extension: { issue: { id: url.searchParams.get('issue') } } } : {};
    const result = api[name] ? await api[name](body ? JSON.parse(body) : {}, context_) : { ok: false, error: { message: 'unknown call' } };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }
  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/main/' });
    return res.end();
  }
  const path = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
  try {
    const file = await readFile(`${out}${path.replace(/\.\./g, '')}`);
    res.writeHead(200, { 'Content-Type': TYPES[path.split('.').pop()] || 'application/octet-stream' });
    return res.end(file);
  } catch {
    res.writeHead(404);
    return res.end('not found');
  }
}).listen(port, () => console.log(`Carbon Desk preview: http://localhost:${port}/`));
