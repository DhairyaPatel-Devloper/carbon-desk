// Runs the real screens (the same code the manifest ships) in a browser stand-in, on the real
// backend calls with the in-memory store and the fake Jira. Jira's bridge is replaced by a stub
// that records links and Rovo calls.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { appDir, buildWeb } from '../scripts/build-web.mjs';
import { makeJira } from '../src/jira/client.mjs';
import { buildResolvers } from '../src/resolvers.mjs';
import { saveSettings } from '../src/services/settings.mjs';
import { fakeJiraTransport } from './helpers/fake-jira.mjs';
import { submitSupplierAnswer } from '../src/services/requests.mjs';
import { context, tokenOf } from './helpers/world.mjs';
import { buildTools } from '../src/agent/tools.mjs';

const out = `${appDir}.web-test`;
const code = {};
before(async () => {
  await buildWeb({ outDir: out, minify: false, alias: { '@forge/bridge': fileURLToPath(new URL('../scripts/preview/bridge.js', import.meta.url)) } });
  for (const name of ['main', 'panel']) code[name] = readFileSync(`${out}/${name}/app.js`, 'utf8');
});

const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

async function screen(name, api, { issueId, rovo = true } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.invalid/' });
  const { window } = dom;
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.error || e.message)));
  window.console.error = (...a) => errors.push(a.map(String).join(' '));
  window.scrollTo = () => {};
  window.__previewHooks = { rovo, invoke: (call, payload) => api[call](payload, issueId ? { extension: { issue: { id: issueId } } } : {}) };
  window.eval(code[name]);
  await wait(120);
  const text = () => window.document.body.textContent.replace(/\s+/g, ' ');
  const buttons = (label) => [...window.document.querySelectorAll('button')].filter((b) => b.textContent.trim() === label || b.textContent.includes(label));
  const click = async (label, index = 0) => {
    const b = buttons(label)[index];
    assert.ok(b, `button "${label}" not found in: ${text().slice(0, 500)}`);
    b.click();
    await wait(120);
  };
  return { window, errors, text, buttons, click, calls: () => window.__calls || [] };
}

async function world({ setUp = true, sample = false, permissions } = {}) {
  const w = context({ permissions });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  if (setUp) await saveSettings(w.ctx, { companyName: 'Harbor Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  if (sample) assert.equal((await api.loadSample()).ok, true);
  return { ...w, api };
}

test('first run shows the welcome and the set-up form, and no menu', async () => {
  const w = await world({ setUp: false });
  const s = await screen('main', w.api);
  assert.match(s.text(), /Welcome\. Two minutes to set up\./);
  assert.match(s.text(), /Jira project for the carbon work/);
  assert.equal(s.window.document.querySelector('.tabs'), null);
  assert.ok(s.buttons('Save and start').length);
  assert.deepEqual(s.errors, []);
});

test('an empty app explains the steps; loading the sample opens the first request', async () => {
  const w = await world();
  const s = await screen('main', w.api);
  assert.match(s.text(), /How Carbon Desk works/);
  await s.click('Load the sample exporter');
  await wait(900); // the sample's PDF report is read as well
  assert.match(s.text(), /Nordbolt GmbH/);
  assert.match(s.text(), /What your buyer pays for the carbon/);
  assert.deepEqual(s.errors, []);
});

test('home shows the money, what to do next, the requests and the AI strip', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  const t = s.text();
  assert.match(t, /Carbon charge on your EU orders/);
  assert.match(t, /If you send no data ?EUR 55,086/);
  assert.match(t, /With your data so far ?EUR 44,019/);
  assert.match(t, /If supplier figures are verified ?EUR 28,306/);
  assert.match(t, /Do this next/);
  assert.match(t, /Check a supplier answer for Nordbolt GmbH/);
  assert.ok(s.window.document.querySelector('.askbar input'), 'the question line is on the page');
  assert.equal(/\(sample\)/.test(t), false, 'sample is shown as a tag, not inside every name');
  assert.ok(s.window.document.querySelectorAll('.req').length === 2);
  assert.deepEqual(s.errors, []);
});

test('every screen in the menu draws', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  const expected = { Requests: /Requests from buyers/, Products: /Hex bolts M12/, Suppliers: /Mill B, blast furnace/, 'AI assistant': /Use it from other AI tools \(MCP\)/, 'How it works': /Certificates per tonne = emissions per tonne/, Settings: /Remove the sample data/ };
  for (const [tab, pattern] of Object.entries(expected)) {
    await s.click(tab);
    assert.match(s.text(), pattern, tab);
    assert.deepEqual(s.errors, [], tab);
  }
});

