import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActionTask, createRequest, forIssue, getRequest, listRequests, newSupplierLink, removeRequest, resolveToken, reviewSupplierAnswer, saveOwnData, submitSupplierAnswer } from '../../src/services/requests.mjs';
import { adfText } from '../helpers/fake-jira.mjs';
import { PDF, exporter, tokenOf } from '../helpers/world.mjs';

// Accept or return the answer that is on file right now (what a person looking at the page would send).
async function review(ctx, requestId, taskId, decision) {
  const now = (await getRequest(ctx, requestId)).value;
  const task = now.tasks.find((x) => x.id === taskId);
  return reviewSupplierAnswer(ctx, requestId, taskId, { submittedAt: task.data?.submittedAt, ...decision });
}

const close = (actual, expected, eps = 0.01) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);
const ORDER = { buyerName: 'Nordbolt GmbH', buyerRef: 'PO-4411', quantityT: 100, year: 2026, dueDate: '2027-01-15' };
const ANSWER = { answer: 'number', see: '0.25', period: '2026', installation: 'Mill A, Rajkot', country: 'India', route: 'E', verified: 'yes', verifierName: 'Bureau Example', contactName: 'Ravi', contact: '+91 98765 43210' };

async function started() {
  const w = await exporter();
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(created.ok, true, created.error?.message);
  return { ...w, created: created.value };
}

test('a request becomes one Jira work item with a task per data owner', async () => {
  const { created, fake } = await started();
  assert.equal(fake.state.issues.length, 4);
  const [parent, fuel, production, supplier] = fake.state.issues;
  assert.match(parent.fields.summary, /Carbon number for Nordbolt GmbH: 100 t Hex bolts M12 \(2026\)/);
  assert.equal(parent.fields.issuetype.id, '2');
  assert.equal(parent.fields.duedate, '2027-01-15');
  for (const child of [fuel, production, supplier]) {
    assert.equal(child.fields.parent.key, parent.key);
    assert.equal(child.fields.issuetype.id, '3');
  }
  assert.match(supplier.fields.summary, /Supplier data: Wire rod from Mill A/);
  assert.equal(created.tasks.length, 3);
  assert.deepEqual(created.progress, { total: 3, done: 0, waiting: 0, open: 3 });
  // With nothing collected, only the EU default is known: 4.9621 certificates x 82.32 x 100 t
  assert.equal(created.result.ready, false);
  close(created.result.default.costEur, 40848.0);
  assert.equal(created.result.missing.length, 2);
});

test('the supplier link is returned once and never stored or written to Jira', async () => {
  const { created, ctx, fake } = await started();
  assert.equal(created.links.length, 1);
  const token = tokenOf(created.links[0].url);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const dump = JSON.stringify(await ctx.store.list(''));
  assert.equal(dump.includes(token), false);
  assert.equal(JSON.stringify(fake.state.issues).includes(token), false);
  assert.equal(JSON.stringify(created.tasks).includes('tokenHash'), false);
  assert.equal((await resolveToken(ctx.store, token, ctx.now())).ok, true);
});

test('links fail closed: wrong, expired and replaced links all give the same answer', async () => {
  const { created, ctx, clock } = await started();
  const token = tokenOf(created.links[0].url);
  const bad = await resolveToken(ctx.store, `${token.slice(0, 42)}x`, ctx.now());
  assert.equal(bad.error.code, 'link_invalid');
  assert.equal((await resolveToken(ctx.store, 'short', ctx.now())).error.code, 'link_invalid');
  assert.equal((await resolveToken(ctx.store, undefined, ctx.now())).error.code, 'link_invalid');

  const task = created.tasks.find((x) => x.kind === 'supplier');
  const fresh = await newSupplierLink(ctx, created.request.id, task.id);
  assert.equal(fresh.ok, true);
  assert.equal((await resolveToken(ctx.store, token, ctx.now())).error.code, 'link_invalid');
  const token2 = tokenOf(fresh.value.url);
  assert.equal((await resolveToken(ctx.store, token2, ctx.now())).ok, true);

  clock.now = new Date('2027-02-01T00:00:00Z');
  assert.equal((await resolveToken(ctx.store, token2, ctx.now())).error.code, 'link_invalid');
});

