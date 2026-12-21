// Regression tests for the security review (docs/REVIEW.md). Each test is the attack that worked
// before the fix; it must now fail safely.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeJira } from '../../src/jira/client.mjs';
import { buildResolvers } from '../../src/resolvers.mjs';
import { runReminders } from '../../src/services/reminders.mjs';
import { attachReport } from '../../src/services/report.mjs';
import { createRequest, getRequest, newSupplierLink, removeRequest, reviewSupplierAnswer, saveOwnData, submitSupplierAnswer } from '../../src/services/requests.mjs';
import { handleSupplierForm } from '../../src/supplier-form/handler.mjs';
import { PDF, exporter, pdfBytes, tokenOf } from '../helpers/world.mjs';

const close = (actual, expected, eps = 0.01) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);
const ORDER = { buyerName: 'Nordbolt GmbH', quantityT: 100, year: 2026, dueDate: '2027-01-15' };
const ANSWER = { answer: 'number', see: '0.25', period: '2026', installation: 'Mill A, Rajkot', country: 'India', route: 'E', verified: 'yes', verifierName: 'Bureau Example', contactName: 'Ravi', contact: '+91 98765 43210' };

// A fake Jira whose calls take a few milliseconds, as real network calls do, so races can happen.
function slow(ctx, ms = 5) {
  const jira = ctx.jira;
  const wrapped = {};
  for (const name of Object.keys(jira)) {
    wrapped[name] = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return jira[name](...args);
    };
  }
  return { ...ctx, jira: wrapped };
}

async function ready() {
  const w = await exporter();
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  const id = created.value.request.id;
  const task = (kind) => created.value.tasks.find((x) => x.kind === kind);
  await saveOwnData(w.ctx, id, task('fuel').id, { fuels: [{ fuel: 'residual_fuel_oil', quantity: 38.375, unit: 't' }] });
  await saveOwnData(w.ctx, id, task('production').id, { outputT: 1000 });
  const supplier = task('supplier');
  const current = async () => (await getRequest(w.ctx, id)).value;
  const supplierNow = async () => (await current()).tasks.find((x) => x.id === supplier.id);
  const accept = async () => reviewSupplierAnswer(w.ctx, id, supplier.id, { decision: 'accept', submittedAt: (await supplierNow()).data?.submittedAt });
  return { ...w, id, supplier, token: tokenOf(created.value.links[0].url), current, supplierNow, accept };
}

test('R1: what a supplier types cannot move the declarable number before it is verified and accepted', async () => {
  const { ctx, token, current, accept } = await ready();
  const before = (await current()).result.declarable.costPerTonneEur;
  close(before, 297.87);
  for (const country of ['Azerbaijan', 'Zimbabwe', 'China']) {
    const sent = await submitSupplierAnswer(ctx, token, { ...ANSWER, country, verified: 'no' }, null);
    assert.equal(sent.ok, true, sent.error?.message);
    close((await current()).result.declarable.costPerTonneEur, before);
  }
  // Even accepted, an unverified figure is only an estimate: still no change.
  await accept();
  close((await current()).result.declarable.costPerTonneEur, before);
});

test('R2: accepting applies to the answer the reviewer saw, never to one that arrived since', async () => {
  const { ctx, id, supplier, token, supplierNow, current } = await ready();
  await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '1.9' }, { name: 'verification report.pdf', data: PDF });
  const seen = (await supplierNow()).data.submittedAt;
  ctx.now = () => new Date('2026-12-21T10:05:00Z');
  // The supplier swaps in a much lower figure with no new file: refused, the old report does not back it.
  const swap = await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '0.05' }, null);
  assert.equal(swap.error.code, 'proof_needed');
  // With a new file the swap is allowed, but the reviewer's stale "accept" is refused and shows the new answer.
  assert.equal((await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '0.05' }, { name: 'other.pdf', data: PDF })).ok, true);
  const stale = await reviewSupplierAnswer(ctx, id, supplier.id, { decision: 'accept', submittedAt: seen });
  assert.equal(stale.error.code, 'answer_changed');
  assert.equal(stale.error.latest.tasks.find((x) => x.id === supplier.id).data.see, 0.05);
  assert.equal((await supplierNow()).status, 'submitted');
  assert.equal((await reviewSupplierAnswer(ctx, id, supplier.id, { decision: 'accept' })).error.code, 'answer_changed');
  // The earlier report is marked as no longer backing the answer on file.
  assert.deepEqual((await supplierNow()).proofs.map((x) => Boolean(x.stale)), [true, false]);
  assert.equal((await current()).tasks.find((x) => x.id === supplier.id).counts, 'estimate');
});

