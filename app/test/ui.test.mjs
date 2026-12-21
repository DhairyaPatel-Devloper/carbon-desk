// Renders the real Jira page in Node with the real backend calls, on the in-memory store and the
// fake Jira. It checks that every screen draws without an error and shows the right things.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResolvers } from '../src/resolvers.mjs';
import { saveSettings } from '../src/services/settings.mjs';
import { findAll, renderScreen, textOf } from './helpers/ui.mjs';
import { context } from './helpers/world.mjs';

async function page({ setUp = true, sample = false, permissions } = {}) {
  const w = context({ permissions });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  if (setUp) await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  if (sample) assert.equal((await api.loadSample()).ok, true);
  const screen = await renderScreen('src/frontend/index.jsx', { invoke: (name, payload) => api[name](payload, {}) });
  await screen.settle(150);
  const doc = () => screen.state.doc;
  const text = () => textOf(doc());
  const button = (label) => findAll(doc(), (n) => /Button$/.test(n.type) && textOf(n).includes(label))[0];
  const click = async (label) => {
    const b = button(label);
    assert.ok(b, `button "${label}" not found in: ${text().slice(0, 400)}`);
    await b.props.onClick({});
    await screen.settle(150);
  };
  const tab = async (index) => {
    const tabs = findAll(doc(), (n) => n.type === 'Tabs')[0];
    await tabs.props.onChange(index);
    await screen.settle(100);
  };
  return { ...w, api, screen, doc, text, click, tab, button };
}

test('first run shows the welcome and the set-up form, nothing else', async () => {
  const p = await page({ setUp: false });
  assert.match(p.text(), /Welcome\. Two minutes to set up\./);
  assert.match(p.text(), /Jira project for the carbon work/);
  assert.equal(findAll(p.doc(), (n) => n.type === 'Tabs').length, 0);
  assert.deepEqual(p.screen.state.errors, []);
});

test('someone without admin rights is told to ask an administrator before set-up', async () => {
  const p = await page({ setUp: false, permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false } });
  assert.match(p.text(), /Carbon Desk is not set up yet/);
  assert.equal(p.button('Save and start'), undefined);
});

test('an empty app explains the three steps and offers the sample', async () => {
  const p = await page();
  assert.match(p.text(), /How Carbon Desk works/);
  assert.ok(p.button('Load the sample exporter'));
  await p.click('Load the sample exporter');
  // Loading the sample opens the first request straight away.
  assert.match(p.text(), /Nordbolt GmbH \(sample\): 100 t Hex bolts M12 \(sample\) \(2026\)/);
  assert.deepEqual(p.screen.state.errors, []);
});

test('with the sample loaded every tab draws, with the real numbers', async () => {
  const p = await page({ sample: true });
  assert.match(p.text(), /Open requests/);
  assert.match(p.text(), /Supplier answers waiting for your check/);
  assert.match(p.text(), /Nordbolt GmbH \(sample\)/);
  assert.match(p.text(), /Baltic Fixings AB \(sample\)/);
  assert.match(p.text(), /EUR 40,848/); // 100 t bolts at the EU default
  for (let i = 1; i <= 5; i += 1) {
    await p.tab(i);
    assert.deepEqual(p.screen.state.errors, [], `tab ${i}`);
  }
  await p.tab(2);
  assert.match(p.text(), /Hex bolts M12 \(sample\)/);
  assert.match(p.text(), /0\.6 t Wire rod from Mill A, scrap-based \(sample\)/);
  await p.tab(3);
  assert.match(p.text(), /Mill B, blast furnace \(sample\)/);
  await p.tab(4);
  assert.match(p.text(), /Certificates per tonne = emissions per tonne/);
  await p.tab(5);
  assert.match(p.text(), /Remove the sample data/);
});

