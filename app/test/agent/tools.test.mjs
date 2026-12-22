import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTools } from '../../src/agent/tools.mjs';
import { buildResolvers } from '../../src/resolvers.mjs';
import { listSuppliers } from '../../src/services/suppliers.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { context } from '../helpers/world.mjs';

const close = (actual, expected, eps = 0.011) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

async function world(options) {
  const w = context(options);
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  const deps = { store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now };
  const api = buildResolvers(deps);
  await api.loadSample();
  return { ...w, api, tools: buildTools(deps), deps };
}

test('list requests: what is open, due and saved, with honest nulls', async () => {
  const { tools } = await world();
  const r = await tools.listRequests();
  assert.equal(r.ok, true);
  assert.equal(r.requests.length, 2);
  const baltic = r.requests.find((x) => /Baltic/.test(x.buyer));
  assert.equal(baltic.daysLeft, 4);
  assert.equal(baltic.costWithOwnDataEur, null);
  assert.equal(baltic.countsToday, false);
  assert.equal(baltic.ownNumberReady, false);
  const nord = r.requests.find((x) => /Nordbolt/.test(x.buyer));
  assert.deepEqual(nord.dataTasks, { total: 4, done: 2, waitingForCheck: 1, open: 1 });
  close(nord.costWithEuDefaultEur, 40848);
  assert.equal(r.totals.answersWaitingForCheck, 1);
  const soon = await tools.listRequests({ onlyDueWithinDays: 5 });
  assert.deepEqual(soon.requests.map((x) => x.daysLeft), [4]);
});

test('explain a request by Jira key, task key or buyer name; ask when it is unclear', async () => {
  const { tools, fake } = await world();
  const parent = fake.state.issues.find((x) => /Carbon number for Nordbolt/.test(x.fields.summary));
  const task = fake.state.issues.find((x) => /Supplier data: Wire rod from Mill A/.test(x.fields.summary));
  for (const ref of [parent.key, parent.key.toLowerCase(), task.key, 'nordbolt']) {
    const r = await tools.explainRequest({ request: ref });
    assert.equal(r.ok, true, ref);
    assert.equal(r.jiraKey, parent.key);
  }
  const fromIssue = await tools.explainRequest({ context: { jira: { issueKey: task.key } } });
  assert.equal(fromIssue.jiraKey, parent.key);

  const unclear = await tools.explainRequest({});
  assert.equal(unclear.ok, false);
  assert.equal(unclear.requests.length, 2);
  const both = await tools.explainRequest({ request: 'sample' });
  assert.match(both.message, /more than one request/);
  const none = await tools.explainRequest({ request: 'Acme' });
  assert.match(none.message, /No request matches "Acme"/);
});

test('the explanation carries the same numbers as the screens, and ranks at-stake above small savings', async () => {
  const { tools, api } = await world();
  const r = await tools.explainRequest({ request: 'Nordbolt' });
  const boot = (await api.bootstrap()).value;
  const screen = (await api.getRequest({ id: boot.requests.find((x) => /Nordbolt/.test(x.request.buyerName)).request.id })).value.result;
  close(r.withEuDefault.costPerTonneEur, 408.48);
  assert.equal(r.withEuDefault.defaultValue, 5.72);
  assert.equal(r.withEuDefault.markUpPercent, 10);
  close(r.withYourData.costPerTonneEur, screen.declarable.costPerTonneEur);
  // The sample's own fuel data is not verified, so nothing here counts today, and the tool says so.
  assert.equal(r.withYourData.countsToday, false);
  assert.match(r.withYourData.status, /^Estimate\./);
  assert.equal(r.belowEuDefault.countsToday, false);
  close(r.belowEuDefault.thisOrderEur, screen.savingNow.totalEur);
  assert.equal(JSON.stringify(r).includes('saved'), false);
  assert.ok(r.ifSupplierFiguresAreVerified.extraSavingThisOrderEur > 10000);
  assert.deepEqual(r.actionsRankedByEuroPerTonne.slice(0, 2).map((a) => a.rank), [1, 2]);
  const top = r.actionsRankedByEuroPerTonne[0];
  assert.ok((top.savesPerTonneEur ?? top.atStakePerTonneEur) >= (r.actionsRankedByEuroPerTonne[1].savesPerTonneEur ?? r.actionsRankedByEuroPerTonne[1].atStakePerTonneEur));
  const millA = r.tasks.find((t) => /Mill A/.test(t.supplier || ''));
  assert.equal(millA.status, 'waiting for your check');
  assert.equal(millA.counts, 'estimate: EU default still applies');
  assert.equal(millA.proofFilesOnTheJiraTask, 1);
  assert.equal(JSON.stringify(r).includes('SAMPLE verification report'), false); // file names are typed by suppliers

  const empty = await tools.explainRequest({ request: 'Baltic' });
  assert.equal(empty.ownNumberReady, false);
  assert.equal(empty.stillNeeded.length, 2);
  assert.equal(empty.withYourData, undefined);
});

test('EU default look-up works for any good and explains bad codes', async () => {
  const { tools } = await world();
  const bolts = await tools.euDefault({ cnCode: '7318 15 88' });
  assert.equal(bolts.ok, true);
  assert.equal(bolts.defaultValue, 5.72);
  close(bolts.certificatesPerTonne, 4.9621, 0.0001);
  close(bolts.costPerTonneEur, 408.48);
  const later = await tools.euDefault({ cnCode: '73181588', year: 2028, country: 'China' });
  assert.equal(later.markUpPercent, 30);
  assert.equal(later.country, 'China');
  const vague = await tools.euDefault({ cnCode: '7318 15' });
  assert.equal(vague.ok, false);
  assert.ok(vague.options.length > 1);
  assert.equal((await tools.euDefault({ cnCode: 'bananas' })).ok, false);
});