test('full path: own data, supplier answer, acceptance, and the number falls from 408 to 23 euro per tonne', async () => {
  const { created, ctx, fake } = await started();
  const id = created.request.id;
  const fuel = created.tasks.find((x) => x.kind === 'fuel');
  const production = created.tasks.find((x) => x.kind === 'production');
  const supplier = created.tasks.find((x) => x.kind === 'supplier');

  // Own data. 38.375 t of fuel oil = 120 t CO2; over 1000 t of bolts that is 0.12 per tonne.
  const f = await saveOwnData(ctx, id, fuel.id, { fuels: [{ fuel: 'residual_fuel_oil', quantity: '38.375', unit: 't' }] });
  assert.equal(f.ok, true, f.error?.message);
  const pr = await saveOwnData(ctx, id, production.id, { outputT: '1000' });
  assert.equal(pr.ok, true);
  assert.equal(pr.value.result.ready, true);
  close(pr.value.result.declarable.process.see, 0.12, 0.0001);
  close(pr.value.result.declarable.costPerTonneEur, 297.87);
  assert.equal(fake.state.issues.find((x) => x.key === fuel.issueKey).status, 'done');

  // Supplier answers with a verified figure and a report.
  const token = tokenOf(created.links[0].url);
  const sent = await submitSupplierAnswer(ctx, token, ANSWER, { name: 'report 2026.pdf', data: PDF });
  assert.equal(sent.ok, true, sent.error?.message);
  assert.equal(fake.state.attachments.length, 1);
  assert.equal(fake.state.attachments[0].issueKey, supplier.issueKey);
  assert.equal(fake.state.attachments[0].filename, 'report 2026.pdf');
  assert.equal(fake.state.attachments[0].token, 'no-check');
  assert.equal(fake.state.issues.find((x) => x.key === supplier.issueKey).status, 'indeterminate');
  const comment = adfText(fake.state.comments.at(-1).body);
  assert.match(comment, /0\.25 t CO2e per tonne of Wire rod/);

  // Not accepted yet: the figure only counts as an estimate.
  let now = (await getRequest(ctx, id)).value;
  close(now.result.declarable.costPerTonneEur, 297.87);
  close(now.result.potential.costPerTonneEur, 22.88);
  assert.equal(now.tasks.find((x) => x.kind === 'supplier').counts, 'estimate');
  assert.equal(now.result.actions[0].type, 'verify_supplier');

  // Accepted: the verified figure replaces the default.
  const accepted = await review(ctx, id, supplier.id, { decision: 'accept' });
  assert.equal(accepted.ok, true);
  now = accepted.value;
  close(now.result.declarable.costPerTonneEur, 22.88);
  close(now.result.savingNow.totalEur, 38560, 1);
  assert.equal(now.tasks.find((x) => x.kind === 'supplier').counts, 'verified');
  assert.deepEqual(now.progress, { total: 3, done: 3, waiting: 0, open: 0 });
  assert.equal(fake.state.issues.find((x) => x.key === supplier.issueKey).status, 'done');

  // The link is closed after acceptance.
  assert.equal((await submitSupplierAnswer(ctx, token, ANSWER, null)).error.code, 'closed');
  assert.equal((await newSupplierLink(ctx, id, supplier.id)).error.code, 'closed');

  const list = await listRequests(ctx);
  assert.equal(list.value.length, 1);
  close(list.value[0].summary.savingNowEur, 38560, 1);
});

test('a "verified" claim without a proof file is refused, and a claim never counts until accepted', async () => {
  const { created, ctx } = await started();
  const token = tokenOf(created.links[0].url);
  const noProof = await submitSupplierAnswer(ctx, token, ANSWER, null);
  assert.equal(noProof.error.code, 'proof_needed');
  const notPdf = await submitSupplierAnswer(ctx, token, ANSWER, { name: 'x.pdf', data: Buffer.from('<html>not a pdf</html>'.padEnd(100)).toString('base64') });
  assert.equal(notPdf.error.code, 'bad_file_type');
  const estimate = await submitSupplierAnswer(ctx, token, { ...ANSWER, verified: 'no' }, null);
  assert.equal(estimate.ok, true);
  const supplier = created.tasks.find((x) => x.kind === 'supplier');
  const accepted = await review(ctx, created.request.id, supplier.id, { decision: 'accept' });
  assert.equal(accepted.value.tasks.find((x) => x.kind === 'supplier').counts, 'estimate');
});