test('a request can be worked from the screen: accept, link, Jira task, data sheet', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  const before_ = s.text();
  assert.match(before_, /With no data \(EU default\) ?EUR 40,848/);
  assert.match(before_, /With your data \(estimate\) ?EUR 29,781/);
  assert.match(before_, /Today your buyer still pays EUR 40,848/);
  assert.match(before_, /Mill A, scrap-based reported 0\.25 t CO2e per tonne/);
  assert.equal(/Declarable today/.test(before_), false);
  await s.click('Accept this figure');
  assert.match(s.text(), /With your data \(estimate\) ?EUR 14,067/);
  assert.match(s.text(), /Accepted as verified by your team/);

  await s.click('Ask the supplier');
  await s.click('Make a new private link');
  const link = [...s.window.document.querySelectorAll('input[readonly]')].find((i) => /\?t=/.test(i.value));
  assert.ok(link, 'the private link is shown');
  assert.match(s.text(), /Message you can send by WhatsApp or email/);
  await s.click('Open the supplier form');
  assert.ok(s.calls().some(([kind, value]) => kind === 'open' && value === link.value));

  const issues = w.fake.state.issues.length;
  await s.click('Create a Jira task for this');
  assert.equal(w.fake.state.issues.length, issues + 1);
  const files = w.fake.state.attachments.length;
  await s.click('Attach the data sheet to the work item');
  assert.equal(w.fake.state.attachments.length, files + 2);
  assert.match(s.text(), /CBAM data sheet CD-\d+ 2026-12-21\.pdf/);
  assert.ok(s.buttons('Attach an updated data sheet').length);

  await s.click('How the number is made');
  assert.match(s.text(), /Certificates per tonne = /);
  await s.click('Cost in coming years');
  assert.equal(s.window.document.querySelectorAll('.year').length, 9);
  assert.deepEqual(s.errors, []);
});

test('own figures marked as verified make the number count today', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  await s.click('View'); // the fuel task
  const box = [...s.window.document.querySelectorAll('.check input')].find((i) => /accredited verifier/.test(i.parentElement.textContent));
  box.click();
  await wait();
  const set = (id, value) => {
    const input = s.window.document.getElementById(id);
    Object.getOwnPropertyDescriptor(s.window.HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new s.window.Event('input', { bubbles: true }));
  };
  set('verifierName', 'Example Verifier Ltd');
  set('reportRef', 'VR-2026-01');
  await wait();
  await s.click('Save changes');
  assert.match(s.text(), /Declarable today \(verified\)/);
  assert.match(s.text(), /saved for the buyer/);
  assert.deepEqual(s.errors, []);
});

test('the AI screen opens the Rovo agent with a question and shows the MCP address', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('AI assistant');
  assert.equal(s.window.document.querySelector('input[aria-label="MCP server address"]').value, 'https://mcp.atlassian.com/forge/ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c');
  await s.click('Explain the carbon number for Nordbolt GmbH.');
  const asked = JSON.parse(JSON.stringify(s.calls().filter(([kind]) => kind === 'rovo').map(([, value]) => value)));
  assert.deepEqual(asked, [{ type: 'forge', agentKey: 'carbon-desk-agent', agentName: 'Carbon Desk', prompt: 'Explain the carbon number for Nordbolt GmbH.' }]);
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  assert.match(manifest, /rovo:agent:\n {4}- key: carbon-desk-agent\n {6}name: Carbon Desk\n/);
  assert.deepEqual(s.errors, []);
});

test('without Rovo the AI screen says so and nothing is opened', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api, { rovo: false });
  await s.click('AI assistant');
  assert.match(s.text(), /Rovo is not available on this site/);
  await s.click('Open the agent');
  assert.equal(s.calls().filter(([kind]) => kind === 'rovo').length, 0);
});