test('a request can be worked from the screen: accept a supplier figure and the number falls', async () => {
  const p = await page({ sample: true });
  await p.tab(1);
  await p.click('Open');
  const before = p.text();
  assert.match(before, /Data tasks/);
  assert.match(before, /Waiting for your check/);
  assert.match(before, /What would cut the cost most/);
  assert.match(before, /How the number is made/);
  assert.match(before, /An estimate until your own data is verified/);
  assert.match(before, /With your data \(estimate\)/);
  assert.match(before, /Below the EU default/);
  assert.equal(/Declarable today|Saved for the buyer/.test(before), false); // nothing is verified yet
  const line = findAll(p.doc(), (n) => n.type === 'LineChart');
  assert.equal(line.length, 1);
  assert.equal(line[0].props.data.length, 18); // 9 years x 2 lines
  const bars = findAll(p.doc(), (n) => n.type === 'BarChart' && n.props.xAccessor === 'scenario');
  assert.deepEqual(bars[0].props.data.map((d) => d.scenario), ['No data (EU default)', 'With your data (estimate)', 'If supplier figures are verified']);
  await p.click('Accept this figure');
  const after = p.text();
  assert.match(after, /Accepted as verified by your team/);
  assert.notEqual(after, before);
  // Ask for a private link for the supplier who has not answered.
  await p.click('Make a new private link');
  const link = findAll(p.doc(), (n) => n.type === 'Textfield' && /\?t=/.test(String(n.props.value || '')))[0];
  assert.ok(link, 'the private link is shown');
  assert.match(p.text(), /Message you can copy into WhatsApp or email/);
  // Turn the top action into a Jira task.
  const issues = p.fake.state.issues.length;
  await p.click('Create a Jira task for this');
  assert.equal(p.fake.state.issues.length, issues + 1);
  assert.match(p.text(), /Jira task CD-\d+/);
  // Attach the buyer data sheet.
  const files = p.fake.state.attachments.length;
  await p.click('Attach the data sheet to the work item');
  assert.equal(p.fake.state.attachments.length, files + 2);
  assert.match(p.text(), /CBAM data sheet CD-\d+ 2026-12-21\.pdf/);
  assert.ok(p.button('Attach an updated data sheet'));
  assert.deepEqual(p.screen.state.errors, []);
});

test('a viewer sees the numbers but no buttons that change things', async () => {
  const p = await page({ sample: true });
  const viewerApi = buildResolvers({ store: p.ctx.store, jira: (await import('../src/jira/client.mjs')).makeJira((await import('./helpers/fake-jira.mjs')).fakeJiraTransport({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false } }).request), formUrl: p.ctx.formUrl, now: p.ctx.now });
  const screen = await renderScreen('src/frontend/index.jsx', { invoke: (name, payload) => viewerApi[name](payload, {}) });
  await screen.settle(150);
  const words = textOf(screen.state.doc);
  assert.match(words, /Nordbolt GmbH \(sample\)/);
  assert.equal(/New request|Load the sample|Add supplier/.test(words), false);
  assert.deepEqual(screen.state.errors, []);
});

test('the work item panel shows where a task stands, and says so when the item is not a carbon item', async () => {
  const p = await page({ sample: true });
  const supplierIssue = p.fake.state.issues.find((x) => /Supplier data: Wire rod from Mill A/.test(x.fields.summary));
  const panel = await renderScreen('src/frontend/panel.jsx', { invoke: (name, payload) => p.api[name](payload, { extension: { issue: { id: supplierIssue.id } } }) });
  await panel.settle(150);
  const words = textOf(panel.state.doc);
  assert.match(words, /Nordbolt GmbH \(sample\): 100 t Hex bolts M12/);
  assert.match(words, /Waiting for your check/);
  assert.match(words, /reported 0\.25 t CO2e per tonne, verified according to them/);
  assert.match(words, /1 proof file attached/);
  assert.deepEqual(panel.state.errors, []);

  const other = await renderScreen('src/frontend/panel.jsx', { invoke: (name, payload) => p.api[name](payload, { extension: { issue: { id: '99999' } } }) });
  await other.settle(150);
  assert.match(textOf(other.state.doc), /not part of a carbon request/);
});