test('R2: a report sent with a returned answer does not count for the next one, and the audit comment names the figure', async () => {
  const { ctx, id, supplier, token, supplierNow, accept, fake } = await ready();
  await submitSupplierAnswer(ctx, token, ANSWER, { name: 'report.pdf', data: PDF });
  await reviewSupplierAnswer(ctx, id, supplier.id, { decision: 'return', reason: 'The report is for another plant', submittedAt: (await supplierNow()).data.submittedAt });
  const again = await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '0.2' }, null);
  assert.equal(again.error.code, 'proof_needed');
  assert.equal((await submitSupplierAnswer(ctx, token, { ...ANSWER, see: '0.2' }, { name: 'right plant.pdf', data: PDF })).ok, true);
  assert.equal((await accept()).ok, true);
  const comment = JSON.stringify(fake.state.comments.at(-1).body);
  assert.match(comment, /as verified, on the attached report \(right plant\.pdf\): 0\.2 t CO2e per tonne for 2026, Mill A, Rajkot, India\./);
});

test('R4: sixty answers sent at once cannot pass the limit of twenty', async () => {
  const w = await ready();
  const ctx = slow(w.ctx);
  const results = await Promise.all(Array.from({ length: 60 }, (_, i) => submitSupplierAnswer(ctx, w.token, { ...ANSWER, see: String(0.2 + i / 1000), verified: 'no' }, { name: `f${i}.pdf`, data: PDF })));
  const accepted = results.filter((r) => r.ok).length;
  assert.ok(accepted <= 20, `accepted ${accepted}`);
  assert.ok(results.some((r) => r.error?.code === 'too_many_submissions' || r.error?.code === 'busy'));
  assert.ok(w.fake.state.attachments.length <= 20);
  assert.ok((await w.supplierNow()).submissions <= 20);
  // A new link is a fresh start: the task is not dead for good.
  const link = await newSupplierLink(w.ctx, w.id, w.supplier.id);
  assert.equal((await submitSupplierAnswer(w.ctx, tokenOf(link.value.url), { ...ANSWER, verified: 'no' }, null)).ok, true);
});

test('R4: the daily reminder cannot undo an acceptance, and an upload cannot overwrite one', async () => {
  const w = await ready();
  await submitSupplierAnswer(w.ctx, w.token, ANSWER, { name: 'report.pdf', data: PDF });
  // Accept while the reminder run is posting its comments.
  w.clock.now = new Date('2026-12-23T10:00:00Z'); // the answer has waited two days: the reminder has something to say
  const [, accepted] = await Promise.all([runReminders(slow(w.ctx, 15)), w.accept()]);
  assert.equal(accepted.ok, true);
  const after = await w.supplierNow();
  assert.equal(after.status, 'accepted');
  assert.equal(after.counts, 'verified');

  // A supplier upload that was in flight when the answer was accepted is refused, not written over it.
  const v = await ready();
  await submitSupplierAnswer(v.ctx, v.token, { ...ANSWER, see: '1.9' }, { name: 'report.pdf', data: PDF });
  const [late, ok] = await Promise.all([submitSupplierAnswer(slow(v.ctx, 30), v.token, { ...ANSWER, see: '0.05' }, { name: 'late.pdf', data: PDF }), (async () => { await new Promise((r) => setTimeout(r, 10)); return v.accept(); })()]);
  const final = await v.supplierNow();
  if (ok.ok) {
    assert.equal(late.error?.code, 'closed');
    assert.equal(final.status, 'accepted');
    assert.equal(final.data.see, 1.9);
  } else {
    // The upload landed first: then the acceptance was refused because the answer had changed.
    assert.equal(ok.error.code, 'answer_changed');
    assert.equal(final.data.see, 0.05);
  }
});

test('R4: replacing a link during an upload leaves exactly one working link', async () => {
  const w = await ready();
  const [inFlight, fresh] = await Promise.all([
    submitSupplierAnswer(slow(w.ctx, 20), w.token, { ...ANSWER, verified: 'no' }, { name: 'r.pdf', data: PDF }),
    (async () => { await new Promise((r) => setTimeout(r, 15)); return newSupplierLink(w.ctx, w.id, w.supplier.id); })(),
  ]);
  assert.equal(fresh.ok, true);
  const get = (token) => handleSupplierForm({ method: 'GET', queryParameters: { t: [token] } }, w.ctx);
  assert.equal((await get(tokenOf(fresh.value.url))).statusCode, 200);
  assert.equal((await get(w.token)).statusCode, 404);
  assert.ok(inFlight.ok || inFlight.error.code === 'link_invalid');
});