test('a viewer sees the numbers but no buttons that change things', async () => {
  const w = await world({ sample: true });
  const viewer = buildResolvers({ store: w.ctx.store, jira: makeJira(fakeJiraTransport({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false } }).request), formUrl: w.ctx.formUrl, now: w.ctx.now });
  const s = await screen('main', viewer);
  assert.match(s.text(), /EUR 55,086/);
  await s.click('Check now');
  assert.match(s.text(), /Mill A, scrap-based reported 0\.25/);
  assert.equal(/Accept this figure|Make a new private link|Create a Jira task for this|Attach the data sheet|Remove this request/.test(s.text()), false);
  await s.click('Requests');
  assert.equal(s.buttons('New request').length, 0);
  assert.deepEqual(s.errors, []);
});

test('the work item panel shows where a task stands, and says so when the item is not a carbon item', async () => {
  const w = await world({ sample: true });
  const issue = w.fake.state.issues.find((x) => /Supplier data: Wire rod from Mill A/.test(x.fields.summary));
  const s = await screen('panel', w.api, { issueId: issue.id });
  assert.match(s.text(), /Nordbolt GmbH/);
  assert.match(s.text(), /Waiting for your check/);
  assert.match(s.text(), /reported 0\.25 t CO2e per tonne, verified according to them/);
  assert.match(s.text(), /1 proof file attached/);
  assert.match(s.text(), /EUR 40,848/);
  assert.deepEqual(s.errors, []);
  const other = await screen('panel', w.api, { issueId: '99999' });
  assert.match(other.text(), /not part of a carbon request/);
});

test('the manifest ships the built screens, and the build has what Jira needs', async () => {
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  assert.match(manifest, /- key: main\n {4}path: web-build\/main\n/);
  assert.match(manifest, /- key: panel\n {4}path: web-build\/panel\n/);
  assert.equal(/render: native/.test(manifest), false);
  for (const name of ['main', 'panel']) {
    const html = readFileSync(`${appDir}web-build/${name}/index.html`, 'utf8');
    assert.match(html, /<script src="\.\/app\.js"><\/script>/);
    assert.match(html, /<link rel="stylesheet" href="\.\/app\.css">/);
    assert.equal(/<script>|style=|<style/.test(html), false, 'no inline script or style: Jira blocks them');
    const js = readFileSync(`${appDir}web-build/${name}/app.js`, 'utf8');
    assert.equal(js.includes('node:crypto') || js.includes('COUNTRY_DEFAULTS'), false, 'no server code in the screens');
  }
});

test('the docs site preview: its stand-in for node:crypto agrees with Node', async () => {
  // The hash the preview uses in place of node:crypto must agree with Node's.
  const { createHash: nodeHash } = await import('node:crypto');
  const { createHash, randomBytes } = await import('../scripts/site/crypto-shim.mjs');
  for (const text of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'héllo'.repeat(500)]) {
    assert.equal(createHash('sha256').update(text).digest('hex'), nodeHash('sha256').update(text).digest('hex'));
  }
  assert.match(randomBytes(32).toString('base64url'), /^[A-Za-z0-9_-]{43}$/);
  assert.match(randomBytes(6).toString('hex'), /^[0-9a-f]{12}$/);
});

const type = async (s, id, value) => {
  const input = s.window.document.getElementById(id);
  assert.ok(input, `field ${id}`);
  Object.getOwnPropertyDescriptor(s.window.HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new s.window.Event('input', { bubbles: true }));
  await wait(20);
};

test('quick start: a person makes their own order from one form and sees their own number', async () => {
  const w = await world();
  const s = await screen('main', w.api);
  await s.click('Enter your own order');
  await s.click('Create the order and Jira tasks');
  assert.match(s.text(), /Buyer is needed/, 'an empty form names its first gap');
  assert.equal((await w.api.bootstrap()).value.suppliers.length, 0, 'nothing is left behind');
  await s.click('Fill in an example');
  assert.equal(/is needed/.test(s.text()), false, 'the example clears the old message');
  await s.click('Create the order and Jira tasks');
  await wait(300);
  assert.match(s.text(), /Lindqvist Components AB/);
  assert.match(s.text(), /With your data \(estimate\)/);
  assert.equal(w.fake.state.issues.length, 4, 'the request and three tasks are in Jira');
  assert.deepEqual(s.errors, []);
});