test('an answer can be returned with a reason; the figure is then not used at all', async () => {
  const { created, ctx, fake } = await started();
  const supplier = created.tasks.find((x) => x.kind === 'supplier');
  const token = tokenOf(created.links[0].url);
  await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '0.02', verified: 'no' }, null);
  assert.equal((await review(ctx, created.request.id, supplier.id, { decision: 'return' })).error.code, 'required');
  const back = await review(ctx, created.request.id, supplier.id, { decision: 'return', reason: 'Looks like kg, not tonnes' });
  assert.equal(back.ok, true);
  const task = back.value.tasks.find((x) => x.kind === 'supplier');
  assert.equal(task.status, 'open');
  assert.equal(task.data, null);
  assert.equal(task.counts, 'default');
  assert.equal(task.returned.reason, 'Looks like kg, not tonnes');
  assert.equal(fake.state.issues.find((x) => x.key === supplier.issueKey).status, 'new');
  // The same link still works for the corrected answer.
  assert.equal((await submitSupplierAnswer(ctx, token, { ...ANSWER, verified: 'no' }, null)).ok, true);
});

test('a supplier without a number can say so and name the mill', async () => {
  const { created, ctx, fake } = await started();
  const token = tokenOf(created.links[0].url);
  const r = await submitSupplierAnswer(ctx, token, { answer: 'no_number', contactName: 'Ravi', contact: 'ravi@mill-a.example', millName: 'Big Steel Ltd' }, null);
  assert.equal(r.ok, true);
  assert.match(adfText(fake.state.comments.at(-1).body), /do not have this number/);
  assert.match(adfText(fake.state.comments.at(-1).body), /Big Steel Ltd/);
});

test('supplier answers are checked on the server', async () => {
  const { created, ctx } = await started();
  const token = tokenOf(created.links[0].url);
  const cases = [
    [{ ...ANSWER, see: '-1' }, 'too_small'],
    [{ ...ANSWER, see: '99' }, 'too_large'],
    [{ ...ANSWER, see: 'abc' }, 'not_a_number'],
    [{ ...ANSWER, route: 'Z' }, 'not_allowed'],
    [{ ...ANSWER, country: 'Atlantis' }, 'unknown_country'],
    [{ ...ANSWER, period: '2031' }, 'too_large'],
    [{ ...ANSWER, contactName: '' }, 'required'],
    [{ ...ANSWER, answer: 'maybe' }, 'not_allowed'],
    [{ ...ANSWER, note: 'x'.repeat(1001) }, 'too_long'],
  ];
  for (const [form, code] of cases) {
    const r = await submitSupplierAnswer(ctx, token, form, { name: 'r.pdf', data: PDF });
    assert.equal(r.ok, false);
    assert.equal(r.error.code, code, JSON.stringify(form).slice(0, 80));
  }
});

test('own data is validated and "no fuel" must be said explicitly', async () => {
  const { created, ctx } = await started();
  const id = created.request.id;
  const fuel = created.tasks.find((x) => x.kind === 'fuel');
  const production = created.tasks.find((x) => x.kind === 'production');
  assert.equal((await saveOwnData(ctx, id, fuel.id, { fuels: [] })).error.code, 'no_fuel_lines');
  assert.equal((await saveOwnData(ctx, id, fuel.id, { fuels: [{ fuel: 'unicorn', quantity: 1, unit: 't' }] })).error.code, 'unknown_fuel');
  assert.equal((await saveOwnData(ctx, id, fuel.id, { fuels: [{ fuel: 'diesel', quantity: 5000, unit: 'L' }] })).error.field, 'kgPerUnit');
  assert.equal((await saveOwnData(ctx, id, production.id, { outputT: 0 })).error.code, 'too_small');
  assert.equal((await saveOwnData(ctx, id, 'tsk_000000000000', { outputT: 5 })).error.code, 'unknown_task');
  assert.equal((await saveOwnData(ctx, 'req_../../x', fuel.id, {})).error.code, 'unknown_task');
  const none = await saveOwnData(ctx, id, fuel.id, { fuels: [], noFuel: true });
  assert.equal(none.ok, true);
});