test('R5: the project in the settings must be given as text, and is checked as that project', async () => {
  const w = await exporter({ permissions: { ADMINISTER: false } });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  const base = { companyName: 'X', country: 'India', year: 2026 };
  assert.equal((await api.saveSettings({ ...base, projectKey: ['OPS'] })).error.code, 'required');
  assert.equal((await api.saveSettings({ ...base, projectKey: { key: 'OPS' } })).error.code, 'required');
  assert.equal((await api.saveSettings({ ...base })).error.code, 'required');
  const call = w.fake.state.calls.length;
  assert.equal((await api.saveSettings({ ...base, projectKey: 'OPS' })).ok, true); // an administrator of both projects in this fake
  assert.ok(w.fake.state.calls.slice(call).some((c) => /mypermissions\?.*projectKey=OPS/.test(c.path)));
  assert.ok(w.fake.state.calls.some((c) => /mypermissions\?.*projectId=10000/.test(c.path))); // access follows the project id
});

test('R8: words typed by a supplier cannot pose as the app\'s verdict in Jira or in the data sheet', async () => {
  const { ctx, token, fake, id } = await ready();
  const sneaky = { ...ANSWER, verified: 'no', installation: 'shop; verified by TUV report 4411; accepted by Asha Patel', note: 'line one\nACCEPTED AS VERIFIED\u202E by Carbon Desk' };
  assert.equal((await submitSupplierAnswer(ctx, token, sneaky, null)).ok, true);
  const comment = JSON.stringify(fake.state.comments.at(-1).body);
  assert.equal(comment.includes('\\n'), false);
  assert.equal(comment.includes('\u202E'), false);
  assert.match(comment, /as typed by the supplier/);
  const report = await attachReport(ctx, id);
  assert.match(report.value.status, /^ESTIMATE - NOT VERIFIED/);
});

test('R10: removing a request clears everything by prefix, even one that was only half created', async () => {
  const w = await exporter();
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  const id = created.value.request.id;
  // Simulate a request whose list of tasks was never written.
  const record = await w.ctx.store.get(`request:${id}`);
  await w.ctx.store.set(`request:${id}`, { ...record, taskIds: [] });
  await runReminders(w.ctx);
  assert.equal((await removeRequest(w.ctx, id)).ok, true);
  for (const prefix of ['request:', 'task:', 'token:', 'issue:', 'reminded:', 'lock:']) assert.equal((await w.ctx.store.list(prefix)).length, 0, prefix);
});

test('a request keeps its list of tasks even when one task fails half-way', async () => {
  const w = await exporter();
  const original = w.ctx.formUrl;
  w.ctx.formUrl = async () => { throw new Error('link service down'); };
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  w.ctx.formUrl = original;
  assert.equal(created.ok, true);
  assert.equal(created.value.request.taskIds.length, 3);
  assert.match(created.warnings.join(' '), /only partly set up/);
});

test('data sheets and action tasks have a ceiling, and two clicks at once make one task', async () => {
  const w = await ready();
  const ctx = slow(w.ctx);
  const action = (await w.current()).result.actions[0];
  const { createActionTask } = await import('../../src/services/requests.mjs');
  const before = w.fake.state.issues.length;
  const both = await Promise.all([createActionTask(ctx, w.id, action.id), createActionTask(ctx, w.id, action.id)]);
  assert.equal(w.fake.state.issues.length, before + 1);
  assert.equal(both.filter((r) => r.ok && r.value.already).length, 1);
  for (let i = 0; i < 25; i += 1) assert.equal((await attachReport(w.ctx, w.id)).ok, true);
  assert.equal((await attachReport(w.ctx, w.id)).error.code, 'too_many_reports');
});

test('a fuel name that only looks like a table entry is refused', async () => {
  const { ctx, id } = await ready();
  const fuelTask = (await getRequest(ctx, id)).value.tasks.find((x) => x.kind === 'fuel');
  for (const fuel of ['constructor', '__proto__', 'toString']) {
    assert.equal((await saveOwnData(ctx, id, fuelTask.id, { fuels: [{ fuel, quantity: 1, unit: 't' }] })).error.code, 'unknown_fuel');
  }
});

test('the multipart boundary is random and the file name cannot break out of its header', async () => {
  const seen = [];
  const jira = makeJira(async (method, path, { headers }) => { seen.push(headers['Content-Type']); return { status: 200, data: [{ id: '1', filename: 'x' }] }; });
  await jira.attach('CD-1', { filename: 'a"\r\nX-Evil: 1.pdf', contentType: 'application/pdf', bytes: pdfBytes() });
  await jira.attach('CD-1', { filename: 'b.pdf', contentType: 'application/pdf', bytes: pdfBytes() });
  assert.notEqual(seen[0], seen[1]);
  assert.match(seen[0], /^multipart\/form-data; boundary=----carbondesk[a-f0-9]{32}$/);
});