test('emailing the mill opens a finished message with the private link and keeps the address', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  await s.click('Ask the supplier');
  await s.click('Email the form to the mill');
  assert.match(s.text(), /Enter the email address of the mill/);
  const field = [...s.window.document.querySelectorAll('input')].find((i) => i.placeholder === 'name@mill.com');
  await type(s, field.id, 'meena@mill-b.example');
  await s.click('Email the form to the mill');
  await wait(200);
  const opened = s.calls().filter(([kind]) => kind === 'open').map(([, value]) => new URL(value));
  assert.equal(opened.length, 1);
  assert.equal(opened[0].hostname, 'mail.google.com');
  assert.equal(opened[0].searchParams.get('to'), 'meena@mill-b.example');
  assert.match(opened[0].searchParams.get('body'), /https:\/\/forms\.example\.invalid\/x1\/abc\?t=/);
  assert.ok((await w.api.bootstrap()).value.suppliers.some((x) => x.email === 'meena@mill-b.example'));
  assert.deepEqual(s.errors, []);
});

test('the chart shows the same figures, and the report downloads in one press', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  const saved = [];
  s.window.URL.createObjectURL = (blob) => (saved.push(blob), 'blob:x');
  s.window.URL.revokeObjectURL = () => {};
  s.window.HTMLAnchorElement.prototype.click = function click() { saved.push(this.download); };
  await s.click('Chart');
  assert.match(s.text(), /No data ?EUR 40,848/);
  await s.click('Check now');
  assert.match(s.text(), /No data ?EUR 40,848 ?Your data ?EUR 29,781 ?If verified ?EUR 14,067/);
  assert.match(s.text(), /Where the carbon comes from/);
  assert.match(s.text(), /0\.25 is in their PDF, page 1/);
  await s.click('Download report (PDF)');
  await wait(200);
  assert.equal(saved[0].type, 'application/pdf');
  assert.match(saved[1], /^CBAM data sheet CD-\d+ .*\.pdf$/);
  await s.click('Numbers');
  assert.deepEqual(s.errors, []);
});

test('the question line opens the agent with what is on the screen', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  s.window.document.querySelector('.askbar').dispatchEvent(new s.window.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  const [, asked] = s.calls().find(([kind]) => kind === 'rovo');
  assert.match(asked.prompt, /What is missing for Nordbolt GmbH.*CD-101/);
});

test('after a correction is asked for, the next answer can be accepted at once', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  const link = await (async () => {
    await s.click('Make a new private link');
    return [...s.window.document.querySelectorAll('input[readonly]')].find((i) => /\?t=/.test(i.value)).value;
  })();
  await s.click('Return for correction');
  await type(s, s.window.document.querySelector('input[id^=reason]').id, 'The figure looks like kilograms');
  await s.click('Return to supplier');
  assert.match(s.text(), /Returned to the supplier: The figure looks like kilograms/);
  const sent = await submitSupplierAnswer(w.ctx, tokenOf(link), { answer: 'number', see: '0.3', route: 'E', period: '2026', installation: 'Mill A', country: 'India', verified: 'no', contactName: 'Ravi', contact: 'ravi@example.invalid' }, null);
  assert.equal(sent.ok, true, sent.error?.message);
  await s.click('Refresh');
  assert.equal(s.buttons('Return to supplier').length, 0, 'the old correction is not left open');
  await s.click('Accept this figure');
  assert.deepEqual(s.errors, []);
});

test('the sample button stays busy until the page is new, so a second press does nothing', async () => {
  const w = await world();
  let loads = 0;
  const slow = { ...w.api, loadSample: async () => ((loads += 1), { ok: true, value: {}, warnings: [] }), bootstrap: async (...a) => (loads && (await wait(400)), w.api.bootstrap(...a)) };
  const s = await screen('main', slow);
  await s.click('Load the sample exporter');
  await s.click('Load the sample exporter');
  await wait(500);
  assert.equal(loads, 1);
});