test('an action becomes one Jira task, never two', async () => {
  const { created, ctx, fake } = await started();
  const id = created.request.id;
  await saveOwnData(ctx, id, created.tasks.find((x) => x.kind === 'fuel').id, { fuels: [{ fuel: 'residual_fuel_oil', quantity: 38.375, unit: 't' }] });
  const ready = await saveOwnData(ctx, id, created.tasks.find((x) => x.kind === 'production').id, { outputT: 1000 });
  const action = ready.value.result.actions[0];
  assert.equal(action.type, 'ask_supplier');
  const before = fake.state.issues.length;
  const first = await createActionTask(ctx, id, action.id);
  assert.equal(first.ok, true);
  const second = await createActionTask(ctx, id, action.id);
  assert.equal(second.value.already, true);
  assert.equal(second.value.issueKey, first.value.issueKey);
  assert.equal(fake.state.issues.length, before + 1);
  assert.match(adfText(fake.state.issues.at(-1).fields.description), /At stake/);
  assert.equal((await createActionTask(ctx, id, 'made-up')).error.code, 'unknown_action');
});

test('a project without sub-tasks, or one that refuses due dates, still works', async () => {
  const w = await exporter({ subtasks: false, rejectFields: ['duedate', 'labels'] });
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(created.ok, true, created.error?.message);
  assert.equal(w.fake.state.issues.length, 4);
  assert.equal(w.fake.state.issues[1].fields.parent, undefined);
  assert.match(w.fake.state.issues[1].fields.summary, /^CD-\d+: Fuel burned/);
  assert.equal(w.fake.state.issues[0].fields.duedate, undefined);
});

test('if Jira refuses the first work item nothing is saved; if a task fails the request survives with a warning', async () => {
  const w = await exporter();
  w.fake.state.failNext = { match: /POST \/rest\/api\/3\/issue$/, status: 403 };
  const refused = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(refused.error.code, 'jira_forbidden');
  assert.equal((await w.ctx.store.list('request:')).length, 0);

  const ok1 = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(ok1.ok, true);
  const w2 = await exporter();
  let count = 0;
  const original = w2.ctx.jira.createIssue;
  w2.ctx.jira.createIssue = async (args) => {
    count += 1;
    if (count === 3) return { ok: false, error: { code: 'jira_error', message: 'Jira returned an error.' } };
    return original(args);
  };
  const partial = await createRequest(w2.ctx, { ...ORDER, productId: w2.product.id });
  assert.equal(partial.ok, true);
  assert.equal(partial.warnings.length, 1);
  assert.equal(partial.value.tasks.length, 3);
  assert.equal(partial.value.tasks[1].issueKey, null);
});

test('request input is validated', async () => {
  const w = await exporter();
  const bad = async (patch) => (await createRequest(w.ctx, { ...ORDER, productId: w.product.id, ...patch })).error?.code;
  assert.equal(await bad({ buyerName: '' }), 'required');
  assert.equal(await bad({ quantityT: 0 }), 'too_small');
  assert.equal(await bad({ year: 2025 }), 'too_small');
  assert.equal(await bad({ dueDate: '2027-02-30' }), 'bad_date');
  assert.equal(await bad({ productId: 'prd_nope' }), 'unknown_product');
  assert.equal(w.fake.state.issues.length, 0);
});

test('work items map back to their request, and removing a request clears every key but leaves Jira alone', async () => {
  const { created, ctx, fake } = await started();
  const supplierIssue = fake.state.issues[3];
  const panel = await forIssue(ctx, supplierIssue.id);
  assert.equal(panel.value.request.id, created.request.id);
  assert.equal(panel.value.taskId, created.tasks[2].id);
  assert.equal((await forIssue(ctx, '424242')).value, null);
  assert.equal((await forIssue(ctx, "1' OR 1=1")).value, null);

  const removed = await removeRequest(ctx, created.request.id);
  assert.equal(removed.ok, true);
  for (const prefix of ['request:', 'task:', 'token:', 'issue:']) assert.equal((await ctx.store.list(prefix)).length, 0, prefix);
  assert.equal(fake.state.issues.length, 4);
  assert.equal((await resolveToken(ctx.store, tokenOf(created.links[0].url), ctx.now())).error.code, 'link_invalid');
});