test('what-if on a supplier figure calculates without saving anything', async () => {
  const { tools, ctx } = await world();
  const before = JSON.stringify(await ctx.store.list(''));
  const r = await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill B', emissionsPerTonne: 0.3, route: 'E' });
  assert.equal(r.ok, true, r.message);
  // Mill B: 0.45 t per t. Default (4.697 - 1.3299) against verified (0.3 - 0.975 x 0.066).
  close(r.changePerTonneEur, 0.45 * ((4.697 - 1.3299) - (0.3 - 0.06435)) * 82.32);
  close(r.changeForThisOrderEur, r.changePerTonneEur * 100, 1);
  assert.equal(JSON.stringify(await ctx.store.list('')), before);
  assert.match(r.note, /Nothing was saved/);
  assert.match((await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill', emissionsPerTonne: 0.3 })).message, /More than one supplier/);
  // Without the production route the tool asks, instead of guessing a route that would make the cost zero.
  const noRoute = await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill B', emissionsPerTonne: 0.3 });
  assert.equal(noRoute.ok, false);
  assert.match(noRoute.message, /Which production route/);
  assert.deepEqual(noRoute.routes.map((x) => x[0]), ['C', 'D', 'E']);
  // A scrap-level figure with the blast-furnace route is calculated, but flagged.
  const wrongRoute = await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill B', emissionsPerTonne: 0.3, route: 'C' });
  assert.equal(wrongRoute.ok, true);
  assert.match(wrongRoute.cautions.join(' '), /very low for the route/);
  assert.equal(r.cautions.length, 0);
  assert.match((await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill B', emissionsPerTonne: 99 })).message, /between 0 and 15/);
  assert.match((await tools.whatIfSupplierFigure({ request: 'Nordbolt', supplier: 'Mill B', emissionsPerTonne: 0.3, route: 'K' })).message, /not in the EU table/);
  assert.match((await tools.whatIfSupplierFigure({ request: 'Baltic', supplier: 'Mill B', emissionsPerTonne: 0.3 })).message, /Still needed/);
});

test('creating a task needs a clear yes, creates one Jira task, and never a second', async () => {
  const { tools, fake } = await world();
  const count = fake.state.issues.length;
  const noYes = await tools.createTaskForAction({ request: 'Nordbolt', rank: 1 });
  assert.match(noYes.message, /confirm first/);
  assert.equal(fake.state.issues.length, count);
  const made = await tools.createTaskForAction({ request: 'Nordbolt', rank: 1, confirmed: true });
  assert.equal(made.ok, true, made.message);
  assert.equal(fake.state.issues.length, count + 1);
  const again = await tools.createTaskForAction({ request: 'Nordbolt', rank: 1, confirmed: 'true' });
  assert.equal(again.alreadyExisted, true);
  assert.equal(again.jiraKey, made.jiraKey);
  assert.equal(fake.state.issues.length, count + 1);
  assert.match((await tools.createTaskForAction({ request: 'Nordbolt', rank: 99, confirmed: true })).message, /not on the list/);
  const listed = await tools.explainRequest({ request: 'Nordbolt' });
  assert.equal(listed.actionsRankedByEuroPerTonne[0].jiraTask, made.jiraKey);
});

test('the tools follow Jira permissions', async () => {
  const viewer = await world();
  const blocked = context({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false, BROWSE_PROJECTS: false } });
  const outsider = buildTools({ ...viewer.deps, jira: blocked.ctx.jira });
  for (const name of ['listRequests', 'explainRequest', 'euDefault', 'whatIfSupplierFigure', 'createTaskForAction']) {
    const r = await outsider[name]({ request: 'Nordbolt', cnCode: '7318 15 88', confirmed: true, rank: 1 });
    assert.equal(r.ok, false, name);
    assert.match(r.message, /do not have/, name);
  }
  const readOnly = context({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false } });
  const reader = buildTools({ ...viewer.deps, jira: readOnly.ctx.jira });
  assert.equal((await reader.listRequests()).ok, true);
  assert.match((await reader.createTaskForAction({ request: 'Nordbolt', rank: 1, confirmed: true })).message, /do not have permission to create work/);

  const fresh = context();
  const notSetUp = buildTools({ store: fresh.ctx.store, jira: fresh.ctx.jira, now: fresh.ctx.now });
  assert.match((await notSetUp.listRequests()).message, /not set up yet/);
});

test('add a mill: asks for name and country, needs a yes, and refuses nothing twice', async () => {
  const { tools, deps } = await world();
  const count = async () => (await listSuppliers(deps.store)).length;
  const before = await count();
  assert.equal((await tools.addSupplier({ name: 'Mill Z', confirmed: true })).ok, false);
  assert.match((await tools.addSupplier({ name: 'Mill Z', country: 'Atlantis', confirmed: true })).message, /not a country/);
  assert.match((await tools.addSupplier({ name: 'Mill Z', country: 'Germany', confirmed: true })).message, /not charged/);
  assert.match((await tools.addSupplier({ name: 'Mill Z', country: 'india' })).message, /confirm/);
  assert.equal(await count(), before);
  const made = await tools.addSupplier({ name: 'Mill Z', country: 'turkey', email: 'mill@example.com', confirmed: true });
  assert.deepEqual(made.supplier, { name: 'Mill Z', country: 'Türkiye' });
  const again = await tools.addSupplier({ name: 'mill z', country: 'Türkiye', confirmed: true });
  assert.equal(again.alreadyExisted, true);
  assert.equal(await count(), before + 1);
});