test('with an own order in the app: the next step is named, and the sample can still be loaded', async () => {
  const w = await world();
  const s = await screen('main', w.api);
  await s.click('Enter your own order');
  await s.click('Fill in an example');
  await s.click('Create the order and Jira tasks');
  await wait(300);
  await s.click('Home');
  assert.match(s.text(), /1 item of data is still missing/);
  await s.click('Settings');
  await s.click('Load the sample exporter');
  await wait(900);
  assert.ok(s.buttons('Remove the sample data').length);
  await s.click('Home');
  assert.match(s.text(), /Nordbolt GmbH/);
  assert.match(s.text(), /Lindqvist Components AB/);
  assert.deepEqual(s.errors, []);
});

test('a failed refresh is said on the page', async () => {
  const w = await world({ sample: true });
  let down = false;
  const s = await screen('main', { ...w.api, bootstrap: (...a) => (down ? { ok: false, error: { message: 'Jira is busy right now.' } } : w.api.bootstrap(...a)) });
  await s.click('Check now');
  down = true;
  await s.click('Refresh');
  assert.match(s.text(), /could not be brought up to date.*Jira is busy right now/);
  down = false;
  await s.click('Try again');
  assert.equal(/could not be brought up to date/.test(s.text()), false);
});

test('a newcomer reads what a carbon number is on the first screens', async () => {
  const meaning = /CO₂ released to make one tonne of/;
  const first = await screen('main', (await world({ setUp: false })).api);
  assert.match(first.text(), meaning);
  const s = await screen('main', (await world()).api);
  assert.match(s.text(), meaning);
  const full = await screen('main', (await world({ sample: true })).api);
  assert.match(full.text(), meaning);
  await full.click('How it works');
  assert.match(full.text(), meaning);
});

test('first run on a site with no project says what to do, and finds the project afterwards', async () => {
  const w = await world({ setUp: false });
  let answer = { projects: [] };
  const s = await screen('main', { ...w.api, bootstrap: async () => { const r = await w.api.bootstrap(); return { ...r, value: { ...r.value, ...answer } }; } });
  assert.match(s.text(), /No Jira project to put the work in/);
  answer = { projects: [], projectsProblem: 'Jira is busy right now.' };
  await s.click('Look for projects again');
  assert.match(s.text(), /could not be listed.*Jira is busy right now/);
  answer = {};
  await s.click('Look for projects again');
  assert.equal(/Look for projects again/.test(s.text()), false);
  assert.match(s.text(), /Carbon data \(CD\)/);
  assert.deepEqual(s.errors, []);
});

test('first run with one project has it chosen already', async () => {
  const w = await world({ setUp: false });
  const s = await screen('main', { ...w.api, bootstrap: async () => { const r = await w.api.bootstrap(); r.value.projects = r.value.projects.slice(0, 1); return r; } });
  assert.equal(s.window.document.getElementById('projectKey').value, 'CD');
});

test('the sample report names its verifier, and an unknown version is not made up', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Check now');
  assert.match(s.text(), /0\.25 is in their PDF, page 1/);
  assert.equal(/verifier's name was not found/.test(s.text()), false);
  await s.click('How it works');
  assert.equal(/Carbon Desk version/.test(s.text()), false);
  const known = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now, version: '9.8.7' });
  const t = await screen('main', known);
  await t.click('How it works');
  assert.match(t.text(), /Carbon Desk version 9\.8\.7/);
});

test('a mill added in the chat is on the Suppliers tab without loading the page again', async () => {
  const w = await world({ sample: true });
  const s = await screen('main', w.api);
  await s.click('Suppliers');
  assert.doesNotMatch(s.text(), /Shree Steel/);
  const added = await buildTools(w.ctx).addSupplier({ name: 'Shree Steel', country: 'India', confirmed: true });
  assert.equal(added.ok, true);
  await s.click('Home');
  await s.click('Suppliers');
  assert.match(s.text(), /Shree Steel/);
  assert.deepEqual(s.errors, []);
});
